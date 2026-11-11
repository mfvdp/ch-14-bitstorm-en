// Template: the order of screens from power-on to the game, the menus and the main loop, all in one state machine
// (Flow.Mode says which screen is active). There is only one scene and no sprites of the engine: everything is
// drawn in game.onPaint directly on `screen`, and game.runtime() is the only clock.
//
// The order: Boot -> Intro (scenes of the game on a timeline; A or B skips to the studio card after 500 ms) ->
// studio card "Calliope Hacker presents" (A or B after 1.5 s) -> title card (lettering by the game, short tune) ->
// TutorialChoice (A tutorial, B go on; only at the first visit of the title after power-on, and only if the game
// has a tutorial) -> title menu (entries of the game). From the title: Play, Tutorial, Scores, Intro or Screen.
// Play or Tutorial -> Pause (menu key; Resume, Restart or Quit tutorial, Volume, Quit to title).
// Play -> (the game calls Flow.gameOver) -> Initials (top 5) -> GameOver -> play again (A) or title (B).
// Pause -> Restart or Quit to title during play: the result so far is recorded like a finished run first
// (game.leave); a result in the top 5 asks for initials, then the chosen action follows.
// Only the game's main.ts runs code at the top level: it calls Flow.start(game) once.

namespace Anim {
    // progress of x between a and b in permille (0 to 1000; smaller x gives 0, larger x gives 1000)
    export function prog(x: number, a: number, b: number): number {
        if (x <= a) return 0
        if (x >= b) return 1000
        return Math.idiv((x - a) * 1000, b - a)
    }
    export function easeOut(p: number): number {
        const q = 1000 - p; return 1000 - Math.idiv(Math.idiv(q * q, 1000) * q, 1000)
    }
    export function easeIn(p: number): number { return Math.idiv(p * p, 1000) }
    export function easeInOut(p: number): number {
        if (p < 500) return Math.idiv(2 * p * p, 1000)
        const q = 1000 - p
        return 1000 - Math.idiv(2 * q * q, 1000)
    }
    export function lerp(a: number, b: number, p: number): number { return a + Math.idiv((b - a) * p, 1000) }
    // triangle wave 0 -> 1000 -> 0 with the given period
    export function tri(x: number, period: number): number {
        const h = period >> 1
        const ph = x % period
        return Math.idiv((ph < h ? ph : period - ph) * 1000, h)
    }
    // square root, rounded down, with whole numbers only (no slow decimal numbers on the device)
    export function isqrt(n: number): number {
        if (n <= 0) return 0
        let x = n, y = (n + 1) >> 1
        while (y < x) { x = y; y = (x + Math.idiv(n, x)) >> 1 }
        return x
    }
    // fills everything outside the circle (cx, cy, r) with color, in the picture area y 12 to 107, in rows of 2 px
    export function iris(cx: number, cy: number, r: number, color: number): void {
        for (let y = 12; y < 108; y += 2) {
            const dy = y + 1 - cy
            if (dy >= r || -dy >= r) { Ui.surface().fillRect(0, y, 160, 2, color); continue }
            const hw = isqrt(r * r - dy * dy)
            if (cx - hw > 0) Ui.surface().fillRect(0, y, cx - hw, 2, color)
            if (cx + hw < 160)
                Ui.surface().fillRect(cx + hw, y, 160 - cx - hw, 2, color)
        }
    }
}

namespace Flow {
    export enum Mode {
        Boot, Intro, Studio, Title, TutorialChoice, Tutorial,
        Play, Pause, Initials, GameOver, Scores, Screen
    }

    // What a title menu entry does
    export const ACT_PLAY = 0, ACT_TUTORIAL = 1, ACT_SCORES = 2, ACT_INTRO = 4, ACT_SCREEN = 5
    export interface MenuItem {
        key: string                    // catalog key (at most 11 characters)
        act: number                    // one of the ACT_ values
        // ACT_PLAY: value for playStart (a level ...); ACT_SCREEN: number in game.screens
        arg?: number
    }

    export interface Scene {
        ms: number                                         // length of the scene in ms
        draw: (t: number, local: number) => void           // t = time of the intro, local = ms since the scene started
        cap?: string                                       // caption line 1 (catalog key, at most 26), typed in
        capAt?: number                                     // ms after the scene starts
        cap2?: string                                      // line 2 if needed (two lines: strip y 86 to 107)
        cap2At?: number
    }

    // A screen of the game that opens from the title menu (drawn over the title background, for example level choice).
    export interface Screen {
        enter?: () => void
        update: (i: Input.State) => boolean                // true = back to the title menu (or call Flow.play)
        render: () => void
    }

    export interface Result { score: number; extra: number; ranked?: boolean }

    export interface Game {
        catalog?: { [key: string]: string }                // the game's text catalog (one text per key)
        boot?: () => void                                  // after the template starts: images, palettes, save fields
        look?: (m: number) => void                         // palette and background color for mode m (no flash)
        introScenes?: Scene[]                              // scenes of the intro; none = studio card at once
        introScore?: () => void                            // builder: calls Audio.note(...), times = intro time
        introStart?: () => void                            // the intro begins (palette and so on)
        introStop?: () => void
        titleEnter?: () => void                            // the title card begins with the lettering (before its tune)
        drawTitle: (tt: number, menuVisible: boolean) => void   // background and lettering (Flow.drawLettering helps)
        titleMotif?: number[]                              // notes of the title tune (Audio.titleMotif), 0 = rest
        titleBeatMs?: number
        titleLine?: () => string                           // line under the lettering, default "BEST n INI"
        // 1 to 8 entries (6 to 8: two columns), at most 11 characters
        menu: MenuItem[]
        screens?: Screen[]
        playStart: (arg: number) => void
        playUpdate: (dt: number, i: Input.State) => void   // may call Flow.gameOver(...) when the run ends
        playRender: () => void
        // the pause opens in play or tutorial (stop flashes and loops)
        playPause?: () => void
        playResume?: () => void                            // the pause closes with Resume, back into play or tutorial
        leave?: () => Result                               // play is left through the pause (restart or title):
                                                           // update your own save fields and return the result
                                                           // to record, or null
        tutorial?: Tutorial.Script
        gameOverLines?: (o: Save.Outcome) => string[]      // label and value pairs above the score line (at most 2)
        gameOverBest?: (score: number) => number           // best result in this run's own mode BEFORE the run (>= 0)
                                                           // for the "Best" line and the NEW BEST blink, -1 = no
                                                           // "Best" line; called once in Flow.gameOver before
                                                           // Save.recordScore (if missing: Save.bestScore)
        // text of the extra value in the high score table ("" = none)
        scoreExtra?: (v: number) => string
        diagObjects?: () => number                         // number of game objects for the diagnostics line
    }

    let g: Game = null
    let mode = Mode.Boot
    let pauseFrom = Mode.Play
    let modeAge = 0
    let lastFrame = 0
    let tutorialOffered = false
    let playArg = 0
    let outcome: Save.Outcome = null
    let goBestBefore = -2                 // from game.gameOverBest: best before the run, -1 = no line, -2 = no function
                                          // (set only in gameOver: Mode.GameOver always comes after gameOver)
    const AFTER_GAMEOVER = 0, AFTER_RESTART = 1, AFTER_TITLE = 2
    let afterInitials = AFTER_GAMEOVER
    let titleClock = 0
    let titleRevealPending = false
    let pauseVolume = 0
    let screenIdx = 0
    let fps = 0, frames = 0, fpsTimer = 0, lastDt = 0

