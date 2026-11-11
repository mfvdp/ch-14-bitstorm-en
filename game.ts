// One run of the game, built on top of the rules (rules.ts). Here are the phases and their times, the fixed step
// of 10 ms, and what the events of the rules turn into: sounds (Sound), banners and popups (Ui), sparks, the beam, the
// short stop (hit-stop), shaking, the EMP rings and the hints the first time something new shows up (hint bit and 1.5 s
// of slow motion). It also draws the field, the firewall, the packets and the console with Art, builds the worlds of
// the tutorial and draws the console behind the title.
//
// main.ts uses start, update, render, view, result, stop and diagObjects. update returns Event.Finished once the phase
// is Finished (after the core break or the ending card); main.ts then calls Flow.gameOver with result().
//
// Rules of this file: every clock is a sum of 10 ms steps (never frames). The keys pressed in a frame go into the first
// step (pending). A sends a beam only in the phases Wave and Firewall and not during a hit-stop; at other times, and
// during the jam, A is lost, not kept for later. Direction keys and B always reach the rules (bits can be flipped
// during the jam, the hit-stop, the core break and the cards). Normal hits have no hit-stop. During a hit-stop and the
// core break the rules stand still (Rules.step with 0 ms: only the bits change). Shaking moves only the field, never
// the bar at the top or the console. There is no flash over the whole screen. Texts are made only when a value changes.
// The only write to the save game is GameSave.commitSector; fields changed during the run may also be saved when a run
// is stopped early.

namespace Game {
    export enum Event { None, Finished }

    // Values for Hud (one object that is used again and again, nothing new in memory). timeMs = clock of the run
    // (stands still in the pause), atFirewall = the run ended at a firewall, sectorScore = points in this sector.
    export class View {
        phase: number; sector: number; wave: number
        endlessWave: number; score: number; combo: number; tier: number
        windowPct: number; pattern: number; nibble: number
        eightBit: boolean; core: number; stones: number; stonesAlive: number
        overclockMs: number; autobitMs: number; jam: boolean; extra: number; mode: number
        timeMs: number; atFirewall: boolean; sectorScore: number
        constructor() {
            this.phase = 0; this.sector = 1; this.wave = 1
            this.endlessWave = 0; this.score = 0; this.combo = 0; this.tier = 0
            this.windowPct = 0; this.pattern = 0; this.nibble = 0
            this.eightBit = false; this.core = 3; this.stones = 0; this.stonesAlive = 0
            this.overclockMs = 0; this.autobitMs = 0; this.jam = false; this.extra = 1; this.mode = 0
            this.timeMs = 0; this.atFirewall = false; this.sectorScore = 0
        }
    }

    // Tutorial hooks: GameTutorial sets them, and they are called on events of a tutorial run. onHit gets the flips
    // since the step was built (again); flips made during the "Nice!" pause do not count.
    export let onHit: (i: number, flips: number) => void = undefined
    export let onMiss: () => void = undefined
    export let onLeak: () => void = undefined
    export let onBitChange: (pattern: number) => void = undefined

    const STEP = Core.STEP_MS
    const DIRS = Input.L | Input.R | Input.U | Input.D
    const TIERS = ["x1", "x2", "x3", "x4", "x5"]
    const HINTS = ["HINT_HEX", "HINT_MIRROR", "HINT_DOUBLE", "HINT_XOR", "HINT_8BIT", "HINT_SPLIT",
        "HINT_EMP", "HINT_OVER", "HINT_AUTO", "HINT_BOSS", "HINT_JAM", "HINT_LEAK"]
    // 16 directions: cos x 100 as numbers from -100 to 100 (sin = cos of index + 12, mod 16)
    const COS16 = hex`645c472600dab9a49ca4b9da0026475c`
    // tutorial step 6: values and lanes of the six packets
    const TUT_VAL = hex`090b0307050d`
    const TUT_LANE = hex`020401030500`
    const TUT_POP_Y = 24                   // tutorial: popups stay below the text strip (y 0 to 22)
    // "PERFECT!" above the banner "CLEAN!" (y 44 to 60), which would cover y 50
    const PERFECT_Y = 34
    const FADE_MS = Core.BANNER_MS + 100   // a banner we started may still be seen this long

    const v = new View()
    let mode = GameMode.Title
    let running = false
    let sector = 1, wave = 1, endlessWave = 0, extra = 1, sectorStart = 0, atFirewall = false
    // alarmBox: core break, a box with the Calliope Hacker over the field
    let phase = Phase.Countdown, phaseMs = 0, alarmBox = false
    let acc = 0, pending = 0, anyInput = false, stepN = 0, runMs = 0
    // effects (all in ms, counted in steps of 10 ms)
    let hitStop = 0, hintSlow = 0, beamMs = 0, beamX = 0
    let beamY = 0, flashMs = 0, empMs = 0, leakMs = 0, leakX = 0
    // popS = text of the last points popup; stonePopX = right edge of the stone hit in this step (-1 = none); hitX,
    // hitY = place of the popup of a packet hit in this step
    let popS = "", stonePopX = -1, hitX = -1, hitY = 0
    let shakeMs = 0, shakeFullMs = 1, shakeAmp = 0,
        popMs = 0, fadeMs = 0, perfectMs = 0, wallY = 0
    let tutLeft = 0, tutMs = 0, tutFlipBase = 0
    // Sparks (here p = particle, not packet): position in 1/1000 pixel, speed in 1/1000 pixel per step, life in ms,
    // color, front = drawn over the console.
    const pX: number[] = [], pY: number[] = [], pVX: number[] = []
    const pVY: number[] = [], pLife: number[] = [], pCol: number[] = []
    const pFront: boolean[] = []
    // popup texts "+20" and "+25 BIT": made once per value, 24 of them; when the list is full, the oldest is replaced
    const popKey: number[] = [], popStr: string[] = []
    let popNext = 0

