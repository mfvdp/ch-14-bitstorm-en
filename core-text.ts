// Template: text helpers, boxes, the big font, banners, short pop-up texts and the diagnostics line.
// Ui stands for "user interface": everything the player sees and reads on the screen.
// Rules: always name the font (print without a font picks font12 for some characters and breaks the layout);
// show catalog texts in font5 only through printSmart (font5 has no accents and no ¿ or ¡);
// use the colors of the screens only through their roles in GameConfig (UI_INK box, UI_FRAME frame, UI_TEXT text,
// UI_ACCENT highlight, UI_DIM less important); do not build texts again every frame (keep them and reuse them).

namespace Ui {
    // The engine's image `screen`, which everything is drawn on. Flow has its own function `screen(i)`, and inside Flow
    // that name hides the global one, so core-flow.ts draws through this function.
    export function surface(): Image { return screen }

    // ---- Banner flags ----
    export const BANNER_PRIORITY = 1 // goes before normal banners; if the queue is full, it pushes out a normal one
    export const BANNER_INTERRUPT = 2 // replaces the visible banner at once (that one is shown again afterwards)
    export const BANNER_REPEAT = 4   // may be queued twice in a row (the same message for two things at once)

    // ---- Text ----
    export function isAscii(s: string): boolean {
        for (let i = 0; i < s.length; i++) {
            const c = s.charCodeAt(i)
            if (c < 32 || c > 126) return false
        }
        return true
    }

    // font5 only if every character is a plain character (codes 32 to 126), otherwise font8 (same width, 3 px taller).
    export function printSmart(s: string, x: number, y: number, color: number): void {
        screen.print(s, x, y, color, isAscii(s) ? image.font5 : image.font8)
    }

    export function centerX(s: string): number { return (Core.SCREEN_W - s.length * Core.CHAR_W) >> 1 }

    // Text centered on the screen in font8; small = through printSmart (font5 if it has only plain characters).
    export function printCenter(s: string, y: number, color: number, small?: boolean): void {
        const x = centerX(s)
        if (small) printSmart(s, x, y, color)
        else screen.print(s, x, y, color, image.font8)
    }

    // Text with a 1 px shadow in UI_INK (easy to read over a moving background).
    export function shadowText(s: string, x: number, y: number, color: number): void {
        screen.print(s, x + 1, y + 1, GameConfig.UI_INK, image.font8)
        screen.print(s, x, y, color, image.font8)
    }

    export function shadowSmart(s: string, x: number, y: number, color: number): void {
        printSmart(s, x + 1, y + 1, GameConfig.UI_INK)
        printSmart(s, x, y, color)
    }

    // Box in UI_INK with a 1 px frame in UI_FRAME. (x1, y1) is the corner just outside the box at the bottom right.
    export function box(x0: number, y0: number, x1: number, y1: number): void {
        screen.fillRect(x0, y0, x1 - x0, y1 - y0, GameConfig.UI_INK)
        screen.drawRect(x0, y0, x1 - x0, y1 - y0, GameConfig.UI_FRAME)
    }

    // Label on the left, value on the right (lines of the game over screen).
    export function line(label: string, value: string, y: number, x0: number, x1: number): void {
        screen.print(label, x0, y, GameConfig.UI_TEXT, image.font8)
        screen.print(value, x1 - value.length * Core.CHAR_W, y, GameConfig.UI_TEXT, image.font8)
    }