    function pressed(i: Input.State, bit: number): boolean { return (i.pressed & bit) != 0 }

    // ================================================================================== For the game

    // Starts the template with the game's description (texts, functions, menu). Call this once from the game's main.ts.
    export function start(def: Game): void {
        g = def
        if (g.catalog) gameI18n.setGameCatalog(g.catalog)
        Save.load()
        Audio.init()
        scene.setBackgroundColor(GameConfig.UI_INK)
        image.setPalette(GameConfig.PALETTE)
        if (g.boot) g.boot()
        Input.init()
        lastFrame = game.runtime()
        game.onUpdate(frame)
        game.onPaint(render)
        if (Core.DEBUG_START_MODE >= 0) debugJump(Core.DEBUG_START_MODE)
        else afterBoot()
    }

    export function currentMode(): number { return mode }
    export function age(): number { return modeAge }
    export function titleTime(): number { return titleClock }
    export function lastOutcome(): Save.Outcome { return outcome }
    export function argument(): number { return playArg }

    // Starts play with a value (level, challenge ...). A Screen may call this too.
    export function play(arg: number): void {
        playArg = arg
        outcome = null
        Ui.clear()
        if (g.look) g.look(Mode.Play)
        g.playStart(arg)
        enter(Mode.Play)
    }

    // The game ends a run (after its own game over animation): records score and extra (top 5 unless
    // ranked = false), plays the game over tune and shows Initials (top 5) or Game Over. Set the game's save fields
    // before this. game.gameOverBest (if the game has it) is called exactly once here, before anything is recorded.
    export function gameOver(score: number, extra: number, ranked?: boolean): void {
        goBestBefore = g.gameOverBest ? g.gameOverBest(Math.max(0, Math.floor(score))) : -2
        if (ranked === false) {
            Save.commit()
            outcome = { newBest: false, rank: -1, score: Math.max(0, Math.floor(score)), extra: extra }
        } else outcome = Save.recordScore(score, extra)
        afterInitials = AFTER_GAMEOVER
        Audio.play(Audio.GAME_OVER)
        enter(outcome.rank >= 0 ? Mode.Initials : Mode.GameOver)
    }

    // Opens game.screens[i] from any mode (usually from Play or from another Screen): a result, a map ...
    // The screen returns true from update() to go to the title, or calls Flow.screen(j) or Flow.play(arg) itself.
    // Numbers outside the list do nothing. Palette: g.look(Title), as on the title card.
    export function screen(i: number): void {
        if (!g.screens || i < 0 || i >= g.screens.length) return
        screenIdx = i
        Ui.clear()
        applyLook(Mode.Title)
        enter(Mode.Screen)
    }

    // Back to the title card (with the lettering falling in and the title tune).
    export function toTitle(): void { goTitle(true) }

    // ================================================================================== State machine

    function enter(m: Mode): void {
        const prev = mode
        if (m == Mode.Pause && (prev == Mode.Play || prev == Mode.Tutorial)) {
            pauseFrom = prev
            pauseVolume = Audio.level()
        }
        if (Core.LOG_MODE) console.log("MODE " + m + " from=" + prev + " ms=" + control.millis())
        mode = m
        modeAge = 0
        Input.flush()
        switch (m) {
            case Mode.Pause:
                // remove the game's flash colors
                if (prev == Mode.Play || prev == Mode.Tutorial) {
                    if (g.playPause) g.playPause()
                }
                applyLook(pauseFrom)
                pauseEnter(pauseFrom == Mode.Tutorial)
                break
            case Mode.Initials:
                initialsEnter(outcome ? outcome.rank : 0, outcome ? outcome.score : 0)
                break
            case Mode.Screen:
                if (g.screens && g.screens[screenIdx].enter) g.screens[screenIdx].enter()
                break
            default:
                break
        }
    }

    function applyLook(m: Mode): void {
        if (g.look) g.look(m)
        else {
            image.setPalette(GameConfig.PALETTE)
            scene.setBackgroundColor(GameConfig.UI_INK)
        }
    }

    function afterBoot(): void {
        if (Core.INTRO) startIntro()
        else goTitle(true)
    }

    function hasIntro(): boolean { return !!g.introScenes && g.introScenes.length > 0 }

    function startIntro(): void {
        introMs = 0
        if (hasIntro()) for (const s of g.introScenes) introMs += s.ms
        cineT = hasIntro() ? Math.min(Core.INTRO_START_MS, introMs) : 0
        cineLast = game.runtime()
        for (let i = 0; i < 2; i++) { capKey[i] = ""; capLen[i] = 0 }
        prepareStudio()
        if (hasIntro()) {
            if (g.introStart) g.introStart()
            Audio.startScore(g.introScore)
            enter(Mode.Intro)
        } else startStudio()
    }

    function startStudio(): void {
        cineT = introMs
        if (g.introStop) g.introStop()
        applyLook(Mode.Studio)                    // the game's look still runs (its own setup) ...
        image.setPalette(STUDIO_PALETTE)          // ... then the card's fixed palette (goTitle -> look(Title) restores)
        scene.setBackgroundColor(S_INK)
        Audio.studioStinger()
        enter(Mode.Studio)
    }

    // Title. reveal = lettering falls in, title tune, menu after Core.TITLE_REVEAL_MS.
    function goTitle(reveal: boolean): void {
        applyLook(Mode.Title)
        Ui.clear()
        if (reveal) {
            titleSel = 0
            titleCacheDirty = true
            titleClock = 0
            titleRevealPending = true
            if (g.titleEnter) g.titleEnter()
            Audio.titleMotif(g.titleMotif, g.titleBeatMs)
        } else titleRevealPending = false
        enter(Mode.Title)
    }

    function startTutorial(): void {
        if (!g.tutorial) { goTitle(false); return }
        Ui.clear()
        if (g.look) g.look(Mode.Tutorial)
        Tutorial.start(g.tutorial)
        enter(Mode.Tutorial)
    }

    // Writes "#volume" when the pause menu closes, but only if the level has changed.
    function closePause(): void {
        if (Audio.level() != pauseVolume) {
            Save.writeVolume(Audio.volumeValue())
            pauseVolume = Audio.level()
        }
    }

    // Pause -> Restart or Quit to title during play: keep what the run has reached, ask for initials if it
    // got into the top 5, then do the chosen action.
    function leavePlay(after: number): void {
        const r = g.leave ? g.leave() : null
        if (!r || !(r.score > 0)) { if (g.leave) Save.commit() }   // the game's own fields, written only if changed
        else {
            if (r.ranked === false) {
                Save.commit()
                outcome = null
            } else {
                outcome = Save.recordScore(r.score, r.extra)
                if (outcome.rank >= 0) {
                    afterInitials = after
                    enter(Mode.Initials)
                    return
                }
            }
        }
        afterLeaving(after)
    }

    function afterLeaving(after: number): void {
        if (after == AFTER_RESTART) play(playArg)
        else if (after == AFTER_TITLE) goTitle(true)
        else enter(Mode.GameOver)
    }

    function frame(): void {
        const now = game.runtime()
        const dt = Math.min(Core.MAX_DT_MS, Math.max(0, now - lastFrame)); lastFrame = now
        update(dt, Input.frame())
    }

