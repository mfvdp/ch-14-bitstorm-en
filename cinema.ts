// The six scenes of the intro and the picture behind the title. The template runs the frame: the clock of the intro,
// the black bars at the top and bottom, SKIP, the progress bar, the typed captions, skipping with A or B, then its
// studio card with the Calliope Hacker (6 s) and the title. None of that is built again here.
//
// Six scenes of 8, 10, 10, 12, 11 and 7 s = 58 000 ms (cuts at 8, 18, 28, 40 and 51 s):
//   1 terminal (typed lines, the scanner alarm, a running light)
//   2 the room of the Calliope Hacker (studio palette, alarm on the monitor, a circle closes on it)
//   3 into the screen (data rain, hexagon core, two red ALARM pulses)
//   4 packets fall on the core (two core hits)
//   5 four bits (the console rises, six beams on the lowest matching packet, combo, running light, EMP)
//   6 five sectors (data highway, firewall), then black with a cursor
// Picture area y 12 to 85 (two caption lines from y 86); core line y 84 to 85, console y 60 to 85 in scene 5.
//
// The palette changes only at a marker (setPal, never in every frame): intro 0 to 8 s, studio 8 to 18 s, intro again
// from 18 s with the two ALARM pulses of 150 ms at 21.0 and 22.5 s. Everything is drawn by code; pictures (img) are
// only in art.ts and in the template (the figure). The packets and beams of scenes 4 and 5 are hex tables.

namespace Cinema {
    // start of the scenes in intro time (ms): 0, 8000, 18000, 28000, 40000, 51000 (Config.INTRO_SCENES_MS = 58000)
    const SCENE4_AT = 28000, SCENE5_AT = 40000

    export const introScenes: Flow.Scene[] = [
        { ms: 8000, draw: scene1, cap: "I1A", capAt: 1500, cap2: "I1B", cap2At: 4500 },
        { ms: 10000, draw: scene2, cap: "I2A", capAt: 1500, cap2: "I2B", cap2At: 5500 },
        { ms: 10000, draw: scene3, cap: "I3A", capAt: 800, cap2: "I3B", cap2At: 3200 },
        { ms: 12000, draw: scene4, cap: "I4A", capAt: 1000, cap2: "I4B", cap2At: 7000 },
        { ms: 11000, draw: scene5, cap: "I5A", capAt: 500, cap2: "I5B", cap2At: 5000 },
        { ms: 7000, draw: scene6, cap: "I6A", capAt: 800, cap2: "I6B", cap2At: 3500 },
    ]

    // ------------------------------------------------------------------ palette marker (only when it changes)
    let palKind = 0                                   // 0 INTRO, 1 studio palette (room), 2 ALARM
    function setPal(k: number): void {
        if (k == palKind) return
        palKind = k
        if (k == 1) Art.applyRoom()
        else if (k == 2) Art.applyAlarm()
        else Art.applyIntro()
    }

    export function introStart(): void { palKind = 0; Art.applyIntro() }
    // look(Studio) sets the palette of sector 1 again, then the card sets its own palette
    export function introStop(): void { }

    function fill(c: number): void { screen.fillRect(0, 12, 160, 96, c) }

    // A typewriter of its own for the terminal lines (30 ms per character, plain characters, not from the catalog).
    // Returns how many characters show. The part of the text is kept (twS, twN, twStr), so no new text is made in every
    // frame while it does not change.
    let twS = "", twN = -1, twStr = ""
    function typeLine(s: string, x: number, y: number, startMs: number, now: number, color: number): number {
        if (now < startMs) return -1
        let n = Math.idiv(now - startMs, 30) + 1
        if (n >= s.length) { screen.print(s, x, y, color, image.font8); return s.length }
        if (s != twS || n != twN) { twS = s; twN = n; twStr = s.substr(0, n) }
        screen.print(twStr, x, y, color, image.font8)
        return n
    }

    // ------------------------------------------------------------------ scene 1: terminal (0 to 8 s)
    const TERM = ["> NET.LINK ... OK", "> CORE.SCAN",
        "> 0x00 0x00 0x00 0x00", "> 0x1F 0x4A 0x0B 0x0E"]
    const TERM_AT = [600, 2000, 3600, 5000]
    const ALERT = "!! 0xFF 0xFF 0xFF 0xFF"