    function setPhase(p: number): void {
        phase = p; phaseMs = 0
        if (Config.LOG_EVENTS) console.log("S" + stepN + " P" + p)
    }

    function laneX(l: number): number { return Config.PACKET_X0 + Config.LANE_W * l }
    function inTutorial(): boolean { return mode == GameMode.Tutorial }
    function shift(): number { return inTutorial() ? Config.TUT_SHIFT : 0 }

    // Campaign: sector 1 to 5; Endless: sector = 0; Tutorial; Title: only the console behind the title (no
    // run, no update)
    export function start(m: GameMode, s: number, seed: number): void {
        mode = m; acc = 0; pending = 0; anyInput = false
        stepN = 0; runMs = 0; atFirewall = false; alarmBox = false
        sector = Math.max(1, Math.min(Config.SECTORS, s)); wave = 1; endlessWave = 0; sectorStart = 0
        clearFx()
        Rules.startRun(m, m == GameMode.Endless ? 0 : sector, seed)
        Rules.clearEvents()
        running = m != GameMode.Title
        if (m == GameMode.Tutorial) {
            Rules.setGeometry(Config.TUT_LEAK_Y, Config.TUT_WARN_Y)
            Rules.setVisibleY(Config.TUT_VISIBLE_Y) // hidden under the text strip = no target
            Rules.setScripted(true)
            Art.applySector(1)
            setPhase(Phase.Wave)
            return
        }
        // the palette of the run is set here: Flow calls look(Play) before playStart
        if (m == GameMode.Endless) {
            sector = 0; endlessWave = 1; extra = Config.EXTRA_ENDLESS_BASE + 1
            Art.applySector(Config.SECTORS)
        } else if (m == GameMode.Campaign) {
            extra = sector
            if (Config.DEBUG_WAVE > 0) wave = Math.min(Config.WAVES_PER_SECTOR, Config.DEBUG_WAVE)
            Art.applySector(sector)
            GameSave.setTitlePalette(sector)
        }
        if (running) countdown()
    }

    function clearFx(): void {
        hitStop = 0; hintSlow = 0; beamMs = 0; flashMs = 0
        empMs = 0; leakMs = 0; shakeMs = 0; popMs = 0; fadeMs = 0
        perfectMs = 0; tutLeft = 0; tutFlipBase = 0
        for (let k = 0; k < Config.MAX_PARTICLES; k++) {
            pX[k] = 0; pY[k] = 0; pVX[k] = 0; pVY[k] = 0; pLife[k] = 0; pCol[k] = 0; pFront[k] = false
        }
    }

    function countdown(): void {
        setPhase(Phase.Countdown)
        sectorStart = Rules.score()
        Ui.banner(mode == GameMode.Endless ? "ENDLESS_IN" : formatKey("#S", "SECTOR_N", sector),
            Ui.BANNER_PRIORITY)
        Audio.play(Sound.COUNTDOWN)
    }

    // Banner text with a number (SECTOR_N, WAVE_CLEAN) as an entry of its own in the catalog, under the key id. The
    // template looks up the text of a banner by its key while it draws, so the finished text needs a key of its own.
    function formatKey(id: string, key: string, arg: number): string {
        const row = GameTexts.catalog[key], a = "" + arg
        let out = "", from = 0
        while (true) {
            const p = row.indexOf("{0}", from)
            if (p < 0) break
            out += row.substr(from, p - from) + a
            from = p + 3
        }
        GameTexts.catalog[id] = out + row.substr(from, row.length - from)
        return id
    }

    export function stop(): void {
        running = false; Rules.clearField(); Rules.setScripted(false); clearFx()
    }

    // fixed step of 10 ms: the keys pressed in this frame go into the first step; if no step runs, they wait
    export function update(dt: number, i: Input.State): Event {
        if (!running) return Event.None
        if (i.pressed) anyInput = true
        pending |= i.pressed
        acc += dt
        let n = 0
        while (acc >= STEP && n < Core.MAX_STEPS_PER_FRAME) {
            stepOnce(); acc -= STEP; n++
        }
        if (acc >= STEP) acc = 0                                           // the rest is dropped (dt is limited)
        return phase == Phase.Finished ? Event.Finished : Event.None
    }