    // ---- Big font: letters of 5 x 7 dots, A to Z and 0 to 9, at any scale of 1 or more ----
    // Accented capitals À Á È É Ê Í Ó Ú Ç Ñ Ä Ö Ü are there for game names in other languages: the letter is
    // squeezed into 5 rows under the accent, like on old character displays. Each character moves on by
    // 6 * scale pixels. Other characters are drawn with font8, made bigger.
    // Rows of a letter: 7 bytes per letter, bit 4 = left column, in the order of BIG_CHARS, then of BIG_ACCENTS.
    const BIG_CHARS = "ACEHIKLNOPRSUBDFGJMQTVWXYZ0123456789"
    // Character codes of the accented capitals (one byte each). They are numbers, not a string, so that their
    // small font8 letters are not pulled into the program.
    const BIG_ACCENTS = hex`c0c1c8c9cacdd3dac7d1c4d6dc`
    const BIG_GLYPHS = hex`0e11111f1111110f10101010100f1f10101e10101f1111111f1111111f04040404041f111214181412111010101010101f111915131111110e11111111110e1e11111e1010101e11111e1412110f10100e01011e1111111111110e1e11111e11111e1e11111111111e1f10101e1010100f10101711110f0101010101110e111b15151111110e11111115120d1f04040404040411111111110a041111111515150a11110a040a111111110a040404041f01020408101f0e11131519110e040c040404040e0e11010204081f1f02040201110e02060a121f02021f101e0101110e0608101e11110e1f0102040808080e11110e11110e0e11110f01020c08040e111f111102040e111f111108041f101e101f02041f101e101f040a1f101e101f02041f0404041f02040e1111110e0204111111110e0f1010100f040c0d1211191513110a000e111f11110a000e1111110e0a00111111110e`
    let bigFont2: image.Font = null
    let bigFont3: image.Font = null

    export function big(s: string, x: number, y: number, scale: number,
        color: number, shadow: number): void {
        if (!s) return
        if (shadow >= 0) {
            const d = Math.max(1, scale >> 1)
            bigLine(s, x + d, y + d, scale, shadow)
        }
        bigLine(s, x, y, scale, color)
    }

    // Exact width without the gap after the last character: (6 * n - 1) * scale.
    export function bigWidth(s: string, scale: number): number {
        if (!s || s.length == 0) return 0
        return (s.length * 6 - 1) * scale
    }

    function bigLine(s: string, x: number, y: number, scale: number, color: number): void {
        for (let i = 0; i < s.length; i++) {
            const code = s.charCodeAt(i)               // a number, not a new 1-letter string for every letter and frame
            const cx = x + i * 6 * scale
            if (code == 32) continue
            let g = -1
            for (let j = 0; j < BIG_CHARS.length && g < 0; j++)
                if (BIG_CHARS.charCodeAt(j) == code) g = j
            for (let j = 0; j < BIG_ACCENTS.length && g < 0; j++)
                if (BIG_ACCENTS[j] == code) g = BIG_CHARS.length + j
            if (g < 0) {
                screen.print(s.charAt(i), cx, y, color, bigFont(scale))
                continue
            }
            for (let row = 0; row < 7; row++) {
                const bits = BIG_GLYPHS[g * 7 + row]
                let col0 = -1
                for (let c = 0; c <= 5; c++) {
                    const on = c < 5 && (bits & (0x10 >> c)) != 0
                    if (on && col0 < 0) col0 = c
                    else if (!on && col0 >= 0) {
                        screen.fillRect(cx + col0 * scale, y + row * scale,
                            (c - col0) * scale, scale, color)
                        col0 = -1
                    }
                }
            }
        }
    }

    function bigFont(scale: number): image.Font {
        if (scale >= 3) {
            if (!bigFont3) bigFont3 = image.scaledFont(image.font8, 3)
            return bigFont3
        }
        if (!bigFont2) bigFont2 = image.scaledFont(image.font8, 2)
        return bigFont2
    }

    // ---- Banner queue: one is visible, at most Core.BANNER_QUEUE entries in total ----
    const bannerKeys: string[] = []
    const bannerColors: number[] = []
    const bannerFlags: number[] = []
    let bannerMs = 0
    // ---- Pop-up text ----
    let popupText = ""
    let popupX = 0, popupY = 0, popupMs = 0

    function isPriority(k: number): boolean {
        return (bannerFlags[k] & (BANNER_PRIORITY | BANNER_INTERRUPT)) != 0
    }

