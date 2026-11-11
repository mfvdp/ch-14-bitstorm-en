// Template: all texts of the game, looked up by a key. This version of the game has only one language.
// There are two catalogs: the base catalog below (texts of the template screens) and the game's own catalog.
// Flow.start hands the game's catalog over once with gameI18n.setGameCatalog(...).
// gameI18n.text(key) looks in the base catalog first, then in the game's catalog. Every key may exist only once
// in both together. If a key is missing, you get the key itself back, so you can see at once what is missing.
// The comment "// max N" after a text is the longest allowed length in characters. A test program of the
// developers reads these comments and checks every text. Leave them as they are.
// Use only characters that the font font8 has: the normal letters plus accented letters like ä, é or ñ.
// No curly quotes, no long dashes and no three-dot sign (write three full stops instead).
// The small font font5 has no accents: show the texts in font8, or in font5 only through Ui.printSmart, which then
// switches to font8.
// This file draws nothing. The name gameI18n is the same in all Calliope Hacker games.

namespace gameI18n {
    // Name of the studio on the studio card: a name, so it is never translated. "presents" is the key PRESENTS.
    export const STUDIO_NAME_1 = "CALLIOPE"
    export const STUDIO_NAME_2 = "HACKER"

    let gameCatalog: { [key: string]: string } = null

    // Base catalog: the texts of the screens that the template draws.
    const base: { [key: string]: string } = {
        "PRESENTS": "PRESENTS", // max 11
        "SKIP": "A/B: SKIP", // max 18
        "MENU_START": "Start", // max 11
        "MENU_TUTORIAL": "Tutorial", // max 11
        "MENU_SCORES": "High Scores", // max 11
        "MENU_INTRO": "Intro", // max 11
        "BEST": "BEST", // max 7
        "TUT_Q": "Play the tutorial?", // max 20
        "TUT_YES": "A: Yes, show me", // max 20
        "TUT_NO": "B: Skip", // max 22
        "TUT_DONE": "Ready!", // max 12
        "TUT_DONE_H": "A: Go!   B: Title", // max 24
        "TUT_RETRY": "Again!", // max 12
        "TUT_EARLY": "Too early!", // max 12
        "TUT_GOOD": "Nice!", // max 12
        "TUT_ABORT": "Hold DOWN: quit", // max 24
        "TUT_ABORT_B": "Hold B: quit", // max 24
        "NEW_BEST": "NEW BEST!", // max 16
        "GO_TITLE": "GAME OVER", // max 10
        "GO_SCORE": "Score", // max 9
        "GO_BEST": "Best", // max 9
        "GO_RANK": "Rank", // max 9
        "GO_KEYS": "A: Again   B: Title", // max 24
        "INI_TITLE": "Your initials:", // max 16
        "INI_KEYS": "UP/DOWN  A: OK", // max 20
        "SC_TITLE": "High Scores", // max 12
        "SC_EMPTY": "Score {0} to enter.", // max 20
        "BACK": "B: Back", // max 12
        "PA_TITLE": "Paused", // max 8
        "PA_RESUME": "Resume", // max 12
        "PA_RESTART": "Restart", // max 12
        "PA_TUT_QUIT": "Quit tutorial", // max 18
        "PA_VOLUME": "Volume", // max 12
        "PA_QUIT": "Quit to title", // max 14
        "PA_KEYS": "A: OK   B: Back", // max 20
    }

    // Sets the game's catalog. Flow.start calls this once, before the first text is shown.
    export function setGameCatalog(c: { [key: string]: string }): void {
        gameCatalog = c
    }

    // Text of a key; if the key is missing, you get the key itself back.
    export function text(key: string): string {
        let s = base[key]
        if (!s && gameCatalog) s = gameCatalog[key]
        return s ? s : key
    }

    // true if the key is in one of the two catalogs.
    export function has(key: string): boolean {
        return !!base[key] || (!!gameCatalog && !!gameCatalog[key])
    }

    // Puts a and b into the text of key, in place of {0} and {1} (numbers or words).
    export function format(key: string, a: number | string, b?: number | string): string {
        let s = text(key)
        s = replaceOnce(s, "{0}", "" + a)
        if (b !== undefined) s = replaceOnce(s, "{1}", "" + b)
        return s
    }

    function replaceOnce(s: string, token: string, value: string): string {
        const i = s.indexOf(token)
        if (i < 0) return s
        return s.substr(0, i) + value + s.substr(i + token.length)
    }
}
