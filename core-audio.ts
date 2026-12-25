// Template: sound effects, the music player for the intro, short jingles and the volume.
// Rules for the piezo (the small speaker of the Calliope mini): only one sound at a time; short, high tones
// sound best (about 900 to 2600 Hz; lower notes are quiet, higher ones shrill); every sound ends at volume 0.
// Sounds only start through music.playInstructions(0, buf): this never makes the game wait for the sound.
// Never use music.playTone, playMelody or anything with "UntilDone" in a game.
// One instruction for the sound mixer has 12 bytes:
//   wave (1 byte), 0 (1 byte), start Hz, ms, start volume, end volume, end Hz (2 bytes each); volume 0 to 1023.
// playInstructions does not follow music.setVolume, so every buffer is built with the current volume:
// loudest effect = 1023 * volume / 255 (volume 0 to 255), loudest note of music = 80 % of that. setLevel builds
// the effect buffers again; notes of the intro music and jingles get their volume when they are sent.
// The template's own effects have fixed numbers (MENU_MOVE ... GAME_OVER); a game adds its own with define()
// (numbers from 5 on). No music while you play, so the effects can always be heard; music only in the intro,
// in jingles and on the game over screen.
// To stop: Audio.stopAll(). A game never calls music.stopAllSounds() (that would pull a large music player
// of about 14.7 KB into the program) nor music.playMelody, playSong or play.

namespace Audio {
    // Wave numbers of the mixer: 1 triangle, 2 sawtooth, 3 sine, 15 square (50 %), 18 noise.
    export const TRI = 1, SAW = 2, SINE = 3, SQUARE = 15, NOISE = 18
    // Numbers of the template's own effects (defineCore defines them in this order).
    export const MENU_MOVE = 0, MENU_OK = 1, MENU_BACK = 2, SUCCESS = 3, GAME_OVER = 4
    // Notes that sound good on the piezo (in Hz)
    export const A5 = 880, C6 = 1046, D6 = 1175, E6 = 1319, F6 = 1397, G6 = 1568, A6 = 1760, B6 = 1976,
        C7 = 2093, D7 = 2349, E7 = 2637, F7 = 2794
    const RELEASE_MS = 15                       // end of every effect: from the last volume down to 0

    let levelIndex = Core.VOLUME_DEFAULT_LEVEL
    const fxBuf: Buffer[] = []                  // one buffer for each effect number, built for the current volume
    const fxMs: number[] = []                   // length of each effect in ms
    const fxPrio: number[] = []                 // priority: a new effect needs at least the priority of the running one
    const fxWave: number[] = []
    const fxSteps: number[][] = []              // how the effect is made: hz0, hz1, ms for each step
    let busyUntil = 0                           // control.millis() when the current sound ends
    let busyPrio = 0

    // Stops every running sound of the mixer (all playInstructions buffers). This is the part of
    // music.stopAllSounds() that does the work. The template never starts melodies, songs or sounds that repeat,
    // so the rest of stopAllSounds had nothing to stop, but calling it pulled the whole music player
    // into the program (about 14.7 KB).
    // On the Calliope mini only the emergency brake in toMixer may call it: right after a stop the mixer has nothing
    // to play and hands the sound output an empty block. The output can then stand still until the next restart, and
    // every further sound stays in memory until it is full and the game crashes.
    //% shim=music::stopPlaying
    function mixerStop(): void { }

    // Memory report: how often the memory was tidied up (byte 0), its size (byte 8), free bytes (byte 12).
    // There is no report in the simulator (null).
    //% shim=pxt::getGCStats
    function memInfo(): Buffer { return null }

    const live: Buffer[] = []                   // sounds given to the mixer that may still be playing
    const liveEnd: number[] = []                // the time when each of them is over
    let guardRun = 0                            // tidy-up count at the last emergency brake (0: none yet)

    // Gives a buffer to the mixer. The mixer reads it while the sound plays, and cut() writes into it: never pass a
    // buffer that is needed again. Emergency brake: if less than 1/8 of the memory is free, it stops the mixer
    // (at most once per tidy-up).
    function toMixer(b: Buffer): void {
        const now = control.millis()
        for (let i = live.length - 1; i >= 0; i--)
            if (liveEnd[i] <= now) { live.removeAt(i); liveEnd.removeAt(i) }
        const m = memInfo()
        if (m && m.getNumber(NumberFormat.UInt32LE, 12) * 8 < m.getNumber(NumberFormat.UInt32LE, 8)) {
            const run = m.getNumber(NumberFormat.UInt32LE, 0)
            if (run != guardRun) { guardRun = run; mixerStop() }
        }
        let ms = 50
        for (let o = 0; o < b.length; o += 12) ms += b.getNumber(NumberFormat.UInt16LE, o + 4)
        live.push(b)
        liveEnd.push(now + ms)
        music.playInstructions(0, b)
    }