    function update(dt: number, i: Input.State): void {
        modeAge += dt
        lastDt = dt
        frames++
        fpsTimer += dt
        if (fpsTimer >= 1000) { fps = frames; frames = 0; fpsTimer -= 1000 }
        // banners stand still while the pause menu is shown
        if (mode != Mode.Pause) Ui.update(dt)
        if (mode == Mode.Title || mode == Mode.TutorialChoice
            || mode == Mode.Scores || mode == Mode.Screen) titleClock += dt

        switch (mode) {
            case Mode.Boot:
                break
            case Mode.Intro:
                if (cineUpdate(i.pressed)) {
                    Audio.stopAll()
                    startStudio()
                }
                break
            case Mode.Studio:
                if (cineUpdate(i.pressed)) {
                    Audio.stopAll()
                    goTitle(true)
                }
                break
            case Mode.Title: {
                if (titleRevealPending) {
                    if (titleClock < Core.TITLE_REVEAL_MS) break
                    titleRevealPending = false
                    if (!tutorialOffered && g.tutorial) {
                        tutorialOffered = true
                        enter(Mode.TutorialChoice)
                        break
                    }
                }
                const k = titleUpdate(i)
                if (k >= 0) {
                    const it = g.menu[k]
                    if (it.act == ACT_PLAY) play(it.arg === undefined ? 0 : it.arg)
                    else if (it.act == ACT_TUTORIAL) startTutorial()
                    else if (it.act == ACT_SCORES) enter(Mode.Scores)
                    else if (it.act == ACT_INTRO) { if (Core.INTRO) startIntro() }
                    else if (it.act == ACT_SCREEN && g.screens
                        && it.arg !== undefined && it.arg < g.screens.length) {
                        screen(it.arg)
                    }
                }
                break
            }
            case Mode.TutorialChoice:
                if (pressed(i, Input.A)) { Audio.play(Audio.MENU_OK); startTutorial() }
                else if (pressed(i, Input.B)) { Audio.play(Audio.MENU_BACK); goTitle(false) }
                break
            case Mode.Tutorial: {
                if (pressed(i, Input.MENU)) { enter(Mode.Pause); break }
                const e = Tutorial.update(dt, i)
                if (e == Tutorial.Event.Finished) play(0)
                else if (e == Tutorial.Event.Aborted) goTitle(true)
                break
            }
            case Mode.Play:
                if (pressed(i, Input.MENU)) { enter(Mode.Pause); break }
                g.playUpdate(dt, i)
                break
            case Mode.Pause: {
                const a = pauseUpdate(i)
                if (a == PAUSE_RESUME) {
                    closePause()
                    const back = pauseFrom
                    enter(back)
                    if (g.playResume) g.playResume()            // back is Play or Tutorial (goes with playPause)
                    lastFrame = game.runtime()
                } else if (a == PAUSE_RESTART) {
                    closePause()
                    leavePlay(AFTER_RESTART)                       // Restart exists only in play
                } else if (a == PAUSE_QUIT) {
                    closePause()
                    if (pauseFrom == Mode.Tutorial) {
                        Tutorial.stop()
                        goTitle(true)
                    } else leavePlay(AFTER_TITLE)
                }
                break
            }
            case Mode.Initials: {
                if (modeAge <= Core.GAMEOVER_LOCK_MS) break
                const s = initialsUpdate(i)
                if (s) {
                    if (outcome) Save.setInitials(outcome.rank, s)
                    afterLeaving(afterInitials)
                }
                break
            }
            case Mode.GameOver:
                if (modeAge > Core.GAMEOVER_LOCK_MS && pressed(i, Input.A)) play(playArg)
                else if (modeAge > Core.GAMEOVER_LOCK_MS && pressed(i, Input.B)) goTitle(true)
                break
            case Mode.Scores:
                if (pressed(i, Input.A) || pressed(i, Input.B)) {
                    Audio.play(Audio.MENU_BACK); goTitle(false)
                }
                break
            case Mode.Screen:
                if (g.screens[screenIdx].update(i) && mode == Mode.Screen) goTitle(false)
                break
        }
    }

    function render(): void {
        switch (mode) {
            case Mode.Intro:
            case Mode.Studio:
                cineRender()
                break
            case Mode.Title:
                g.drawTitle(titleClock, !titleRevealPending)
                if (!titleRevealPending) titleRender()
                break
            case Mode.TutorialChoice:
                g.drawTitle(titleClock, false)
                // below a lettering in two lines (drawLettering starts at y 8 to 12 and ends at y 44 at most)
                Ui.box(8, 46, 152, 106)
                Ui.printCenter(gameI18n.text("TUT_Q"), 56, GameConfig.UI_ACCENT)
                Ui.surface().fillRect(20, 67, 120, 1, GameConfig.UI_FRAME)
                Ui.printCenter(gameI18n.text("TUT_YES"), 74, GameConfig.UI_TEXT)
                Ui.printCenter(gameI18n.text("TUT_NO"), 88, GameConfig.UI_DIM)
                break
            case Mode.Scores:
                g.drawTitle(titleClock, false)
                scoresRender()
                break
            case Mode.Screen:
                g.drawTitle(titleClock, false)
                g.screens[screenIdx].render()
                break
            case Mode.Tutorial:
                Tutorial.render()
                break
            case Mode.Play:
                g.playRender()
                break
            case Mode.Pause:
                if (pauseFrom == Mode.Tutorial) Tutorial.render()
                else g.playRender()
                pauseRender()
                break
            case Mode.Initials:
                g.playRender()
                initialsRender()
                break
            case Mode.GameOver:
                g.playRender()
                gameOverRender(Math.idiv(modeAge, 500) % 2 == 0)
                break
            default:
                break
        }
        if (Core.DIAGNOSE) Ui.renderDiagnose(fps, lastDt, mode,
            g.diagObjects ? g.diagObjects() : 0)
    }

    // Core.DEBUG_START_MODE: jump straight into one mode to test it alone.
    function debugJump(m: number): void {
        tutorialOffered = true
        switch (m) {
            case Mode.Intro: case Mode.Studio: startIntro(); if (m == Mode.Studio) startStudio(); break
            case Mode.Title: goTitle(false); break
            case Mode.TutorialChoice: goTitle(false); enter(Mode.TutorialChoice); break
            case Mode.Tutorial: startTutorial(); break
            case Mode.Play: play(0); break
            case Mode.Pause: play(0); enter(Mode.Pause); break
            case Mode.Initials:
                play(0)
                outcome = { newBest: true, rank: 0, score: 123, extra: 0 }
                enter(Mode.Initials)
                break
            case Mode.GameOver:
                play(0)
                outcome = { newBest: false, rank: -1, score: 42, extra: 0 }
                enter(Mode.GameOver)
                break
            case Mode.Scores: goTitle(false); enter(Mode.Scores); break
            default: afterBoot(); break
        }
    }

    // ================================================================================== Intro and studio card

    let introMs = 0
    let cineT = 0                       // timeline of intro and studio card in ms (the card starts at introMs)
    let cineLast = 0
    const capKey = ["", ""]
    const capLen = [0, 0]
    const capStr = ["", ""]
    // letters of the studio card, worked out once
    let studioReady = false
    const letters1: string[] = []
    const letters2: string[] = []
    const letterX1: number[] = []
    const letterX2: number[] = []
    let studioX1 = 0, studioX2 = 0

    function prepareStudio(): void {
        if (studioReady) return
        studioReady = true
        const n1 = gameI18n.STUDIO_NAME_1, n2 = gameI18n.STUDIO_NAME_2
        for (let i = 0; i < n1.length; i++) {
            letters1.push(n1.charAt(i))
            letterX1.push(Ui.bigWidth(n1.substr(0, i + 1), 2) - Ui.bigWidth(letters1[i], 2))
        }
        for (let i = 0; i < n2.length; i++) {
            letters2.push(n2.charAt(i))
            letterX2.push(Ui.bigWidth(n2.substr(0, i + 1), 2) - Ui.bigWidth(letters2[i], 2))
        }
        studioX1 = (160 - Ui.bigWidth(n1, 2)) >> 1
        studioX2 = (160 - Ui.bigWidth(n2, 2)) >> 1
    }

