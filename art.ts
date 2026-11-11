// Pictures, palettes and everything the game draws. Here are the roles of the palette colors, seven palettes, the hook
// look, and all drawing on the field and on the console (packets, firewall stones, flame edge, core, core line, bit
// cells, status field, beam, data rain, the hexagon core of the intro), plus the Calliope Hacker on the cards.
//
// All pictures (img) of the game are in this file; they are never changed or copied. init() makes nothing new. Palettes
// are only switched (48 bytes each, never in every frame). Every color is one of the roles below.
//
// The text of a number is made only once per value and then kept, so drawing makes no new text in every frame.

namespace Art {
    // roles of the palette: the same number in every palette
    export const BLACK = 0, WHITE = 1, ACCENT = 2, ACCENT_DARK = 3, YELLOW = 4, PACKET_BODY = 5
    export const PACKET_EDGE = 6, DANGER = 7, DIM = 8, FRAME = 9, FIELD = 10, LINES = 11
    export const CORE_GLOW = 12, BIT_ON = 13, SPECIAL = 14, INK = 15

    // Seven palettes of 48 bytes: S1 to S5 for the five sectors, INTRO and ALARM. S1 is the same as GameConfig.PALETTE
    // and "palette" in pxt.json.
    export const PAL_S1 = hex`
        000000 ffffff 35e07a 148a46 f5e04b 0f2a1c 7df0a8 ff3b4a
        9aa3b5 4a5570 06160e 0d3321 9dffc8 b8ff5c 2a1440 06080f`
    export const PAL_S2 = hex`
        000000 ffffff ffb02e a56a0e fff06a 2a1c06 ffd27a ff3b4a
        9aa3b5 4a5570 170f03 332208 ffe3a0 ffcc33 3a1230 06080f`
    export const PAL_S3 = hex`
        000000 ffffff 35d6ff 0f6f8f ffe04b 06202e 8de8ff ff3b4a
        9aa3b5 4a5570 030f1a 0a2a40 c0f4ff 5ef0ff 2a1440 06080f`
    export const PAL_S4 = hex`
        000000 ffffff c56bff 6a2aa0 ffd84b 1c0a2e e0b0ff ff3b4a
        9aa3b5 4a5570 0c0416 24103a f0d8ff d98cff 0a2a2a 06080f`
    export const PAL_S5 = hex`
        000000 ffffff ff5a3c a0281a ffe04b 2a0a06 ffb09a ff3b4a
        9aa3b5 4a5570 150303 3a0c08 ffd0c0 ff8c5a 1a1a3a 06080f`
    export const PAL_INTRO = hex`
        000000 ffffff 35e07a 148a46 f5e04b 0f2a1c 7df0a8 ff3b4a
        9aa3b5 4a5570 020804 0d3321 9dffc8 b8ff5c 7a1020 06080f`
    export const PAL_ALARM = hex`
        000000 ffffff ff3b4a a0281a ffe04b 2a0a06 ff9a9a ff3b4a
        9aa3b5 4a5570 200408 4a0c10 ffc0c0 ff6a5a 7a1020 06080f`

    // Numbers of the small pictures for icon(id). The ones in ink (15) go on the body of a power-up, the yellow ones
    // (4) on the console (status field, lock on a cell).
    export const ICON_EMP = 0, ICON_CLOCK = 1, ICON_LOCK = 2, ICON_LOCK_YELLOW = 3
    export const ICON_CHECK = 4, ICON_LOCK_BIG = 5, ICON_FLAME = 6, ICON_CLOCK_YELLOW = 7

