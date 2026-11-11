// Template: the save game with version and checksum, the top 5 with initials, and the volume. Everything is kept in one
// buffer of GameConfig.SAVE_SIZE bytes under the key "<GameConfig.ID>-save-v<GameConfig.SAVE_VERSION>". The best score
// is also stored as a number under "<GameConfig.ID>-best-v1". When is something written? Only through commit(), and
// only if the bytes differ from what is already stored. Never write every frame or inside loops: the memory of the
// device must not be written too often, otherwise the device stops with an error. Flow writes "#volume" when the pause
// menu closes (writeVolume).
//
// How the buffer is laid out (numbers with the lowest byte first). The core part has CORE_SIZE = 56 bytes:
//   byte  size
//   0  1  version = GameConfig.SAVE_VERSION
//   1  1  checksum: sum of bytes 2 to SIZE-1, only the last 8 bits (mod 256)
//   2  4  best score
//   6  2  number of finished runs (recordScore)
//   8 45  top 5: 5 x (3 bytes initials as letters A-Z, 4 bytes score, 2 bytes extra value of the game)
//  53  3  initials entered last, letters A-Z (0 = none yet; the initials screen starts with them)
//  56 ..  the game's own fields: GameConfig.SAVE_SIZE - 56 bytes, counted from GAME_OFFSET (getU8(0) = byte 56)
// If the key is missing or length, version or checksum are wrong, all values start at zero (old saves are not
// converted). If the game fields get a new layout, SAVE_VERSION must change: then the key is new, and the old
// save is ignored.

namespace Save {
    export const CORE_SIZE = 56
    export const GAME_OFFSET = 56
    const OFF_BEST = 2, OFF_RUNS = 6, OFF_TABLE = 8, ENTRY_SIZE = 9, OFF_LAST_INI = 53
    export const VOLUME_KEY = "#volume"          // key of the system, shared by all programs on the device

    export interface Entry { initials: string; score: number; extra: number }
    export interface Outcome {
        newBest: boolean               // score > best score before this run
        rank: number                   // 0 to 4 in the top 5, or -1 (also for scores below GameConfig.TOP_MIN_SCORE)
        score: number
        extra: number
    }

    export let bestScore = 0
    export let runs = 0
    export let table: Entry[] = []     // sorted by score, at most Core.TOP_COUNT entries
    export let lastInitials = ""       // "" = none yet

    let buf: Buffer = null             // working copy: the game fields are here; commit() packs the core fields
    let stored: Buffer = null          // the bytes as they are stored (null = nothing stored)
    let storedBest = -1                // value under the best key, -1 = none
    let storedVolume = -2              // value under "#volume", -1 = none, -2 = not read yet

    export function saveKey(): string { return GameConfig.ID + "-save-v" + GameConfig.SAVE_VERSION }
    export function bestKey(): string { return GameConfig.ID + "-best-v1" }
    function size(): number { return Math.max(CORE_SIZE, GameConfig.SAVE_SIZE) }

    function checksum(b: Buffer): number {
        let sum = 0
        for (let i = 2; i < b.length; i++) sum = (sum + b[i]) & 0xff
        return sum
    }

    function clampU(v: number, max: number): number {
        if (!(v > 0)) return 0
        v = Math.floor(v)
        return v > max ? max : v
    }

    function resetValues(): void {
        bestScore = 0; runs = 0; table = []; lastInitials = ""
        buf = control.createBuffer(size())
    }

    // Reads the buffer and the best score. Returns true if a valid save was found.
    export function load(): boolean {
        resetValues()
        stored = null
        const b = settings.readBuffer(saveKey())
        const bv = settings.readNumber(bestKey())
        storedBest = (bv === undefined || bv === null) ? -1 : Math.floor(bv)
        let ok = false
        if (b && b.length == size() && b[0] == (GameConfig.SAVE_VERSION & 0xff) && b[1] == checksum(b)) {
            ok = true
            buf.write(0, b)
            stored = b
            bestScore = b.getNumber(NumberFormat.Int32LE, OFF_BEST)
            runs = b.getNumber(NumberFormat.UInt16LE, OFF_RUNS)
            for (let i = 0; i < Core.TOP_COUNT; i++) {
                const o = OFF_TABLE + i * ENTRY_SIZE
                const score = b.getNumber(NumberFormat.Int32LE, o + 3)
                if (score <= 0) break
                let ini = ""
                for (let k = 0; k < 3; k++) {
                    let c = b[o + k]
                    if (c < 65 || c > 90) c = 65
                    ini += String.fromCharCode(c)
                }
                table.push({ initials: ini, score: score, extra: b.getNumber(NumberFormat.UInt16LE, o + 7) })
            }
            let li = ""
            for (let k = 0; k < 3; k++) {
                const c = b[OFF_LAST_INI + k]
                if (c >= 65 && c <= 90) li += String.fromCharCode(c)
            }
            lastInitials = li.length == 3 ? li : ""
        }
        if (storedBest > bestScore) bestScore = storedBest
        return ok
    }

