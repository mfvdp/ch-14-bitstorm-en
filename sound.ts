// Sound effects, the music of the intro and the little tune of the title. The namespace is Sound, because Audio belongs
// to the template.
//
// A sound effect is a constant Sound.X = fx(hex`...`), made with Audio.define(priority, wave, [hz0, hz1, ms, ...]): one
// wave form, up to four steps, pitches from 880 to 2794 Hz. When two effects want to play at the same time, the higher
// priority wins. The template adds the fade-out at the end and makes each sound for every volume step.
//
// Only fx and Audio.define run at the top level of this file. Play an effect with Audio.play(Sound.X), a
// hit with Sound.hit(tier).
//
// The idea of the sounds: every flip clicks (on: G6 high, off: D6 low), the beam pulls down (D7 -> D6), the hit answers
// with two notes that rise with the combo tier, MISS falls with a sawtooth sound. CORE_LOST also falls with a sawtooth
// sound, but it only comes at the end of a run.
//
// The music of the intro is the table INTRO_NOTES further down.

namespace Sound {
    // Byte 0 priority, byte 1 wave form, then the steps [hz0, hz1, ms, ...] as numbers of 2 bytes, low byte first (up
    // to 4 steps). The line above each effect shows the same numbers in plain form: priority, wave form, steps.
    function fx(b: Buffer): number {
        const steps: number[] = []
        for (let o = 2; o < b.length; o += 2) steps.push(b.getNumber(NumberFormat.UInt16LE, o))
        return Audio.define(b[0], b[1], steps)
    }
    // 1 SQUARE [1568,1568,25]
    export const BIT_ON = fx(hex`010f200620061900`)
    // 1 SQUARE [1175,1175,25]
    export const BIT_OFF = fx(hex`010f970497041900`)
    // 1 SQUARE [1319,988,50]
    export const CLEAR = fx(hex`010f2705dc033200`)
    // 1 SQUARE [1046,1046,20,1568,1568,30]
    export const NIBBLE = fx(hex`010f160416041400200620061e00`)
    // 3 SQUARE [2349,1175,30,1046,1046,40,1319,1319,50]
    export const HIT_1 = fx(hex`030f2d0997041e00160416042800270527053200`)
    // 3 SQUARE [2349,1175,30,1319,1319,40,1568,1568,50]
    export const HIT_2 = fx(hex`030f2d0997041e00270527052800200620063200`)
    // 3 SQUARE [2349,1175,30,1568,1568,40,2093,2093,50]
    export const HIT_3 = fx(hex`030f2d0997041e002006200628002d082d083200`)
    // 3 SQUARE [2349,1175,30,2093,2093,40,2637,2637,50]
    export const HIT_4 = fx(hex`030f2d0997041e002d082d0828004d0a4d0a3200`)
    // 3 SQUARE [2349,1175,30,2637,2637,40,2794,2794,50]
    export const HIT_5 = fx(hex`030f2d0997041e004d0a4d0a2800ea0aea0a3200`)
    // 3 SQUARE [2349,1175,30,2093,2093,40,2637,2637,40,2093,2093,40]
    export const BONUS = fx(hex`030f2d0997041e002d082d0828004d0a4d0a28002d082d082800`)
    // 4 SQUARE [1046,1046,50,1319,1319,50,1568,1568,50,2093,2093,80]
    export const COMBO_UP = fx(hex`040f1604160432002705270532002006200632002d082d085000`)
    // 4 SAW [1175,880,150]
    export const MISS = fx(hex`0402970470039600`)
    // 2 SQUARE [988,988,30,1046,1046,30,988,988,30]
    export const REJECT = fx(hex`020fdc03dc031e00160416041e00dc03dc031e00`)
    // 2 SQUARE [2093,2093,30]
    export const WARN = fx(hex`020f2d082d081e00`)
    // 5 NOISE [1046,880,200,880,880,100]
    export const LEAK = fx(hex`051216047003c800700370036400`)
    // 6 SAW [1319,880,400,880,880,200]
    export const CORE_LOST = fx(hex`060227057003900170037003c800`)
    // 3 SQUARE [1568,1976,60,1976,1568,60]
    export const SPLIT = fx(hex`030f2006b8073c00b80720063c00`)
    // 5 NOISE [2093,1046,250,1046,1046,100]
    export const EMP = fx(hex`05122d081604fa00160416046400`)
    // 4 SINE [1568,1046,300]
    export const OVERCLOCK = fx(hex`0403200616042c01`)
    // 4 SQUARE [1319,1319,40,1760,1760,40,1319,1319,40]
    export const AUTOBIT = fx(hex`040f270527052800e006e0062800270527052800`)
    // 2 SQUARE [1319,988,60]
    export const POWER_END = fx(hex`020f2705dc033c00`)
    // 5 SQUARE [1319,1319,60,1568,1568,60,2093,2093,120]
    export const WAVE_CLEAN = fx(hex`050f270527053c00200620063c002d082d087800`)
    // 5 SINE [1568,1568,60,1976,1976,60,2637,2637,60,2637,2637,120]
    export const PERFECT = fx(hex`0503200620063c00b807b8073c004d0a4d0a3c004d0a4d0a7800`)
    // 3 SQUARE [1046,1046,60]
    export const COUNTDOWN = fx(hex`030f160416043c00`)
    // 5 SAW [880,880,200,988,988,200,1046,1046,300]
    export const FIREWALL_IN = fx(hex`050270037003c800dc03dc03c800160416042c01`)
    // 4 SQUARE [1976,1976,40,2637,2637,60]
    export const STONE_HIT = fx(hex`040fb807b80728004d0a4d0a3c00`)
    // 5 SAW [1046,1319,150]
    export const FIREWALL_LAYER = fx(hex`0502160427059600`)
    // 6 SINE [1046,1046,80,1319,1319,80,1568,1568,80,2093,2637,300]
    export const FIREWALL_DOWN = fx(hex`06031604160450002705270550002006200650002d084d0a2c01`)
    // 6 SQUARE [1568,1568,90,1976,1976,90,2349,2349,90,2637,2637,180]
    export const SECTOR_CLEAR = fx(hex`060f200620065a00b807b8075a002d092d095a004d0a4d0ab400`)
    // 4 SINE [2093,2093,60,2637,2637,120]
    export const HINT = fx(hex`04032d082d083c004d0a4d0a7800`)
    // 6 SINE [1046,1046,120,1319,1319,120,1568,1568,120,2093,2093,400]
    export const ENDING = fx(hex`06031604160478002705270578002006200678002d082d089001`)