    // ---------------------------------------------------------------- pictures: arrows < ^ v >, 7 x 5
    const ARROW_LEFT = img`
        . . 1 . . . .
        . 1 1 . . . .
        1 1 1 1 1 1 1
        . 1 1 . . . .
        . . 1 . . . .
    `
    const ARROW_UP = img`
        . . . 1 . . .
        . . 1 1 1 . .
        . 1 1 1 1 1 .
        . . 1 1 1 . .
        . . 1 1 1 . .
    `
    const ARROW_DOWN = img`
        . . 1 1 1 . .
        . . 1 1 1 . .
        . 1 1 1 1 1 .
        . . 1 1 1 . .
        . . . 1 . . .
    `
    const ARROW_RIGHT = img`
        . . . . 1 . .
        . . . . 1 1 .
        1 1 1 1 1 1 1
        . . . . 1 1 .
        . . . . 1 . .
    `
    const DIM_LEFT = img`
        . . 8 . . . .
        . 8 8 . . . .
        8 8 8 8 8 8 8
        . 8 8 . . . .
        . . 8 . . . .
    `
    const DIM_UP = img`
        . . . 8 . . .
        . . 8 8 8 . .
        . 8 8 8 8 8 .
        . . 8 8 8 . .
        . . 8 8 8 . .
    `
    const DIM_DOWN = img`
        . . 8 8 8 . .
        . . 8 8 8 . .
        . 8 8 8 8 8 .
        . . 8 8 8 . .
        . . . 8 . . .
    `
    const DIM_RIGHT = img`
        . . . . 8 . .
        . . . . 8 8 .
        8 8 8 8 8 8 8
        . . . . 8 8 .
        . . . . 8 . .
    `
    // 5 x 5 pictures on a power-up (ink) and for the console (yellow)
    const IMG_EMP = img`
        f . f . f
        . f f f .
        f f f f f
        . f f f .
        f . f . f
    `
    const IMG_CLOCK = img`
        . f f f .
        f . f . f
        f . f f f
        f . . . f
        . f f f .
    `
    const IMG_CLOCK_YELLOW = img`
        . 4 4 4 .
        4 . 4 . 4
        4 . 4 4 4
        4 . . . 4
        . 4 4 4 .
    `
    const IMG_LOCK = img`
        . f f f .
        . f . f .
        f f f f f
        f f . f f
        f f f f f
    `
    const IMG_LOCK_YELLOW = img`
        . 4 4 4 .
        . 4 . 4 .
        4 4 4 4 4
        4 4 . 4 4
        4 4 4 4 4
    `
    // sector screen: check mark 7 x 7 (ACCENT), big lock 5 x 7 (FRAME); bar at the top: firewall flame 7 x 7
    // (red and yellow)
    const IMG_CHECK = img`
        . . . . . . 2
        . . . . . 2 2
        . . . . 2 2 .
        2 . . 2 2 . .
        2 2 2 2 . . .
        . 2 2 . . . .
        . . 2 . . . .
    `
    const IMG_LOCK_BIG = img`
        . 9 9 9 .
        9 . . . 9
        9 . . . 9
        9 9 9 9 9
        9 9 . 9 9
        9 9 . 9 9
        9 9 9 9 9
    `
    const IMG_FLAME = img`
        . . . 7 . . .
        . . 7 7 . . .
        . . 7 4 7 . .
        . 7 4 4 7 . 7
        7 7 4 4 4 7 7
        7 4 4 4 4 4 7
        . 7 7 7 7 7 .
    `

    export function arrow(k: number, dim: boolean): Image {
        if (dim) return k == 0 ? DIM_LEFT : k == 1 ? DIM_UP : k == 2 ? DIM_DOWN : DIM_RIGHT
        return k == 0 ? ARROW_LEFT : k == 1 ? ARROW_UP : k == 2 ? ARROW_DOWN : ARROW_RIGHT
    }
    export function icon(id: number): Image {
        switch (id) {
            case ICON_EMP: return IMG_EMP
            case ICON_CLOCK: return IMG_CLOCK
            case ICON_LOCK: return IMG_LOCK
            case ICON_LOCK_YELLOW: return IMG_LOCK_YELLOW
            case ICON_CHECK: return IMG_CHECK
            case ICON_LOCK_BIG: return IMG_LOCK_BIG
            case ICON_CLOCK_YELLOW: return IMG_CLOCK_YELLOW
            default: return IMG_FLAME
        }
    }

    // ---------------------------------------------------------------- texts of numbers, made only once per value
    let numCache: string[] = []
    export function num(v: number): string {
        if (v < 0 || v > 255) return "" + v
        if (!numCache[v]) numCache[v] = "" + v
        return numCache[v]
    }
    let hexCache: string[] = []
    function hexChar(v: number): string {
        v &= 15
        if (!hexCache[v]) hexCache[v] = "0123456789ABCDEF".charAt(v)
        return hexCache[v]
    }