    // Time of the intro in ms (for scenes of the game that need it outside draw).
    export function introTime(): number { return cineT }

    // true = this part is over (intro -> studio card, studio card -> title). The timeline follows the real
    // clock game.runtime() (steps at most Core.INTRO_MAX_STEP_MS) and not the frame time dt, which is cut at 50 ms.
    // So the intro keeps its length and stays in time with the music, even if the device skips frames.
    function cineUpdate(pressedBits: number): boolean {
        const now = game.runtime()
        let step = now - cineLast
        cineLast = now
        if (step < 0) step = 0
        if (step > Core.INTRO_MAX_STEP_MS) step = Core.INTRO_MAX_STEP_MS
        cineT += step
        const skip = (pressedBits & (Input.A | Input.B)) != 0
        if (mode == Mode.Intro) {
            if (skip && cineT >= Core.SKIP_AFTER_MS) return true
            Audio.updateScore(cineT)
            return cineT >= introMs
        }
        const st = cineT - introMs
        if (skip && st >= Core.STUDIO_SKIP_MS) return true
        return st >= Core.STUDIO_MS
    }

    function cineRender(): void {
        if (mode == Mode.Intro) {
            let s0 = 0
            for (let k = 0; k < g.introScenes.length; k++) {
                const sc = g.introScenes[k]
                if (cineT < s0 + sc.ms || k == g.introScenes.length - 1) {
                    sc.draw(cineT, cineT - s0)
                    drawCaption(sc, s0)
                    break
                }
                s0 += sc.ms
            }
        } else drawStudio(cineT - introMs)
        drawLetterbox()
    }

    // text that is typed in (1 character every Core.TYPE_MS_PER_CHAR ms), kept per slot (no new string every frame)
    function typed(slot: number, key: string, startMs: number): string {
        const full = gameI18n.text(key)
        const n = Math.idiv(cineT - startMs, Core.TYPE_MS_PER_CHAR) + 1
        if (n >= full.length) return full
        if (n <= 0) return ""
        if (capKey[slot] != key || capLen[slot] != n) {
            capKey[slot] = key
            capLen[slot] = n
            capStr[slot] = full.substr(0, n)
        }
        return capStr[slot]
    }

    // centered by the whole text, so the typewriter writes from left to right
    function printTyped(slot: number, key: string, startMs: number, y: number, color: number): void {
        const full = gameI18n.text(key)
        const s = typed(slot, key, startMs)
        if (s.length == 0) return
        Ui.surface().print(s, (160 - full.length * 6) >> 1, y, color, image.font8)
    }

    // Caption strip of a scene: it slides up from y 108 (one line: top at 92, two lines: top at 86), then the text
    // is typed in.
    function drawCaption(sc: Scene, s0: number): void {
        if (!sc.cap) return
        const at = s0 + (sc.capAt === undefined ? 0 : sc.capAt)
        if (cineT < at) return
        const two = !!sc.cap2
        const top = two ? 86 : 92
        const y0 = Anim.lerp(108, top,
            Anim.easeOut(Anim.prog(cineT, at, at + Core.CAPTION_SLIDE_MS)))
        Ui.surface().fillRect(0, y0, 160, 108 - y0, GameConfig.UI_INK)
        const start = at + Core.CAPTION_SLIDE_MS
        if (cineT < start) return
        printTyped(0, sc.cap, start, two ? 87 : 96, GameConfig.UI_TEXT)
        const at2 = s0 + (sc.cap2At === undefined ? 1000 : sc.cap2At)
        if (two && cineT >= at2) printTyped(1, sc.cap2, at2, 97, GameConfig.UI_TEXT)
    }

    // Black bars at the top and bottom, the skip hint (only while A or B really skips), and a progress bar for intro
    // and studio card. Colors: the game's roles in the intro, the fixed numbers of the studio palette on the card.
    function drawLetterbox(): void {
        const studio = mode == Mode.Studio
        const ink = studio ? S_INK : GameConfig.UI_INK
        const text = studio ? S_WHITE : GameConfig.UI_TEXT
        Ui.surface().fillRect(0, 0, 160, 12, ink)
        Ui.surface().fillRect(0, 108, 160, 12, ink)
        const st = cineT - introMs
        if ((mode == Mode.Intro && cineT >= Core.SKIP_AFTER_MS)
            || (studio && st >= Core.STUDIO_SKIP_MS)) {
            const skip = gameI18n.text("SKIP")
            Ui.printSmart(skip, (160 - skip.length * 6) >> 1, 109, text)
        }
        // progress bar at y 118: a hint in font8 (y 109 to 115, for example with an accented capital) stays 2 px away
        const total = introMs + Core.STUDIO_MS
        Ui.surface().fillRect(12, 118, 136, 1, studio ? S_GRAY : GameConfig.UI_FRAME)
        Ui.surface().fillRect(12, 118, Math.idiv(136 * Math.min(cineT, total), total), 1, text)
    }

