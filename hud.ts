// The bar at the top, the cards and the lines of the game over box. It draws the bar at the top during a run, the
// sector card and the ending card, and it makes the lines on the game over box, the extra text of the high score table
// and the line on the title. It reads Game.view(), GameSave and gameI18n and never changes the run.
//
// A text is made again only when it can have changed (a new value), never in every frame (c... = value the text was
// made for, t... = the text). The fonts are always given.
//
// gameOverBest books the record of the mode BEFORE the run; when a run is left through the pause, leave() in
// main.ts books it.

namespace Hud {
    const CODES = ["S1", "S2", "S3", "S4", "S5"]
    const TIERS = ["x1", "x2", "x3", "x4", "x5"]
    let cScore = -1, tScore = ""
    let cSum = -1, tSum = ""
    let cWave = -1, tWave = ""
    let cCombo = -1, tCombo = ""   // combo number from x5 on
    let tEndless = "", endlessReady = false   // "Endless" on the card after firewall 3
    // texts of the cards (made again only when the kind, the value or the sector changes)
    let cKind = -1, cCardVal = -1, cCardSec = -1
    let tTitle = "", tCardScore = "", tLine = "", tGoScore = ""

    // bar at the top, y 0 to 9 (Game.render fills it). Tutorial: sum and combo right of the cells (x 118).
    export function render(v: Game.View, tutorial: boolean): void {
        if (v.pattern != cSum) { cSum = v.pattern; tSum = "=" + v.pattern }
        const tier = TIERS[Math.max(0, Math.min(4, v.tier))],
            tc = v.tier > 0 ? Art.YELLOW : Art.DIM
        if (tutorial) {
            screen.print(tSum, Config.TUT_SUM_X, Config.TUT_SUM_Y, Art.WHITE, image.font8)
            screen.print(tier, Config.TUT_SUM_X, Config.TUT_COMBO_Y, tc, image.font8)
            return
        }
        const endless = v.mode == GameMode.Endless
        if (endless) {
            if (v.endlessWave != cWave) {
                cWave = v.endlessWave
                tWave = gameI18n.format("HUD_WAVE", v.endlessWave)
            }
            screen.print(tWave, Config.HUD_SECTOR_X, Config.HUD_TEXT_Y, Art.DIM, image.font8)
        } else {
            screen.print(CODES[Math.max(0, Math.min(4, v.sector - 1))],
                Config.HUD_SECTOR_X, Config.HUD_TEXT_Y, Art.DIM, image.font8)
        }
        const firewall = (v.phase >= Phase.FirewallIntro && v.phase <= Phase.FirewallDown)
            || (v.phase >= Phase.CoreBreak && v.atFirewall)
        if (firewall) {
            // firewall: flame and a bar of the stones left in this layer (red on FRAME)
            const bar = Config.HUD_STONES_ENDLESS
            const bx = endless ? bar[0] : Config.HUD_STONES_X, bw = endless ? bar[2] : Config.HUD_STONES_W
            screen.drawTransparentImage(Art.icon(Art.ICON_FLAME),
                endless ? Config.HUD_FLAME_X_ENDLESS : Config.HUD_FLAME_X, Config.HUD_FLAME_Y)
            screen.fillRect(bx, Config.HUD_STONES_Y, bw, Config.HUD_STONES_H, Art.FRAME)
            if (v.stones > 0) {
                screen.fillRect(bx, Config.HUD_STONES_Y, Math.idiv(bw * v.stonesAlive, v.stones),
                    Config.HUD_STONES_H, Art.DANGER)
            }
        } else if (!endless) {
            // six wave dots: done ACCENT, running ACCENT and blinking every 500 ms, still to come FRAME
            const on = (v.timeMs % (2 * Config.HUD_DOT_BLINK_MS)) < Config.HUD_DOT_BLINK_MS
            for (let i = 0; i < Config.WAVES_PER_SECTOR; i++) {
                const current = i == v.wave - 1
                const done = i < v.wave - 1 || (current && (v.phase == Phase.WaveClear
                    || v.phase == Phase.SectorClear || v.phase == Phase.Ending))
                screen.fillRect(Config.HUD_DOTS_X + Config.HUD_DOTS_DX * i,
                    Config.HUD_DOTS_Y, Config.HUD_DOT,
                    Config.HUD_DOT, done || (current && on) ? Art.ACCENT : Art.FRAME)
            }
        }
        if (Game.covered()) return                                         // a card shows the values
        screen.print(tier, Config.HUD_COMBO_X, Config.HUD_TEXT_Y, tc, image.font8)
        // From x5 on, the combo number stands small over the window bar (the goal "Combo n" on the game over box counts
        // it); the bar moves down to the lowest rows of the strip.
        const big = v.combo >= Config.COMBO_TIERS[Config.COMBO_TIERS.length - 1]
        if (big) {
            if (v.combo != cCombo) { cCombo = v.combo; tCombo = "" + v.combo }
            screen.print(tCombo, Config.HUD_WINDOW_X, Config.HUD_TEXT_Y, Art.YELLOW, image.font5)
        }
        if (v.combo >= 1) {
            screen.fillRect(Config.HUD_WINDOW_X, big ? Config.HUD_WINDOW_Y_X5 : Config.HUD_WINDOW_Y,
                Math.idiv(Config.HUD_WINDOW_W * v.windowPct, 100), Config.HUD_WINDOW_H, Art.ACCENT)
        }
        screen.print(tSum, Config.HUD_SUM_X, Config.HUD_TEXT_Y, Art.WHITE, image.font8)
        if (v.score != cScore) { cScore = v.score; tScore = "" + v.score }
        screen.print(tScore, Config.HUD_SCORE_RIGHT + 1 - Core.CHAR_W * tScore.length,
            Config.HUD_TEXT_Y, Art.WHITE, image.font8)
    }