    // ---------------------------------------------------------------- palettes
    // Hook boot: nothing to prepare (the pictures stay in the flash memory, the number texts are made when
    // they are needed)
    export function init(): void { }

    function usePalette(b: Buffer): void { image.setPalette(Config.PALETTE_SWAP ? b : PAL_S1) }

    // Sector 1 to 5 (any other value: sector 1). With PALETTE_SWAP = false it is always sector 1. Even then look() must
    // set it, because the template uses its own palettes on its screens (studio card and others).
    export function applySector(sector: number): void {
        usePalette(sector == 2 ? PAL_S2 : sector == 3 ? PAL_S3
            : sector == 4 ? PAL_S4 : sector == 5 ? PAL_S5 : PAL_S1)
    }
    export function applyIntro(): void { usePalette(PAL_INTRO) }
    export function applyAlarm(): void { usePalette(PAL_ALARM) }
    export function applyStudio(): void { usePalette(PAL_S1) }
    // Intro scene 2: the room of the Calliope Hacker uses the fixed studio palette of the template. With PALETTE_SWAP =
    // false the palette of sector 1 stays (the figure then has wrong colors, but you can still see it).
    export function applyRoom(): void { usePalette(Flow.STUDIO_PALETTE) }

    // Hook look(m): title -> palette of GameSave.titlePalette(); play -> the running sector (endless: sector 5; on the
    // sector card already the next sector), and while a card with the Calliope Hacker covers the field (Game.cardShown)
    // the card palette; tutorial and studio -> sector 1. The background color is FIELD. Flow calls look before
    // playStart, so Game.start sets the palette of a new run itself.
    export function look(m: number): void {
        if (m == Flow.Mode.Title) applySector(GameSave.titlePalette())
        else if (m == Flow.Mode.Play) {
            const g = Game.view()   // the sector card already shows the next sector
            const s = g.phase == Phase.SectorClear ? g.sector + 1 : g.sector
            if (Game.cardShown()) applyCard(s > 0 ? s : Config.SECTORS)
            else applySector(s > 0 ? s : Config.SECTORS)
        }
        else applyStudio()
        scene.setBackgroundColor(FIELD)
    }