    // Puts a banner (a catalog key) into the queue. The same key never comes twice in a row, unless BANNER_REPEAT is
    // set. BANNER_PRIORITY banners go right behind the visible banner and behind other priority banners; if the queue
    // is full, they push out the last normal banner. BANNER_INTERRUPT banners replace the visible one at once.
    // Returns false if the banner was dropped (play a matching sound only if the banner is shown).
    export function banner(key: string, flags?: number, color?: number): boolean {
        const f = flags === undefined ? 0 : flags
        const c = color === undefined ? GameConfig.UI_TEXT : color
        const n = bannerKeys.length
        if (n > 0 && bannerKeys[n - 1] == key && !(f & BANNER_REPEAT)) return false
        if (n > 0 && (f & BANNER_INTERRUPT)) {
            if (n >= Core.BANNER_QUEUE) {
                let d = n - 1                              // drop the last normal banner, otherwise the last one
                while (d > 0 && isPriority(d)) d--
                if (d == 0) d = n - 1
                bannerKeys.removeAt(d); bannerColors.removeAt(d); bannerFlags.removeAt(d)
            }
            bannerKeys.insertAt(0, key); bannerColors.insertAt(0, c); bannerFlags.insertAt(0, f)
            bannerMs = 0
            return true
        }
        if (!(f & (BANNER_PRIORITY | BANNER_INTERRUPT)) || n == 0) {
            if (n >= Core.BANNER_QUEUE) return false
            bannerKeys.push(key); bannerColors.push(c); bannerFlags.push(f)
            if (n == 0) bannerMs = 0
            return true
        }
        let pos = 1
        while (pos < n && isPriority(pos)) pos++
        if (n >= Core.BANNER_QUEUE) {
            if (pos >= n) return false                 // the queue holds only priority banners
            bannerKeys.pop(); bannerColors.pop(); bannerFlags.pop()   // the last entry is a normal banner
        }
        bannerKeys.insertAt(pos, key); bannerColors.insertAt(pos, c)
        bannerFlags.insertAt(pos, f)
        return true
    }

    // Short rising text (for example a score): it rises Core.POPUP_RISE px in Core.POPUP_MS. Pass the text, not a key.
    export function popup(text: string, x: number, y: number): void {
        popupText = text; popupX = x; popupY = y; popupMs = 0
    }

    // Flow calls this every frame, except while the game is paused.
    export function update(dt: number): void {
        if (bannerKeys.length > 0) {
            bannerMs += dt
            if (bannerMs >= Core.BANNER_MS) {
                bannerKeys.shift(); bannerColors.shift(); bannerFlags.shift(); bannerMs = 0
            }
        }
        if (popupText.length > 0) {
            popupMs += dt
            if (popupMs >= Core.POPUP_MS) popupText = ""
        }
    }

    // Removes all banners and pop-up texts (new run, leaving a run, title).
    export function clear(): void {
        while (bannerKeys.length > 0) { bannerKeys.pop(); bannerColors.pop(); bannerFlags.pop() }
        bannerMs = 0
        popupText = ""
    }

    export function bannerCount(): number { return bannerKeys.length }

    // Draws the pop-up text and the current banner; a game calls this at the end of its drawing in play and tutorial.
    export function renderOverlays(): void {
        if (popupText.length > 0) {
            const rise = Math.idiv(Core.POPUP_RISE * popupMs, Core.POPUP_MS)
            shadowSmart(popupText, popupX, popupY - rise, GameConfig.UI_TEXT)   // 1 px shadow in UI_INK
        }
        if (bannerKeys.length > 0) drawBanner(gameI18n.text(bannerKeys[0]), bannerColors[0], bannerMs)
    }

    // Banner box (UI_INK, frame UI_FRAME, centered, y 44 to 60, font8). The box opens from its middle line
    // during Core.BANNER_GROW_MS (ageMs = age of the banner); the text appears once the box is open.
    export function drawBanner(t: string, color: number, ageMs: number): void {
        const w = t.length * Core.CHAR_W + 14
        const x0 = (Core.SCREEN_W - w) >> 1
        if (ageMs < Core.BANNER_GROW_MS) {
            const h = 2 + Math.idiv(14 * ageMs, Core.BANNER_GROW_MS)
            const y0 = 52 - (h >> 1)
            box(x0, y0, x0 + w, y0 + h)
            return
        }
        box(x0, 44, x0 + w, 60)
        printCenter(t, 48, color)
    }

    // Diagnostics line (only with Core.DIAGNOSE): frames per second, time per frame, mode, objects of the game,
    // sprites of the engine (should be 0).
    export function renderDiagnose(fps: number, dt: number, mode: number, objects: number): void {
        screen.fillRect(0, 113, 130, 7, GameConfig.UI_INK)
        screen.print("F" + fps + " D" + dt + " M" + mode + " O" + objects
            + " S" + game.currentScene().allSprites.length, 1, 114, GameConfig.UI_TEXT, image.font5)
    }
}