    // hit sound for combo tier 1 to 5 (each one starts with the 30 ms sound of the beam)
    export function hit(tier: number): void {
        Audio.play(tier <= 1 ? HIT_1 : tier == 2 ? HIT_2
            : tier == 3 ? HIT_3 : tier == 4 ? HIT_4 : HIT_5)
    }

    // Music of the intro: 120 notes at times from 0 to 58 000 ms of the intro. Each note has 11 bytes: time (2 bytes),
    // wave form (1), envelope (1: 0 = plucked, 1 = smooth), pitch in Hz (2), length in ms (2), volume / 10 (1), pitch
    // at the end in Hz (2). Numbers with 2 bytes are stored low byte first. A program of the developers wrote this
    // table from a list of notes that is easier to read.
    const INTRO_NOTES = hex`
        58020f00b807140032b807 94020f00b807140032b807 d0020f00b807140032b807 d0070f00b807140032b807 0c080f00b807140032b807 48080f00b807140032b807 100e0f00b807140032b807 4c0e0f00b807140032b807
        880e0f00b807140032b807 88130f00b807140032b807 c4130f00b807140032b807 00140f00b807140032b807 70170f01e0062c01502705 00190f01e0062c01502705 401f0301160490011e1604 34210301270590011e2705
        28230301160490011e1604 1c250301270590011e2705 10270301160490011e1604 04290301270590011e2705 f82a0301160490011e1604 ec2c0301270590011e2705 e02e0301160490011e1604 d4300301270590011e2705
        c8320f00e00696005ae006 c832120020065000462006 c2330f00270596005a2705 bc340f00e00696005ae006 b6350f00270596005a2705 b0360f00e00696005ae006 aa370f00270596005a2705 803e03012006dc05327003
        50460f0097042800329704 e0470f0097042800329704 70490f0097042800329704 004b0f0097042800329704 904c0f0097042800329704 204e0f0097042800329704 b04f0f0097042800329704 40510f0097042800329704
        0852120020067800642006 62520200e0069001467003 e457120020067800642006 3e580200e0069001467003 c05d0f009704c800329704 505f0f007003c800357003 e0600f009704c800399704 70620f007003c8003c7003
        00640f009704c8003f9704 90650f007003c800437003 20670f009704c800469704 b0680f007003c800497003 406a0f009704c8004d9704 d06b0f007003c800507003 1c700200e0062c013c1604 f8750200e0062c013c1604
        d084120070032c015a7003 d084020027059001507003 ac8a120070032c015a7003 ac8a020027059001507003 a08c0200e0062c013c1604 f88e0200e0062c013c1604 50910200e0062c013c1604 a8930200e0062c013c1604
        00960200e0062c013c1604 58980200e0062c013c1604 989e0301160490013c2006 1ca20f0016043c00501604 3ca50f0027053c00502705 5ca80f0020063c00502006 18ab03002d093c00509704 7cab0f00160428005a1604
        a4ab0f00270532005a2705 38ae03002d093c00469704 74ae0f00160428005a1604 9cae0f00270532005a2705 f4b003002d093c00469704 30b10f00270528005a2705 58b10f00200632005a2006 8ab10f00160432005a1604
        bcb10f00270532005a2705 eeb10f00200632005a2006 20b20f002d0850005a2d08 b0b303002d093c00469704 ecb30f00270528005a2705 14b40f00200632005a2006 6cb603002d093c00469704 a8b60f00270528005a2705
        d0b60f00200632005a2006 28b903002d093c00469704 64b90f00200628005a2006 8cb90f002d0832005a2d08 beb90f00160432005a1604 f0b90f00270532005a2705 22ba0f00200632005a2006 54ba0f002d0850005a2d08
        48bc0f001604a0005a1604 10bd0f002705a0005a2705 d8bd0f002006a0005a2006 a0be0f002d08a0005a2d08 68bf0f00b807a0005ab807 30c00f002006a0005a2006 f8c00f002705a0005a2705 c0c10f001604a0005a1604
        50c312002d08fa00501604 38c703011604f4013c1604 2cc903012705f401382705 2cc90f0020062800322006 20cb03012006f401332006 14cd03012d08f4012f2d08 14cd0f0020062800322006 08cf0301b807f4012bb807
        fcd003012006f401272006 fcd00f0020062800322006 f0d203012705f401222705 e4d403011604f4011e1604 e4d40f0020062800322006 ccd80f0020062800322006 50dc0300e00628001ee006 70df0300e00628001ee006
    `
    // end of the table of notes
    const BYTES_PER_NOTE = 11

    // Builds the music of the intro for the template: one Audio.note for each note of the table (the template sorts
    // and plays them)
    export function introMusic(): void {
        const s = INTRO_NOTES
        for (let o = 0; o + BYTES_PER_NOTE <= s.length; o += BYTES_PER_NOTE)
            Audio.note(s.getNumber(NumberFormat.UInt16LE, o), s[o + 2], s[o + 3],
                s.getNumber(NumberFormat.UInt16LE, o + 4), s.getNumber(NumberFormat.UInt16LE, o + 6),
                10 * s[o + 8], s.getNumber(NumberFormat.UInt16LE, o + 9))
    }

    // little tune of the title: C6 E6 G6 C7, a rest, B6 G6 E6 (one note every 250 ms)
    export const TITLE_MOTIF = [Audio.C6, Audio.E6, Audio.G6, Audio.C7, 0, Audio.B6, Audio.G6, Audio.E6]
    export const TITLE_BEAT_MS = 250
}