    // ================================================================================== The Calliope Hacker
    // The Calliope Hacker from the picture calliope-hacker.png appears in every game, at least in the intro.
    // This is a pixel copy of 64 x 40: a person in a hoodie seen from behind at the desk, a monitor with code, a
    // Calliope mini (star and heart lights) and a GameKit, turquoise chair and sneakers, a sleeping cat and a turquoise
    // backpack. It uses the fixed numbers of STUDIO_PALETTE; a game that shows the figure somewhere else sets this
    // palette itself (or uses its own colors for the same numbers).
    // Numbers: 0 transparent, 1 white, 2 yellow, 3 teal (turquoise), 4 dark teal, 5 light blue, 6 blue, 7 red,
    // 8 wood, 9 dark wood, 10 light gray, 11 gray, 12 lit wall, 13 hoodie black, 14 skin, 15 dark ink of the card.
    export const STUDIO_PALETTE = hex`000000ffffffffd23f2ee6d613998f7fd4ff2f6fe0ef3b45c58a4c7a4a26a7b0c6565d782b396607070be8a07a1a2038`
    export const HACKER = img`
        . . . . . . . . . . . . . . . . d d d d d . . . . . . . . . . . . . . . c . . . . . . . . . . . . . . . . . . . . . . . . . . .
        . . . . . . . . . . . . . . d d d d d d d 5 . . . . . c . c . b b b b b b b b b b b b b b b b b b b b b b . . . . . . . . . . .
        . . . . . . . . . . . . . d b b d d d d d d 5 . c . c . c . c d d d d d d d d d d d d d d d d d d d d d d . . . . . . . . . . .
        . . . . . . . . . . . . d b d d d d d d d d d 5 . c . c c c c d d f f f f f f f f f f f f f f f f f f d d . . . . . . . . . . .
        . . . . . . . . . . . . d b d d d d d d d d d 5 c c c c c c c d d f 5 5 5 5 5 5 f f f f f f f f f f f d d . c . . . . . . . . .
        . . . . . . . . . . . d b d d d d d d d d d d d 5 c c c c c c d d f f f f f f f f f f f f f f f f f f d d c . c . . . . . . . .
        . . . . . . . . . . . d d d d d d d d d d d d d 5 c c c c c c d d f f f 2 2 2 2 2 2 2 2 2 f f f f f f d d . c . c . . . . . . .
        . . . . . . . . . . . d d d d d d d d d d d d d 5 c c c c c c d d f f f f f f f f f f f f f f f f f f d d c c c . c . . . . . .
        . . . . . . . . . . . d d d d d d d d d d d d d 5 c c c c c c d d f f f 3 3 3 3 3 f f f f f f f f f f d d c c c c . c . . . . .
        . . . . . . . . . . . d d d d d d d d d d d d d 5 c c c c c c d d f f f f f f f f f f f f f f f f f f d d c c 2 2 c . c 2 2 . .
        . . . . . . . . . . . b d d d d d d d d d d d d 5 c c c c c c d d f f f f f 7 7 7 7 7 7 7 7 f f f f f d d c c 2 6 6 6 6 6 2 . .
        . . . . . . . . . . d d b d d d d d d d d d d d d 5 c c c c c d d f f f f f f f f f f f f f f f f f f d d c 6 6 6 6 6 6 6 6 6 .
        . . . . . . . . . d d d d b b d d d d d d d d d d d 5 c c c c d d f f f 5 5 5 5 5 5 5 5 5 5 5 f f f f d d 2 6 6 6 7 6 7 6 6 6 2
        . . . . . . d d d d d d d d d b b b b d d d d d d d d 5 c c c d d f f f f f f f f f f f f f f f f f f d d 2 6 6 6 7 7 7 6 6 6 2
        . . . . . d 3 3 3 3 3 3 d d d d d d d d d d d d d d d d 5 c c d d f 6 6 6 6 f f f f f f f f f f f f f d d c 6 6 6 6 7 6 6 6 6 .
        . . . . d 3 3 3 3 3 3 3 3 d d d d d d d d d d d d d d d d 5 c d d d d d d d d d d d d d d d d d d d d d d c c 2 6 6 6 6 6 2 . c
        . . . . d 3 3 3 3 3 3 3 4 d d d d d d d d d d d d b d d d d 5 d d d d d d d d d d d d d d d d d d d d d d c c 2 2 c d c 2 2 c .
        . . . . d 3 3 3 3 3 3 3 4 d d d d d d d d d d d d d b d d d d 5 c c c c c c c c c b b b c c c c c c c c c c c c c c c c . c . .
        . . . . d 4 3 3 3 3 3 3 4 d d d d d d d d d d d d d d b d d d d d e e c c c b b b b b b b b b c c c c c c c c c c c c . c . c .
        . . . . d 4 3 3 3 3 3 3 4 d d d d d d d d d d d d d d d b d d d d e e d d d 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9
        . . . . d 4 3 3 3 3 3 3 4 d d d d d d d d d d d d d d d d 6 b 5 b 3 b 7 b d 8 8 8 8 8 8 8 8 8 8 d d d d d d d d d d d d 8 8 8 8
        . . . . d 4 3 3 3 3 3 3 4 d d d d d d d d d d d d d d d 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 d d 1 d d a b a d 7 d 7 d d 8 8 8
        . . . . d 4 4 3 3 3 3 4 4 d d d d d d d d d d d d d d d 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 d 1 1 1 d d d d d 7 d 7 d d 8 8 8
        . . . . d 4 4 3 3 3 3 4 4 d d d d d d d d d d d d d d d d 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 d 1 d d d d d d d d d d 8 8 8 8
        . . . . . d 4 4 3 3 4 4 d d d d d d d d d d d d d d d d d d d d 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9
        . . . . . d 4 4 4 4 4 4 4 d d d d d d d d d d d d d d d d d d d d b 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9
        . . . . . . d 3 3 3 3 3 3 3 3 3 3 3 3 3 3 3 d d d d d d d d d d d d c c c c c c c c c c c b b c c . c . c . c . . b a a a a a a
        . . . . . . . d d d d d d d d d d d d d d d d d d d d d d d d d d d c c c c c c c c c c c b b c . c . c . . . . . b a a a a a a
        . . . . . . . . . . . . . . . . . d d . d d d d d . c d d d d d b . c . c . c . c . c . c b b . c . . . . . . . . b a a a a a a
        . . . . . . . . . . . . . . . . . d d . d d d d d . . c d d d d b c . c . c . c . c . c . b b . . 4 3 3 3 4 . . . b a b b b b a
        . . . . . . . . . . . . . . . . . d d . d d d d d . . . d d d d b . . . c . . . . . . . . b b . 4 3 3 3 3 3 4 . . b a a a a a a
        . . . . . . . . . . . . . . . . . d d 3 3 3 3 3 3 3 . . d d d d b . . . . . . . . . . . . b b . 4 3 d d d 3 4 . . b a a a a a a
        . . d . . . d . . . . . . . . . . d d 3 1 3 3 3 3 3 . . d d d d b . . . . . . . . . . . . b b . 4 3 3 3 3 3 4 . . b a a a a a a
        . . d d . d d . . . . . . . . . . d d 1 1 1 1 1 1 1 . . d d d d b . . . . . . . . . . . . b b . 4 3 3 3 3 3 4 . . b a b b b b a
        . d 1 1 1 1 1 d 1 1 . . . . . . . d d . . . . . . . . 3 3 3 3 3 3 3 3 . . . . . . . . . . b b . 4 3 b b b 3 4 . . b a a a a a a
        . 1 1 d 1 1 1 1 1 1 1 d d d d d d d d d d d d d d . 3 3 1 3 3 3 3 3 3 3 . . . . . . . . . b b . 4 3 3 3 3 3 4 . . b a a a a a a
        d 1 1 1 1 1 1 d d 1 1 . . . . d d . . . . . . d d . 1 1 1 1 1 1 1 1 1 1 . . . . . . . . . b b . 4 3 3 3 3 3 4 . . b a a a a a a
        4 3 3 3 3 3 3 3 3 3 4 . . . . b b . . . . . . b b . . . . . . . . . . . . . . . . . . . . b b . . 4 4 4 4 4 . . . b a b b b b a
        . 4 4 4 4 4 4 4 4 4 . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . b a a a a a a
        . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . b a a a a a a
    `
    // Draws HACKER with its top left corner at (x, y); setting the palette is up to the caller.
    export function drawHacker(x: number, y: number): void {
        Ui.surface().drawTransparentImage(HACKER, x, y)
    }

    const S_WHITE = 1, S_YELLOW = 2, S_TEAL = 3, S_TEAL_DARK = 4,
        S_BLUE = 6, S_GRAY = 11, S_BLACK = 13, S_INK = 15
    const HX = 48, HY = 14                         // figure on the card (64 x 40, y 14 to 53, lettering from y 56)