    // Makes every running sound silent without stopping the mixer: wave 0 is silence, and with 1 ms the later steps
    // are over at once. The simulator plays from a copy of the buffer, so there (no memory report) the mixer is
    // stopped instead.
    function cut(): void {
        if (!memInfo()) mixerStop()
        while (live.length) {
            const b = live.pop()
            liveEnd.pop()
            for (let o = 0; o < b.length; o += 12) {
                b.setNumber(NumberFormat.UInt8LE, o, 0)
                b.setNumber(NumberFormat.UInt16LE, o + 4, 1)
            }
        }
    }

    // ---- Volume ----
    // Reads "#volume" (if it is missing: level 3 = 192, nothing is written; other values are rounded to the
    // nearest level), sets the volume of the mixer and builds the effect buffers. Flow calls this once at the start.
    export function init(): void {
        if (fxBuf.length == 0) defineCore()
        const v = Save.readVolume()
        levelIndex = v < 0 ? Core.VOLUME_DEFAULT_LEVEL : nearestLevel(v)
        music.setVolume(Core.VOLUME_STEPS[levelIndex])
        rebuild()
    }

    function nearestLevel(v: number): number {
        let best = 0
        for (let i = 1; i < Core.VOLUME_STEPS.length; i++)
            if (Math.abs(Core.VOLUME_STEPS[i] - v) < Math.abs(Core.VOLUME_STEPS[best] - v)) best = i
        return best
    }

    export function level(): number { return levelIndex }                 // 0 to 4
    export function levels(): number { return Core.VOLUME_STEPS.length }

    // Sets the level and music.setVolume and builds all effect buffers again. Flow writes "#volume" when
    // the pause menu closes (only if it has changed).
    export function setLevel(l: number): void {
        levelIndex = Math.max(0, Math.min(Core.VOLUME_STEPS.length - 1, l))
        music.setVolume(Core.VOLUME_STEPS[levelIndex])
        rebuild()
    }

    export function volumeValue(): number { return Core.VOLUME_STEPS[levelIndex] }   // 0 to 255 for "#volume"

    function fxPeak(): number { return Math.idiv(1023 * Core.VOLUME_STEPS[levelIndex], 255) }
    function melodyPeak(): number { return Math.idiv(fxPeak() * 4, 5) }

    function put(b: Buffer, i: number, wave: number, hz0: number, ms: number,
        v0: number, v1: number, hz1: number): void {
        const o = i * 12
        b.setNumber(NumberFormat.UInt8LE, o, wave)
        b.setNumber(NumberFormat.UInt8LE, o + 1, 0)
        b.setNumber(NumberFormat.UInt16LE, o + 2, hz0)
        b.setNumber(NumberFormat.UInt16LE, o + 4, Math.max(1, ms))
        b.setNumber(NumberFormat.UInt16LE, o + 6, v0)
        b.setNumber(NumberFormat.UInt16LE, o + 8, v1)
        b.setNumber(NumberFormat.UInt16LE, o + 10, hz1)
    }

    // ---- Effects ----
    // One effect has up to 4 steps (hz0, hz1, ms for each step). In each step the volume falls from the loudest
    // value to 70 %; the last step then fades out to 0 in RELEASE_MS (inside the length of the step).
    function build(id: number): void {
        const steps = fxSteps[id]
        const wave = fxWave[id]
        const n = Math.idiv(steps.length, 3)
        const peak = fxPeak()
        const hold = Math.idiv(peak * 7, 10)
        const b = control.createBuffer((n + 1) * 12)
        let total = 0
        for (let s = 0; s < n; s++) {
            const hz0 = steps[s * 3], hz1 = steps[s * 3 + 1], ms = steps[s * 3 + 2]
            total += ms
            if (s < n - 1) {
                put(b, s, wave, hz0, ms, peak, hold, hz1)
            } else {
                const rel = Math.min(RELEASE_MS, ms >> 1)
                const body = ms - rel
                const hzMid = hz0 + Math.idiv((hz1 - hz0) * body, ms)
                put(b, s, wave, hz0, body, peak, hold, hzMid)
                put(b, s + 1, wave, hzMid, rel, hold, 0, hz1)
            }
        }
        fxBuf[id] = b
        fxMs[id] = total
    }

    function rebuild(): void {
        for (let id = 0; id < fxSteps.length; id++) build(id)
    }

    // Defines an effect and returns its number. prio: 1 (menu move) to 6 (game over); wave: TRI, SAW, SINE, SQUARE
    // or NOISE; steps: [hz0, hz1, ms, ...] with up to 4 steps. A game calls it at the top of
    // its own sound file, for example:
    //     export const JUMP = Audio.define(2, Audio.SQUARE, [880, 1320, 60])
    export function define(prio: number, wave: number, steps: number[]): number {
        if (fxSteps.length == 0) defineCore()
        return add(prio, wave, steps)
    }

