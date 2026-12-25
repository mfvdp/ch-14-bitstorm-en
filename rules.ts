// The rules of the game, without pictures and sounds. Here are the packets (12 places), the pattern, the beam, the
// combo, the points, the core, the firewall, the power-ups, the order of the packets in a wave, and the events. This
// file does not draw, play sounds, read keys or save; it only does whole-number math. Positions are in 1/10000 of a
// pixel (Q), so they stay exact at every speed. step() makes nothing new in memory. required() and lowestMatch() are
// the only place where the hit rule lives.
//
// Clocks: the jam, overclock and autobit run in real milliseconds. The sinking, the new packets, the probes and the
// combo window run with speedPct (the slow motion of a hint and overclock come from Game), so the distance between two
// packets in a lane also holds in slow motion.
//
// The combo window stands still while there is no target: from the end of a wave (EV_WAVE_DONE) or the fall of a
// firewall (EV_FIREWALL_DOWN) until the first packet of the next wave can be seen or the firewall starts to sink (while
// it glides in, speedPct is 0, and that time does not count). Inside a wave it also stands while no target can be seen
// (no visible packet and no firewall, for example after an EMP has cleared the field). It runs with speedPct like the
// packets (hint slow motion 30 %, overclock 50 %); the rest is kept in windowRest (ms x speedPct), so at 100 % it goes
// down by exactly 10 ms per step.
//
// "In the field" means visible: y >= the visible y (8 in the game, 21 in the tutorial below the text strip). The choice
// of the target, autobit and the check for an empty field ignore packets that are still hidden.
//
// Events (EV_ = event), with their fields a, b, c:
//   EV_SPAWN (index, kind, value) - EV_HIT (index, points, flips) - EV_MISS - EV_LEAK (index or -1 = wall, rings left)
//   EV_SPLIT (index of the splitter, index of the left child or -1, index of the right child or -1)
//   EV_POWER (kind, index; EMP: mask of the packets that burst) - EV_WAVE_DONE (leaks, misses, bonus)
//   EV_STONE (stone, points, flips) - EV_FIREWALL_LAYER (new layer) - EV_FIREWALL_LEAK - EV_CORE_LOST
//   EV_FIREWALL_DOWN (firewall bonus, end bonus 0 or 1000, probes removed)
//   EV_COMBO_TIER (tier 1 to 4) - EV_BIT (changed bits, 1 = on, pattern) - EV_NIBBLE (half) - EV_WARN (index)
//   EV_POWER_END (kind) - EV_PROBE (index, value, lane) - EV_REJECT (0 empty field, 1 bit locked by autobit)
//   EV_FIRST (hint bit Config.HB_*, kind of packet or 0, index or -1)
//   EV_POWER_LOST (index, kind): a power-up reached the core; it bursts without effect and costs no ring.
// The index of a packet that was removed in a step can still be read (lane, y) until the next step: a freed place is
// used again in the same step only when no other place is free. When the list of events is full (16), new events are
// lost; a test program of the developers checks that this never happens.

namespace Rules {
    export const EV_SPAWN = 1, EV_HIT = 2, EV_MISS = 3, EV_LEAK = 4, EV_SPLIT = 5, EV_POWER = 6
    export const EV_WAVE_DONE = 7, EV_STONE = 8, EV_FIREWALL_LAYER = 9, EV_FIREWALL_DOWN = 10, EV_FIREWALL_LEAK = 11
    export const EV_CORE_LOST = 12, EV_COMBO_TIER = 13, EV_BIT = 14, EV_NIBBLE = 15, EV_WARN = 16
    export const EV_POWER_END = 17, EV_PROBE = 18,
        EV_REJECT = 19, EV_FIRST = 20, EV_POWER_LOST = 21
    // index that lowestMatch() returns for the active stone of the firewall (packets are 0 to PACKET_POOL - 1)
    export const TARGET_STONE = Config.PACKET_POOL

    const N = Config.PACKET_POOL
    const EV_MAX = 16
    const Q = 10000                                                     // unit of the positions: 1/10000 pixel
    const F_VIS = 1, F_WARN = 2, F_CHILD = 4, F_CARRIER = 8, F_PROBE = 16
    const NO_HOLD = -1000
    // hint bit for each kind of packet (in the order of Packet), 255 = none
    const HINT_OF = hex`ffff000102030506070809ff`

    // The packets, as lists side by side: place i of every list belongs to packet i (p = packet). pType kind, pVal
    // value, pAux second number, pLane lane, pYq height in 1/10000 px, pV speed in px/s, pHits hits so far, pFlags
    // marks (F_VIS visible, F_WARN in the warning zone, F_CHILD child of a splitter, F_CARRIER brings the hint about 8
    // bits, F_PROBE probe), pHold height where a held packet stops (NO_HOLD = it does not stop).
    let pType: number[] = [], pVal: number[] = []
    let pAux: number[] = [], pLane: number[] = [], pYq: number[] = []
    let pV: number[] = [], pHits: number[] = [], pFlags: number[] = [], pHold: number[] = []
    // The packets of the wave, made at the start of the wave (w = wave): kind, value, second number, lane; wPair 1 = it
    // comes together with the entry before it (a pair).
    let wType: number[] = [], wVal: number[] = [], wAux: number[] = []
    let wLane: number[] = [], wPair: number[] = []
    // stones of the firewall (s = stone): kind, value, second number, still there
    let sType: number[] = [], sVal: number[] = [], sAux: number[] = [], sAlive: number[] = []
    let evBuf: number[] = []
    let evHead = 0, evCount = 0, evDropped = 0