    function stepOnce(): void {
        const raw = pending
        pending = 0
        stepN++; runMs += STEP; phaseMs += STEP
        tickFx()
        if (phase == Phase.Finished) return
        const inPlay = phase == Phase.Wave || phase == Phase.Firewall
        // During a hit-stop and the core break the rules stand still (0 ms: no clocks, no sinking, no new packets);
        // only the bits react. Otherwise the speed in percent: 0 while the firewall glides in; 30 % in the slow motion
        // of a hint, 50 % with overclock (both together: 15 %). The hint clock runs with its banner (1500 ms) and
        // stands only during a hit-stop, so it never reaches into the next wave.
        const still = hitStop > 0 || phase == Phase.CoreBreak
        let speedPct = 100
        if (still || phase == Phase.FirewallIntro) speedPct = 0
        else {
            if (hintSlow > 0) speedPct = Config.HINT_SLOW_PCT
            if (Rules.overclockMs() > 0) speedPct = Math.idiv(speedPct * Config.OVERCLOCK_PCT, 100)
        }
        if (!still && hintSlow > 0) {
            hintSlow -= STEP
            if (Config.LOG_EVENTS && hintSlow <= 0) console.log("S" + stepN + " H-")
        }
        const aAllowed = inPlay && hitStop == 0
        if (hitStop > 0) hitStop -= STEP
        if (Rules.firewallActive()) wallY = Rules.firewallY()
        Rules.step(still ? 0 : STEP, aAllowed ? raw : raw & ~Input.A, speedPct)
        readEvents(raw)
        if (tutLeft > 0) tutorialWave()
        switch (phase) {
            case Phase.Countdown:
                if (phaseMs >= Config.COUNTDOWN_MS) {
                    if (mode == GameMode.Campaign && Config.DEBUG_WAVE >= 7) firewallIntro()
                    else startWave()
                }
                break
            case Phase.WaveClear:
                if (phaseMs >= Config.WAVE_CLEAR_MS) {
                    if (mode == GameMode.Endless) {
                        if ((endlessWave % Config.ENDLESS_FIREWALL_EVERY) == 0) firewallIntro()
                        else { endlessWave++; extra = Config.EXTRA_ENDLESS_BASE + endlessWave; startWave() }
                    } else if (wave >= Config.WAVES_PER_SECTOR) firewallIntro()
                    else { wave++; startWave() }
                }
                break
            case Phase.FirewallIntro:
                if (phaseMs >= Config.FIREWALL_INTRO_MS) {
                    setPhase(Phase.Firewall)
                    // first firewall: the hint banner comes together with the slow motion of the wall
                    hint(Config.HB_FIREWALL)
                }
                break
            case Phase.FirewallDown:
                if (phaseMs >= Config.FIREWALL_DOWN_MS) {
                    if (mode == GameMode.Endless) {
                        endlessWave++; extra = Config.EXTRA_ENDLESS_BASE + endlessWave; countdown()
                    } else if (sector >= Config.SECTORS) {
                        GameSave.commitSector(sector)                         // one write per sector
                        extra = Config.EXTRA_CAMPAIGN_DONE
                        Ui.clear()   // no banner on the card
                        setPhase(Phase.Ending)
                        Art.applyCard(sector)   // colors of the figure in the card
                        Audio.play(Sound.ENDING)
                    } else {
                        GameSave.commitSector(sector)
                        Ui.clear()   // no banner on the card
                        setPhase(Phase.SectorClear)
                        Art.applyCard(sector + 1)   // next sector's palette in the card,
                                                    // with the colors of the figure
                        Audio.play(Sound.SECTOR_CLEAR)
                    }
                }
                break
            case Phase.SectorClear:
                if (phaseMs >= Config.SECTOR_CLEAR_MS
                    || (phaseMs >= Config.CARD_SKIP_MS && (raw & Input.A))) {
                    sector++; wave = 1; extra = sector
                    Art.applySector(sector)   // once per sector, also after a pause on the card
                    countdown()
                }
                break
            case Phase.Ending:
                if (phaseMs >= Config.ENDING_MS
                    || (phaseMs >= Config.ENDING_SKIP_MS && (raw & (Input.A | Input.B)))) {
                    setPhase(Phase.Finished)
                }
                break
            case Phase.CoreBreak:
                // box over the field: now the palette may change
                if (!alarmBox && phaseMs >= Config.BREAK_FIG_MS) {
                    alarmBox = true
                    Art.applyCard(sector > 0 ? sector : Config.SECTORS)
                }
                if (phaseMs >= Config.CORE_BREAK_MS) setPhase(Phase.Finished)
                break
        }
    }

    function startWave(): void {
        if (mode == GameMode.Endless) Rules.startEndlessWave(endlessWave)
        else {
            Rules.startWave(sector, wave)
            if (wave > GameSave.sectorBestWave(sector)) GameSave.setSectorBestWave(sector, wave)
        }
        setPhase(Phase.Wave)
    }

    // the firewall glides in from y -14 while the wall of the rules waits at y 10 (speed 0); the hint (HINT_BOSS)
    // follows in the phase Firewall
    function firewallIntro(): void {
        setPhase(Phase.FirewallIntro)
        if (mode == GameMode.Campaign) GameSave.setSectorBestWave(sector, Config.SEL_WAVE_FIREWALL)
        Rules.startFirewall(mode == GameMode.Endless
            ? Math.idiv(endlessWave, Config.ENDLESS_FIREWALL_EVERY) : sector, 1)
        wallY = Rules.firewallY()
        if (Ui.banner("BOSS_IN", Ui.BANNER_PRIORITY)) fadeMs = FADE_MS
        Audio.play(Sound.FIREWALL_IN)
    }

    function glideY(): number {
        return Anim.lerp(Config.FIREWALL_INTRO_Y, Config.FIREWALL_Y0,
            Anim.easeOut(Anim.prog(phaseMs, 0, Config.FIREWALL_INTRO_MS)))
    }

