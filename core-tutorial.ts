// Template: the frame of the tutorial. The game hands over a plan, the Script: its steps (key of the title,
// key of the hint, how many successes are needed, and if wanted a key symbol and a condition for "done") and
// functions that run and draw its own tutorial world. The frame does the rest: steps numbered "n/N" with
// small boxes for the progress, the blinking key symbol until the first success, the success message with a
// sound and a pause before the next step, the message for "try again", at most 40 s per step (so nobody gets
// stuck), the final screen (TUT_DONE: A = play, B = title) and leaving the tutorial by holding a key
// (DOWN, or Script.abortKey) for 1.5 s, with a bar that shows how long you have held it.
// Flow takes care of the menu key (pause, "Quit tutorial"). All timers add up dt, so they stop while the
// pause is shown. The tutorial never saves anything.
// The game reports success from its own world: Tutorial.progress() (one step closer to the target),
// Tutorial.retry() (progress back to 0, "Again!"), Tutorial.message(key), Tutorial.flashHint(), or a
// done() condition in the step, which is checked every frame.

namespace Tutorial {
    export enum Event { None, Finished, Aborted }

    export interface Step {
        title: string                  // catalog key, accent color (at most 20 characters)
        hint: string                   // catalog key, text color (at most 26 characters)
        target: number                 // successes needed (small boxes); 0 = only done() ends the step
        key?: string                   // key symbol ("A", "B", ...) that blinks until the step's first success
        done?: () => boolean           // checked every frame of the step: true = step done
    }

    export interface Script {
        steps: Step[]
        start: () => void                                              // build the tutorial world (then step 0 begins)
        update: (dt: number, i: Input.State, step: number) => void     // move the game world on; step 0 to N-1, N = end
        render: (step: number) => void                                 // draw the game world; the frame draws on top
        enterStep?: (step: number) => void                             // a step begins (also N for the final screen)
        stop?: () => void                                              // tutorial left (done, aborted, quit in pause)
        stripY?: number                                                // top edge of the text strip (default 13)
        keyX?: number                                                  // box of the blinking key (default 48, 70)
        keyY?: number
        abortKey?: number                                              // Input bit to hold 1.5 s to quit (default D);
                                                                       // choose a key the tutorial never needs held
        abortText?: string                                             // catalog key of the hint (default "TUT_ABORT";
                                                                       // "TUT_ABORT_B" for Input.B, max 24)
    }

    const PHASE_PLAY = 0, PHASE_GOOD = 1
    const NO_INPUT: Input.State = { held: 0, pressed: 0, released: 0 }

    let script: Script = null
    let active = false
    let stepNo = 0                     // 0 to N-1, N = final screen
    let phase = PHASE_PLAY
    let phaseMs = 0
    let stepMs = 0
    let clock = 0
    let progressN = 0
    let firstSuccess = false
    let abortHoldMs = 0
    let msgKey = ""
    let msgColor = 1
    let msgMs = 0
    let hintFlash = 0
    const labels: string[] = []        // "1/N", "2/N" ... made once (no new string every frame)
    // The texts of the current step. They are fetched again only when the key of the title, of the hint or of the
    // message changes (gameI18n.text builds a new string every time). They are kept by key, not by step number:
    // a game may change steps[i].title or hint inside a step to show smaller sub-steps.
    // cTitle and cHint are the keys the texts were made from; tTitle, tHint, tAbort and tMsg are the texts.
    let cTitle = "", cHint = ""
    let tTitle = "", tHint = "", tAbort = "", tMsg = ""

    function count(): number { return script ? script.steps.length : 0 }

    export function start(s: Script): void {
        script = s
        active = true
        clock = 0
        abortHoldMs = 0
        msgKey = ""
        cTitle = ""
        cHint = ""
        while (labels.length > 0) labels.pop()
        for (let k = 0; k < s.steps.length; k++) labels.push((k + 1) + "/" + s.steps.length)
        s.start()
        enterStep(0)
    }

    // Leaves the tutorial and calls the game's stop function once. Flow calls this when the tutorial is finished,
    // aborted, or quit from the pause.
    export function stop(): void {
        if (!active) return
        active = false
        if (script && script.stop) script.stop()
    }

    export function isActive(): boolean { return active }
    function abortBit(): number { return script && script.abortKey ? script.abortKey : Input.D }
    export function step(): number { return stepNo }
    export function playing(): boolean { return active && phase == PHASE_PLAY && stepNo < count() }
    export function progressCount(): number { return progressN }
    export function clockMs(): number { return clock }

    function enterStep(n: number): void {
        stepNo = n
        phase = PHASE_PLAY
        phaseMs = 0
        stepMs = 0
        progressN = 0
        firstSuccess = false
        hintFlash = 0
        if (script.enterStep) script.enterStep(n)
    }

    // ---- Called by the game ----
    // Shows a short message (catalog key) as a banner over the tutorial.
    export function message(key: string, color?: number): void {
        msgKey = key
        tMsg = gameI18n.text(key)
        msgColor = color === undefined ? GameConfig.UI_TEXT : color
        msgMs = 0
    }

    // The goal of the step is reached (also after 40 s): "Nice!" with a sound, a pause, then the next step.
    export function succeed(): void {
        if (!playing()) return
        phase = PHASE_GOOD
        phaseMs = 0
        message("TUT_GOOD", GameConfig.UI_ACCENT)
        Audio.play(Audio.SUCCESS)
    }

    // One success toward the target of the step (n > 1 for several at once, for example things collected).
    export function progress(n?: number): void {
        if (!playing()) return
        const k = n === undefined ? 1 : n
        for (let j = 0; j < k && playing(); j++) {
            progressN++
            firstSuccess = true
            const t = script.steps[stepNo].target
            if (t > 0 && progressN >= t) succeed()
        }
    }