    let runMode = 0, runSeed = 1, curSector = 1, curWave = 1
    let pat = 0, nib = 0, eight = false, jam = 0, comboN = 0
    let tierN = 0, windowN = 0, flips = 0, scoreN = 0, coreN = 3
    let leaks = 0, misses = 0, hitsN = 0, bestComboN = 0
    let leakY = Config.LEAK_Y, warnY = Config.WARN_Y
    let scripted = false, firstMask = 0, carrierPending = false, freed = 0
    // windowHold: 0 the combo window runs, 1 it stands, 2 it stands until a packet can be seen
    let visY = Config.VISIBLE_Y, windowHold = 0, windowRest = 0
    let rng: Rng.Gen = null, firewallRng1: Rng.Gen = null,
        firewallRng2: Rng.Gen = null
    let waveTotal = 0, spawned = 0, spawnAcc = 0, spawnAt = 0
    let waveInterval = 0, waveV = 0, waveActive = false, waveDoneSent = true
    let firewallOn = false, firewallYq = 0, stonesN = 0, layerN = 0
    let layersN = 1, firewallSpeed10 = 0, firewallSpeed10L2 = 0
    let activeStone = 0, firewallArg = 1
    let probeOn = false, probeMax = 0, probeV = 0, probeAcc = 0, probeLane = 0
    let firewallShare: number[] = []                                   // N4 N8 H M X shares of the running firewall
    let overclockLeftMs = 0, autobitLeftMs = 0
    // Helper values of the wave generator (nothing new in memory): gT kind, gV value, gA second number, gI place in the
    // splitter list, gPrev last required pattern, gZeros zeros so far, gNormals normal packets so far, gStreak big
    // jumps in a row.
    let gT = 0, gV = 0, gA = 0, gI = 0, gPrev = -1, gZeros = 0, gNormals = 0, gStreak = 0
    let gHi8 = Config.N8_MAX // highest 8-bit value of the wave (4.1: 63, 4.2: 127, else 255)
    let tmp: number[] = []
    // Classes of values: 0 N4, 1 N8, 2 H, 3 M, 4 D, 5 X, 6 S (the order of the shares of a wave), 7 power-up. For each
    // class: kind, lowest and highest value. N4 takes the range of the wave, N8 goes from 16 to the highest value of
    // the wave (gHi8); for S the value is a place in Waves.SPLIT; for D and X the second number is rolled
    // after the value.
    const CLS_TYPE = hex`0101020304050600`
    const CLS_LO = hex`00100a0000000001`
    const CLS_HI = hex`0fff0f0f09090a0f`

    // Sets up the places of the packets once, at the start (then every read function has an answer for every place).
    // The lists of the wave, the stones and the events are written before they are read (genWave, setupLayer,
    // startFirewall, ev) and get their fixed size the first time they are used.
    export function init(): void {
        for (let i = 0; i < N; i++) {
            pVal[i] = 0; pAux[i] = 0; pLane[i] = 0; pYq[i] = 0; pV[i] = 0; pHits[i] = 0; pFlags[i] = 0
        }
        clearField()
        rng = new Rng.Gen(1)
    }

    function ev(code: number, a: number, b: number, c: number): void {
        if (evCount >= EV_MAX) { evDropped++; return }
        const o = ((evHead + evCount) % EV_MAX) * 4
        evBuf[o] = code; evBuf[o + 1] = a; evBuf[o + 2] = b; evBuf[o + 3] = c
        evCount++
    }

    // First time in this run that something new shows up: once per hint bit, never in a scripted run (the tutorial).
    // Game checks the bit in the save game.
    function reportFirst(bit: number, type: number, i: number): void {
        if (scripted || ((firstMask >> bit) & 1) != 0) return
        firstMask |= 1 << bit
        ev(EV_FIRST, bit, type, i)
    }

    export function startRun(mode: GameMode, sector: number, seed: number): void {
        runMode = mode; curSector = sector; curWave = 1; runSeed = seed == 0 ? 1 : seed
        clearField()
        pat = 0; nib = 0; eight = Waves.eightBit(mode, sector)
        jam = 0; comboN = 0; tierN = 0; windowN = 0; flips = 0
        scoreN = 0; coreN = Config.CORE_MAX; leaks = 0; misses = 0; hitsN = 0; bestComboN = 0
        leakY = Config.LEAK_Y; warnY = Config.WARN_Y; visY = Config.VISIBLE_Y
        windowHold = 0; windowRest = 0; scripted = false; overclockLeftMs = 0; autobitLeftMs = 0
        firstMask = 0; carrierPending = false; freed = 0
        waveActive = false; waveDoneSent = true; waveTotal = 0
        spawned = 0; firewallOn = false; probeOn = false
        evHead = 0; evCount = 0; evDropped = 0
    }

    // where packets leak and warn: tutorial 72 and 50, game 80 and 58 (startRun sets the game values again); ly = leak
    // line, wy = warning line
    export function setGeometry(ly: number, wy: number): void { leakY = ly; warnY = wy }
    // y from which a packet counts as visible (game 8 = Config.VISIBLE_Y, tutorial 21 below the text strip; startRun
    // sets it back)
    export function setVisibleY(y: number): void { visY = y }

    // ---- Wave generator ----

    function reqOf(t: number, v: number, a: number, hits: number): number {
        if (t == Packet.Mirror) return Config.MIRROR_MAX - v              // 15 - n, always 4 bits
        if (t == Packet.Xor) return v ^ a
        if (t == Packet.Double && hits > 0) return a                      // first the value, then the second number
        return v
    }

    function differentBits(a: number, b: number): number {
        let x = a ^ b, n = 0
        while (x) { n += x & 1; x >>= 1 }
        return n
    }