    // Studio card (st = ms since the card started), always with the fixed studio palette (startStudio).
    // From 0 to 500 ms the figure rises in from below. The monitor is dark until 600 ms, then flashes white
    // (only the screen of the monitor), and from 680 ms the code of the picture is typed again and again
    // (the cursor moves one column every 30 ms, 6 lines of 18 columns, then 360 ms complete). The heart lights of
    // the Calliope mini go dark row by row in steps of 128 ms (four states). Both run until the card ends, so the
    // card never stands still (two pictures 200 to 300 ms apart always differ).
    function drawStudio(st: number): void {
        const s = Ui.surface()
        s.fillRect(0, 12, 160, 96, S_INK)
        drawHacker(HX, HY)
        if (st < 680) s.fillRect(HX + 33, HY + 3, 18, 12, st < 600 ? S_BLACK : S_WHITE)
        else {
            const p = Math.idiv(st - 680, 30) % 120
            if (p < 108) {
                const ln = Math.idiv(p, 18), col = p % 18
                s.fillRect(HX + 33 + col, HY + 4 + 2 * ln, 18 - col, 1, S_INK)
                s.fillRect(HX + 33, HY + 5 + 2 * ln, 18, 10 - 2 * ln, S_INK)
            }
        }
        const b = (st >> 7) & 3
        if (b > 0) s.fillRect(HX + 57, HY + 12, 3, b ^ (b >> 1), S_BLUE)
        const hide = Anim.lerp(40, 0, Anim.easeOut(Anim.prog(st, 0, 500)))
        if (hide > 0) s.fillRect(HX, HY, 64, hide, S_INK)
        // CALLIOPE flies in from above, HACKER from below, one letter after the other (65 ms apart)
        for (let i = 0; i < letters1.length; i++) {
            const t0 = 300 + i * 65
            if (st < t0) break
            const y = Anim.lerp(-16, 56, Anim.easeOut(Anim.prog(st, t0, t0 + 380)))
            Ui.big(letters1[i], studioX1 + letterX1[i], y, 2, S_WHITE, S_TEAL_DARK)
        }
        for (let i = 0; i < letters2.length; i++) {
            const t0 = 650 + i * 65
            if (st < t0) break
            const y = Anim.lerp(124, 72, Anim.easeOut(Anim.prog(st, t0, t0 + 380)))
            Ui.big(letters2[i], studioX2 + letterX2[i], y, 2, S_WHITE, S_TEAL_DARK)
        }
        // two sparkling lines sweep once over the lettering
        glint(st, 1600, 600, 24, 136, 53)
        glint(st, 1900, 600, 136, 24, 69)
        // line and PRESENTS (a word of 11 letters is complete after 1.4 s, before A or B may leave the card at 1.5 s)
        if (st >= 900) {
            const w = Anim.lerp(0, 60, Anim.easeOut(Anim.prog(st, 900, 1200)))
            s.fillRect(80 - (w >> 1), 88, w, 1, S_TEAL)
        }
        if (st >= 1000) printTyped(0, "PRESENTS", introMs + 1000, 92, S_YELLOW)
        // a circle closes over the picture
        if (st >= Core.STUDIO_MS - 700)
            Anim.iris(80, 60, Anim.lerp(110, 0,
                Anim.easeIn(Anim.prog(st, Core.STUDIO_MS - 700, Core.STUDIO_MS))), S_INK)
    }

    function glint(st: number, at: number, dur: number, x0: number, x1: number, y: number): void {
        if (st < at || st >= at + dur) return
        const x = Anim.lerp(x0, x1, Anim.easeInOut(Anim.prog(st, at, at + dur)))
        Ui.surface().drawLine(x, y, x + 5, y + 18, S_WHITE)
        Ui.surface().drawLine(x + 1, y, x + 6, y + 18, S_YELLOW)
        Ui.surface().drawLine(x - 2, y - 1, x + 2, y - 1, S_WHITE)
        Ui.surface().drawLine(x, y - 3, x, y + 1, S_WHITE)
    }

    // ================================================================================== Title lettering

    // Ready-made title lettering for drawTitle: GameConfig.TITLE in the big font, one word per line (at most 2 lines;
    // a "|" in the title sets the line break by hand), centered between x0 and x1 (default: the whole width 0 to 160).
    // Scale 2 if a line fits into x1 - x0 - 4 pixels, otherwise scale 1. It falls in from above in 600 ms with a small
    // bounce, then a glint sweeps over it once. y0 = top of line 1 (for example 12; at scale 2, line 2 starts at
    // y0 + 17). Returns the y below the lettering.
    let letterLines: string[] = null
    export function drawLettering(tt: number, y0: number, color: number, shadow: number,
        glintColor: number, x0: number = 0, x1: number = 160): number {
        if (!letterLines) {
            letterLines = []
            const words = GameConfig.TITLE.split(GameConfig.TITLE.indexOf("|") >= 0 ? "|" : " ")
            if (words.length <= 2) for (const w of words) letterLines.push(w)
            else {
                const half = Math.idiv(words.length + 1, 2)
                let a = "", b = ""
                for (let k = 0; k < words.length; k++) {
                    if (k < half) a += (a.length ? " " : "") + words[k]
                    else b += (b.length ? " " : "") + words[k]
                }
                letterLines.push(a); letterLines.push(b)
            }
        }
        let off = 0
        if (tt < 600)
            off = Anim.lerp(-34, 0, Anim.easeOut(Anim.prog(tt, 0, 600)))
        else if (tt < 760) off = -Math.idiv(Anim.tri(tt - 600, 160) * 2, 1000)
        let y = y0, gap = 0
        for (const s of letterLines) {
            const sc = Ui.bigWidth(s, 2) <= x1 - x0 - 4 ? 2 : 1
            y += gap                                   // two lines: at least 2 px between the shadow and the next line
            Ui.big(s, (x0 + x1 - Ui.bigWidth(s, sc)) >> 1, y + off, sc, color, shadow)
            y += sc * 8
            gap = 3 - sc                               // the shadow ends at 7 * sc + 1: so 2 px always stay free
        }
        if (tt >= 800 && tt < 1300) {
            const gx = Anim.lerp(x0 + Math.idiv(30 * (x1 - x0), 160), x1 - Math.idiv(34 * (x1 - x0), 160),
                Anim.easeInOut(Anim.prog(tt, 800, 1300)))
            Ui.surface().drawLine(gx, y0 - 1, gx + 6, y - 1, glintColor)
            Ui.surface().drawLine(gx + 1, y0 - 1, gx + 7, y - 1, GameConfig.UI_TEXT)
        }
        return y
    }

    // ================================================================================== Title menu
    // The line under the title is kept in tlBest, tlIni and tlLine (tl = title line).

    let titleSel = 0
    let titleMs = 0
    let lastTitleT = 0
    let titleCacheDirty = true
    let tlBest = -1, tlIni = "", tlLine = ""
    let menuMeasured = false, menuX1 = 14
    // Two columns (6 to 8 entries), each entry up to 11 characters in font8 (66 px). The patch behind an entry
    // goes from x-2 to x+6*len; the arrow ">" of the chosen entry is 5 px wide from x-8 (x-7 when it moves 1 px),
    // its shadow 1 px further right. Left column at x 10: arrow 2 to 6, patch 8 to 76. Right column at x 90:
    // arrow 82 to 86 or 83 to 87, that is 5 or 6 px away from a left patch with 11 characters (measured in the
    // simulator), patch 88 to 156 (inside 159). The whole block goes from 2 to 156 and is centered.
    const MENU_X_LEFT = 10, MENU_X_RIGHT = 90

    function twoColumns(): boolean { return g.menu.length > 5 }

    // Returns the number of the chosen entry, or -1.
    function titleUpdate(i: Input.State): number {
        const n = g.menu.length
        if (n == 0) return -1
        let sel = titleSel
        if (!twoColumns()) {
            if (pressed(i, Input.U)) sel = (sel + n - 1) % n
            if (pressed(i, Input.D)) sel = (sel + 1) % n
        } else {
            let col = sel >> 2, row = sel & 3
            const rows = col == 0 ? Math.min(4, n) : n - 4
            if (pressed(i, Input.U)) row = (row + rows - 1) % rows
            if (pressed(i, Input.D)) row = (row + 1) % rows
            if (pressed(i, Input.L) || pressed(i, Input.R)) {
                col = 1 - col
                const r2 = col == 0 ? Math.min(4, n) : n - 4
                if (row >= r2) row = r2 - 1
            }
            sel = col * 4 + row
        }
        if (sel != titleSel) { titleSel = sel; titleMs = 0; Audio.play(Audio.MENU_MOVE) }
        if (pressed(i, Input.A)) { Audio.play(Audio.MENU_OK); return titleSel }
        return -1
    }