    // A failed try: progress back to 0 and "Again!" (or the text of the given key).
    export function retry(key?: string): void {
        if (!playing()) return
        progressN = 0
        message(key ? key : "TUT_RETRY", GameConfig.UI_TEXT)
    }

    // Lets the hint line flash in the accent color (for example when the player did the wrong thing).
    export function flashHint(): void { hintFlash = Core.TUT_HINT_FLASH_MS }

    // ---- Update ----
    export function update(dt: number, i: Input.State): Event {
        if (!active) return Event.None
        clock += dt
        if (msgKey.length > 0) {
            msgMs += dt
            if (msgMs >= Core.TUT_MSG_MS) msgKey = ""
        }
        if (hintFlash > 0) hintFlash = Math.max(0, hintFlash - dt)
        // leave the tutorial: hold the abort key (DOWN unless the game chose another) for Core.TUT_ABORT_HOLD_MS
        if (i.held & abortBit()) {
            abortHoldMs += dt
            if (abortHoldMs >= Core.TUT_ABORT_HOLD_MS) { stop(); return Event.Aborted }
        } else abortHoldMs = 0

        const n = count()
        if (stepNo >= n) {
            // final screen: A = play, B = title; the world keeps running, but without key presses
            script.update(dt, NO_INPUT, stepNo)
            if (i.pressed & Input.A) { stop(); Audio.play(Audio.MENU_OK); return Event.Finished }
            if (i.pressed & Input.B) { stop(); Audio.play(Audio.MENU_BACK); return Event.Aborted }
            return Event.None
        }

        script.update(dt, i, stepNo)
        if (!active) return Event.None
        if (phase == PHASE_GOOD) {
            phaseMs += dt
            if (phaseMs >= Core.TUT_STEP_PAUSE_MS) enterStep(stepNo + 1)
            return Event.None
        }
        const st = script.steps[stepNo]
        if (st.done && st.done()) { firstSuccess = true; succeed(); return Event.None }
        stepMs += dt
        if (stepMs >= Core.TUT_STEP_MAX_MS) succeed()            // so nobody gets stuck
        return Event.None
    }

    // ---- Drawing ----
    export function render(): void {
        if (!script) return
        const n = count()
        script.render(stepNo)
        const current = stepNo < n ? script.steps[stepNo] : null
        const tk = current ? current.title : "TUT_DONE",
            hk = current ? current.hint : "TUT_DONE_H"
        if (tk != cTitle || hk != cHint) {
            cTitle = tk
            cHint = hk
            tTitle = gameI18n.text(tk)
            tHint = gameI18n.text(hk)
            tAbort = gameI18n.text(script.abortText || "TUT_ABORT")
            tMsg = gameI18n.text(msgKey)
        }
        const sy = script.stripY === undefined ? 13 : script.stripY
        // text strip: title of the step (accent color) at sy + 3, hint (text color) at sy + 13
        screen.fillRect(0, sy, Core.SCREEN_W, 23, GameConfig.UI_INK)
        Ui.printCenter(tTitle, sy + 3, GameConfig.UI_ACCENT)
        const flash = hintFlash > 0 && Math.idiv(hintFlash, 150) % 2 == 0
        Ui.printCenter(tHint, sy + 13,
            flash ? GameConfig.UI_ACCENT : GameConfig.UI_TEXT)
        if (stepNo < n) {
            const st = script.steps[stepNo]
            // step number at the top left (on a dark patch above the strip), progress boxes on the right of the strip
            if (sy >= 12) {
                screen.fillRect(0, sy - 12, 22, 11, GameConfig.UI_INK)
                screen.print(labels[stepNo], 2, sy - 10, GameConfig.UI_DIM, image.font5)
            }
            const target = st.target
            const done = phase == PHASE_GOOD ? target : Math.min(progressN, target)
            for (let k = 0; k < target; k++) {
                const x = 158 - (target - k) * 5 + 2
                if (k < done) screen.fillRect(x, sy + 3, 3, 3, GameConfig.UI_ACCENT)
                else screen.drawRect(x, sy + 3, 3, 3, GameConfig.UI_FRAME)
            }
            // the key that is asked for blinks until the first success of the step
            if (st.key && phase == PHASE_PLAY && !firstSuccess
                && (clock % Core.TUT_KEY_BLINK_MS) < (Core.TUT_KEY_BLINK_MS >> 1)) {
                const kx = script.keyX === undefined ? 48 : script.keyX
                const ky = script.keyY === undefined ? 70 : script.keyY
                screen.fillRect(kx, ky, 10, 11, GameConfig.UI_ACCENT)
                screen.drawRect(kx, ky, 10, 11, GameConfig.UI_INK)
                screen.print(st.key, kx + 2, ky + 2, GameConfig.UI_ACCENT_TEXT, image.font8)
            }
        }
        if (msgKey.length > 0) Ui.drawBanner(tMsg, msgColor, msgMs)
        // hint for leaving at the bottom right on a dark strip; the bar above it shows how long the key is held
        screen.fillRect(0, 111, Core.SCREEN_W, 9, GameConfig.UI_INK)
        Ui.printSmart(tAbort,
            Core.SCREEN_W - 2 - tAbort.length * Core.CHAR_W, 112, GameConfig.UI_DIM)
        if (abortHoldMs > 0) {
            screen.fillRect(60, 106, 40, 3, GameConfig.UI_FRAME)
            screen.fillRect(60, 106, Math.idiv(40 * Math.min(abortHoldMs, Core.TUT_ABORT_HOLD_MS),
                Core.TUT_ABORT_HOLD_MS), 3, GameConfig.UI_TEXT)
        }
    }
}