    // ---------------------------------------------------------------- the Calliope Hacker on the cards
    // The figure of the template (Flow.HACKER, 64 x 40 pixels, studio palette) does not fit into the cards (136 x 76)
    // between the lines of text. So this is a smaller picture made from it by hand, 32 x 20 pixels: the hooded figure
    // from behind at the desk with a light-blue rim of light, a monitor with code, the Calliope mini, the GameKit, a
    // turquoise chair and sneakers, a sleeping cat, a backpack and a cabinet on wheels. HACKER_CHEER has both arms
    // up (ending card).
    //
    // The numbers in the pictures are roles of the card palette (applyCard): WHITE 1, YELLOW 4, DANGER 7 (red), DIM 8
    // (light gray), FRAME 9 (gray, also the dark wood and the turquoise shadow), INK 15 (hoodie, monitor), and three
    // roles that no card uses otherwise: PACKET_BODY 5 = wood (desk, hand), PACKET_EDGE 6 = light blue (rim light,
    // code, board of the Calliope mini), SPECIAL 14 = turquoise.
    //
    // Behind the figure drawHackerCard paints a panel in ACCENT_DARK (the room in the light of the sector). On the
    // darker LINES the black hoodie would be too hard to see.
    export const HACKER_W = 32, HACKER_H = 20
    const HACKER_SIT = img`
        . . . . . . . . f f f 6 . . . 9 9 9 9 9 9 9 9 9 9 9 9 . . . . .
        . . . . . . f f f f f 6 . . . f f f f f f f f f f f f . . . . .
        . . . . . f f f f f f f 6 . . f f 6 6 6 6 f f f f f f . . . . .
        . . . . . f f f f f f f 6 . . f f f 4 4 4 4 4 f f f f . . . . .
        . . . . . f f f f f f f 6 . . f f f e e e f f f f f f . 4 . 4 .
        . . . . . f f f f f f f 6 . . f f 7 7 7 7 f f f f f f 4 6 6 6 4
        . . . . f f f f f f f f f 6 . f f 6 6 6 6 6 6 f f f f 6 6 7 6 6
        . . e e e e f f f f f f f f 6 f f f f f f f f f f f f 4 6 6 6 4
        . . e e e e 9 f f f f f f f f 6 . . . . 9 9 . . . . . . 4 . 4 .
        . . 9 e e e 9 f f f f f f f f f 5 f 9 9 9 9 9 9 9 9 9 9 9 9 9 9
        . . 9 e e e 9 f f f f f f f 5 5 5 5 5 5 5 5 5 f f f f f f f 5 5
        . . 9 9 e e 9 f f f f f f f 5 5 5 5 5 5 5 5 5 f 1 f 8 f 7 7 5 5
        . . . 9 e 9 f f f f f f f f f 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9
        . . . e e e e e e e e f f f f f . . . . . . 9 . . . . 9 8 8 8 8
        . . . . . . . . f . f f f f f f 9 . . 9 e 9 . . . . . 9 9 9 9 9
        . f . f . . . . f . e e e f f f . . 9 e e e 9 . . . . 9 8 8 8 8
        . 1 1 1 1 . . . f . 1 1 1 f f f . . 9 e e e 9 . . . . 9 9 9 9 9
        1 1 f 1 1 1 . f f f f f f e e e e e . 9 e e 9 . . . . 9 8 8 8 8
        9 e e e e 9 . 9 . . . 9 . 1 1 1 1 1 . 9 9 9 . . . . . 9 9 9 9 9
        . 9 9 9 9 . . . . . . . . . . . . . . . . . . . . . . 9 8 8 8 8
    `
    const HACKER_CHEER = img`
        . . 5 5 . . . . f f f 6 . 5 5 9 9 9 9 9 9 9 9 9 9 9 9 . . . . .
        . . f 6 . . f f f f f 6 . f 6 f f f f f f f f f f f f . . . . .
        . . . f 6 . f f f f f f 6 f 6 f f 6 6 6 6 f f f f f f . . . . .
        . . . . f f f f f f f f 6 f 6 f f f 4 4 4 4 4 f f f f . . . . .
        . . . . . f f f f f f f f 6 . f f f e e e f f f f f f . 4 . 4 .
        . . . . . f f f f f f f f 6 . f f 7 7 7 7 f f f f f f 4 6 6 6 4
        . . . . f f f f f f f f f 6 . f f 6 6 6 6 6 6 f f f f 6 6 7 6 6
        . . e e e e f f f f f f f f 6 . f f f f f f f f f f f 4 6 6 6 4
        . . e e e e 9 f f f f f f f 6 . . . . . 9 9 . . . . . . 4 . 4 .
        . . 9 e e e 9 f f f f f f f f 6 . . 9 9 9 9 9 9 9 9 9 9 9 9 9 9
        . . 9 e e e 9 f f f f f f f 5 5 5 5 5 5 5 5 5 f f f f f f f 5 5
        . . 9 9 e e 9 f f f f f f f 5 5 5 5 5 5 5 5 5 f 1 f 8 f 7 7 5 5
        . . . 9 e 9 f f f f f f f f f 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9
        . . . e e e e e e e e f f f f f . . . . . . 9 . . . . 9 8 8 8 8
        . . . . . . . . f . f f f f f f 9 . . 9 e 9 . . . . . 9 9 9 9 9
        . f . f . . . . f . e e e f f f . . 9 e e e 9 . . . . 9 8 8 8 8
        . 1 1 1 1 . . . f . 1 1 1 f f f . . 9 e e e 9 . . . . 9 9 9 9 9
        1 1 f 1 1 1 . f f f f f f e e e e e . 9 e e 9 . . . . 9 8 8 8 8
        9 e e e e 9 . 9 . . . 9 . 1 1 1 1 1 . 9 9 9 . . . . . 9 9 9 9 9
        . 9 9 9 9 . . . . . . . . . . . . . . . . . . . . . . 9 8 8 8 8
    `
    // the three colors of the card roles, taken from the studio palette of the template: wood, light blue, turquoise
    const CARD_SLOTS = hex`c58a4c7fd4ff2ee6d6`
    let cardBuf: Buffer = null