    // First time something new shows up: once per bit in the save, banner and 1.5 s of slow motion; never in the
    // tutorial. A banner of ours that is fading out (WAVE_CLEAN, or BOSS_IN at its end) must not come back
    // after the hint.
    function hint(bit: number): void {
        if (inTutorial() || GameSave.hintSeen(bit)) return
        GameSave.markHint(bit)
        if (fadeMs > 0 && Ui.bannerCount() <= 1) Ui.clear()
        fadeMs = 0
        Ui.banner(HINTS[bit], Ui.BANNER_INTERRUPT)
        if (bit != Config.HB_JAM && bit != Config.HB_LEAK) Audio.play(Sound.HINT) // MISS and LEAK stay audible
        hintSlow = Config.HINT_SLOW_MS
        if (Config.LOG_EVENTS) console.log("S" + stepN + " H" + bit)
    }

    // ---- Effects ----

    function shake(d: number[]): void {
        if (shakeMs > 0 && d[1] < shakeAmp) return
        shakeMs = d[0]; shakeFullMs = d[0]; shakeAmp = d[1]
    }

    function beam(x: number, y: number): void { beamMs = Config.BEAM_MS; beamX = x; beamY = y }

    // Points popup at a packet: x stays inside the field; y so low that the rise of 10 pixels ends at y 12 (tutorial:
    // below the text strip of the template). A popup must never climb into the bar at the top or into the strip.
    function popup(s: string, cx: number, y: number): void {
        const w = s.length * Core.CHAR_W
        Ui.popup(s,
            Math.max(Config.POPUP_X_MIN, Math.min(Config.POPUP_X_MAX - w, cx - (w >> 1))),
            Math.max((inTutorial() ? TUT_POP_Y : Config.POPUP_Y_MIN) + Core.POPUP_RISE, y))
        popMs = Core.POPUP_MS
    }

    function points(pts: number, bit: boolean): string {
        const key = bit ? -pts : pts
        for (let k = 0; k < popKey.length; k++) if (popKey[k] == key) return popStr[k]
        const s = bit ? "+" + pts + " BIT" : "+" + pts
        if (popKey.length < 24) {
            popKey.push(key); popStr.push(s)
        } else {
            popKey[popNext] = key; popStr[popNext] = s
            popNext = (popNext + 1) % 24
        }
        return s
    }

    // n sparks at (x, y) px; spread = random x offset 0 to spread; up = only directions that go up
    function burst(x: number, y: number, n: number, ms: number, c1: number, c2: number, spread: number,
        up: boolean, front: boolean): void {
        const max = Config.DRAW_LESS_LEVEL >= 1 ? 12 : Config.MAX_PARTICLES     // DRAW_LESS_LEVEL 1 or more: 12 sparks
        for (let j = 0; j < n; j++) {
            let k = 0
            for (let q = 1; q < max; q++) if (pLife[q] < pLife[k]) k = q        // a free place or the oldest spark
            const d = up ? randint(9, 15) : randint(0, 15)
            const sp = randint(Config.PART_SPEED_MIN, Config.PART_SPEED_MAX)
            pX[k] = (x + (spread > 0 ? randint(0, spread) : 0)) * 1000; pY[k] = y * 1000
            pVX[k] = Math.idiv(sp * COS16.getNumber(NumberFormat.Int8LE, d), 10)
            pVY[k] = Math.idiv(sp * COS16.getNumber(NumberFormat.Int8LE, (d + 12) & 15), 10)
            pLife[k] = ms; pCol[k] = (j & 1) ? c2 : c1; pFront[k] = front
        }
    }

    // one step of 10 ms of every effect clock (effects also run during a hit-stop)
    function tickFx(): void {
        for (let k = 0; k < Config.MAX_PARTICLES; k++) {
            if (pLife[k] <= 0) continue
            pLife[k] -= STEP
            pX[k] += pVX[k]; pY[k] += pVY[k]
            pVY[k] += Math.idiv(Config.PART_GRAVITY, 10) // 120 px/s^2 = 12/1000 px per step, every step
        }
        if (beamMs > 0) beamMs -= STEP
        if (flashMs > 0) flashMs -= STEP
        if (empMs > 0) empMs -= STEP
        if (leakMs > 0) leakMs -= STEP
        if (shakeMs > 0) shakeMs -= STEP
        if (popMs > 0) popMs -= STEP
        if (fadeMs > 0) fadeMs -= STEP
        if (perfectMs > 0) {
            perfectMs -= STEP
            if (perfectMs <= 0) {
                const s = gameI18n.text("PERFECT")
                Ui.popup(s, Ui.centerX(s), PERFECT_Y)
                popMs = Core.POPUP_MS
                Audio.play(Sound.PERFECT)
            }
        }
    }