    // random value of a class (first the value, then the second number); N4 uses lo to hi of the wave
    function roll(cls: number, lo: number, hi: number): void {
        gT = CLS_TYPE[cls]; gA = 0
        gV = rng.range(cls == 0 ? lo : CLS_LO[cls],
            cls == 0 ? hi : cls == 1 ? gHi8 : CLS_HI[cls])
        if (cls == 4) {                                                 // two different values
            gA = rng.range(0, Config.DOUBLE_MAX - 1)
            if (gA >= gV) gA++
        } else if (cls == 5) {                                          // value ^ second number is never 0
            gA = rng.range(1, Config.XOR_MAX)
            if (gA == gV) gA = gA % Config.XOR_MAX + 1
        } else if (cls == 6) { gI = gV; gV = Waves.SPLIT[gI] }
    }

    // a fixed "+1" inside the range of the class (fixes a value without new random numbers)
    function bump(cls: number, lo: number, hi: number): void {
        const a = cls == 0 ? lo : CLS_LO[cls],
            b = cls == 0 ? hi : cls == 1 ? gHi8 : CLS_HI[cls]
        if (cls == 6) { gI = gI >= b ? a : gI + 1; gV = Waves.SPLIT[gI]; return }
        gV = gV >= b ? a : gV + 1
        if (gV == gA && (cls == 4 || cls == 5)) gV = gV >= b ? a : gV + 1
    }

    function pickClass(r: number, share: number[], n: number): number {
        let cls = 0, acc = share[0]
        while (cls < n - 1 && r >= acc) { cls++; acc += share[cls] }
        return cls
    }

    // Hard rules: at most one 0 for every ten normal packets started; never the same required pattern as the packet
    // before. Soft rule: never three big jumps in a row (all 4 bits change, or at least 7 of 8 bits); it is rolled
    // again once, then accepted.
    function violates(norm: boolean, soft: boolean): boolean {
        if (norm && gV == 0 && gZeros + 1 > ((gNormals + 10) / 10 | 0)) return true
        const r = reqOf(gT, gV, gA, 0)
        return r == gPrev
            || (soft && gPrev >= 0 && gStreak >= 2 && differentBits(r, gPrev) >= (eight ? 7 : 4))
    }

    function powerAt(d: Waves.WaveDef, pos: number): number {
        return d.power[1] == pos ? d.power[0] : d.power[3] == pos ? d.power[2] : 0
    }

    // The whole wave at its start: (1) kind, (2) value, (3) roll again once if a rule is broken, then fix it up, (4)
    // lane, (5) value of a power-up. How many random numbers are used depends only on the seed (never on the player or
    // on the hint bits), so a wave with the same seed is always the same. Pairs: every Config.PAIR_EVERY-th packet
    // takes the next entry along as its second packet: always normal (N4 or N8, by the mode; no random kind), in a lane
    // at least PAIR_LANE_GAP away from the first; never at the place of a power-up. round16 > 0 (first 8-bit wave): the
    // first round16 big numbers are multiples of 16.
    function genWave(d: Waves.WaveDef, seed: number, pairs: boolean, round16: number): void {
        rng = new Rng.Gen(seed)
        const lo = d.vmin, hi = Math.min(d.vmax, Config.MIRROR_MAX)
        gHi8 = Math.min(d.vmax, Config.N8_MAX)
        let last = (seed & 0xffff) % Config.LANES, groups = 0, second = false, n8 = 0
        gPrev = -1; gStreak = 0; gZeros = 0; gNormals = 0
        waveTotal = Math.min(d.count, Config.COUNT_CAP)
        for (let j = 0; j < waveTotal; j++) {
            const power = second ? 0 : powerAt(d, j + 1)
            const cls = second ? (eight ? 1 : 0) : pickClass(rng.range(0, 99), d.share, 7)
            roll(cls, lo, hi)
            if (power == 0) {
                const norm = cls <= 1
                if (violates(norm, true)) roll(cls, lo, hi)
                for (let g = 0; g < 300 && violates(norm, false); g++) bump(cls, lo, hi)
                if (cls == 1 && n8++ < round16) {
                    gV &= 0xf0   // 16, 32, 48 ... (class 1 starts at 16)
                    if (gV == gPrev) gV = gV + 16 > gHi8 ? 16 : gV + 16  // never the same pattern twice in a row
                }
                if (norm) { gNormals++; if (gV == 0) gZeros++ }
            }
            wPair[j] = second ? 1 : 0
            if (second) {   // a lane at least PAIR_LANE_GAP away from the first
                let n = 0
                for (let l = 0; l < Config.LANES; l++) {
                    if (Math.abs(l - last) >= Config.PAIR_LANE_GAP) n++
                }
                let k = rng.range(0, n - 1)
                for (let l = 0; l < Config.LANES; l++) {
                    if (Math.abs(l - last) >= Config.PAIR_LANE_GAP) {
                        if (k == 0) { last = l; break }
                        k--
                    }
                }
                second = false
            } else {
                last = (last + 1 + rng.range(0, Config.LANES - 2)) % Config.LANES
                groups++
                second = pairs && groups % Config.PAIR_EVERY == 0
                    && j + 1 < waveTotal && powerAt(d, j + 2) == 0
            }
            if (power != 0) {
                gT = power; gA = 0; gV = rng.range(Config.POWER_MIN, Config.POWER_MAX)
                for (let g = 0; g < 20 && gV == gPrev; g++) bump(7, 0, 0)
            }
            const r = reqOf(gT, gV, gA, 0)
            if (gPrev >= 0) gStreak = differentBits(r, gPrev) >= (eight ? 7 : 4) ? gStreak + 1 : 0
            gPrev = r
            wType[j] = gT; wVal[j] = gV; wAux[j] = gA; wLane[j] = last
        }
    }