    function scene1(t: number, local: number): void {
        setPal(0)
        fill(Art.FIELD)
        if (local >= 600) Art.drawRain(6, 25, local, Art.LINES, Art.LINES, 7, 12, 86)
        let cx = 8, cy = 20
        for (let k = 0; k < 4; k++) {
            const n = typeLine(TERM[k], 8, 20 + 10 * k, TERM_AT[k], local, Art.ACCENT)
            if (n < 0) break
            cy = 20 + 10 * k
            cx = 8 + 6 * n
            // line done: on to the next line
            if (n == TERM[k].length && (k == 3 || local < TERM_AT[k + 1])) { cx = 8; cy += 10 }
        }
        let cursorColor = Art.ACCENT
        if (local >= 6000) {                                  // the scanner trips: line 5 at once, cursor red
            screen.print(ALERT, 8, 60, Art.DANGER, image.font8)
            // running light at 120 px/s over the line
            const bx = 8 + Math.idiv((local - 6000) * 120, 1000) % 132
            screen.fillRect(bx, 59, 12, 10, Art.DANGER)
            screen.fillRect(bx + 11, 59, 1, 10, Art.WHITE)
            cx = 8 + 6 * ALERT.length; cy = 60; cursorColor = Art.DANGER
        }
        if ((local % 500) < 250) screen.fillRect(cx, cy, 6, 8, cursorColor)
        if (local < 600) Anim.iris(80, 60,
            Anim.lerp(0, 100, Anim.easeOut(Anim.prog(local, 0, 600))), Art.INK)
    }