    // Card palette = palette of the sector, but PACKET_BODY 5, PACKET_EDGE 6 and SPECIAL 14 get the colors of the
    // figure. Only while a card covers the field (sector card, ending card, core break from Config.BREAK_FIG_MS): then
    // there are no packets, and the bar, the console, the rings and the texts never use these three roles. One buffer
    // of 48 bytes, filled when the palette changes, never in every frame. With PALETTE_SWAP = false sector 1 stays, and
    // the figure shows in its colors.
    export function applyCard(sector: number): void {
        if (!cardBuf) cardBuf = control.createBuffer(48)
        const b = sector == 2 ? PAL_S2 : sector == 3 ? PAL_S3
            : sector == 4 ? PAL_S4 : sector == 5 ? PAL_S5 : PAL_S1
        for (let i = 0; i < 48; i++) cardBuf[i] = b[i]
        for (let k = 0; k < 3; k++) {
            const at = 3 * (k == 0 ? PACKET_BODY : k == 1 ? PACKET_EDGE : SPECIAL)
            cardBuf[at] = CARD_SLOTS[3 * k]; cardBuf[at + 1] = CARD_SLOTS[3 * k + 1]
            cardBuf[at + 2] = CARD_SLOTS[3 * k + 2]
        }
        usePalette(cardBuf)
    }

    // The Calliope Hacker at the desk on a card, top left at (x, y), 32 x 20 pixels with the ACCENT_DARK panel. cheer:
    // arms up (ending card). alarm: the code on the monitor turns red and stays still (core break). tMs: the small
    // cursor after the line of code changes once a second (Config.HACKER_CURSOR_MS), so nothing flashes fast; never
    // during the alarm.
    export function drawHackerCard(x: number, y: number,
        cheer: boolean, alarm: boolean, tMs: number): void {
        const s = screen
        s.fillRect(x, y, HACKER_W, HACKER_H, ACCENT_DARK)
        s.drawTransparentImage(cheer ? HACKER_CHEER : HACKER_SIT, x, y)
        if (alarm) {
            s.fillRect(x + 17, y + 2, 4, 1, DANGER); s.fillRect(x + 18, y + 3, 5, 1, DANGER)
            s.fillRect(x + 18, y + 4, 3, 1, DANGER)
            s.fillRect(x + 17, y + 6, 6, 1, DANGER)
        } else if (Math.idiv(tMs, Config.HACKER_CURSOR_MS) % 2 == 0) s.fillRect(x + 22, y + 4, 2, 1, WHITE)
    }

    // ---------------------------------------------------------------- packets and firewall stones
    // Text of a packet or a stone, centered on cx (font8, 6 pixels per character, never more than three characters):
    // normal numbers, probes, splitters and 8-bit numbers in white; a hex letter in yellow; mirror "~7"; XOR "7^5" with
    // a yellow "^"; double "9|3" (the number to hit in white, the bar and the second number dim; after the first hit
    // only the second number, in white).
    function label(cx: number, y: number, type: number,
        value: number, aux: number, hits: number): void {
        const s = screen, f = image.font8
        if (type == Packet.Hex) { s.print(hexChar(value), cx - 3, y, YELLOW, f); return }
        if (type == Packet.Mirror) {
            const a = num(value), x = cx - 3 * (a.length + 1)
            s.print("~", x, y, WHITE, f)
            s.print(a, x + 6, y, WHITE, f)
            return
        }
        if (type == Packet.Xor || (type == Packet.Double && hits == 0)) {
            const a = num(value), b = num(aux),
                x = cx - 3 * (a.length + b.length + 1), xb = x + 6 * a.length
            const xor = type == Packet.Xor
            s.print(a, x, y, WHITE, f)
            s.print(xor ? "^" : "|", xb, y, xor ? YELLOW : DIM, f)
            s.print(b, xb + 6, y, xor ? WHITE : DIM, f)
            return
        }
        const a = num(type == Packet.Double ? aux : value)
        s.print(a, cx - 3 * a.length, y, WHITE, f)
    }

