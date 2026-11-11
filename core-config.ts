// Template of the Calliope Hacker games: basic values and test switches that all games share.
// The values of this one game (name, size of the save, colors, palette) are in game-config.ts.
// That file comes BEFORE this one in pxt.json. This file only defines values; nothing runs here straight away.
// Times are in milliseconds (ms), colors are numbers in the palette. Do not change this file inside one game:
// it is the same in every game. To try something out, build a copy with other switches.

namespace Core {
    // ---- Test switches. Every published game file uses the values in brackets. ----
    export const INTRO = true            // false: no intro, no studio card (published: true)
    export const DIAGNOSE = false        // bottom left: fps, time per frame, mode, objects (published: false)
    export const DEBUG_START_MODE = -1   // a Flow.Mode: jump straight to that mode after the start (published: -1)
    export const INTRO_START_MS = 0      // the intro starts at this time, to test one scene (published: 0)
    export const LOG_INPUT = false       // writes every counted key press to the console (published: false)
    export const LOG_MODE = false        // writes every change of mode to the console (published: false)

    // ---- Screen ----
    export const SCREEN_W = 160, SCREEN_H = 120
    export const CHAR_W = 6                          // font8 and font5: 6 pixels per character, 26 per line

    // ---- Main loop ----
    export const MAX_DT_MS = 50                      // the time of one frame is limited to 0 to 50 ms
    export const STEP_MS = 10                        // suggested fixed step for the game's calculations
    export const MAX_STEPS_PER_FRAME = 5             // with STEP_MS: at most 50 ms of game time per frame

    // ---- Intro, studio card, title ----
    export const SKIP_AFTER_MS = 500                 // A or B skips the intro once it has run for 500 ms
    export const INTRO_MAX_STEP_MS = 250             // largest jump in time the intro accepts in one frame
    export const STUDIO_MS = 6000                    // studio card "Calliope Hacker presents"
    export const STUDIO_SKIP_MS = 1500               // the card can be left with A or B 1.5 s after it starts
    export const TITLE_REVEAL_MS = 1500              // the title lettering falls in; then the menu and the keys appear
    export const TYPE_MS_PER_CHAR = 40               // captions appear letter by letter, like a typewriter
    export const CAPTION_SLIDE_MS = 120              // the caption strip slides up

    // ---- Menus, game over, initials ----
    export const GAMEOVER_LOCK_MS = 600              // A and B do nothing this long on game over and initials
    export const INITIALS_REPEAT_DELAY_MS = 400, INITIALS_REPEAT_MS = 150
    export const TOP_COUNT = 5

    // ---- Banners and short pop-up texts ----
    export const BANNER_QUEUE = 3, BANNER_MS = 1500, BANNER_GROW_MS = 120
    export const POPUP_MS = 400, POPUP_RISE = 10

    // ---- Tutorial ----
    export const TUT_STEP_MAX_MS = 40000             // after 40 s a step counts as done (so nobody gets stuck)
    export const TUT_ABORT_HOLD_MS = 1500            // hold DOWN this long to leave the tutorial
    export const TUT_MSG_MS = 800                    // banner for TUT_GOOD, TUT_RETRY or TUT_EARLY
    export const TUT_STEP_PAUSE_MS = 1500            // pause after a step is done
    export const TUT_HINT_FLASH_MS = 900
    export const TUT_KEY_BLINK_MS = 333              // the key symbol blinks 3 times per second

    // ---- Sound ----
    export const VOLUME_STEPS = [0, 64, 128, 192, 255]
    export const VOLUME_DEFAULT_LEVEL = 3            // volume 192
    export const SCORE_SKIP_LATE_MS = 100            // notes that are already this late are skipped

    // ---- Protection against flashing light ----
    export const FLASH_MIN_GAP_MS = 1000             // a flash over the whole screen at most once per second
}
