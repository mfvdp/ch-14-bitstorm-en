// Values of this game for the template. This file comes first in pxt.json, before the core files.
// The core files read these values, so the names must stay exactly as they are.

namespace GameConfig {
    export const ID = "bitstorm"       // = "name" in pxt.json; the save game and the settings are kept under this name
    export const TITLE = "BITSTORM"   // title lettering, "|" = line break (at most 9 letters a line)
    export const SAVE_VERSION = 1      // byte 0 of the save and part of the key "<ID>-save-v1"
    export const SAVE_SIZE = 88        // 56 bytes of the template + 32 bytes of fields of this game
    export const TOP_MIN_SCORE = 500   // scores below this never get into the top 5

    // Colors of the screens by their job = numbers in the palette. They are the same in all six palettes of the game.
    export const UI_INK = 15           // boxes, console, the dark bars of the intro (#06080f)
    export const UI_TEXT = 1           // normal text (#ffffff)
    export const UI_ACCENT = 2         // titles, chosen entry (the color of the sector)
    export const UI_ACCENT_TEXT = 15   // dark text on a bar in the color of the sector
    export const UI_DIM = 8            // less important text (#9aa3b5)
    export const UI_FRAME = 9          // frame of a box, lines (#4a5570)
    export const UI_EMBLEM = 4         // yellow; the template does not read it any more

    // Palette of sector 1 LOGIN (terminal green), 48 bytes (16 colors x red, green, blue) = "palette" in pxt.json, in
    // the same order
    export const PALETTE = hex`
        000000 ffffff 35e07a 148a46 f5e04b 0f2a1c 7df0a8 ff3b4a
        9aa3b5 4a5570 06160e 0d3321 9dffc8 b8ff5c 2a1440 06080f`
}