    // Packet 22 x 12 at (x, y). warn = it is in the warning zone and the blink is on (the caller blinks every 250 ms);
    // overclock = overclock is running (yellow edge). Splitter: yellow edge with two notches on each side (a shape, so
    // you see it even without colors). Power-ups: a small picture at (x + 2, y + 3) and the number from x + 9, both in
    // ink, on a body in the color BIT_ON.
    export function drawPacket(x: number, y: number, type: number, value: number, aux: number, hits: number,
        warn: boolean, overclock: boolean): void {
        const s = screen
        const power = type >= Packet.Emp && type <= Packet.Autobit
        const body = type == Packet.Mirror || type == Packet.Xor
            ? SPECIAL : power ? BIT_ON : PACKET_BODY
        const split = type == Packet.Split
        s.fillRect(x, y, Config.PACKET_W, Config.PACKET_H, body)
        s.drawRect(x, y, Config.PACKET_W, Config.PACKET_H,
            warn ? DANGER : overclock || split ? YELLOW : PACKET_EDGE)
        if (split) {
            const r = x + Config.PACKET_W - 1, b = y + Config.PACKET_H - 1
            s.setPixel(x + 7, y, body); s.setPixel(x + 14, y, body)
            s.setPixel(x + 7, b, body); s.setPixel(x + 14, b, body)
            s.setPixel(x, y + 4, body); s.setPixel(x, y + 7, body)
            s.setPixel(r, y + 4, body); s.setPixel(r, y + 7, body)
        }
        if (power) {
            s.drawTransparentImage(
                type == Packet.Emp ? IMG_EMP : type == Packet.Overclock ? IMG_CLOCK : IMG_LOCK, x + 2, y + 3)
            s.print(num(value), x + 9, y + 2, INK, image.font8)
            return
        }
        label(x + 11, y + 2, type, value, aux, hits)
    }

    // Firewall stone 24 x 12: body ACCENT_DARK, edge ACCENT; the active stone blinks yellow (blink = the blink is on).
    // The number follows the same rules as on a packet. type Packet.None = only the outline, without a
    // number (intro scene 6).
    export function drawStone(x: number, y: number, type: number, value: number, aux: number,
        active: boolean, blink: boolean): void {
        screen.fillRect(x, y, Config.STONE_W, Config.STONE_H, ACCENT_DARK)
        screen.drawRect(x, y, Config.STONE_W, Config.STONE_H, active && blink ? YELLOW : ACCENT)
        if (type != Packet.None) label(x + 12, y + 2, type, value, aux, 0)
    }

    // Flame edge over the wall: a red line of 1 pixel at y and teeth of 2 pixels pointing up every 6 pixels. With
    // DRAW_LESS_LEVEL 2 or more: only the line.
    export function drawFlameEdge(x0: number, w: number, y: number): void {
        screen.fillRect(x0, y, w, 1, DANGER)
        if (Config.DRAW_LESS_LEVEL >= 2) return
        for (let x = x0 + 2; x < x0 + w; x += Config.FLAME_STEP) {
            screen.fillRect(x, y - Config.FLAME_TOOTH, 1, Config.FLAME_TOOTH, DANGER)
        }
    }

    // ---------------------------------------------------------------- core, core line, cells, status field
    // pulseP = how far the pulse of 1000 ms has got, in thousandths (0 to 999, like in Anim); the disc grows from
    // radius 2 to 3 and back.

    // Core: three rings with radius 10, 7 and 4; the outer ones go out first (FRAME). danger = core hit (all rings red
    // for 300 ms). The disc is ACCENT, red when no ring is left.
    export function drawCore(cx: number, cy: number, rings: number, pulseP: number, danger: boolean): void {
        for (let k = 0; k < Config.CORE_MAX; k++)
            screen.drawCircle(cx, cy, Config.CORE_R[k],
                danger ? DANGER : k >= Config.CORE_MAX - rings ? CORE_GLOW : FRAME)
        screen.fillCircle(cx, cy, Anim.tri(pulseP, 1000) >= 500 ? 3 : 2, rings > 0 ? ACCENT : DANGER)
    }