    // events of the rules -> sounds, banners, popups, sparks, tutorial hooks; raw = keys pressed in this step
    function readEvents(raw: number): void {
        const n = Rules.events()
        let tierUp = 0
        const t = inTutorial(), lineY = Config.CORE_LINE_Y - shift()
        for (let k = 0; k < n; k++) {
            const code = Rules.event(k, 0), a = Rules.event(k, 1),
                b = Rules.event(k, 2), c = Rules.event(k, 3)
            if (Config.LOG_EVENTS) console.log("S" + stepN + " E" + code + " " + a + " " + b + " " + c)
            if (code == Rules.EV_HIT) {
                const x = laneX(Rules.packetLane(a)) + 11, y = Rules.packetY(a)
                beam(x, y + 6)
                burst(x, y + 6, Config.PART_HIT, Config.PART_HIT_MS,
                    Art.PACKET_EDGE, Art.WHITE, 0, false, false)
                // tutorial: flips since the step was built; popup without multiplier ("+25 BIT")
                const fl = t ? Math.max(0, c - tutFlipBase) : c
                if (t) tutFlipBase = 0
                if (fl == 1) Audio.play(Sound.BONUS)
                else Sound.hit(Rules.tier() + 1)
                popS = points(t ? Config.SCORE_N + (fl == 1 ? Config.BIT_BONUS : 0) : b, fl == 1)
                // a probe hit at the wall: the popup starts below the wall and never rises over the digit of a stone
                const py = Rules.firewallActive()
                    ? Math.max(y, wallY + Config.STONE_H + Core.POPUP_RISE) : y
                popup(popS, x, py)
                hitX = x; hitY = py
                if (!t) GameSave.addPackets(1)
                if (onHit) onHit(a, fl)
            } else if (code == Rules.EV_MISS) {
                Audio.play(Sound.MISS)
                if (onMiss) onMiss()
            } else if (code == Rules.EV_LEAK) {
                Audio.play(Sound.LEAK)
                flashMs = Config.LEAK_FX_MS
                if (a >= 0) {
                    leakX = laneX(Rules.packetLane(a)); leakMs = Config.LEAK_DISSOLVE_MS
                    burst(leakX + 2, lineY - 1, Config.PART_LEAK,
                        Config.PART_LEAK_MS, Art.DANGER, Art.DANGER, 18, true, false)
                    shake(Config.SHAKE_LEAK)
                }
                if (onLeak) onLeak()
            } else if (code == Rules.EV_BIT) {
                if ((raw & Input.B) && !Rules.eightBit()) Audio.play(Sound.CLEAR)
                else if (raw & DIRS) Audio.play(b ? Sound.BIT_ON : Sound.BIT_OFF) // changes made by autobit are silent
                if (onBitChange) onBitChange(c)
            } else if (code == Rules.EV_NIBBLE) Audio.play(Sound.NIBBLE)
            else if (code == Rules.EV_WARN) Audio.play(Sound.WARN)
            else if (code == Rules.EV_REJECT) Audio.play(Sound.REJECT)
            else if (code == Rules.EV_POWER_END) Audio.play(Sound.POWER_END)
            else if (code == Rules.EV_COMBO_TIER) tierUp = a
            else if (code == Rules.EV_SPLIT) {
                Audio.play(Sound.SPLIT)
                const splitX = laneX(Rules.packetLane(a)) + 11, sy = Rules.packetY(a)
                burst(splitX, sy + 6, Config.PART_SPLIT, Config.PART_HIT_MS,
                    Art.YELLOW, Art.YELLOW, 0, false, false)
                // The children appear beside the splitter at its height: the points go 12 pixels above it, or below the
                // children when the guard of the bar at the top would push the popup back onto them.
                popup(popS, splitX,
                    sy - Config.POPUP_SPLIT_DY >= Config.POPUP_Y_MIN + Core.POPUP_RISE
                        ? sy - Config.POPUP_SPLIT_DY : sy + Config.PACKET_H + Core.POPUP_RISE)
            } else if (code == Rules.EV_POWER) {
                if (a == Packet.Emp) {
                    Audio.play(Sound.EMP)
                    empMs = Config.EMP_RING_MS
                    shake(Config.SHAKE_EMP)
                    for (let i = 0; i < Config.PACKET_POOL; i++) {
                        if ((c >> i) & 1) {
                            burst(laneX(Rules.packetLane(i)) + 11,
                                Rules.packetY(i) + 6, 2, Config.PART_HIT_MS,
                                Art.PACKET_EDGE, Art.WHITE, 0, false, false)
                        }
                    }
                } else Audio.play(a == Packet.Overclock ? Sound.OVERCLOCK : Sound.AUTOBIT)
            } else if (code == Rules.EV_POWER_LOST) {
                burst(laneX(Rules.packetLane(a)) + 2, lineY - 1, 4,
                    Config.PART_HIT_MS, Art.BIT_ON, Art.BIT_ON, 18, true, false)
            } else if (code == Rules.EV_STONE) {
                const x = stoneX(a) + 12
                beam(x, wallY + 6)
                burst(x, wallY + 6, Config.PART_STONE, Config.PART_STONE_MS, Art.ACCENT, Art.ACCENT,
                    0, false, false)
                // Over the wall and right-aligned to the stone just hit: the text only covers stones that are already
                // gone (they fall from left to right), never a digit that is still there.
                stonePopX = stoneX(a) + Config.STONE_W
                stonePopup(points(b, c == 1))
                hitStop = Config.HIT_STOP_STONE_MS
                Audio.play(Sound.STONE_HIT)
            } else if (code == Rules.EV_FIREWALL_LAYER) {
                Ui.banner("BOSS_LAYER", Ui.BANNER_PRIORITY)
                Audio.play(Sound.FIREWALL_LAYER)
            } else if (code == Rules.EV_FIREWALL_LEAK) {
                shake(Config.SHAKE_FIREWALL_LEAK)
                burst(stoneX(0), lineY - 1, Config.PART_LEAK,
                    Config.PART_LEAK_MS, Art.DANGER, Art.DANGER,
                    26 * Rules.stoneCount() - 2, true, false)
            } else if (code == Rules.EV_FIREWALL_DOWN && !t) {
                setPhase(Phase.FirewallDown)
                Ui.clear()   // waiting banners never reach the card
                fadeMs = 0
                Ui.banner("BOSS_DOWN", Ui.BANNER_PRIORITY)
                Audio.play(Sound.FIREWALL_DOWN)
                shake(Config.SHAKE_FIREWALL_DOWN)
                burst(stoneX(0), wallY + 6, Config.PART_FIREWALL_DOWN,
                    Config.PART_FIREWALL_DOWN_MS, Art.ACCENT, Art.YELLOW,
                    26 * Rules.stoneCount() - 2, false, false)
                popup(points(a + b, false), 80, wallY)
            } else if (code == Rules.EV_WAVE_DONE && !t && phase == Phase.Wave) {
                setPhase(Phase.WaveClear)
                if (a == 0) {   // no leak: "CLEAN! +n" (and "PERFECT!" 300 ms later)
                    const pb = b == 0
                        ? (mode == GameMode.Endless ? Config.ENDLESS_PERFECT : Config.PERFECT_PER_SECTOR * sector)
                        : 0
                    if (Ui.banner(formatKey("#W", "WAVE_CLEAN", c - pb))) fadeMs = FADE_MS
                    Audio.play(Sound.WAVE_CLEAN)
                    if (b == 0) perfectMs = Config.PERFECT_DELAY_MS
                }
            } else if (code == Rules.EV_CORE_LOST && !t) {
                atFirewall = phase == Phase.FirewallIntro || phase == Phase.Firewall
                setPhase(Phase.CoreBreak)
                Ui.clear()
                Ui.banner("GO_CORE", Ui.BANNER_INTERRUPT)
                Audio.play(Sound.CORE_LOST)
                hitStop = Config.HIT_STOP_CORE_BREAK_MS
                shake(Config.SHAKE_CORE_BREAK)
                burst(Config.CORE_CX, Config.CORE_CY - shift(),
                    Config.PART_CORE, Config.PART_CORE_MS, Art.DANGER, Art.DANGER, 0, false, true)
            } else if (code == Rules.EV_FIRST) hint(a)
        }
        Rules.clearEvents()
        if (tierUp > 0) {   // "x2" to "x5" wins over the points popup
            // firewall: in the place of the points popup of the hit (stone or probe), never over the digit of a stone
            // that is still there
            if (stonePopX >= 0) stonePopup(TIERS[tierUp])
            else if (hitX >= 0 && Rules.firewallActive()) popup(TIERS[tierUp], hitX, hitY)
            else Ui.popup(TIERS[tierUp], Config.POPUP_COMBO_X,
                Config.POPUP_COMBO_Y + (t ? 14 : 0)) // y 22 -> 12, never in the bar at the top
            popMs = Core.POPUP_MS
            Audio.play(Sound.COMBO_UP)
        }
        stonePopX = -1; hitX = -1
    }