    function beginWave(d: Waves.WaveDef, seed: number, pairs: boolean, round16: number): void {
        genWave(d, seed, pairs, round16)
        spawned = 0; spawnAcc = 0; spawnAt = Config.FIRST_SPAWN_MS * 100
        waveInterval = d.interval; waveV = d.v
        leaks = 0; misses = 0; waveActive = !scripted
        waveDoneSent = false; firewallOn = false; probeOn = false
        windowHold = 2 // the combo window waits for the first visible packet
        carrierPending = eight && ((firstMask >> Config.HB_8BIT) & 1) == 0
    }

    // campaign wave (seed from Waves); when the game switches into 8-bit mode, pattern and half go back to 0
    export function startWave(sector: number, wave: number): void {
        curSector = sector; curWave = wave
        const e = Waves.eightBit(runMode, sector)
        if (e != eight) { eight = e; pat = 0; nib = 0 }
        // pairs in waves 1.4 to 3.6; the first 8-bit wave (4.1) starts its big numbers with multiples of 16
        const first8 = e && wave == 1 && !Waves.eightBit(runMode, sector - 1)
        const idx = (sector - 1) * Config.WAVES_PER_SECTOR + wave
        beginWave(Waves.campaign(sector, wave), Waves.waveSeed(sector, wave),
            idx >= Config.PAIR_FROM_WAVE && idx <= Config.PAIR_TO_WAVE,
            first8 ? Config.N8_ROUND_FIRST : 0)
    }

    export function startEndlessWave(w: number): void {
        curWave = w
        if (!eight) { eight = true; pat = 0; nib = 0 }
        beginWave(Waves.endless(w), Waves.endlessWaveSeed(runSeed, w),
            w >= Config.PAIR_FROM_ENDLESS, 0)
    }

    // ---- Firewall ----

    // campaign: sector 1 to 5; endless: sector = number j of the endless firewall (wave / 5); layer 1 or 2
    export function startFirewall(sector: number, layer: number): void {
        const endless = runMode == GameMode.Endless
        const d = endless ? Waves.endlessFirewall(sector) : Waves.firewall(sector)
        firewallArg = sector
        if (!endless) curSector = sector
        firewallRng1 = new Rng.Gen(endless ? Waves.endlessFirewallSeed(runSeed, sector, 1)
            : Waves.firewallSeed(sector, 1))
        firewallRng2 = new Rng.Gen(endless ? Waves.endlessFirewallSeed(runSeed, sector, 2)
            : Waves.firewallSeed(sector, 2))
        stonesN = Math.min(d.k, Config.STONES_MAX); layersN = d.layers; firewallSpeed10L2 = d.speed10L2
        firewallSpeed10 = layer >= 2 ? d.speed10L2 : d.speed10
        probeOn = d.probes
        probeMax = endless && sector >= Config.ENDLESS_FIREWALL_FAST_J ? Config.PROBE_MAX_ENDLESS : Config.PROBE_MAX
        probeV = endless ? Waves.endless(Config.ENDLESS_FIREWALL_EVERY * sector).v
            : Waves.campaign(sector, Config.WAVES_PER_SECTOR).v
        probeAcc = 0; probeLane = 0
        for (let k = 0; k < 5; k++) firewallShare[k] = d.typeShare[k]
        leaks = 0; misses = 0
        waveActive = false
        firewallOn = true
        setupLayer(layer)
    }

    // stones of one layer: kinds by share (N4 N8 H M X), N4 values 1 to 15, never the same required pattern twice
    // side by side
    function setupLayer(layer: number): void {
        layerN = layer
        rng = layer >= 2 ? firewallRng2 : firewallRng1
        gHi8 = Config.N8_MAX // 8-bit stones of the firewall: 16 to 255
        let prev = -1
        for (let s = 0; s < Config.STONES_MAX; s++) {
            sAlive[s] = 0
            if (s >= stonesN) continue
            const k = pickClass(rng.range(0, 99), firewallShare, 5)
            const cls = k == 4 ? 5 : k                                     // X is class 5 in roll()
            roll(cls, 1, Config.MIRROR_MAX)
            for (let g = 0; g < 300 && reqOf(gT, gV, gA, 0) == prev; g++) {
                bump(cls, 1, Config.MIRROR_MAX)
            }
            prev = reqOf(gT, gV, gA, 0)
            sType[s] = gT; sVal[s] = gV; sAux[s] = gA; sAlive[s] = 1
        }
        activeStone = 0
        firewallYq = Config.FIREWALL_Y0 * Q
    }

    function nextActive(): void {
        activeStone = 0
        while (activeStone < stonesN && !sAlive[activeStone]) activeStone++
    }

    // The wall reached the core: the stones that are left are mixed (Fisher-Yates, with the seed), the wall goes back
    // to y 10, and the active stone is the one furthest left.
    function reshuffle(): void {
        let n = 0
        for (let s = 0; s < stonesN; s++) if (sAlive[s]) tmp[n++] = s
        for (let k = n - 1; k > 0; k--) {
            const s = tmp[k], q = tmp[rng.range(0, k)]
            const t = sType[s], v = sVal[s], a = sAux[s]
            sType[s] = sType[q]; sVal[s] = sVal[q]; sAux[s] = sAux[q]
            sType[q] = t; sVal[q] = v; sAux[q] = a
        }
        firewallYq = Config.FIREWALL_Y0 * Q
        nextActive()
    }