    // ------------------------------------------------------------------ scene 2: the room (8 to 18 s)
    // Numbers of the studio palette: 15 ink, 12 lit wall, 8 and 9 wood, 1 white, 7 red, 3 turquoise, 6 blue, 13 black
    function scene2(t: number, local: number): void {
        setPal(1)
        const s = screen
        const alarm = local >= 5000 && local < 6500
        const cam = Anim.prog(local, 0, 10000)   // slow camera move over 10 s
        fill(15)
        // Glow of the monitor on the wall: an ellipse of lines around (90, 40), 68 x 36 pixels; the lines crawl
        // down 1 pixel every 350 ms, it breathes +-3 pixels, red during the alarm.
        const breathe = Math.idiv(Anim.tri(local, 1300) * 6, 1000) - 3, crawl = Math.idiv(local, 350) & 3
        for (let k = 0; k < 9; k++) {
            const dy = -17 + 4 * k + crawl, hw = Math.idiv(34 * Anim.isqrt(324 - dy * dy), 18) + breathe
            s.fillRect(90 - hw, 40 + dy, 2 * hw, 2, alarm ? 7 : 12)
        }
        // window with night sky, moon, stars and rain (moves 8 px right and 4 px up), shelf with three
        // books (moves 6 px left)
        const windowX = 104 + Math.idiv(8 * cam, 1000), windowY = 16 - Math.idiv(4 * cam, 1000)
        s.fillRect(windowX, windowY, 40, 28, 13)
        s.fillRect(windowX + 2, windowY + 2, 36, 24, 12)
        s.fillCircle(windowX + 30, windowY + 8, 4, 1)
        const tw = Math.idiv(local, 700)
        if (tw % 3 != 0) s.setPixel(windowX + 7, windowY + 6, 1)
        if (tw % 4 != 1) s.setPixel(windowX + 13, windowY + 21, 1)
        if (tw % 5 != 2) s.setPixel(windowX + 27, windowY + 19, 1)
        const fall = Math.idiv(local * 100, 1000)                        // rain behind the glass, 100 px/s
        for (let i = 0; i < 12; i++) {
            const y = (i * 37 + fall) % 24
            if (y < 21) s.fillRect(windowX + 3 + (i * 11) % 34, windowY + 2 + y, 1, 3, 5)
        }
        s.fillRect(windowX + 19, windowY + 2, 2, 24, 13)
        s.fillRect(windowX + 2, windowY + 13, 36, 2, 13)
        // server rack right of the desk: four units, status lights blink (all red and fast during the alarm)
        s.fillRect(124, 47, 22, 33, 11)
        s.fillRect(126, 49, 18, 29, 13)
        const q = Math.idiv(local, alarm ? 100 : 230)
        for (let u = 0; u < 4; u++) {
            s.fillRect(127, 50 + 7 * u, 16, 1, 11)
            for (let l = 0; l < 3; l++) {
                const h = (q * 7 + u * 5 + l * 3 + ((q * (u + 2)) >> 2)) % 5
                if (h < 3) s.fillRect(137 + 2 * l, 53 + 7 * u, 1, 1, alarm ? 7 : l == 2 ? 2 : 3)
            }
        }
        const shelfX = 10 - Math.idiv(6 * cam, 1000)
        s.fillRect(shelfX, 22, 40, 3, 8)
        s.fillRect(shelfX + 4, 13, 4, 9, 3)
        s.fillRect(shelfX + 9, 15, 3, 7, 6)
        s.fillRect(shelfX + 13, 14, 4, 8, 7)
        // floor with planks; the gap between them grows 1 pixel every second
        s.fillRect(0, 80, 160, 28, 9)
        s.fillRect(0, 80, 160, 1, 13)
        const sp = 12 + Math.idiv(local, 1000)
        for (let y = 80 + (sp >> 1); y < 108; y += sp) s.fillRect(0, y, 160, 1, 8)
        // the Calliope Hacker leans forward at 13.0 s (x + 1, for 400 ms one pixel lower) and stays at the screen
        const leanX = local >= 5000 ? 1 : 0, leanY = local >= 5000 && local < 5400 ? 1 : 0
        Flow.drawHacker(48 + leanX, 40 + leanY)
        const monitorX = 81 + leanX, monitorY = 43 + leanY
        const red = alarm && (local - 5000) % 500 < 150   // monitor three times red, 150 ms on, 350 ms off
        if (red) s.fillRect(monitorX, monitorY, 18, 12, 7)
        else {   // code typed again and again (30 ms per column)
            const p = Math.idiv(local, 30) % 120
            if (p < 108) {
                const codeLine = Math.idiv(p, 18), col = p % 18
                s.fillRect(monitorX + col, monitorY + 1 + 2 * codeLine, 18 - col, 1, 15)
                s.fillRect(monitorX, monitorY + 2 + 2 * codeLine, 18, 10 - 2 * codeLine, 15)
            }
        }
        const blinkMs = alarm ? 200 : 1000 // heart lights of the Calliope mini: 500 ms on, 500 ms off (alarm: 100 ms)
        if (local % blinkMs >= (blinkMs >> 1)) s.fillRect(monitorX + 24, monitorY + 9, 3, 3, 6)
        if (local >= 5200 && local < 5600) s.fillRect(52 + leanX, 71 + leanY, 2, 1, 1) // the cat's ear twitches
        if (local >= 8000) {
            Anim.iris(90, 49,
                Anim.lerp(100, 6, Anim.easeIn(Anim.prog(local, 8000, 10000))), 15)
        }
    }

    // ------------------------------------------------------------------ scene 3: into the screen (18 to 28 s)
    function scene3(t: number, local: number): void {
        const alarm = (local >= 3000 && local < 3150) || (local >= 4500 && local < 4650)
        setPal(alarm ? 2 : 0)
        fill(Art.FIELD)
        // rain 60 px/s, from 24.0 s 90 px/s without a jump: the time is counted on the 90 px/s scale
        const d = local < 6000 ? Math.idiv(local * 60, 1000) : 360 + Math.idiv((local - 6000) * 90, 1000)
        const hot = local >= 3000
        // from 21.0 s red tails: SPECIAL is dark red in INTRO and ALARM; "Then everything turns red." (I3B)
        Art.drawRain(12, 90, Math.idiv(d * 1000, 90), hot ? Art.DANGER : Art.ACCENT,
            hot ? Art.SPECIAL : Art.LINES, 3, 12, 84, hot ? 2 : 0)
        Art.drawHexagonCore(80, 72, 12, 3, local < 6000 ? t % 1000 : (local % 250) * 4)
        Art.drawCoreLine(84, false, t % 1000)
        if (local < 600) Anim.iris(80, 60,
            Anim.lerp(6, 100, Anim.easeOut(Anim.prog(local, 0, 600))), Art.INK)
    }