    // Packs the core values into the working buffer and writes it, but only if the bytes have changed.
    // Returns true if something was written.
    export function commit(): boolean {
        if (!buf) resetValues()
        buf[0] = GameConfig.SAVE_VERSION & 0xff
        buf.setNumber(NumberFormat.Int32LE, OFF_BEST, clampU(bestScore, 0x7fffffff))
        buf.setNumber(NumberFormat.UInt16LE, OFF_RUNS, clampU(runs, 65535))
        for (let i = 0; i < Core.TOP_COUNT; i++) {
            const o = OFF_TABLE + i * ENTRY_SIZE
            if (i < table.length) {
                const e = table[i]
                for (let k = 0; k < 3; k++) buf[o + k] = k < e.initials.length ? e.initials.charCodeAt(k) : 65
                buf.setNumber(NumberFormat.Int32LE, o + 3, clampU(e.score, 0x7fffffff))
                buf.setNumber(NumberFormat.UInt16LE, o + 7, clampU(e.extra, 65535))
            } else {
                for (let k = 0; k < ENTRY_SIZE; k++) buf[o + k] = 0
            }
        }
        for (let k = 0; k < 3; k++)
            buf[OFF_LAST_INI + k] = lastInitials.length == 3 ? lastInitials.charCodeAt(k) : 0
        buf[1] = checksum(buf)
        let written = false
        if (!sameBytes(buf, stored)) {
            settings.writeBuffer(saveKey(), buf)
            stored = buf.slice(0, buf.length)
            written = true
        }
        if (bestScore > 0 && bestScore != storedBest) {
            settings.writeNumber(bestKey(), bestScore)     // only when it got better
            storedBest = bestScore
            written = true
        }
        return written
    }

    function sameBytes(a: Buffer, b: Buffer): boolean {
        if (!a || !b || a.length != b.length) return false
        for (let i = 0; i < a.length; i++) if (a[i] != b[i]) return false
        return true
    }

    // Counts a finished run, updates the best score and the top 5, then calls commit() once.
    // Set your own game fields BEFORE calling this; then they are written at the same time.
    // A score that gets into the top 5 is entered for now with the last initials (or "AAA"); setInitials replaces them.
    // Tutorial runs are never passed in here.
    export function recordScore(score: number, extra: number): Outcome {
        score = Math.max(0, Math.floor(score))
        extra = clampU(extra, 65535)
        const o: Outcome = { newBest: false, rank: -1, score: score, extra: extra }
        runs = clampU(runs + 1, 65535)
        if (score > bestScore) { bestScore = score; o.newBest = true }
        if (score >= GameConfig.TOP_MIN_SCORE && score > 0) {
            let rank = 0
            while (rank < table.length && table[rank].score >= score) rank++
            if (rank < Core.TOP_COUNT) {
                table.insertAt(rank, {
                    initials: lastInitials.length == 3 ? lastInitials : "AAA",
                    score: score, extra: extra
                })
                while (table.length > Core.TOP_COUNT) table.pop()
                o.rank = rank
            }
        }
        commit()
        return o
    }

    // Replaces the initials of a top-5 entry that was entered for now, remembers them and calls commit().
    export function setInitials(rank: number, initials: string): void {
        if (rank < 0 || rank >= table.length) return
        table[rank].initials = initials
        lastInitials = initials
        commit()
    }

    // ---- Game fields (off counts from GAME_OFFSET; reading outside gives 0, writing outside does nothing) ----
    function ok(off: number, n: number): boolean {
        return !!buf && off >= 0 && GAME_OFFSET + off + n <= buf.length
    }
    export function getU8(off: number): number {
        return ok(off, 1) ? buf[GAME_OFFSET + off] : 0
    }
    export function setU8(off: number, v: number): void {
        if (ok(off, 1)) buf[GAME_OFFSET + off] = clampU(v, 255)
    }
    export function getU16(off: number): number {
        return ok(off, 2) ? buf.getNumber(NumberFormat.UInt16LE, GAME_OFFSET + off) : 0
    }
    export function setU16(off: number, v: number): void {
        if (ok(off, 2)) buf.setNumber(NumberFormat.UInt16LE, GAME_OFFSET + off, clampU(v, 65535))
    }
    export function getI32(off: number): number {
        return ok(off, 4) ? buf.getNumber(NumberFormat.Int32LE, GAME_OFFSET + off) : 0
    }
    export function setI32(off: number, v: number): void {
        if (ok(off, 4)) buf.setNumber(NumberFormat.Int32LE, GAME_OFFSET + off, Math.floor(v) | 0)
    }
    export function gameBytes(): number { return buf ? buf.length - GAME_OFFSET : 0 }

    // ---- Volume ("#volume", 0 to 255, shared by all programs) ----
    // Returns the stored value, or -1 if there is none.
    export function readVolume(): number {
        const v = settings.readNumber(VOLUME_KEY)
        storedVolume = (v === undefined || v === null) ? -1 : Math.floor(v)
        return storedVolume
    }

    // Writes "#volume" only if the value differs from the stored one.
    export function writeVolume(v: number): void {
        if (storedVolume == -2) readVolume()
        if (v == storedVolume) return
        settings.writeNumber(VOLUME_KEY, v)
        storedVolume = v
    }
}