    // Core line: 2 pixels ACCENT at y and y + 1. Pulse: two light pieces of 8 pixels (CORE_GLOW) run from the port at
    // x 80 to the edges in the first 300 ms of each second. Jammed port: dashed red, 4 on, 2 off.
    export function drawCoreLine(y: number, jam: boolean, pulseP: number): void {
        const s = screen
        if (jam) {
            s.fillRect(0, y, 160, 2, INK)
            for (let x = 0; x < 160; x += Config.JAM_DASH_ON + Config.JAM_DASH_OFF) {
                s.fillRect(x, y, Config.JAM_DASH_ON, 2, DANGER)
            }
            return
        }
        s.fillRect(0, y, 160, 2, ACCENT)
        const run = Math.idiv(Config.CORE_PULSE_RUN_MS * 1000, Config.CORE_PULSE_MS) // 300 thousandths of the pulse
        if (pulseP >= run) return
        const d = Math.idiv(Config.PORT_X * pulseP, run)
        s.fillRect(Config.PORT_X + d, y, Config.CORE_PULSE_SEG, 2, CORE_GLOW)
        s.fillRect(Config.PORT_X - d - Config.CORE_PULSE_SEG, y, Config.CORE_PULSE_SEG, 2, CORE_GLOW)
    }

    // Bit cells. y = top of the console (94; tutorial 86; intro scene 5: 60): cells at y + 1, arrows at y + 15.
    // 4-bit: cell k (0 = bit 8) at x 38 + 20 k, 16 x 12, digit at x + 5. 8-bit: x 36 + 13 k (4 more from k = 4 on),
    // size 12 by 12, digit at x + 3. The left half is yellow (when set: yellow body, digit in ink), an ACCENT line
    // stands over the active half, and the arrows of the other half are dim.
    // Autobit: a lock on cell 8 (4-bit, at x + 10) or instead of the digits of the left half (8-bit: a cell
    // of 12 pixels has no room for both). jamShake (-1 or +1) moves the cells, not the arrows.
    export function drawCells(pattern: number, eightBit: boolean, nibble: number, autobit: boolean,
        jamShake: number, y: number): void {
        const s = screen, n = eightBit ? 8 : 4, cy = y + 1
        const w = eightBit ? Config.CELL8_W : Config.CELL4_W
        for (let k = 0; k < n; k++) {
            const bit = n - 1 - k, on = ((pattern >> bit) & 1) != 0, upper = eightBit && k < 4
            const x = eightBit ? Config.CELL8_X0 + Config.CELL8_DX * k + (k >= 4 ? Config.CELL8_GAP : 0)
                : Config.CELL4_X0 + Config.CELL4_DX * k
            const xs = x + jamShake
            s.fillRect(xs, cy, w, Config.CELL_H, on ? (upper ? YELLOW : BIT_ON) : INK)
            s.drawRect(xs, cy, w, Config.CELL_H, on ? WHITE : FRAME)
            const locked = autobit && (eightBit ? upper : k == 0)
            if (locked && eightBit) {
                s.drawTransparentImage(on ? IMG_LOCK : IMG_LOCK_YELLOW, xs + 4, cy + 4)
            } else {
                s.print(num(1 << (bit & 3)),
                    xs + (eightBit ? Config.CELL8_DIGIT_DX : Config.CELL4_DIGIT_DX),
                    cy + Config.CELL_DIGIT_DY, on ? INK : upper ? YELLOW : DIM, image.font8)
                if (locked) s.drawTransparentImage(on ? IMG_LOCK : IMG_LOCK_YELLOW, xs + 10, cy + 1)
            }
            const dim = eightBit && (upper ? nibble == 0 : nibble == 1)
            s.drawTransparentImage(arrow(k & 3, dim),
                x + (eightBit ? Config.ARROW8_DX : Config.ARROW4_DX), y + 15)
        }
        if (eightBit) {
            s.fillRect(nibble == 1 ? Config.CELL8_X0
                : Config.CELL8_X0 + 4 * Config.CELL8_DX + Config.CELL8_GAP, y,
                3 * Config.CELL8_DX + Config.CELL8_W, 1, ACCENT)
        }
    }

    // Status field (146, 96) to (157, 118): overclock clock at (149, 97) and bar (146, 104, 12 x 2); autobit lock at
    // (149, 110) and bar (146, 117, 12 x 2). The bars are yellow on FRAME; their width shows the time that is left.
    export function drawStatus(x: number, y: number, overclockMs: number, autobitMs: number): void {
        if (overclockMs > 0) statusBar(IMG_CLOCK_YELLOW, x, y, overclockMs, Config.OVERCLOCK_MS)
        if (autobitMs > 0) statusBar(IMG_LOCK_YELLOW, x, y + 13, autobitMs, Config.AUTOBIT_MS)
    }
    function statusBar(ic: Image, x: number, y: number, ms: number, full: number): void {
        screen.drawTransparentImage(ic, x + 3, y + 1)
        screen.fillRect(x, y + 8, 12, 2, FRAME)
        screen.fillRect(x, y + 8, Math.idiv(12 * Math.min(ms, full) + full - 1, full), 2, YELLOW)
    }