    // ------------------------------------------------------------------ scenes 4 and 5 (28 to 51 s)
    // PACKETS: for each packet its kind (Packet), value, second number, lane, start time in steps of 100 ms after 28 s
    // (start of scene 4), and speed in px/s. Height: y = -2 + v * (t - start) until 40 s, after that half the speed
    // (the slow motion of the film, like speedPct 50 in the rules). Leak line: top at y 72 in scene 4 (core line 84),
    // y 46 in scene 5 (core line of the console 58); warning zone 50 and 24.
    export const PACKETS = hex`
        01090002070e 01060004160e 020a00005006 010d00035606 030700055c06
        010300016206 010b00026806 050705046e06 010500017d06 020c00059106`
    // BEAMS: for each beam its time in steps of 100 ms after 40 s (start of scene 5), pattern, packet index (row
    // in PACKETS), points.
    // 11 (1011) -> 3 (1 flip, BIT) -> 15 - 7 = 8 -> 13 -> 7^5 = 2 -> A = 10 (1 flip, BIT, x3): +10 +25 +40 +20 +50 +90
    export const BEAMS = hex`260b060a 2e030519 35080428 3c0d0314 43020732 4a0a025a`
    const N_PACKETS = 10, N_BEAMS = 6, EMP_AT = 50000, BITS_AT = [41500, 42300, 43100]

    function spawnAt(k: number): number { return SCENE4_AT + 100 * PACKETS[6 * k + 4] }
    function beamAt(j: number): number { return SCENE5_AT + 100 * BEAMS[4 * j] }
    function packetX(k: number): number { return Config.PACKET_X0 + Config.LANE_W * PACKETS[6 * k + 3] }
    function packetY(k: number, t: number): number {
        const t0 = spawnAt(k), v = PACKETS[6 * k + 5]
        return -2 + Math.idiv(v * Math.max(0, Math.min(t, SCENE5_AT) - t0), 1000)
            + Math.idiv(v * Math.max(0, t - Math.max(t0, SCENE5_AT)), 2000)
    }
    // core contact in scene 4 (top at y 72 = 74 px from the start); later than 40 s = none
    function leakAt(k: number): number {
        const v = PACKETS[6 * k + 5], l = spawnAt(k) + Math.idiv(74000 + v - 1, v)
        return l < SCENE5_AT ? l : 999999
    }
    // the packet is gone from this time on: leak, beam or EMP
    function goneAt(k: number): number {
        let e = Math.min(leakAt(k), EMP_AT)
        for (let j = 0; j < N_BEAMS; j++) if (BEAMS[4 * j + 2] == k) e = Math.min(e, beamAt(j))
        return e
    }
    function ringsAt(t: number): number {
        let r = Config.CORE_MAX
        for (let k = 0; k < N_PACKETS; k++) if (leakAt(k) <= t) r--
        return r
    }
    // red core and shaking for 300 ms (3 px) after a leak; EMP: shaking for 150 ms (1 px)
    function sinceLeak(t: number): number {
        let a = 999999
        for (let k = 0; k < N_PACKETS; k++) { const l = leakAt(k); if (t >= l && t - l < a) a = t - l }
        return a
    }
    let shakeX = 0, shakeY = 0
    function shake(t: number): void {
        shakeX = 0; shakeY = 0
        const a = sinceLeak(t), e = t - EMP_AT
        let amp = 0
        if (a < 300) amp = Math.idiv(3 * (300 - a) + 299, 300)
        else if (e >= 0 && e < 150) amp = 1
        if (amp == 0) return
        const w = 2 * amp + 1, q = t >> 5
        shakeX = (q * 7) % w - amp; shakeY = (q * 13 + 5) % w - amp
    }