    function refreshTitleCache(): void {
        if (g.titleLine) {
            if (!titleCacheDirty) return
            titleCacheDirty = false
            tlLine = g.titleLine()
            return
        }
        const ini = Save.table.length > 0 ? Save.table[0].initials : ""
        if (!titleCacheDirty && tlBest == Save.bestScore && tlIni == ini) return
        titleCacheDirty = false
        tlBest = Save.bestScore
        tlIni = ini
        tlLine = Save.bestScore > 0
            ? gameI18n.text("BEST") + " " + Save.bestScore + (ini.length > 0 ? " " + ini : "") : ""
    }

    function titleRender(): void {
        refreshTitleCache()
        const now = game.runtime()
        titleMs += Math.max(0, Math.min(50, now - lastTitleT))
        lastTitleT = now
        if (tlLine.length > 0)
            Ui.shadowSmart(tlLine, Ui.centerX(tlLine), 45, GameConfig.UI_TEXT)
        if (!menuMeasured) {
            // one column: the widest entry is centered, all entries start at its left edge
            menuMeasured = true
            let w = 0
            for (const it of g.menu) w = Math.max(w, gameI18n.text(it.key).length)
            menuX1 = (160 - w * Core.CHAR_W) >> 1
        }
        const nudge = Math.idiv(titleMs, 300) % 2       // the arrow moves 1 px every 300 ms
        const two = twoColumns()
        for (let k = 0; k < g.menu.length; k++) {
            const x = two ? (k < 4 ? MENU_X_LEFT : MENU_X_RIGHT) : menuX1
            const y = 56 + (two ? (k & 3) : k) * 12
            const s = gameI18n.text(g.menu[k].key)
            // each entry on a small dark patch (easy to read over the moving picture); the chosen one in accent color
            const sel = k == titleSel
            Ui.surface().fillRect(x - 2, y - 2, s.length * Core.CHAR_W + 3, 11,
                sel ? GameConfig.UI_ACCENT : GameConfig.UI_INK)
            if (sel) Ui.shadowText(">", x - 8 + nudge, y, GameConfig.UI_ACCENT)
            Ui.surface().print(s, x, y,
                sel ? GameConfig.UI_ACCENT_TEXT : GameConfig.UI_TEXT, image.font8)
        }
    }

    // ================================================================================== Pause

    const PAUSE_NONE = 0, PAUSE_RESUME = 1, PAUSE_RESTART = 2, PAUSE_QUIT = 4
    const PAUSE_ROWS = 4, PAUSE_VOLUME_ROW = 2
    const PAUSE_KEYS_PLAY = ["PA_RESUME", "PA_RESTART", "PA_VOLUME", "PA_QUIT"]
    const PAUSE_KEYS_TUTORIAL = ["PA_RESUME", "PA_TUT_QUIT", "PA_VOLUME", "PA_QUIT"]
    let pauseSel = 0
    let pauseInTutorial = false

    function pauseEnter(inTutorial: boolean): void {
        pauseSel = 0
        pauseInTutorial = inTutorial
    }

    function setVolume(l: number): void {
        if (l < 0 || l >= Audio.levels() || l == Audio.level()) return
        Audio.setLevel(l)
        Audio.play(Audio.MENU_MOVE)        // plays a sound at the new volume
    }

    function pauseUpdate(i: Input.State): number {
        if (pressed(i, Input.U)) {
            pauseSel = (pauseSel + PAUSE_ROWS - 1) % PAUSE_ROWS; Audio.play(Audio.MENU_MOVE)
        }
        if (pressed(i, Input.D)) {
            pauseSel = (pauseSel + 1) % PAUSE_ROWS; Audio.play(Audio.MENU_MOVE)
        }
        if (pauseSel == PAUSE_VOLUME_ROW) {
            if (pressed(i, Input.L)) setVolume(Audio.level() - 1)
            if (pressed(i, Input.R)) setVolume(Audio.level() + 1)
        }
        if (pressed(i, Input.B) || pressed(i, Input.MENU)) {
            Audio.play(Audio.MENU_BACK); return PAUSE_RESUME
        }
        if (pressed(i, Input.A)) {
            if (pauseSel == PAUSE_VOLUME_ROW) {
                // A goes through 0 to 4 and starts again
                Audio.setLevel((Audio.level() + 1) % Audio.levels())
                Audio.play(Audio.MENU_MOVE)
                return PAUSE_NONE
            }
            Audio.play(Audio.MENU_OK)
            if (pauseSel == 0) return PAUSE_RESUME
            if (pauseSel == 1) return pauseInTutorial ? PAUSE_QUIT : PAUSE_RESTART
            return PAUSE_QUIT
        }
        return PAUSE_NONE
    }

    function pauseRender(): void {
        Ui.box(16, 18, 144, 104)
        Ui.printCenter(gameI18n.text("PA_TITLE"), 24, GameConfig.UI_ACCENT)
        const keys = pauseInTutorial ? PAUSE_KEYS_TUTORIAL : PAUSE_KEYS_PLAY
        for (let k = 0; k < PAUSE_ROWS; k++) {
            const y = 36 + k * 11
            const sel = k == pauseSel
            if (sel) Ui.surface().print(">", 22, y, GameConfig.UI_ACCENT, image.font8)
            Ui.surface().print(gameI18n.text(keys[k]), 30, y,
                sel ? GameConfig.UI_ACCENT : GameConfig.UI_TEXT, image.font8)
        }
        // volume: 4 bars of 4 x 6 px (text color = on, frame color = off), level 0 = all off
        const vy = 36 + PAUSE_VOLUME_ROW * 11
        for (let b = 0; b < Audio.levels() - 1; b++)
            Ui.surface().fillRect(112 + b * 6, vy, 4, 6,
                b < Audio.level() ? GameConfig.UI_TEXT : GameConfig.UI_FRAME)
        if (pauseSel == PAUSE_VOLUME_ROW) {
            Ui.surface().print("<", 104, vy - 1, GameConfig.UI_ACCENT, image.font5)
            Ui.surface().print(">", 136, vy - 1, GameConfig.UI_ACCENT, image.font5)
        }
        const pk = gameI18n.text("PA_KEYS")
        Ui.printSmart(pk, Ui.centerX(pk), 93, GameConfig.UI_DIM)
    }

    // ================================================================================== Initials

    // Up and down change the letter (after Z comes A again; while held, it repeats after 400 ms every 150 ms).
    // A confirms and moves on, B goes back one letter. After the third A the initials are returned. They start with the
    // initials entered last on this device (Save.lastInitials), otherwise "AAA": the same player just presses A A A.
    let font2: image.Font = null
    const letters = [0, 0, 0]
    const letterStr = ["A", "A", "A"]
    let iniPos = 0
    let holdDir = 0, holdNext = 0
    let iniBlinkT = 0
    let iniInfo = ""

    function doubleFont(): image.Font {
        if (!font2) font2 = image.scaledFont(image.font8, 2)
        return font2
    }

    function initialsEnter(rank: number, score: number): void {
        const last = Save.lastInitials
        for (let k = 0; k < 3; k++) {
            const c = last.length == 3 ? last.charCodeAt(k) - 65 : 0
            letters[k] = c >= 0 && c < 26 ? c : 0
            letterStr[k] = String.fromCharCode(65 + letters[k])
        }
        iniPos = 0
        holdDir = 0
        iniBlinkT = game.runtime()
        iniInfo = "#" + (rank + 1) + "  " + score
    }