    // popup right-aligned to stonePopX, its 6 pixels (font5 and shadow) just above the flame edge of the wall (guard of
    // the bar at the top: start at y 22 or lower)
    function stonePopup(s: string): void {
        Ui.popup(s, Math.max(Config.POPUP_X_MIN, stonePopX - s.length * Core.CHAR_W),
            Math.max(Config.POPUP_Y_MIN + Core.POPUP_RISE, wallY - Config.FLAME_DY - 6))
        popMs = Core.POPUP_MS
    }

    function stoneX(s: number): number { return 80 - ((26 * Rules.stoneCount() - 2) >> 1) + 26 * s }

    // ---- Drawing ----

    // Field lines, firewall, packets (probes in front of the wall), beam, sparks, EMP rings, leak, background of the
    // bar at the top, console, front sparks, cards; no texts of the bar (Hud.render draws them).
    export function render(): void {
        const t = inTutorial(), sh = shift()
        let dx = 0, dy = 0
        if (shakeMs > 0) {
            // offset from the step number: it changes with the rules and stands still in the pause (no shaking
            // under the box)
            const a = Math.idiv(shakeAmp * shakeMs + shakeFullMs - 1, shakeFullMs), w = 2 * a + 1
            dx = ((stepN * 7) % w) - a; dy = ((stepN * 13 + 5) % w) - a
        }
        screen.fillRect(0, Config.DATA_LINE_Y1 + dy, 160, 1, Art.LINES)
        screen.fillRect(0, Config.DATA_LINE_Y2 + dy, 160, 1, Art.LINES)
        const warnY = Config.WARN_LINE_Y - sh + dy
        // DRAW_LESS_LEVEL 1 or more: a warning line without gaps
        if (Config.DRAW_LESS_LEVEL >= 1) screen.fillRect(0, warnY, 160, 1, Art.ACCENT_DARK)
        else {
            for (let k = 0; k < Config.WARN_DASHES; k++) {
                screen.fillRect(dx + 2 * Config.WARN_DASH * k, warnY, Config.WARN_DASH, 1, Art.ACCENT_DARK)
            }
        }
        const blink = (runMs % (2 * Config.WARN_BLINK_MS)) < Config.WARN_BLINK_MS
        if (Rules.firewallActive()) {
            const k = Rules.stoneCount(), x0 = stoneX(0) + dx
            const y = (phase == Phase.FirewallIntro ? glideY() : Rules.firewallY()) + dy
            Art.drawFlameEdge(x0, 26 * k - 2, y - Config.FLAME_DY)
            const act = Rules.firewallActiveStone()
            for (let s = 0; s < k; s++) if (Rules.stoneAlive(s))
                Art.drawStone(x0 + 26 * s, y, Rules.stoneType(s),
                    Rules.stoneValue(s), Rules.stoneAux(s), s == act, blink)
        }
        const overclock = Rules.overclockMs() > 0
        for (let i = 0; i < Config.PACKET_POOL; i++) {
            if (!Rules.packetAlive(i)) continue
            Art.drawPacket(laneX(Rules.packetLane(i)) + dx, Rules.packetY(i) + dy,
                Rules.packetType(i), Rules.packetValue(i), Rules.packetAux(i),
                Rules.packetHits(i), Rules.packetWarn(i) && blink, overclock)
        }
        const lineY = Config.CORE_LINE_Y - sh
        if (leakMs > 0) {   // the packet sinks into the core line
            const h = Math.idiv(Config.PACKET_H * leakMs + Config.LEAK_DISSOLVE_MS - 1,
                Config.LEAK_DISSOLVE_MS)
            screen.fillRect(leakX + dx, lineY - h, Config.PACKET_W, h, Art.PACKET_BODY)
            screen.fillRect(leakX + dx, lineY - h, Config.PACKET_W, 1, Art.DANGER)
        }
        if (beamMs > 0) Art.drawBeam(beamX + dx, beamY + dy)
        drawParticles(false, dx, dy)
        if (empMs > 0) {
            const g = Math.idiv(Config.EMP_RING_GROW * (Config.EMP_RING_MS - empMs), Config.EMP_RING_MS)
            screen.drawCircle(80, lineY, Config.EMP_RING_R0 + g, Art.WHITE)
            screen.drawCircle(80, lineY, Config.EMP_RING_R0 + Config.EMP_RING_DR + g, Art.CORE_GLOW)
            screen.drawCircle(80, lineY, Config.EMP_RING_R0 + 2 * Config.EMP_RING_DR + g, Art.ACCENT)
        }
        if (Config.SHOW_LANES) debugLanes()
        if (!t) {
            screen.fillRect(0, 0, 160, Config.HUD_H - 1, Art.INK)
            screen.fillRect(0, Config.HUD_H - 1, 160, 1, Art.FRAME)
        }
        drawConsole(Config.CONSOLE_Y - sh)
        drawParticles(true, 0, 0)
        // core break and game over: the Calliope Hacker sees the alarm (the banner "CORE LOST!" on top); after the
        // front sparks, only the field y 10 to 91
        if (alarmBox) {
            Ui.box(0, Config.FIELD_Y0, 160, Config.CORE_LINE_Y)
            Art.drawHackerCard(Config.BREAK_FIG_X, Config.BREAK_FIG_Y, false, true, phaseMs)
        }
        if (phase == Phase.SectorClear) Hud.renderCard(view(), 0, phaseMs)
        else if (phase == Phase.Ending) Hud.renderCard(view(), 1, phaseMs)
    }