    // sparks that always look the same: n pixels from (x, y), 40 to 80 px/s outwards, gravity 120 px/s^2; with up =
    // true only upwards
    const COS = hex`c8bb9664320d000d326496bb`   // 100 + 100 cos(30 k degrees), k 0 to 11; sin = cos of k + 9
    function burst(t: number, t0: number, x: number, y: number, n: number, life: number,
        c1: number, c2: number, up: boolean): void {
        const dt = t - t0
        if (dt < 0 || dt >= life) return
        for (let k = 0; k < n; k++) {
            const a = Math.idiv(k * 12, n) + (t0 & 3)
            const dx = COS[a % 12] - 100, sp = 40 + (k * 17) % 41
            let dy = COS[(a + 9) % 12] - 100
            if (up && dy > 0) dy = -dy
            screen.setPixel(x + Math.idiv(dx * sp * dt, 100000),
                y + Math.idiv(dy * sp * dt, 100000) + Math.idiv(60 * dt * dt, 1000000), k & 1 ? c1 : c2)
        }
    }

    // drawPackets: the packets of scenes 4 and 5 (shaken); drawBursts: the sparks of the leaks, the hits and the EMP
    function drawPackets(t: number, leakY: number, warnY: number): void {
        const blink = (t % (2 * Config.WARN_BLINK_MS)) < Config.WARN_BLINK_MS
        for (let k = 0; k < N_PACKETS; k++) {
            if (t < spawnAt(k) || t >= goneAt(k)) continue
            const y = packetY(k, t), r = 6 * k
            Art.drawPacket(packetX(k) + shakeX, y + shakeY,
                PACKETS[r], PACKETS[r + 1], PACKETS[r + 2], 0, y >= warnY && blink, false)
        }
    }
    function drawBursts(t: number): void {
        for (let k = 0; k < N_PACKETS; k++) {
            const cx = packetX(k) + 11, e = goneAt(k)
            if (e == leakAt(k)) {
                burst(t, e, cx, Config.INTRO_CORE_LINE_Y, Config.PART_LEAK, Config.PART_LEAK_MS,
                    Art.DANGER, Art.DANGER, true)
            } else if (e <= EMP_AT) {
                burst(t, e, cx, packetY(k, e) + 6, Config.PART_HIT,
                    e == EMP_AT ? 300 : Config.PART_HIT_MS, Art.PACKET_EDGE, Art.WHITE, false)
            }
        }
    }

    function scene4(t: number, local: number): void {
        setPal(0)
        shake(t)
        fill(Art.FIELD)
        Art.drawRain(6, 40, t, Art.LINES, Art.LINES, 5, 12, 84)
        const hit = sinceLeak(t) < Config.LEAK_FX_MS
        Art.drawHexagonCore(80, 72, 12, ringsAt(t), t % 1000, hit)
        drawPackets(t, Config.INTRO_LEAK_Y4, Config.INTRO_WARN_Y4)
        if (hit) screen.fillRect(0, Config.INTRO_CORE_LINE_Y, 160, 2, Art.DANGER)
        else Art.drawCoreLine(Config.INTRO_CORE_LINE_Y, false, t % 1000)
        drawBursts(t)
    }

    // Pattern of the console at intro time t: bits 8, 2 and 1 light up at 41.5, 42.3 and 43.1 s, then before every beam
    // the flips (40 ms apart, the last one 150 ms before the beam); from 48.2 to 50.0 s a running
    // light 1000 0100 0010 0001 0010 0100 ...
    function patternAt(t: number): number {
        if (t >= EMP_AT) return 0
        if (t >= 48200) { const s = Math.idiv(t - 48200, 200) % 6; return 8 >> (s < 4 ? s : 6 - s) }
        let p = 0
        if (t >= BITS_AT[0]) p |= 8
        if (t >= BITS_AT[1]) p |= 2
        if (t >= BITS_AT[2]) p |= 1
        for (let j = 1; j < N_BEAMS; j++) {
            const diff = BEAMS[4 * j - 3] ^ BEAMS[4 * j + 1]
            let nb = 0
            for (let b = 8; b > 0; b >>= 1) if (diff & b) nb++
            let n = 0
            for (let b = 8; b > 0; b >>= 1) {
                if (diff & b) {
                    if (t >= beamAt(j) - 150 - 40 * (nb - 1 - n)) p ^= b
                    n++
                }
            }
        }
        return p
    }
    function flips(j: number): number {
        let d = BEAMS[4 * j + 1] ^ (j > 0 ? BEAMS[4 * j - 3] : 0), n = 0
        while (d) { n += d & 1; d >>= 1 }
        return n
    }
    let popTxt: string[] = []
    let sumCache: string[] = []
    const TIER = ["x1", "x2", "x3"]