    function firewallDown(): void {
        firewallOn = false; probeOn = false
        const endless = runMode == GameMode.Endless
        const bonus = endless
            ? Config.ENDLESS_FIREWALL_BASE + Config.ENDLESS_FIREWALL_PER * Config.ENDLESS_FIREWALL_EVERY * firewallArg
            : Config.FIREWALL_PER_SECTOR * curSector
        const ending = !endless && curSector >= Config.SECTORS ? Config.ENDING_BONUS : 0
        addScore(bonus + ending)
        coreN = Config.CORE_MAX
        windowHold = 1 // combo window stands until the next wave
        let removed = 0                                                     // probes dissolve with the wall
        for (let i = 0; i < N; i++) if (pType[i] != Packet.None) { removePacket(i); removed++ }
        ev(EV_FIREWALL_DOWN, bonus, ending, removed)
    }

    function spawnProbe(): void {
        let n = 0
        for (let i = 0; i < N; i++) if (pType[i] != Packet.None && (pFlags[i] & F_PROBE)) n++
        const v = rng.range(Config.POWER_MIN, Config.POWER_MAX)             // probe values 1 to 15
        let ln = (probeLane + 1 + rng.range(0, Config.LANES - 2)) % Config.LANES
        if (n >= probeMax) return
        for (let k = 0; k < Config.LANES && laneBlocked(ln, Config.SPAWN_Y * Q, -1); k++) {
            ln = (ln + 1) % Config.LANES
        }
        if (laneBlocked(ln, Config.SPAWN_Y * Q, -1)) return
        const i = place(Packet.Normal, v, 0, ln, probeV, NO_HOLD, F_PROBE)
        if (i < 0) return
        probeLane = ln
        ev(EV_PROBE, i, v, ln)
    }

    // ---- Places of the packets ----

    function removePacket(i: number): void { pType[i] = Packet.None; freed |= 1 << i }

    // a free place, if possible not one freed in this step (its lane and y must stay readable for the events);
    // -1 if none
    function freeSlot(): number {
        let alt = -1
        for (let i = 0; i < N; i++) {
            if (pType[i] == Packet.None) {
                if (((freed >> i) & 1) == 0) return i
                if (alt < 0) alt = i
            }
        }
        return alt
    }

    // is there another packet in this lane closer than MIN_LANE_GAP_PX?
    function laneBlocked(ln: number, yq: number, except: number): boolean {
        for (let i = 0; i < N; i++) {
            if (i == except || pType[i] == Packet.None || pLane[i] != ln) continue
            const dy = pYq[i] - yq
            if (dy < Config.MIN_LANE_GAP_PX * Q && dy > -Config.MIN_LANE_GAP_PX * Q) return true
        }
        return false
    }

    function place(type: number, value: number, aux: number, ln: number, v: number, holdY: number,
        flags: number): number {
        const i = freeSlot()
        if (i < 0) return -1
        pType[i] = type; pVal[i] = value; pAux[i] = aux
        pLane[i] = ln; pYq[i] = Config.SPAWN_Y * Q; pV[i] = v
        pHits[i] = 0; pFlags[i] = flags; pHold[i] = holdY
        return i
    }

    // Tutorial: puts a packet at y -2. holdY: it sinks to this y and stays there (-1000 = no stop). Returns the
    // index or -1.
    export function spawnPacket(type: number, value: number, aux: number, ln: number, v: number,
        holdY: number): number {
        const i = place(type, value, aux, ln, v, holdY, scripted ? F_VIS : 0)
        if (i >= 0) ev(EV_SPAWN, i, type, value)
        return i
    }
    export function holdPacket(i: number, y: number): void { if (i >= 0 && i < N) pHold[i] = y }
    // tutorial: moves packet i to y pixels; above the visible y it counts as hidden (no target) until it sinks there
    export function setPacketY(i: number, y: number): void {
        if (i < 0 || i >= N) return
        pYq[i] = y * Q
        if (y >= visY) pFlags[i] |= F_VIS; else pFlags[i] &= ~F_VIS
    }
    // tutorial: combo back to 0 when a step is built (again), so no "x2" shows in steps 1 to 5
    export function clearCombo(): void { comboN = 0; tierN = 0; windowN = 0 }
    export function setPattern(p: number): void { pat = p & (eight ? 255 : 15) }
    export function setCore(n: number): void { coreN = Math.max(0, Math.min(Config.CORE_MAX, n)) }
    export function clearField(): void {
        for (let i = 0; i < N; i++) { pType[i] = Packet.None; pHold[i] = NO_HOLD }
    }
    // scripted: no waves and no EV_FIRST (the tutorial)
    export function setScripted(on: boolean): void { scripted = on; if (on) waveActive = false }

    // ---- Rules ----

    // required pattern: the only place of the hit rule
    export function required(i: number): number {
        if (i == TARGET_STONE) return reqOf(sType[activeStone], sVal[activeStone], sAux[activeStone], 0)
        return reqOf(pType[i], pVal[i], pAux[i], pHits[i])
    }

    // lowest visible thing (largest y; same y: smaller lane; a packet before the wall); match: only
    // if required() == pattern
    function lowest(match: boolean): number {
        let best = -1, bestY = -100000, bestLane = 99
        for (let i = 0; i < N; i++) {
            if (pType[i] == Packet.None || (pFlags[i] & F_VIS) == 0
                || (match && required(i) != pat)) continue
            const y = pYq[i]
            if (y > bestY || (y == bestY && pLane[i] < bestLane)) {
                best = i; bestY = y; bestLane = pLane[i]
            }
        }
        if (firewallOn && activeStone < stonesN
            && (!match || required(TARGET_STONE) == pat) && firewallYq > bestY) {
            best = TARGET_STONE
        }
        return best
    }
    // index of the target or -1 (lowest = largest y; same y: smaller lane); TARGET_STONE = active stone of the firewall
    export function lowestMatch(): number { return lowest(true) }

