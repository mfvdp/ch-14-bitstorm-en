// All texts of the game, one text per key. The comment "// max N" after each text is the longest allowed length;
// a test program of the developers checks it together with the base catalog in core-i18n.ts. Leave it as it is.
// The keys of the base catalog (PRESENTS, SKIP, MENU_TUTORIAL, GO_SCORE, BACK, ...) are used, never repeated here.
// Use only characters of font8 (the normal letters and accented letters); no curly quotes, long dashes or "..."
// as one character. "{0}" is filled with a number later and counts as 3 characters.
// The game gets each text with gameI18n.text(key) or gameI18n.format(key, number).

namespace GameTexts {
    // formatKey in game.ts adds two more entries while the game runs: "#S" (SECTOR_N with the number of the sector) and
    // "#W" (WAVE_CLEAN with the bonus points). The template looks up the text of a banner by its key every time it
    // draws it, so the finished text needs a key of its own. These two are not part of the list below.
    export const catalog: { [key: string]: string } = {
        // ---- Intro captions: two lines in each of the six scenes (cinema.ts, introScenes)
        "I1A": "Night shift. All quiet.", // max 26
        "I1B": "Until the scanner trips.", // max 26
        "I2A": "The hacker never sleeps.", // max 26
        "I2B": "Alarm. Core under attack.", // max 26
        "I3A": "Data streams. Calm.", // max 26
        "I3B": "Then everything turns red.", // max 26
        "I4A": "Numbers rain on the core.", // max 26
        "I4B": "Two rings gone. One left.", // max 26
        "I5A": "Four bits. One click.", // max 22
        "I5B": "Read. Flip. Fire.", // max 24
        "I6A": "5 sectors, 5 firewalls.", // max 26
        "I6B": "Save the core.", // max 18
        // ---- Title menu (at most 11 characters)
        "MENU_SECTORS": "Sectors", // max 11
        "MENU_ENDLESS": "Endless", // max 11
        // banner of the countdown before an endless run, in capitals like every banner
        "ENDLESS_IN": "ENDLESS", // max 16
        // ---- Names of the five sectors
        // sector screen and "Next:" on the sector card; the bar at the top only shows S1 to S5
        "SEC_1": "LOGIN", // max 11
        "SEC_2": "ARCHIVE", // max 11
        "SEC_3": "NETWORK", // max 11
        "SEC_4": "KERNEL", // max 11
        "SEC_5": "CORE ZONE", // max 11
        // ---- Bar at the top and banners (a banner has room for 24 characters)
        "HUD_WAVE": "W{0}", // max 5
        "SECTOR_N": "SECTOR {0}", // max 16
        "WAVE_CLEAN": "CLEAN! +{0}", // max 18
        "PERFECT": "PERFECT!", // max 10
        "BOSS_IN": "FIREWALL!", // max 14
        "BOSS_LAYER": "SECOND LAYER!", // max 18
        "BOSS_DOWN": "FIREWALL DOWN!", // max 18
        "GO_CORE": "CORE LOST!", // max 18
        // ---- Sector card and ending card
        "SC_DONE": "SECTOR {0} SECURED!", // max 20
        "SC_NEXT": "Next:", // max 10
        "END_TITLE": "SYSTEM SECURED!", // max 16
        "END_LINE": "The core holds. Nice!", // max 22
        // ---- Hints the first time something new shows up: banner and 1.5 seconds of slow motion
        "HINT_HEX": "HEX: A-F = 10-15!", // max 24
        "HINT_MIRROR": "MIRROR: 15 MINUS NUMBER!", // max 24
        "HINT_DOUBLE": "DOUBLE: ONE AT A TIME!", // max 24
        "HINT_XOR": "XOR: DIFFERING BITS!", // max 24
        "HINT_8BIT": "B: SWITCH NIBBLE! x16", // max 24
        "HINT_SPLIT": "SPLITTER: BREAKS IN TWO!", // max 24
        "HINT_EMP": "EMP: CLEARS EVERYTHING!", // max 24
        "HINT_OVER": "OVERCLOCK: SLOW MOTION!", // max 24
        "HINT_AUTO": "AUTOBIT: LEFT SIDE AUTO!", // max 24
        "HINT_BOSS": "FIREWALL: LEFT FIRST!", // max 24
        "HINT_JAM": "MISS: PORT JAMMED!", // max 24
        "HINT_LEAK": "CORE HIT: RING LOST!", // max 24
        // ---- Tutorial: titles of the steps (at most 20), hints (at most 26), messages (at most 18)
        "TUT_1": "One bit", // max 20
        "TUT_1H": "LEFT: bit 8 lights up.", // max 26
        "TUT_2": "Fire", // max 20
        "TUT_2H": "A fires at the 8.", // max 26
        "TUT_3": "Build numbers", // max 20
        "TUT_3H": "5 = 4 + 1: UP, RIGHT, A", // max 26
        "TUT_4": "Just one bit", // max 20
        "TUT_4H": "7 = 5 + 2: only DOWN, A!", // max 26
        "TUT_5": "Closest first", // max 20
        "TUT_5H": "B clears. The 12 first!", // max 26
        "TUT_6": "Wave", // max 20
        "TUT_6H": "6 packets. Hold the core!", // max 26
        "TUT_WRONG": "Wrong pattern!", // max 18
        "TUT_MOREBITS": "More than one bit!", // max 18
        "TUT_LOWEST": "Closest one first!", // max 18
        // ---- Sector screen
        // SEL_LOCKED also stands in the box of the locked endless screen; with "{0}" = one digit it
        // may have 24 characters
        "SEL_TITLE": "Sectors", // max 12
        "SEL_LOCKED": "Clear sector {0} first", // max 24
        "SEL_KEYS": "A: Start   B: Back", // max 24
        // ---- Lines on the game over box (labels at most 9 or 14 characters)
        "GO_SECTOR": "Sector", // max 9
        "GO_WAVE": "Wave", // max 9
        "GO_NEXT": "Next goal", // max 14
        "GO_FIREWALL": "Firewall", // max 9
        "GO_COMBO": "Combo", // max 9
    }
}