    function scene5(t: number, local: number): void {
        setPal(0)
        shake(t)
        fill(Art.FIELD)
        Art.drawRain(6, 40, t, Art.LINES, Art.LINES, 5, 12, 60)
        const top = Anim.lerp(86, Config.INTRO_CONSOLE_Y,
            Anim.easeOut(Anim.prog(local, 0, 600)))
        if (top > Config.INTRO_CONSOLE_Y) Art.drawHexagonCore(80, 72, 12, 1, t % 1000)
        drawPackets(t, Config.INTRO_LEAK_Y5, Config.INTRO_WARN_Y5)
        // beams (120 ms) from the port above the console to the middle of the target
        for (let j = 0; j < N_BEAMS; j++) {
            const st = beamAt(j), k = BEAMS[4 * j + 2]
            if (t >= st && t < st + 120) Art.beamFrom(80, top - 3, packetX(k) + 11, packetY(k, st) + 6)
        }
        // EMP rings around the port; the console covers the lower half
        if (t >= EMP_AT && t < EMP_AT + Config.EMP_RING_MS) {
            const g = Math.idiv(Config.EMP_RING_GROW * (t - EMP_AT), Config.EMP_RING_MS)
            screen.drawCircle(80, top - 2, Config.EMP_RING_R0 + g, Art.WHITE)
            screen.drawCircle(80, top - 2, Config.EMP_RING_R0 + Config.EMP_RING_DR + g, Art.CORE_GLOW)
            screen.drawCircle(80, top - 2, Config.EMP_RING_R0 + 2 * Config.EMP_RING_DR + g, Art.ACCENT)
        }
        // console (4-bit layout of the game, 26 pixels high: y 60 to 85 once it has risen): core line, core with one
        // ring, cells, sum, combo
        screen.fillRect(0, top, 160, 108 - top, Art.INK)
        Art.drawCoreLine(top - 2, false, t % 1000)
        Art.drawCore(Config.CORE_CX, top + Config.CORE_CY - Config.CONSOLE_Y, 1, t % 1000, false)
        const pat = patternAt(t)
        Art.drawCells(pat, false, 0, false, 0, top)
        if (!sumCache[pat]) sumCache[pat] = "=" + pat
        screen.print(sumCache[pat], Config.TUT_SUM_X, top + 1, Art.WHITE, image.font8)
        let done = 0
        for (let j = 0; j < N_BEAMS; j++) if (t >= beamAt(j)) done++
        if (done > 0) {
            const tier = done >= 6 ? 2 : done >= 3 ? 1 : 0
            screen.print(TIER[tier], Config.TUT_SUM_X, top + 12,
                tier > 0 ? Art.YELLOW : Art.DIM, image.font8)
        }
        drawBursts(t)
        // popups: points at the target (rise 10 px in 400 ms, shown for 700 ms), combo steps x2 and x3 over
        // the combo display
        for (let j = 0; j < N_BEAMS; j++) {
            const a = t - beamAt(j)
            if (a < 0 || a >= 700) continue
            const rise = Math.idiv(10 * Math.min(a, 400), 400), k = BEAMS[4 * j + 2]
            if (!popTxt[j]) {
                popTxt[j] = "+" + BEAMS[4 * j + 3]
                    + (flips(j) == 1 ? " BIT" : "")
            }
            const s = popTxt[j]
            const x = Math.max(Config.POPUP_X_MIN,
                Math.min(packetX(k) + 11 - 3 * s.length, Config.POPUP_X_MAX - 6 * s.length))
            Ui.shadowSmart(s, x,
                Math.max(Config.POPUP_Y_MIN, packetY(k, beamAt(j)) - 4 - rise), Art.WHITE)
            if (j == 2 || j == 5) {
                Ui.shadowSmart(TIER[j == 2 ? 1 : 2],
                    Config.TUT_SUM_X + 18, top - 10 - rise, Art.YELLOW)
            }
        }
    }

    // ------------------------------------------------------------------ scene 6: five sectors (51 to 58 s)
    const SECTOR_TILES = ["S1", "S2", "S3", "S4", "S5"]