    // Base points by kind of packet: None 0, N 10, H 15, M 20, D 15, X 25, S 20, E, O and A 10 each, stone 50,
    // probe 10. They are the same as Config.SCORE_N, H, M, D, X, S, three times SCORE_POWER and SCORE_STONE; a test
    // program of the developers compares every entry with Config.
    const SCORE_OF = hex`000a0f140f19140a0a0a320a`

    function tierOf(c: number): number {
        let t = 0
        for (let k = 0; k < Config.COMBO_TIERS.length; k++) if (c >= Config.COMBO_TIERS[k]) t = k + 1
        return t
    }

    function addScore(p: number): void { scoreN = Math.min(Config.SCORE_MAX, scoreN + p) }

    // A (tests call it too): hit, miss (jam of 500 ms), or nothing when no packet can be seen (EV_REJECT)
    export function sendBeam(): void {
        if (!firewallOn && visibleCount() == 0) { ev(EV_REJECT, 0, 0, 0); return }
        const t = lowestMatch()
        if (t < 0) {
            jam = Config.JAM_MS; comboN = 0; tierN = 0; windowN = 0; misses++ // the flips since the last hit stay
            if (firewallOn) firewallYq += Config.FIREWALL_DROP_PX * Q
            ev(EV_MISS, 0, 0, 0)
            reportFirst(Config.HB_JAM, 0, -1)
            return
        }
        const bonus = flips == 1 ? Config.BIT_BONUS : 0                    // exactly one flip
        const fl = flips
        flips = 0
        comboN++; hitsN++
        if (comboN > bestComboN) bestComboN = comboN
        const nt = tierOf(comboN)
        if (nt > tierN) ev(EV_COMBO_TIER, nt, 0, 0)
        tierN = nt
        windowN = Config.COMBO_WINDOW_MS; windowRest = 0
        const ty = t == TARGET_STONE ? Packet.Stone : pType[t]
        const pts = (SCORE_OF[ty] + bonus) * (tierN + 1)
        addScore(pts)
        if (t == TARGET_STONE) {
            sAlive[activeStone] = 0
            firewallYq = Math.max(Config.FIREWALL_Y0 * Q, firewallYq - Config.FIREWALL_PUSH_PX * Q) // never above y 10
            ev(EV_STONE, activeStone, pts, fl)
            nextActive()
            if (activeStone >= stonesN) {
                if (layerN < layersN) {
                    firewallSpeed10 = firewallSpeed10L2
                    setupLayer(layerN + 1)
                    ev(EV_FIREWALL_LAYER, layerN, 0, 0)
                } else firewallDown()
            }
            return
        }
        ev(EV_HIT, t, pts, fl)
        if (ty == Packet.Double && pHits[t] == 0) { pHits[t] = 1; return } // stays, now it needs the second number
        pHits[t]++
        removePacket(t)
        if (ty == Packet.Split) split(t)
        else if (ty == Packet.Emp) {
            let mask = 0   // all packets burst, +10 each, no combo
            for (let i = 0; i < N; i++) {
                if (pType[i] != Packet.None) {
                    removePacket(i); mask |= 1 << i; addScore(Config.SCORE_EMP_EACH)
                }
            }
            ev(EV_POWER, ty, t, mask)
        } else if (ty == Packet.Overclock) {
            overclockLeftMs = Config.OVERCLOCK_MS; ev(EV_POWER, ty, t, 0)
        } else if (ty == Packet.Autobit) {
            autobitLeftMs = Config.AUTOBIT_MS; ev(EV_POWER, ty, t, 0)
        }
    }

    // Children of a splitter: hi = highest bit, to the left; lo = the rest, to the right. If that lane is taken (closer
    // than MIN_LANE_GAP_PX), the child takes the next free lane in the same direction; no free lane -> no child. Only
    // one free place -> only lo; none -> no child.
    function split(t: number): void {
        const v = pVal[t], ln = pLane[t], y = pYq[t]
        let hi = 8
        while ((v & hi) == 0) hi >>= 1
        let free = 0
        for (let i = 0; i < N; i++) if (pType[i] == Packet.None && ((freed >> i) & 1) == 0) free++
        let iHi = -1, iLo = -1
        if (free >= 2) iHi = child(hi, ln == 0 ? 0 : ln - 1, -1, t)
        if (free >= 1) iLo = child(v - hi, ln == Config.LANES - 1 ? ln : ln + 1, 1, t)
        ev(EV_SPLIT, t, iHi, iLo)
    }

    function child(value: number, ln: number, dir: number, parent: number): number {
        while (ln >= 0 && ln < Config.LANES && laneBlocked(ln, pYq[parent], parent)) ln += dir
        if (ln < 0 || ln >= Config.LANES) return -1
        const i = place(Packet.Normal, value, 0, ln, pV[parent], NO_HOLD, F_VIS | F_CHILD)
        if (i >= 0) pYq[i] = pYq[parent]
        return i
    }

    // bits locked by autobit: cell 8 (4 bits) or the whole left half (8 bits)
    function lockMask(): number { return autobitLeftMs > 0 ? (eight ? 0xf0 : 8) : 0 }

