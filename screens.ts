// The game's own screens over the title background: the sector screen (screens[0]) and the endless screen (screens[1]).
//
// Sector screen: a box over the whole screen, SEL_TITLE at y 6; five rows at y = 20 + 15 i, each with a symbol at x 10,
// one pixel above the row (cleared: check mark ACCENT, open: circle r 2 WHITE, locked: big lock FRAME), "S1" to "S5" at
// x 22 (DIM), the name SEC_i at x 42 (FRAME when locked), the best wave "W1" to "W6" or "FW" right-aligned to x 150
// (DIM), and an ACCENT frame of 148 x 14 around the chosen row, top left at (6, y - 3). At y 99 SEL_LOCKED while the
// cursor is on a locked sector, at y 108 SEL_KEYS.
//
// Keys come only through the State of Flow: UP and DOWN go round; a held key repeats after 400 ms every 150 ms,
// measured with Flow.age() (Screen.update gets no dt); pressing the key again starts the wait again. A on an open or
// cleared sector -> Flow.play(i + 1), on a locked one the sound REJECT; B -> back to the title. enter() chooses the
// highest unlocked sector.
//
// The texts are made once (names, title, keys); the line for a locked sector only when the cursor moves. The codes S1
// to S5 and the best waves are fixed texts.
//
// Endless screen: the menu entry Endless opens it. When sector 4 has been reached (GameSave.unlocked() >=
// Config.ENDLESS_UNLOCK, so you know the 8-bit mode), it starts endless at once (Flow.play(100); for that one frame it
// draws nothing). Before that it shows MENU_ENDLESS, the big lock and SEL_LOCKED with 3 ("Clear sector 3 first"); A or
// B -> back to the title.

namespace Screens {
    const CODES = ["S1", "S2", "S3", "S4", "S5"]
    // GameSave.sectorBestWave 0 to 7 (7 = firewall)
    const BEST = ["", "W1", "W2", "W3", "W4", "W5", "W6", "FW"]
    const names: string[] = ["", "", "", "", ""]
    let sel = 0
    let textsReady = false, lockedSel = -1
    let tTitle = "", tKeys = "", tLocked = ""
    let repeatDir = 0, repeatAt = 0

    function isOpen(i: number): boolean { return Config.UNLOCK_ALL || i + 1 <= GameSave.unlocked() }

    function makeTexts(): void {
        if (!textsReady) {
            textsReady = true
            for (let i = 0; i < Config.SECTORS; i++) names[i] = gameI18n.text("SEC_" + (i + 1))
            tTitle = gameI18n.text("SEL_TITLE")
            tKeys = gameI18n.text("SEL_KEYS")
            lockedSel = -1
        }
        // "Clear sector {0} first" with the sector right before the chosen one: that is always the one that
        // must be cleared
        if (lockedSel != sel) { lockedSel = sel; tLocked = gameI18n.format("SEL_LOCKED", sel) }
    }

    function move(d: number): void {
        sel = (sel + d + Config.SECTORS) % Config.SECTORS
        Audio.play(Audio.MENU_MOVE)
    }

    let endlessTextsReady = false
    let tEndless = "", tEndlessLocked = "", tBack = ""

    function isEndlessOpen(): boolean {
        return Config.UNLOCK_ALL || GameSave.unlocked() >= Config.ENDLESS_UNLOCK
    }

    export const endless: Flow.Screen = {
        update: (i: Input.State) => {
            if (isEndlessOpen()) { Flow.play(Config.ARG_ENDLESS); return false }
            if (i.pressed & (Input.A | Input.B)) { Audio.play(Audio.MENU_BACK); return true }
            return false
        },
        render: () => {
            if (isEndlessOpen()) return
            if (!endlessTextsReady) {
                endlessTextsReady = true
                tEndless = gameI18n.text("MENU_ENDLESS")
                tEndlessLocked = gameI18n.format("SEL_LOCKED", Config.ENDLESS_UNLOCK - 1)
                tBack = gameI18n.text("BACK")
            }
            Ui.box(8, 46, 152, 106)   // below the lettering, like the tutorial offer
            Ui.printCenter(tEndless, Config.ENDLESS_TITLE_Y, Art.ACCENT)
            screen.drawTransparentImage(Art.icon(Art.ICON_LOCK_BIG), 78, Config.ENDLESS_ICON_Y)
            Ui.printCenter(tEndlessLocked, Config.ENDLESS_LOCKED_Y, Art.WHITE)
            Ui.printCenter(tBack, Config.ENDLESS_BACK_Y, Art.DIM)
        }
    }

    export const sectors: Flow.Screen = {
        enter: () => {
            sel = Math.max(1, Math.min(Config.SECTORS, GameSave.unlocked())) - 1
            repeatDir = 0
        },
        update: (i: Input.State) => {
            const now = Flow.age()
            if (i.pressed & Input.U) {
                move(-1); repeatDir = -1; repeatAt = now + Config.SEL_REPEAT_DELAY_MS
            } else if (i.pressed & Input.D) {
                move(1); repeatDir = 1; repeatAt = now + Config.SEL_REPEAT_DELAY_MS
            } else if (repeatDir != 0
                && (i.held & (repeatDir < 0 ? Input.U : Input.D))) {
                if (now >= repeatAt) { move(repeatDir); repeatAt = now + Config.SEL_REPEAT_MS }
            } else repeatDir = 0
            if (i.pressed & Input.A) {
                if (isOpen(sel)) { Audio.play(Audio.MENU_OK); Flow.play(sel + 1); return false }
                Audio.play(Sound.REJECT)
            } else if (i.pressed & Input.B) { Audio.play(Audio.MENU_BACK); return true }
            return false
        },
        render: () => {
            makeTexts()
            Ui.box(0, 0, 160, 120)
            Ui.printCenter(tTitle, Config.SEL_TITLE_Y, Art.ACCENT)
            for (let i = 0; i < Config.SECTORS; i++) {
                const y = Config.SEL_ROW_Y0 + Config.SEL_ROW_DY * i
                const ok = isOpen(i)
                if (GameSave.cleared(i + 1)) {
                    screen.drawTransparentImage(Art.icon(Art.ICON_CHECK), Config.SEL_ICON_X, y - 1)
                } else if (ok) {
                    screen.drawCircle(Config.SEL_ICON_X + 3, y + 3, 2, Art.WHITE)
                } else {
                    screen.drawTransparentImage(Art.icon(Art.ICON_LOCK_BIG),
                        Config.SEL_ICON_X + 1, y - 1)
                }
                screen.print(CODES[i], Config.SEL_CODE_X, y, Art.DIM, image.font8)
                screen.print(names[i], Config.SEL_NAME_X, y, ok ? Art.WHITE : Art.FRAME, image.font8)
                const b = BEST[Math.min(Config.SEL_WAVE_FIREWALL, GameSave.sectorBestWave(i + 1))]
                if (b.length > 0) {
                    screen.print(b, Config.SEL_RIGHT_X - b.length * Core.CHAR_W,
                        y, Art.DIM, image.font8)
                }
                if (i == sel) {
                    screen.drawRect(Config.SEL_FRAME_X0, y - 3, Config.SEL_FRAME_X1 - Config.SEL_FRAME_X0, 14,
                        Art.ACCENT)
                }
            }
            if (!isOpen(sel)) Ui.printCenter(tLocked, Config.SEL_LOCKED_Y, Art.DIM)
            Ui.printCenter(tKeys, Config.SEL_KEYS_Y, Art.DIM)
        }
    }
}