    function add(prio: number, wave: number, steps: number[]): number {
        const id = fxSteps.length
        fxSteps.push(steps); fxWave.push(wave); fxPrio.push(prio)
        fxBuf.push(null); fxMs.push(0)
        build(id)
        return id
    }

    // The template's own effects: menu move, OK and back, success (for example a tutorial step), game over tune.
    function defineCore(): void {
        add(1, SQUARE, [1318, 1318, 25])                                              // MENU_MOVE
        add(2, SQUARE, [1568, 1568, 40, 2093, 2093, 60])                              // MENU_OK
        add(2, SQUARE, [1318, 988, 60])                                               // MENU_BACK
        add(4, SQUARE, [1568, 1568, 50, 1976, 1976, 50, 2637, 2637, 50])              // SUCCESS
        add(6, TRI, [1568, 1568, 180, 1319, 1319, 180, 1046, 1046, 180, 784, 784, 180]) // GAME_OVER
    }

    // Plays an effect if its priority is at least the priority of the running one, or if that one is over.
    // Only one sound at a time: a running effect or jingle is made silent (cut) before the new one starts;
    // during the intro music, effects are only mixed in, so the music is never cut off.
    export function play(id: number): void {
        if (levelIndex == 0 || id < 0 || id >= fxBuf.length || !fxBuf[id]) return
        const now = control.millis()
        const busy = now < busyUntil
        if (busy && fxPrio[id] < busyPrio) return
        if (busy && !scoreRunning) cut()
        toMixer(fxBuf[id].slice(0))
        busyUntil = now + fxMs[id]
        busyPrio = fxPrio[id]
    }

    // ---- Intro music ----
    // The game writes its music with note(...) inside a builder function that it hands to Flow (game.introScore).
    // The buffer exists only while the intro runs (about 2.4 KB for 200 notes); stopAll frees it.
    // One note (12 bytes): time in ms (up to 65 535), wave, envelope (1 byte each), Hz, ms, volume 0 to 1000, end Hz.
    // Envelope 0 = plucked (the volume falls to 0 during the note), 1 = smooth (15 ms rise, then from 100 to 60 %,
    // 40 ms fade-out; notes shorter than 120 ms are always plucked).
    const NOTE_BYTES = 12
    export const MAX_NOTES = 200
    let score: Buffer = null
    let scoreCount = 0
    let nextNote = 0
    let scoreRunning = false

    // Adds a note to the music being built (works only inside the builder function).
    export function note(t: number, wave: number, env: number, hz: number,
        ms: number, vol: number, hzEnd: number): void {
        if (!score || scoreCount >= MAX_NOTES) return
        const o = scoreCount * NOTE_BYTES
        score.setNumber(NumberFormat.UInt16LE, o, Math.max(0, Math.min(65535, t)))
        score.setNumber(NumberFormat.UInt8LE, o + 2, wave)
        score.setNumber(NumberFormat.UInt8LE, o + 3, env)
        score.setNumber(NumberFormat.UInt16LE, o + 4, hz)
        score.setNumber(NumberFormat.UInt16LE, o + 6, ms)
        score.setNumber(NumberFormat.UInt16LE, o + 8, vol)
        score.setNumber(NumberFormat.UInt16LE, o + 10, hzEnd)
        scoreCount++
    }

    // Sorts the notes by time (they may be written in any order, for example one voice after another).
    // Runs once when the intro starts.
    function sortScore(): void {
        const tmp = control.createBuffer(NOTE_BYTES)
        for (let i = 1; i < scoreCount; i++) {
            let j = i
            while (j > 0 && score.getNumber(NumberFormat.UInt16LE, (j - 1) * NOTE_BYTES)
                > score.getNumber(NumberFormat.UInt16LE, j * NOTE_BYTES)) {
                tmp.write(0, score.slice(j * NOTE_BYTES, NOTE_BYTES))
                score.write(j * NOTE_BYTES, score.slice((j - 1) * NOTE_BYTES, NOTE_BYTES))
                score.write((j - 1) * NOTE_BYTES, tmp)
                j--
            }
        }
    }

    // Builds the mixer instructions for one note, with the current volume.
    function noteBuffer(o: number, peak: number): Buffer {
        const wave = score.getNumber(NumberFormat.UInt8LE, o + 2)
        const env = score.getNumber(NumberFormat.UInt8LE, o + 3)
        const hz = score.getNumber(NumberFormat.UInt16LE, o + 4)
        const ms = score.getNumber(NumberFormat.UInt16LE, o + 6)
        const v = Math.idiv(score.getNumber(NumberFormat.UInt16LE, o + 8) * peak, 1000)
        const hzEnd = score.getNumber(NumberFormat.UInt16LE, o + 10)
        if (env == 1 && ms >= 120) {
            const b = control.createBuffer(36)
            const hold = Math.idiv(v * 3, 5)
            put(b, 0, wave, hz, 15, 0, v, hz)
            put(b, 1, wave, hz, ms - 55, v, hold, hzEnd)
            put(b, 2, wave, hzEnd, 40, hold, 0, hzEnd)
            return b
        }
        const b = control.createBuffer(12)
        put(b, 0, wave, hz, ms, v, 0, hzEnd)
        return b
    }

