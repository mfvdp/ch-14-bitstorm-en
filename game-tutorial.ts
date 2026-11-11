// The tutorial for the frame of the template: GameTutorial.script (a Tutorial.Script).
//
// The frame of the template does the text strip (y 0 to 22), the progress dots, the blinking key symbol at (149, 97),
// "Nice!" and the short pause, "Again!" and the retry messages, the limit of 40 s per step, the last screen (A ->
// Flow.play(0) = campaign sector 1, B -> title), stopping (hold B for 1.5 s) and the pause ("Quit tutorial").
//
// This script only adds the world and the conditions for success: Game builds the world of each step
// (Game.loadTutorial, console 8 pixels higher, held packets) and reports the events of the rules through its tutorial
// hooks (onHit, onMiss, onLeak, onBitChange). The script turns them into Tutorial.progress, retry and message, and it
// draws the helper arrows of steps 1 and 3.
//
// Steps: 1 set bit 8; 2 hit the 8 (wrong pattern -> TUT_WRONG, the packet waits); 3 hit the 5 (arrows over the cells 4
// and 1); 4 hit the 7 with exactly one flip (more -> try again with TUT_MOREBITS; B first counts as 4 flips); 5 hit
// the 12 before the 3 (3 first -> try again with TUT_LOWEST); 6 six packets: one core hit is fine, the second one
// starts the wave again.
//
// A retry builds the world of the step again after Game.update has returned (never inside the event loop of Game).
// After 15 s without success the hint line flashes in steps 1 to 5. Nothing is saved (the tutorial never counts).

namespace GameTutorial {
    // numbers of the steps 1 to 6
    const STEP_BIT = 0, STEP_BEAM = 1, STEP_BUILD = 2, STEP_ONE = 3, STEP_LOW = 4, STEP_WAVE = 5
    const WAVE_PACKETS = 6                       // step 6: values 9 11 3 7 5 13 (Game.loadTutorial)
    const LOW_FIRST = 12                         // step 5: the lower packet
    const ARROW_BOB_MS = 600                     // step 3: the arrows move 1 px up and down

    let builtStep = 0                            // step the world was built for
    let stepMs = 0                               // time in the step since the world was built (again)
    let flashAt = 0                              // time of the next flashHint (steps 1 to 5)
    let reload = false                           // build the world again after Game.update (retry)
    let pressedDir = false                       // step 1: a direction key was pressed (the helper arrows stop)
    let hits = 0, leaks = 0                      // step 6

    function isActive(step: number): boolean { return Tutorial.playing() && Tutorial.step() == step }

    function onHit(i: number, flips: number): void {
        const step = Tutorial.step()
        if (!Tutorial.playing()) return
        if (step == STEP_BEAM || step == STEP_BUILD) Tutorial.progress()
        else if (step == STEP_ONE) {
            if (flips == 1) Tutorial.progress()
            else { Tutorial.retry("TUT_MOREBITS"); reload = true }          // pattern back to 0101, a new 7
        } else if (step == STEP_LOW) {
            // the pattern after the beam is the value of the packet just hit (normal packets: required = value)
            if (Game.view().pattern == LOW_FIRST) Tutorial.progress()
            else { Tutorial.retry("TUT_LOWEST"); reload = true }            // both packets back, pattern 0111
        } else if (step == STEP_WAVE) { hits++; Tutorial.progress() }
    }

    function onMiss(): void {
        const step = Tutorial.step()
        // jam as in the game
        if (Tutorial.playing() && step >= STEP_BEAM && step <= STEP_LOW) Tutorial.message("TUT_WRONG")
    }

    function onLeak(): void {
        if (!isActive(STEP_WAVE)) return
        leaks++
        if (leaks >= 2) { Tutorial.retry(); reload = true }   // 3 rings, the wave again, the pattern stays
    }

    function onBitChange(pattern: number): void { pressedDir = true }

    function build(step: number): void {
        builtStep = step
        stepMs = 0
        flashAt = Config.TUT_FLASH_MS
        reload = false
        pressedDir = false
        hits = 0; leaks = 0
        Game.loadTutorial(step)
    }

    // step 1: the four arrows light up one after the other (< ^ v >, 300 ms each) until the first key press
    function arrowCycle(): void {
        const k = Math.idiv(stepMs, Config.TUT_ARROW_MS) % 4
        const x = Config.CELL4_X0 + Config.CELL4_DX * k + Config.ARROW4_DX,
            y = Config.CONSOLE_Y - Config.TUT_SHIFT + 15
        screen.drawRect(x - 2, y - 2, 11, 9, Art.YELLOW)
    }

    // step 3: small arrows above the cells 4 and 1 (bits still to set), above the core line, until the hit
    function cellArrows(): void {
        const pat = Game.view().pattern
        const y = Config.CORE_LINE_Y - Config.TUT_SHIFT - 6 - (Math.idiv(stepMs, ARROW_BOB_MS) & 1)
        for (let k = 1; k < 4; k += 2) {
            if (pat & (8 >> k)) continue
            const cx = Config.CELL4_X0 + Config.CELL4_DX * k + (Config.CELL4_W >> 1)
            for (let r = 0; r < 4; r++) screen.fillRect(cx - 3 + r, y + r, 7 - 2 * r, 1, Art.YELLOW)
        }
    }

    export const script: Tutorial.Script = {
        steps: [
            { title: "TUT_1", hint: "TUT_1H", target: 1, key: "<",
                done: () => (Game.view().pattern & 8) != 0 },
            { title: "TUT_2", hint: "TUT_2H", target: 1, key: "A" },
            { title: "TUT_3", hint: "TUT_3H", target: 1, key: "A" },
            { title: "TUT_4", hint: "TUT_4H", target: 1, key: "v" },
            { title: "TUT_5", hint: "TUT_5H", target: 1, key: "A" },
            { title: "TUT_6", hint: "TUT_6H", target: WAVE_PACKETS, key: "A",
                done: () => hits + leaks >= WAVE_PACKETS },
        ],
        start: () => {
            Game.onHit = onHit; Game.onMiss = onMiss
            Game.onLeak = onLeak; Game.onBitChange = onBitChange
            Game.start(GameMode.Tutorial, 1, Config.TUT_SEED)
            Game.setScripted(true)
        },
        enterStep: (step: number) => { build(step) },
        update: (dt: number, i: Input.State, step: number) => {
            stepMs += dt
            Game.update(dt, i)
            if (reload && Tutorial.playing()) build(builtStep)
            reload = false
            if (step < STEP_WAVE && Tutorial.playing() && stepMs >= flashAt) {
                Tutorial.flashHint()
                flashAt += Config.TUT_FLASH_MS
            }
        },
        render: (step: number) => {
            Game.render()
            Hud.render(Game.view(), true)
            if (step == STEP_BIT && !pressedDir && Tutorial.playing()) arrowCycle()
            else if (step == STEP_BUILD && Tutorial.playing()) cellArrows()
            Ui.renderOverlays()
        },
        stop: () => {
            Game.stop()
            Game.onHit = undefined; Game.onMiss = undefined
            Game.onLeak = undefined; Game.onBitChange = undefined
        },
        stripY: 0,
        keyX: Config.TUT_KEY_X,
        keyY: Config.TUT_KEY_Y,
        abortKey: Input.B,
        abortText: "TUT_ABORT_B",
    }
}