    // flips one bit of the active half (bit = 8, 4, 2 or 1); a bit held by autobit is refused (no flip)
    export function toggle(bit: number): void {
        const b = eight && nib == 1 ? bit << 4 : bit
        if (b & lockMask()) { ev(EV_REJECT, 1, b, 0); return }
        pat ^= b; flips++
        ev(EV_BIT, b, (pat & b) != 0 ? 1 : 0, pat)
    }
    // B in 4-bit mode: all bits off, counts as 4 flips; nothing to clear -> nothing happens
    export function clearBits(): void {
        const keep = lockMask()
        if ((pat & ~keep) == 0) return
        const ch = pat & ~keep
        pat &= keep; flips += Config.FLIPS_CLEAR_4BIT
        ev(EV_BIT, ch, 0, pat)
    }
    // B in 8-bit mode: the other half, counts no flip
    export function switchNibble(): void {
        nib = 1 - nib; flips += Config.FLIPS_NIBBLE; ev(EV_NIBBLE, nib, 0, 0)
    }

    // one fixed step: ms = 10; pressed = key bits (only in the first step of a frame); speedPct 100 = normal speed
    export function step(ms: number, pressed: number, speedPct: number): void {
        freed = 0
        // real-time clocks first: after a miss in step k, A works again in step k + 50 (500 ms)
        if (jam > 0) jam = Math.max(0, jam - ms)
        // the firewall sinks: the window runs again
        if (windowHold != 0 && firewallOn && ms > 0 && speedPct > 0) windowHold = 0
        // only while a target can be seen
        if (windowN > 0 && windowHold == 0 && (firewallOn || visibleCount() > 0)) {
            windowRest += ms * speedPct
            const d = Math.idiv(windowRest, 100)
            windowRest -= d * 100; windowN -= d
            if (windowN <= 0) { windowN = 0; comboN = 0; tierN = 0 }    // silent
        }
        if (overclockLeftMs > 0) {
            overclockLeftMs = Math.max(0, overclockLeftMs - ms)
            if (overclockLeftMs == 0) ev(EV_POWER_END, Packet.Overclock, 0, 0)
        }
        if (autobitLeftMs > 0) {
            autobitLeftMs = Math.max(0, autobitLeftMs - ms)
            if (autobitLeftMs == 0) ev(EV_POWER_END, Packet.Autobit, 0, 0)
        }
        if (pressed) {
            if (pressed & Input.L) toggle(8)
            if (pressed & Input.U) toggle(4)
            if (pressed & Input.D) toggle(2)
            if (pressed & Input.R) toggle(1)
            if (pressed & Input.B) { if (eight) switchNibble(); else clearBits() }
            if ((pressed & Input.A) && jam == 0) sendBeam()              // A during the jam is lost
        }
        // packets sink (held packets stop at their hold y and keep blinking in the warning zone)
        const visq = visY * Q, warnq = warnY * Q,
            leakq = leakY * Q, f10 = Math.idiv(ms * speedPct, 10)
        for (let i = 0; i < N; i++) {
            const t = pType[i]
            if (t == Packet.None) continue
            const oy = pYq[i], hold = pHold[i] * Q
            let ny = oy + pV[i] * f10
            if (hold > NO_HOLD * Q && ny >= hold) ny = Math.max(oy, hold)
            pYq[i] = ny
            const f = pFlags[i]
            if ((f & F_VIS) == 0 && ny >= visq) {
                pFlags[i] |= F_VIS
                if (windowHold == 2) windowHold = 0 // first visible packet: the combo window runs
                const hb = HINT_OF[t]
                if (hb != 255) reportFirst(hb, t, i)
                if (f & F_CARRIER) reportFirst(Config.HB_8BIT, t, i)
            }
            if ((f & F_WARN) == 0 && ny >= warnq) { pFlags[i] |= F_WARN; ev(EV_WARN, i, 0, 0) }
            if (ny >= leakq) {
                removePacket(i)
                // power-ups cost no ring
                if (t >= Packet.Emp && t <= Packet.Autobit) ev(EV_POWER_LOST, i, t, 0)
                else leakCore(i)
            }
        }
        // the firewall sinks; a probe every 4 s (slowed down like the sinking)
        if (firewallOn) {
            firewallYq += Math.idiv(firewallSpeed10 * f10, 10)
            if (firewallYq >= leakq) {
                ev(EV_FIREWALL_LEAK, 0, 0, 0)
                reshuffle()
                leakCore(-1)
            }
            if (probeOn) {
                probeAcc += ms * speedPct
                if (probeAcc >= Config.PROBE_MS * 100) { probeAcc -= Config.PROBE_MS * 100; spawnProbe() }
            }
        }
        // new packets of the wave (the first after 600 ms, then one every interval); a blocked lane or a
        // full list waits
        if (waveActive && spawned < waveTotal) {
            spawnAcc += ms * speedPct
            if (spawnAcc >= spawnAt
                && !laneBlocked(wLane[spawned], Config.SPAWN_Y * Q, -1)) {
                const j = spawned
                const i = place(wType[j], wVal[j], wAux[j], wLane[j], waveV, NO_HOLD,
                    carrierPending && j == 0 ? F_CARRIER : 0)
                if (i >= 0) {
                    spawned++
                    spawnAcc -= spawnAt; spawnAt = waveInterval * 100
                    ev(EV_SPAWN, i, wType[j], wVal[j])
                    if (spawned < waveTotal && wPair[spawned]) spawnSecond(j)
                }
            }
        }
        if (waveActive && !waveDoneSent && spawned >= waveTotal && count() == 0) {
            waveDoneSent = true
            windowHold = 1 // combo window stands until the next target
            // wave bonus and one ring back: the rules book every point, Game only shows them
            let bonus = 0
            if (leaks == 0) {
                const endless = runMode == GameMode.Endless
                bonus = endless ? Config.ENDLESS_WAVE_BASE + Config.ENDLESS_WAVE_PER * curWave
                    : Config.WAVE_CLEAN_PER_SECTOR * curSector
                if (misses == 0) bonus += endless ? Config.ENDLESS_PERFECT : Config.PERFECT_PER_SECTOR * curSector
                coreN = Math.min(Config.CORE_MAX, coreN + 1)
                addScore(bonus)
            }
            ev(EV_WAVE_DONE, leaks, misses, bonus)
        }
        // autobit: the locked bits follow the required pattern of the lowest packet or active stone (no flips)
        const lm = lockMask()
        if (lm) {
            const best = lowest(false)
            if (best >= 0) {
                const np = (pat & ~lm) | (required(best) & lm)
                if (np != pat) {
                    const ch = np ^ pat; pat = np
                    ev(EV_BIT, ch, (pat & ch) != 0 ? 1 : 0, pat)
                }
            }
        }
    }