    // Builds the music with the game's builder function (it calls note(...)) and starts it at t = 0.
    // Flow calls updateScore(t) every frame with the time of the intro.
    export function startScore(builder: () => void): void {
        stopAll()
        if (!builder) return
        score = control.createBuffer(MAX_NOTES * NOTE_BYTES)
        scoreCount = 0
        builder()
        sortScore()
        nextNote = 0
        scoreRunning = true
        busyUntil = 0
    }

    // Plays the notes that are due. Notes that are more than Core.SCORE_SKIP_LATE_MS late are skipped (so nothing
    // is played to catch up after a jump, for example with Core.INTRO_START_MS or after a slow frame).
    export function updateScore(t: number): void {
        if (!scoreRunning || !score) return
        if (levelIndex == 0) {
            while (nextNote < scoreCount
                && score.getNumber(NumberFormat.UInt16LE, nextNote * NOTE_BYTES) <= t) nextNote++
            return
        }
        const peak = melodyPeak()
        while (nextNote < scoreCount) {
            const o = nextNote * NOTE_BYTES
            const at = score.getNumber(NumberFormat.UInt16LE, o)
            if (at > t) break
            if (t - at <= Core.SCORE_SKIP_LATE_MS) toMixer(noteBuffer(o, peak))
            nextNote++
        }
    }

    export function scoreNotes(): number { return scoreCount }

    // Makes all sounds silent and ends the intro music (frees its buffer).
    export function stopAll(): void {
        scoreRunning = false
        score = null
        scoreCount = 0
        nextNote = 0
        busyUntil = 0
        cut()
    }

    // ---- Jingles (one buffer each; any effect cuts them off) ----
    // Studio card: C6 E6 G6 C7 (58 ms each, square wave), then C7 held for 600 ms (sine, smooth),
    // 60 ms rest, then G6 for 120 ms - it sounds while the line under the studio name is drawn.
    export function studioStinger(): void {
        stopAll()
        if (levelIndex == 0) return
        const peak = melodyPeak()
        const b = control.createBuffer(14 * 12)
        let n = 0
        const sting = [C6, E6, G6, C7]
        const v85 = Math.idiv(peak * 85, 100)
        for (let i = 0; i < 4; i++) {
            put(b, n++, SQUARE, sting[i], 58, v85, 0, sting[i])
            put(b, n++, SQUARE, sting[i], 2, 0, 0, sting[i])
        }
        const hold = Math.idiv(peak * 3, 5)
        put(b, n++, SINE, C7, 15, 0, peak, C7)
        put(b, n++, SINE, C7, 545, peak, hold, C7)
        put(b, n++, SINE, C7, 40, hold, 0, C7)
        put(b, n++, SQUARE, G6, 60, 0, 0, G6)
        put(b, n++, SQUARE, G6, 120, Math.idiv(peak * 4, 5), 0, G6)
        toMixer(b.slice(0, n * 12))
        busyUntil = control.millis() + 1020
        busyPrio = 0
    }

    // Title tune: the given notes once, each beatMs long (0 = rest), sine wave, then silence.
    // Without an argument: a simple rising tune. Each game should pass its own tune.
    export function titleMotif(hzs?: number[], beatMs?: number): void {
        if (scoreRunning) { scoreRunning = false; score = null }
        cut()
        if (levelIndex == 0) return
        if (!hzs || hzs.length == 0) hzs = [C6, E6, G6, 0, E6, G6, C7]
        const beat = beatMs && beatMs >= 120 ? beatMs : 600
        const peak = melodyPeak()
        const b = control.createBuffer(hzs.length * 3 * 12)
        let n = 0
        for (let i = 0; i < hzs.length; i++) {
            const hz = hzs[i]
            const v = hz ? peak : 0
            const hold = Math.idiv(v * 3, 5)
            const last = i == hzs.length - 1
            put(b, n++, SINE, hz || E6, 15, 0, v, hz || E6)
            put(b, n++, SINE, hz || E6, (last ? beat + 200 : beat) - 55, v, hold, hz || E6)
            put(b, n++, SINE, hz || E6, 40, hold, 0, hz || E6)
        }
        toMixer(b)
        busyUntil = control.millis() + beat * hzs.length + 200
        busyPrio = 0
    }
}