    function drawParticles(front: boolean, dx: number, dy: number): void {
        for (let k = 0; k < Config.MAX_PARTICLES; k++)
            if (pLife[k] > 0 && pFront[k] == front) {
                screen.setPixel(Math.idiv(pX[k], 1000) + dx, Math.idiv(pY[k], 1000) + dy, pCol[k])
            }
    }

    // pulse of the core line and the disc: thousandths of the cycle of 1000 ms (DRAW_LESS_LEVEL 1 or more: no pulse)
    function pulse(t: number): number {
        return Config.DRAW_LESS_LEVEL >= 1 ? 500 : Math.idiv((t % Config.CORE_PULSE_MS) * 1000, Config.CORE_PULSE_MS)
    }

    // console with its top at y (94; tutorial 86): core line above it, core, cells, arrows, line over the active
    // half, status field
    function drawConsole(y: number): void {
        const jam = Rules.jamMs() > 0, p = pulse(runMs)
        screen.fillRect(0, y, 160, 120 - y, Art.INK)
        if (flashMs > 0) screen.fillRect(0, y - 2, 160, 2, Art.DANGER)        // core hit: red for 300 ms
        else Art.drawCoreLine(y - 2, jam, p)
        Art.drawCore(Config.CORE_CX,
            y + Config.CORE_CY - Config.CONSOLE_Y, Rules.core(), p, flashMs > 0)
        Art.drawCells(Rules.pattern(), Rules.eightBit(), Rules.nibble(), Rules.autobitMs() > 0,
            jam ? (((runMs >> 5) & 1) ? 1 : -1) : 0, y)
        Art.drawStatus(Config.STATUS_X,
            y + Config.STATUS_Y - Config.CONSOLE_Y, Rules.overclockMs(), Rules.autobitMs())
    }

    // Config.SHOW_LANES: borders of the lanes and the required pattern of every packet in binary
    function debugLanes(): void {
        for (let l = 0; l <= Config.LANES; l++) {
            screen.fillRect(Config.LANE_X0 + Config.LANE_W * l - 1,
                Config.FIELD_Y0, 1, Config.FIELD_Y1 - Config.FIELD_Y0, Art.LINES)
        }
        for (let i = 0; i < Config.PACKET_POOL; i++) {
            if (!Rules.packetAlive(i)) continue
            const r = Rules.required(i)
            let s = ""
            for (let b = Rules.eightBit() ? 7 : 3; b >= 0; b--) s += (r >> b) & 1
            screen.print(s, laneX(Rules.packetLane(i)), Rules.packetY(i) - 6, Art.YELLOW, image.font5)
        }
    }