    // Second packet of a pair: same height as entry j, in its own lane or the next free one at least PAIR_LANE_GAP away
    // from j. No free lane or a full list: it is left out, and the wave goes on without it.
    function spawnSecond(j: number): void {
        const k = spawned
        spawned++
        for (let n = 0; n < Config.LANES; n++) {
            const ln = (wLane[k] + n) % Config.LANES
            if (Math.abs(ln - wLane[j]) < Config.PAIR_LANE_GAP
                || laneBlocked(ln, Config.SPAWN_Y * Q, -1)) continue
            const i = place(wType[k], wVal[k], wAux[k], ln, waveV, NO_HOLD, 0)
            if (i >= 0) ev(EV_SPAWN, i, wType[k], wVal[k])
            return
        }
    }

    function leakCore(i: number): void {
        comboN = 0; tierN = 0; windowN = 0; leaks++
        const before = coreN
        if (!Config.NO_RING_LOSS && coreN > 0) coreN--
        ev(EV_LEAK, i, coreN, 0)
        reportFirst(Config.HB_LEAK, 0, i)
        if (coreN == 0 && before > 0) ev(EV_CORE_LOST, 0, 0, 0)
    }

    export function pattern(): number { return pat }
    export function nibble(): number { return nib }
    export function eightBit(): boolean { return eight }
    export function jamMs(): number { return jam }
    export function combo(): number { return comboN }
    export function tier(): number { return tierN }                     // 0 to 4 (multiplier = tier + 1)
    export function windowMs(): number { return windowN }
    export function flipsSinceHit(): number { return flips }
    export function score(): number { return scoreN }
    export function core(): number { return coreN }
    export function leaksThisWave(): number { return leaks }
    export function missesThisWave(): number { return misses }
    export function hitsTotal(): number { return hitsN }
    export function bestCombo(): number { return bestComboN }
    // number of packets on the list, hidden ones too (to look at every packet, ask packetAlive for each
    // place below Config.PACKET_POOL)
    export function count(): number {
        let n = 0
        for (let i = 0; i < N; i++) if (pType[i] != Packet.None) n++
        return n
    }
    // number of visible packets (y >= visible y)
    export function visibleCount(): number {
        let n = 0
        for (let i = 0; i < N; i++) if (pType[i] != Packet.None && (pFlags[i] & F_VIS) != 0) n++
        return n
    }
    // the combo window stands (between waves, before the firewall sinks, no target can be seen)
    export function windowHeld(): boolean { return windowHold != 0 || !(firewallOn || visibleCount() > 0) }
    export function packetType(i: number): number { return pType[i] }
    export function packetValue(i: number): number { return pVal[i] }
    export function packetAux(i: number): number { return pAux[i] }
    export function packetLane(i: number): number { return pLane[i] }
    // pixels, rounded down (also above the screen, where y is negative). Math.idiv stays a whole number; a / b would
    // put a new number into the memory for every packet in every frame
    function toPx(q: number): number { return Math.idiv(q + 100 * Q, Q) - 100 }
    export function packetY(i: number): number { return toPx(pYq[i]) }
    export function packetHits(i: number): number { return pHits[i] }
    export function packetWarn(i: number): boolean { return (pFlags[i] & F_WARN) != 0 }
    export function packetAlive(i: number): boolean { return pType[i] != Packet.None }
    // firewall probe
    export function packetProbe(i: number): boolean { return (pFlags[i] & F_PROBE) != 0 }
    export function firewallActive(): boolean { return firewallOn }
    export function firewallY(): number { return toPx(firewallYq) }
    export function stoneCount(): number { return stonesN }
    export function firewallLayer(): number { return layerN }
    export function stoneAlive(i: number): boolean { return sAlive[i] != 0 }
    export function stoneValue(i: number): number { return sVal[i] }
    export function stoneType(i: number): number { return sType[i] }
    export function stoneAux(i: number): number { return sAux[i] }
    export function firewallActiveStone(): number { return activeStone }
    export function waveDone(): boolean { return waveActive && waveDoneSent }
    export function spawnedCount(): number { return spawned }
    export function waveCount(): number { return waveTotal }
    // Packets of the wave made by the generator (for checks): field 0 kind, 1 value, 2 second number, 3 lane, 4 pair of
    // entry j (pair: 1 = the second packet of a pair)
    export function waveEntry(j: number, field: number): number {
        return field == 0 ? wType[j] : field == 1 ? wVal[j] : field == 2 ? wAux[j]
            : field == 3 ? wLane[j] : wPair[j]
    }
    export function overclockMs(): number { return overclockLeftMs }
    export function autobitMs(): number { return autobitLeftMs }
    export function events(): number { return evCount }
    // field 0 code, 1 a, 2 b, 3 c of event i (0 = oldest)
    export function event(i: number, field: number): number {
        return evBuf[((evHead + i) % EV_MAX) * 4 + field]
    }
    export function clearEvents(): void { evHead = 0; evCount = 0 }
    export function droppedEvents(): number { return evDropped }
}