    function stepLetter(dir: number): void {
        letters[iniPos] = (letters[iniPos] + 26 + dir) % 26
        letterStr[iniPos] = String.fromCharCode(65 + letters[iniPos])
        iniBlinkT = game.runtime()
        Audio.play(Audio.MENU_MOVE)
    }

    function initialsUpdate(i: Input.State): string {
        const now = game.runtime()
        let dir = 0
        if (pressed(i, Input.U)) {
            dir = 1; holdDir = 1; holdNext = now + Core.INITIALS_REPEAT_DELAY_MS
        } else if (pressed(i, Input.D)) {
            dir = -1; holdDir = -1; holdNext = now + Core.INITIALS_REPEAT_DELAY_MS
        } else if (holdDir != 0 && (i.held & (holdDir > 0 ? Input.U : Input.D))) {
            if (now >= holdNext) {
                dir = holdDir; holdNext = now + Core.INITIALS_REPEAT_MS
            }
        } else holdDir = 0
        if (dir != 0) stepLetter(dir)
        if (pressed(i, Input.A)) {
            Audio.play(Audio.MENU_OK)
            holdDir = 0
            if (iniPos >= 2) return letterStr[0] + letterStr[1] + letterStr[2]
            iniPos++
            iniBlinkT = now
        } else if (pressed(i, Input.B) && iniPos > 0) {
            iniPos--
            holdDir = 0
            iniBlinkT = now
            Audio.play(Audio.MENU_BACK)
        }
        return null
    }

    function initialsRender(): void {
        Ui.box(12, 28, 148, 96)
        Ui.printCenter(gameI18n.text("INI_TITLE"), 34, GameConfig.UI_TEXT)
        const f = doubleFont()
        const t = game.runtime() - iniBlinkT
        for (let k = 0; k < 3; k++) {
            const x = 56 + k * 16
            const active = k == iniPos
            Ui.surface().drawRect(x, 50, 16, 18, active ? GameConfig.UI_ACCENT : GameConfig.UI_FRAME)
            const c = active ? GameConfig.UI_TEXT
                : (k < iniPos ? GameConfig.UI_ACCENT : GameConfig.UI_DIM)
            Ui.surface().print(letterStr[k], x + 2, 51, c, f)
            if (active && Math.idiv(t, 400) % 2 == 0) {
                Ui.surface().fillRect(x + 7, 46, 2, 1, GameConfig.UI_ACCENT)
                Ui.surface().fillRect(x + 6, 47, 4, 1, GameConfig.UI_ACCENT)
                Ui.surface().fillRect(x + 6, 69, 4, 1, GameConfig.UI_ACCENT)
                Ui.surface().fillRect(x + 7, 70, 2, 1, GameConfig.UI_ACCENT)
            }
        }
        Ui.printCenter(iniInfo, 74, GameConfig.UI_ACCENT, true)
        Ui.printCenter(gameI18n.text("INI_KEYS"), 84, GameConfig.UI_DIM, true)
    }

    // ================================================================================== Game over
    // Names starting with go belong to the game over screen.

    let goOutcome: Save.Outcome = null
    let goLines: string[] = []
    let goScore = "", goBest = "", goRank = ""
    let goNew = false

    function buildGameOver(): void {
        goOutcome = outcome
        goLines = g.gameOverLines && outcome ? g.gameOverLines(outcome) : []
        goScore = outcome ? "" + outcome.score : "0"
        const hb = goBestBefore
        goBest = hb < -1 ? (Save.bestScore > 0 ? "" + Save.bestScore : "-")
            : hb < 0 ? "" : "" + hb
        goNew = outcome
            && (hb < -1 ? outcome.newBest : hb >= 0 && outcome.score > hb)
        goRank = outcome && outcome.rank >= 0 ? "" + (outcome.rank + 1) : ""
    }

    function gameOverRender(blink: boolean): void {
        if (outcome != goOutcome || goScore.length == 0) buildGameOver()
        Ui.box(4, 18, 156, 108)
        Ui.printCenter(gameI18n.text("GO_TITLE"), 24, GameConfig.UI_ACCENT)
        let y = 40
        for (let k = 0; k + 1 < goLines.length && k < 4; k += 2) {
            Ui.line(goLines[k], goLines[k + 1], y, 12, 148)
            y += 12
        }
        Ui.line(gameI18n.text("GO_SCORE"), goScore, y, 12, 148)
        y += 12
        if (goNew) {
            if (blink) Ui.printCenter(gameI18n.text("NEW_BEST"), y, GameConfig.UI_ACCENT)
            y += 12
        } else if (goBest.length > 0) {
            Ui.line(gameI18n.text("GO_BEST"), goBest, y, 12, 148)
            y += 12
        }
        if (goRank.length > 0) Ui.line(gameI18n.text("GO_RANK"), goRank, y, 12, 148)
        const keys = gameI18n.text("GO_KEYS")
        // font5 (5 px high) at y 99; if the text needs font8 (8 px), one line higher so it does not touch the frame
        Ui.printSmart(keys, Ui.centerX(keys),
            Ui.isAscii(keys) ? 99 : 97, GameConfig.UI_TEXT)
    }

    // ================================================================================== High scores
    // Names starting with sc belong to the high score screen.

    const scRank: string[] = []
    const scScore: string[] = []
    const scExtra: string[] = []
    const scIni: string[] = []
    let scRuns = -1, scEmpty = ""

    // Builds the lines again only when the number of runs or the initials of an entry change, so there are no new
    // strings in every frame.
    function refreshScores(): void {
        let same = scRuns == Save.runs && scRank.length == Save.table.length
        for (let k = 0; same && k < Save.table.length; k++)
            if (scIni[k] != Save.table[k].initials) same = false
        if (same) return
        scRuns = Save.runs
        while (scRank.length > 0) { scRank.pop(); scScore.pop(); scExtra.pop(); scIni.pop() }
        for (let k = 0; k < Save.table.length; k++) {
            const e = Save.table[k]
            scIni.push(e.initials)
            scRank.push((k + 1) + " " + e.initials)
            scScore.push("" + e.score)
            scExtra.push(g.scoreExtra ? g.scoreExtra(e.extra) : "")
        }
        scEmpty = gameI18n.format("SC_EMPTY", GameConfig.TOP_MIN_SCORE)
    }

    function scoresRender(): void {
        refreshScores()
        Ui.box(0, 0, 160, 120)
        Ui.printCenter(gameI18n.text("SC_TITLE"), 6, GameConfig.UI_ACCENT)
        if (scRank.length == 0) Ui.printCenter(scEmpty, 44, GameConfig.UI_DIM)
        for (let k = 0; k < scRank.length; k++) {
            const y = 22 + k * 14
            const c = k == 0 ? GameConfig.UI_ACCENT : GameConfig.UI_TEXT
            Ui.surface().print(scRank[k], 14, y, c, image.font8)
            Ui.surface().print(scScore[k], 104 - scScore[k].length * Core.CHAR_W,
                y, c, image.font8)
            if (scExtra[k].length > 0)
                Ui.surface().print(scExtra[k], 148 - scExtra[k].length * Core.CHAR_W,
                    y, GameConfig.UI_DIM, image.font8)
        }
        Ui.printCenter(gameI18n.text("BACK"), 108, GameConfig.UI_DIM, true)
    }
}