    // 0 = sector card (box, "SECTOR 2 SECURED!", points of the sector, three rings, "Next: NETWORK"), 1 = ending card
    // (box, END_TITLE, END_LINE, total points, pulsing rings). Both show the Calliope Hacker at the desk left of the
    // rings (32 x 20, Art.drawHackerCard); on the ending card with arms up.
    export function renderCard(v: Game.View, kind: number, ageMs: number): void {
        const val = kind == 0 ? v.sectorScore : v.score
        if (kind != cKind || val != cCardVal || v.sector != cCardSec) {
            cKind = kind; cCardVal = val; cCardSec = v.sector
            tGoScore = gameI18n.text("GO_SCORE"); tCardScore = "" + val
            if (kind == 0) {
                tTitle = gameI18n.format("SC_DONE", v.sector)
                tLine = gameI18n.text("SC_NEXT") + " "
                    + gameI18n.text("SEC_" + Math.min(Config.SECTORS, v.sector + 1))
            } else { tTitle = gameI18n.text("END_TITLE"); tLine = gameI18n.text("END_LINE") }
        }
        Ui.box(Config.CARD_X0, Config.CARD_Y0, Config.CARD_X1, Config.CARD_Y1)
        Ui.printCenter(tTitle, Config.CARD_TITLE_Y, kind == 0 ? Art.ACCENT : Art.YELLOW)
        let ry = Config.CARD_RINGS_Y + Config.CARD_RING_R, r = Config.CARD_RING_R
        if (kind == 0) {
            Ui.line(tGoScore, tCardScore, Config.CARD_SCORE_Y, 20, 140)
            Ui.printCenter(tLine, Config.CARD_NEXT_Y, Art.DIM)
            // the Calliope Hacker
            Art.drawHackerCard(Config.CARD_FIG_X, Config.CARD_FIG_Y, false, false, ageMs)
            if (v.mode == GameMode.Campaign && v.sector == Config.ENDLESS_UNLOCK - 1) {
                // firewall 3 opens endless: check mark and "Endless" under the next sector
                if (!endlessReady) {
                    endlessReady = true; tEndless = gameI18n.text("MENU_ENDLESS")
                }
                const w = Config.CARD_ICON_W + Config.CARD_ICON_GAP + tEndless.length * Core.CHAR_W
                const x = (160 - w) >> 1
                screen.drawTransparentImage(Art.icon(Art.ICON_CHECK), x, Config.CARD_ENDLESS_Y)
                screen.print(tEndless, x + Config.CARD_ICON_W + Config.CARD_ICON_GAP, Config.CARD_ENDLESS_Y,
                    Art.ACCENT, image.font8)
            }
        } else {
            Ui.printCenter(tLine, Config.CARD_LINE_Y, Art.WHITE)
            Ui.line(tGoScore, tCardScore, Config.CARD_END_SCORE_Y, 20, 140)
            // arms up
            Art.drawHackerCard(Config.CARD_FIG_X, Config.CARD_END_FIG_Y, true, false, ageMs)
            ry = Config.CARD_NEXT_Y + Config.CARD_RING_R + 4
            r += Anim.tri(ageMs, Config.CORE_PULSE_MS) >= 500 ? 1 : 0         // the rings pulse
        }
        for (let k = 0; k < Config.CORE_MAX; k++) screen.drawCircle(68 + 12 * k, ry, r, Art.CORE_GLOW)
    }