    // Beam: from the port (80, 91) to the middle of the packet. A straight column of 2 pixels when the target is right
    // above the port, otherwise a slanted white line with a CORE_GLOW line beside it. beamFrom: the same from any
    // start point (intro).
    export function drawBeam(x1: number, y1: number): void {
        beamFrom(Config.PORT_X, Config.PORT_Y, x1, y1)
    }
    export function beamFrom(x0: number, y0: number, x1: number, y1: number): void {
        if (x1 >= x0 - 1 && x1 <= x0) { screen.fillRect(x0 - 1, y1, 2, y0 - y1 + 1, WHITE); return }
        screen.drawLine(x0, y0, x1, y1, WHITE)
        screen.drawLine(x0 + 1, y0, x1 + 1, y1, CORE_GLOW)
    }

    // Data rain: cols columns (x = 6 + i * (156 / cols); with 12 columns every 13 pixels), each a tail of five
    // characters "0" or "1" (font8) that falls with speed px/s. The lowest character has the color head, the others the
    // color tail. Each column starts at its own height (from seed); the characters change every 300 ms; only characters
    // that fit completely between y0 and y1 are drawn. bang > 0: every bang-th column has a "!" as its lowest character
    // (alarm in intro scene 3).
    export function drawRain(cols: number, speed: number,
        t: number, head: number, tail: number, seed: number,
        y0: number = 0, y1: number = 120, bang: number = 0): void {
        const s = screen, dx = Math.idiv(156, cols), span = y1 - y0 + 8 * Config.RAIN_TAIL
        const ch = Math.idiv(t, Config.RAIN_CHAR_MS)
        for (let i = 0; i < cols; i++) {
            const h = ((i + 1) * 97 + seed * 31) & 255         // a fixed number for each column
            const v = speed + Math.idiv(speed * (h & 7), 28)   // up to 25 % faster, different for each column
            const yh = y0 + (Math.idiv(t * v, 1000) + h * 3) % span
            const x = Config.TITLE_RAIN_X0 + dx * i
            for (let k = 0; k < Config.RAIN_TAIL; k++) {
                const y = yh - 8 * k
                if (y < y0 || y > y1 - 8) continue
                const c = k == 0 && bang > 0 && i % bang == 0 ? "!"
                    : ((h + ch * 3 + k * 5 + (ch >> 1) * k) & 2) ? "1" : "0"
                s.print(c, x, y, k == 0 ? head : tail, image.font8)
            }
        }
    }

    // Hexagon core of the intro: a hexagon with a point at the top and radius r (6 lines, ACCENT), rings 10, 7 and 4
    // (smaller when r < 12) like the core of the game (whole CORE_GLOW, lost FRAME, all red on a hit), and a disc
    // ACCENT with radius 2 to 4 (pulseP).
    export function drawHexagonCore(cx: number, cy: number, r: number, rings: number, pulseP: number,
        danger: boolean = false): void {
        const s = screen, h = Math.idiv(r * 866, 1000), q = r >> 1, c = danger ? DANGER : ACCENT
        s.drawLine(cx, cy - r, cx + h, cy - q, c); s.drawLine(cx + h, cy - q, cx + h, cy + q, c)
        s.drawLine(cx + h, cy + q, cx, cy + r, c); s.drawLine(cx, cy + r, cx - h, cy + q, c)
        s.drawLine(cx - h, cy + q, cx - h, cy - q, c); s.drawLine(cx - h, cy - q, cx, cy - r, c)
        const r0 = Math.min(r - 2, 10)
        for (let k = 0; k < Config.CORE_MAX; k++)
            s.drawCircle(cx, cy, r0 - 3 * k,
                danger ? DANGER : k >= Config.CORE_MAX - rings ? CORE_GLOW : FRAME)
        s.fillCircle(cx, cy, 2 + Math.idiv(Anim.tri(pulseP, 1000) * 2, 1000), rings > 0 ? ACCENT : DANGER)
    }
}