    export function view(): View {
        v.phase = phase; v.sector = sector; v.wave = wave
        v.endlessWave = endlessWave; v.score = Rules.score(); v.combo = Rules.combo()
        v.tier = Rules.tier(); v.windowPct = Math.idiv(Rules.windowMs() * 100, Config.COMBO_WINDOW_MS)
        v.pattern = Rules.pattern()
        v.nibble = Rules.nibble(); v.eightBit = Rules.eightBit()
        v.core = Rules.core(); v.stones = Rules.stoneCount()
        let alive = 0
        if (Rules.firewallActive()) {
            for (let s = 0; s < Rules.stoneCount(); s++) if (Rules.stoneAlive(s)) alive++
        }
        v.stonesAlive = alive
        v.overclockMs = Rules.overclockMs(); v.autobitMs = Rules.autobitMs()
        v.jam = Rules.jamMs() > 0; v.extra = extra; v.mode = mode
        v.timeMs = runMs; v.atFirewall = atFirewall; v.sectorScore = Rules.score() - sectorStart
        return v
    }

    // { score, extra, ranked } for leave and gameOver (extra: campaign 1 to 6, endless 100 + wave; ranked = false when
    // no key was pressed). It also books the best combo and the best endless wave; calling it twice does no harm.
    export function result(): Flow.Result {
        if (mode != GameMode.Tutorial) {
            // the best combo is stored in two bytes (U16)
            if (Rules.bestCombo() > GameSave.bestCombo()) GameSave.setBestCombo(Rules.bestCombo())
            if (mode == GameMode.Endless && endlessWave > GameSave.bestWave()) {
                GameSave.setBestWave(endlessWave)
            }
        }
        return { score: Rules.score(), extra: extra, ranked: anyInput }
    }

    // a card can be seen (then Hud draws no values)
    export function covered(): boolean { return phase == Phase.SectorClear || phase == Phase.Ending }

    // the card palette with the colors of the figure is needed (look after a pause): sector card, ending card, core
    // break with the box
    export function cardShown(): boolean {
        return phase == Phase.SectorClear || phase == Phase.Ending || alarmBox
    }

    // packets + firewall stones + sparks + 1 while a popup rises (number for the diagnostics line)
    export function diagObjects(): number {
        let n = Rules.count() + (popMs > 0 ? 1 : 0)
        if (Rules.firewallActive()) for (let s = 0; s < Rules.stoneCount(); s++) if (Rules.stoneAlive(s)) n++
        for (let k = 0; k < Config.MAX_PARTICLES; k++) if (pLife[k] > 0) n++
        return n
    }

    // ---- Tutorial ----

    // World of tutorial step 0 to 5 (TUT_1 to TUT_6), 6 = last screen; also when a step is tried again (the same
    // world). 3 rings in every step; held packets sink with TUT_V_HOLD and stop at their hold y (in the warning zone
    // they keep blinking).
    export function loadTutorial(step: number): void {
        Rules.clearField()
        Rules.setCore(Config.CORE_MAX)
        tutLeft = 0
        tutFlipBase = Rules.flipsSinceHit() // flips before the step do not count
        Rules.clearCombo()                              // no "x2" in steps 1 to 5: "+25 BIT" stays visible
        if (step == 0 || step == 2) Rules.setPattern(0) // steps 1 and 3 start from 0000
        else if (step == 3) Rules.setPattern(5)         // step 4: 0101 (also when tried again)
        else if (step == 4) Rules.setPattern(7)         // step 5: 0111
        // held packets start at TUT_START_Y and slide out from under the text strip: targets after 1 s
        if (step == 1) spawnHeld(8, 2, Config.TUT_V_HOLD, Config.TUT_HOLD_Y)
        else if (step == 2) spawnHeld(5, 3, Config.TUT_V_HOLD, Config.TUT_HOLD_Y)
        else if (step == 3) spawnHeld(7, 2, Config.TUT_V_HOLD, Config.TUT_HOLD_Y)
        else if (step == 4) {
            spawnHeld(3, 1, Config.TUT_V_HOLD, 30)
            // the 12 sinks faster and is the lower one once both can be seen (it stops at y 56, in the warning zone)
            spawnHeld(12, 4, Config.TUT_WAVE_V, Config.TUT_WARN_Y + 6)
        } else if (step == 5) {
            tutLeft = TUT_VAL.length; tutMs = Config.TUT_WAVE_GAP_MS // first packet in the next step
        }
        Rules.clearEvents()
    }

    function spawnHeld(value: number, lane: number, v: number, holdY: number): void {
        Rules.setPacketY(Rules.spawnPacket(Packet.Normal, value, 0, lane, v, holdY), Config.TUT_START_Y)
    }

    // step 6: six packets, one every 2500 ms, at 10 px/s, no stop (from y -2; targets once they show below the strip)
    function tutorialWave(): void {
        tutMs += STEP
        if (tutMs < Config.TUT_WAVE_GAP_MS) return
        tutMs = 0
        const j = TUT_VAL.length - tutLeft
        Rules.setPacketY(Rules.spawnPacket(Packet.Normal,
            TUT_VAL[j], 0, TUT_LANE[j], Config.TUT_WAVE_V, -1000),
            Config.SPAWN_Y)
        tutLeft--
    }

    export function setScripted(on: boolean): void { Rules.setScripted(on) }

    // ---- Title ----
    // console and core for drawTitle: four dark cells, three rings, pulsing core line and disc; no packets
    export function drawTitleConsole(tt: number): void {
        const y = Config.CONSOLE_Y, p = pulse(tt)
        screen.fillRect(0, y, 160, 120 - y, Art.INK)
        Art.drawCoreLine(y - 2, false, p)
        Art.drawCore(Config.CORE_CX, Config.CORE_CY, Config.CORE_MAX, p, false)
        Art.drawCells(0, false, 0, false, 0, y)
    }
}
