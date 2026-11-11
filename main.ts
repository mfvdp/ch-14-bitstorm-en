// The start of the game: it hands the game's texts, pictures, functions and menu to the template, once, with
// Flow.start. Apart from the sound effects (sound.ts), this is the only file with code at the top level.
//
// The template (core-flow.ts) then runs intro -> studio card with the Calliope Hacker -> title -> tutorial offer ->
// menu, and also the pause, initials, game over and high scores.
//
// Two kinds of "core": Core.STEP_MS and the other names in the namespace Core are building blocks of the template
// (core-config.ts). Names like core, CORE_MAX or drawCore mean the core of this game: the round thing with three rings
// at the bottom left that the player protects.
//
// Value of playStart: 1 to 5 starts the campaign in this sector, 0 also starts sector 1 (it comes from the end of the
// tutorial, Flow.play(0)), 100 (Config.ARG_ENDLESS) starts endless. When Game.update reports Event.Finished, the run is
// over and main.ts hands the result to Flow.gameOver.
//
// There is no titleLine hook (it would take the place of the "BEST" line of the template at y 45). Instead drawTitle
// draws the line with the sector and the wave at y 108.

let runMode = GameMode.Campaign

Flow.start({
    catalog: GameTexts.catalog,
    boot: () => { Art.init(); Rules.init() },
    look: Art.look,
    introScenes: Cinema.introScenes, introScore: Sound.introMusic,
    introStart: Cinema.introStart, introStop: Cinema.introStop,
    titleEnter: Cinema.titleEnter, drawTitle: Cinema.drawTitle,
    titleMotif: Sound.TITLE_MOTIF, titleBeatMs: Sound.TITLE_BEAT_MS,
    menu: [
        { key: "MENU_SECTORS", act: Flow.ACT_SCREEN, arg: 0 },   // five entries in one column, from y 56 down to y 104
        { key: "MENU_ENDLESS", act: Flow.ACT_SCREEN, arg: 1 },   // opens the endless screen (Screens.endless)
        { key: "MENU_TUTORIAL", act: Flow.ACT_TUTORIAL },
        { key: "MENU_SCORES", act: Flow.ACT_SCORES },
        { key: "MENU_INTRO", act: Flow.ACT_INTRO },              // last entry; the line beside it is right-aligned
    ],
    screens: [Screens.sectors, Screens.endless],
    playStart: (arg: number) => {
        if (arg >= Config.ARG_ENDLESS && Config.DEBUG_SECTOR == 0) {
            runMode = GameMode.Endless
            Game.start(runMode, 0, Rng.freshSeed())
        } else {   // arg 0 = end of the tutorial: sector 1
            runMode = GameMode.Campaign
            Game.start(runMode, arg >= Config.ARG_ENDLESS ? Config.DEBUG_SECTOR : Math.max(1, arg), 0)
        }
    },
    playUpdate: (dt: number, i: Input.State) => {
        if (Game.update(dt, i) == Game.Event.Finished) {
            const r = Game.result()
            Flow.gameOver(r.score, r.extra, r.ranked)
        }
    },
    playRender: () => { Game.render(); Hud.render(Game.view(), false); Ui.renderOverlays() },
    playPause: () => { },
    playResume: () => { },
    leave: () => {                  // pause -> start again or go to the title
        const r = Game.result()     // saves best combo and best wave (twice is fine)
        if (r.ranked !== false) {   // gameOverBest does not run here
            if (runMode == GameMode.Endless) {
                if (r.score > GameSave.bestEndless()) GameSave.setBestEndless(r.score)
            } else if (r.score > GameSave.bestCampaign()) GameSave.setBestCampaign(r.score)
        }
        Game.stop()
        return r
    },
    tutorial: GameTutorial.script,
    gameOverLines: Hud.gameOverLines,
    gameOverBest: Hud.gameOverBest,
    scoreExtra: Hud.scoreExtra,
    diagObjects: Game.diagObjects,
})