    // Pairs of label and value over the score line of the game over box; called once per result.
    // Next goal: campaign "Firewall k" (the run ended in the waves of a sector not yet cleared), "Sector k+1" (ended at
    // the firewall or in a sector already cleared), after the ending (or when nothing is left) "Combo best+5"; endless
    // "Wave max(best, reached) + 3". Label and value together: at most 22 characters (Ui.line from x 12 to 148).
    export function gameOverLines(o: Save.Outcome): string[] {
        const v = Game.view()
        const next = gameI18n.text("GO_NEXT")
        if (v.mode == GameMode.Endless) {
            const w = o.extra - Config.EXTRA_ENDLESS_BASE, waveWord = gameI18n.text("GO_WAVE")
            return [waveWord, "" + w, next, waveWord + " " + (Math.max(GameSave.bestWave(), w) + 3)]
        }
        const k = Math.max(1, Math.min(Config.SECTORS, o.extra)), sectorWord = gameI18n.text("GO_SECTOR")
        let goal = ""
        if (o.extra < Config.EXTRA_CAMPAIGN_DONE) {
            if (!v.atFirewall && !GameSave.cleared(k)) goal = gameI18n.text("GO_FIREWALL") + " " + k
            else if (k < Config.SECTORS) goal = sectorWord + " " + (k + 1)
            else if (v.atFirewall) goal = gameI18n.text("GO_FIREWALL") + " " + k
        }
        if (goal.length == 0) goal = gameI18n.text("GO_COMBO") + " " + (GameSave.bestCombo() + 5)
        return [sectorWord, "" + k, next, goal]
    }

    // high score table: "S3" campaign, "S*" campaign done, "W17" endless
    export function scoreExtra(v: number): string {
        if (v >= Config.EXTRA_ENDLESS_BASE) return "W" + (v - Config.EXTRA_ENDLESS_BASE)
        if (v >= Config.EXTRA_CAMPAIGN_DONE) return "S*"
        return v > 0 ? "S" + v : ""
    }

    // record of the run's mode BEFORE this run; books the new one (the next save writes it)
    export function gameOverBest(score: number): number {
        if (Game.view().mode == GameMode.Endless) {
            const before = GameSave.bestEndless()
            if (score > before) GameSave.setBestEndless(score)
            return before
        }
        const before = GameSave.bestCampaign()
        if (score > before) GameSave.setBestCampaign(score)
        return before
    }

    // "S3 . W17", drawn right-aligned by Cinema.drawTitle at y 108 (there is no titleLine hook). The endless part only
    // comes after an endless run ("S1" on a new save, never "W0").
    export function titleLine(): string {
        const w = GameSave.bestWave()
        return "S" + GameSave.unlocked() + (w > 0 ? " . W" + w : "")
    }
}