    function scene6(t: number, local: number): void {
        setPal(0)
        fill(Art.FIELD)
        if (local >= 5000) {   // black; the cursor blinks twice with the pings
            if ((local >= 5400 && local < 5600) || (local >= 6200 && local < 6400)) {
                screen.print("> _", 8, 56, Art.ACCENT, image.font8)
            }
            return
        }
        // outline of the firewall from 2.0 s: it slides in, then sinks 2 px/s
        if (local >= 2000) {
            const y = local < 2600
                ? Anim.lerp(-2, 20, Anim.easeOut(Anim.prog(local, 2000, 2600)))
                : 20 + Math.idiv(2 * (local - 2600), 1000)
            Art.drawFlameEdge(3, 154, y - Config.FLAME_DY)
            for (let i = 0; i < 6; i++) Art.drawStone(3 + 26 * i, y, Packet.None, 0, 0, false, false)
        }
        // Data highway: a line with a light point running along at 30 px/s (drawn before the tiles, so it shows only in
        // the gaps and never runs through the labels); the five tiles light up one after the other.
        screen.fillRect(8, 56, 144, 2, Art.LINES)
        screen.fillRect(8 + Math.idiv(30 * local, 1000), 56, 6, 2, Art.WHITE)
        for (let i = 0; i < 5; i++) {
            const x = 8 + 30 * i, on = local >= 500 + 1000 * i
            screen.fillRect(x, 50, 24, 14, on ? Art.ACCENT : Art.ACCENT_DARK)
            screen.drawRect(x, 50, 24, 14,
                on ? (local < 800 + 1000 * i ? Art.YELLOW : Art.CORE_GLOW) : Art.FRAME)
            screen.print(SECTOR_TILES[i], x + 6, 53, on ? Art.INK : Art.WHITE, image.font8)
        }
        Art.drawCoreLine(Config.INTRO_CORE_LINE_Y, false, t % 1000)
    }

    // ------------------------------------------------------------------ title
    // the title begins (before its little tune): start the console behind the title
    export function titleEnter(): void { Game.start(GameMode.Title, 0, Config.TITLE_SEED) }

    let lineKey = -1, lineText = ""

    // rain (12 columns, 30 px/s, seed 42), console and core (Game.drawTitleConsole), box (24, 8) to (136, 40),
    // lettering at y 14, dark band y 42 to 116 behind the menu, line with sector and wave at y 108 (made only
    // when it changes)
    export function drawTitle(tt: number, menuVisible: boolean): void {
        // DRAW_LESS_LEVEL 2 or more: half the columns
        Art.drawRain(
            Config.DRAW_LESS_LEVEL >= 2 ? Config.TITLE_RAIN_COLS >> 1 : Config.TITLE_RAIN_COLS,
            Config.TITLE_RAIN_SPEED, tt, Art.ACCENT, Art.LINES,
            Config.TITLE_SEED, 0, Config.CORE_LINE_Y)
        Game.drawTitleConsole(tt)
        Ui.box(Config.TITLE_BOX_X0, Config.TITLE_BOX_Y0,
            Config.TITLE_BOX_X1, Config.TITLE_BOX_Y1)
        Flow.drawLettering(tt, Config.TITLE_LETTER_Y, Art.WHITE, Art.INK, Art.YELLOW,
            Config.TITLE_BOX_X0, Config.TITLE_BOX_X1) // centered in the box, at most 9 characters a line
        if (!menuVisible) return
        // One dark rectangle from y 42 to 116 behind the menu and the line at the bottom. It is one piece, because two
        // parts would let the console shine through at row 104. It must reach y 116, or the lowest row of the outer
        // core ring would show as a green dash. From y 42 on there is no rain behind the record line of
        // the template (y 45).
        screen.fillRect(0, Config.TITLE_RECORD_Y0, 160,
            Config.TITLE_STRIP_Y1 + 1 - Config.TITLE_RECORD_Y0, Art.INK)
        const key = GameSave.unlocked() * 100000 + GameSave.bestWave()
        if (key != lineKey) { lineKey = key; lineText = Hud.titleLine() }
        Ui.printSmart(lineText, Config.TITLE_LINE_RIGHT - lineText.length * Core.CHAR_W, // right-aligned
            Config.TITLE_LINE_Y, Art.DIM)
    }
}
