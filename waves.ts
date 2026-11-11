// Data of the waves and the firewalls. Only data and whole-number math; besides the hex tables no MakeCode functions.
//
// Campaign table: one hex table, 16 bytes per wave, waves 1.1 to 5.6 in order (sector.wave):
//   count, v px/s, interval / 50 ms, vmin, vmax, shares N4 N8 H M D X S (%), kind 1, pos 1, kind 2, pos 2
// Kind = the power-up of the wave: Packet.Emp 7, Overclock 8, Autobit 9, 0 = none; pos 1 to count = its place in the
// wave. Every time between two packets is a multiple of 50 ms, so interval / 50 fits into one byte.
//
// Firewall table: 10 bytes per sector: k (number of stones), layers, speed10 of layer 1, speed10 of layer 2, probes,
// shares N4 N8 H M X (%).
//
// Short names of the packet kinds: N4 normal 4-bit, N8 normal 8-bit, H hex, M mirror, D double, X XOR, S splitter.

namespace Waves {
    export class WaveDef {
        count: number; v: number; interval: number
        vmin: number; vmax: number          // range of the values of normal packets
        share: number[]                     // N4, N8, H, M, D, X, S in %
        power: number[]                     // [kind, position, kind, position], 0 = none
        constructor() {
            this.count = 0; this.v = 0; this.interval = 0; this.vmin = 0; this.vmax = 0
            this.share = [0, 0, 0, 0, 0, 0, 0]; this.power = [0, 0, 0, 0]
        }
    }
    export class FirewallDef {
        k: number; layers: number
        speed10: number     // px/s x 10 (layer 1)
        speed10L2: number   // px/s x 10 of layer 2 (sector 5: 3.5 px/s)
        probes: boolean
        typeShare: number[] // N4, N8, H, M, X in %
        constructor() {
            this.k = 0; this.layers = 1; this.speed10 = 0; this.speed10L2 = 0
            this.probes = false; this.typeShare = [0, 0, 0, 0, 0]
        }
    }

    const CAMPAIGN = hex`
        06093401076400000000000000000000 080a30010f6400000000000000000000 0a0b2c010f6400000000000000000000
        0a0c28000f6400000000000007050000 0c0d26000f6400000000000000000000 0c0e24000f6400000000000007080000
        080c28000f3c00280000000000000000 0a0d26000f3c00280000000000000000 0a0d26000f32001e1400000008060000
        0c0e24000f2d001e1900000000000000 0c0f22000f28001e1e00000007070000 0e1020000f28001e1e000000080a0000
        0a0f24000f2d000f0f19000000000000 0c1022000f28000f1419000007060000 0c1022000f23000f0f0f140000000000
        0e1120000f1e000f0f14140009070000 0e121f000f1e000a1414140008090000 10121e000f1e000a14141400070b0000
        0a0c34003f3c28000000000000000000 0c0d30007f3232000000000008060000 0c0e2e00ff282d000000000f00000000
        0e0f2c00ff1e2d000000001909080000 0e102a00ff1e2d000000001908090000 10112800ff19320000000019070b0000
        0e102800ff141e0a0a0a0a0a08070000 0e112600ff141e0a0a0a0a0a07080000 10112400ff0f1e0a0a0a0f0a09090000
        10132200ff0f1e0a0a0a0f0a070a0000 12142000ff0f1e0a0a0a0f0a080c0000 14151e00ff0f1e0a0a0a0f0a070e0907`
    const FIREWALLS = hex`
        04011e1e006400000000 05012323013200320000 06012828012800001e1e 06011919011e46000000 06021e23010f280f0f0f`
    // Shares of the packet kinds in endless: ENDLESS_A (like wave 5.3) up to wave 20, then they move slowly to
    // ENDLESS_B until wave 40. N8 gets what is left to 100 %.
    const ENDLESS_A = hex`0f1e0a0a0a0f0a`
    const ENDLESS_B = hex`0032050f051405`
    // where each kind of packet shows up first, as pairs [sector, wave] in the order of Packet; wave 7 =
    // at the firewall
    const FIRST = hex`0000 0101 0201 0203 0301 0303 0403 0104 0203 0304 0107 0207`

    // values of a splitter: at least two bits set; the wave generator picks one of these 11 with a random number
    export const SPLIT = hex`03050607090a0b0c0d0e0f`

    const wd = new WaveDef()
    const bd = new FirewallDef()

    function fillWave(o: number): WaveDef {
        wd.count = CAMPAIGN[o]; wd.v = CAMPAIGN[o + 1]; wd.interval = CAMPAIGN[o + 2] * 50
        wd.vmin = CAMPAIGN[o + 3]; wd.vmax = CAMPAIGN[o + 4]
        for (let k = 0; k < 7; k++) wd.share[k] = CAMPAIGN[o + 5 + k]
        for (let k = 0; k < 4; k++) wd.power[k] = CAMPAIGN[o + 12 + k]
        return wd
    }

    // sector 1 to 5, wave 1 to 6; fills one object that is used again and again and returns it (nothing new is
    // made per call)
    export function campaign(sector: number, wave: number): WaveDef {
        const s = Math.max(1, Math.min(Config.SECTORS, sector))
        const w = Math.max(1, Math.min(Config.WAVES_PER_SECTOR, wave))
        return fillWave(((s - 1) * Config.WAVES_PER_SECTOR + w - 1) * 16)
    }

    // sector 1 to 5
    export function firewall(sector: number): FirewallDef {
        const o = (Math.max(1, Math.min(Config.SECTORS, sector)) - 1) * 10
        bd.k = FIREWALLS[o]; bd.layers = FIREWALLS[o + 1]; bd.speed10 = FIREWALLS[o + 2]
        bd.speed10L2 = FIREWALLS[o + 3]; bd.probes = FIREWALLS[o + 4] != 0
        for (let k = 0; k < 5; k++) bd.typeShare[k] = FIREWALLS[o + 5 + k]
        return bd
    }

    // endless wave w (from 1): count, speed and time between packets follow the formulas in config.ts
    export function endless(w: number): WaveDef {
        wd.count = Math.min(Config.ENDLESS_COUNT_BASE + ((w / Config.ENDLESS_COUNT_DIV) | 0),
            Config.COUNT_CAP)
        wd.v = Math.min(Config.ENDLESS_V_BASE + ((w / Config.ENDLESS_V_DIV) | 0), Config.V_CAP_8BIT)
        wd.interval = Math.max(Config.ENDLESS_INTERVAL_BASE - Config.ENDLESS_INTERVAL_STEP * w,
            Config.INTERVAL_MIN)
        wd.vmin = 0; wd.vmax = Config.N8_MAX
        const f = Math.min(Math.max(w - Config.ENDLESS_MIX_FROM, 0),
            Config.ENDLESS_MIX_TO - Config.ENDLESS_MIX_FROM)
        let sum = 0
        for (let k = 0; k < 7; k++) {
            if (k == 1) continue
            const a = ENDLESS_A[k], b = ENDLESS_B[k]
            wd.share[k] = a + (((b - a) * f / (Config.ENDLESS_MIX_TO - Config.ENDLESS_MIX_FROM)) | 0)
            sum += wd.share[k]
        }
        wd.share[1] = 100 - sum
        const m = w % 3
        // w % 3: 1 overclock, 2 autobit, 0 EMP (no EMP in wave 1)
        wd.power[0] = m == 1 ? Packet.Overclock : m == 2 ? Packet.Autobit : Packet.Emp
        wd.power[1] = wd.count >> 1
        wd.power[2] = 0; wd.power[3] = 0
        return wd
    }

    // endless firewall j = w / 5. speed10 cannot hold 2.75 px/s (j = 1): it becomes 28.
    export function endlessFirewall(j: number): FirewallDef {
        bd.k = Math.min(Config.ENDLESS_STONES_START + j, Config.STONES_MAX)
        bd.layers = j >= 2 ? 2 : 1
        const s100 = j >= Config.ENDLESS_FIREWALL_FAST_J ? Config.ENDLESS_FIREWALL_SPEED100_FAST
            : Math.min(Config.ENDLESS_FIREWALL_SPEED100_BASE + Config.ENDLESS_FIREWALL_SPEED100_PER * j,
                Config.ENDLESS_FIREWALL_SPEED100_FAST)
        bd.speed10 = ((s100 + 5) / 10) | 0
        bd.speed10L2 = bd.speed10
        bd.probes = j >= 2
        const o = 4 * 10                                                    // shares of the packet kinds like sector 5
        for (let k = 0; k < 5; k++) bd.typeShare[k] = FIREWALLS[o + 5 + k]
        return bd
    }

    // 8-bit mode: from sector 4 on, and always in endless
    export function eightBit(mode: GameMode, sector: number): boolean {
        return mode == GameMode.Endless || ((mode == GameMode.Campaign) && sector >= 4)
    }

    export function waveSeed(sector: number, wave: number): number {
        return Config.SEED_WAVE_BASE + Config.SEED_WAVE_SECTOR * sector
            + Config.SEED_WAVE_WAVE * wave
    }
    export function firewallSeed(sector: number, layer: number): number {
        return Config.SEED_FIREWALL_BASE + Config.SEED_FIREWALL_SECTOR * sector + layer
    }
    export function endlessWaveSeed(runSeed: number, w: number): number {
        const s = (runSeed ^ (Config.SEED_ENDLESS_MIX * w)) | 0
        return s == 0 ? 1 : s
    }

    // endless firewall j (after wave 5 j), layer 1 or 2: made from the seed of the run like the waves, never 0
    export function endlessFirewallSeed(runSeed: number, j: number, layer: number): number {
        const s = endlessWaveSeed(runSeed, Config.ENDLESS_FIREWALL_EVERY * j) ^ firewallSeed(0, layer)
        return s == 0 ? 1 : s
    }

    // "N" -> Packet.Normal and so on (the letters of the wave tables: N H M D X S E O A B); unknown -> Packet.None
    export function codeOf(ch: string): number {
        const i = "NHMDXSEOAB".indexOf(ch)
        return i < 0 ? Packet.None : i + 1
    }

    // [sector, wave] where a kind of packet shows up first; wave 7 = firewall. Only the test programs of the
    // developers use it.
    export function firstAppearance(type: number): number[] {
        const t = type >= 0 && type <= Packet.Probe ? type : 0
        return [FIRST[2 * t], FIRST[2 * t + 1]]
    }
}
