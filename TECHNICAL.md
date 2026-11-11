# Technical notes: Bitstorm

A short overview of how the code is organized and how to build it. The welcome text and first ideas for changing the
game are in `README.md`.

## How the project is organized

This is a MakeCode Arcade project written in TypeScript. `pxt.json` holds the project name `bitstorm` and lists
all files in the order MakeCode reads them. `mkc.json` says which device to build for: the Calliope mini 3 with GameKit
(variant "n3").

The files of the game:

- `game-config.ts`: Values of this game for the template.
- `texts.ts`: All texts of the game, one text per key.
- `config.ts`: All fixed numbers of the game.
- `art.ts`: Pictures, palettes and everything the game draws.
- `sound.ts`: Sound effects, the music of the intro and the little tune of the title.
- `game-save.ts`: Fields of this game in the save game, on top of the save of the template (core-save.ts, Save).
- `waves.ts`: Data of the waves and the firewalls.
- `rules.ts`: The rules of the game, without pictures and sounds.
- `game.ts`: One run of the game, built on top of the rules (rules.ts).
- `hud.ts`: The bar at the top, the cards and the lines of the game over box.
- `cinema.ts`: The six scenes of the intro and the picture behind the title.
- `screens.ts`: The game's own screens over the title background: the sector screen (screens[0]) and the endless screen
  (screens[1]).
- `game-tutorial.ts`: The tutorial for the frame of the template: GameTutorial.script (a Tutorial.Script).
- `main.ts`: The start of the game: it hands the game's texts, pictures, functions and menu to the template, once, with
  Flow.start.

The files whose names start with `core-` are the template. Several Calliope Hacker games use the same files: start-up,
menus, buttons, texts, saved game, sound and tutorial. Careful, "core" has two meanings in this game: the basic values
of the template are in the namespace `Core` (with a capital letter, for example `Core.STEP_MS`), its other building
blocks in namespaces like `Flow`, `Ui` and `Audio`. The core you protect in the game, at the bottom left, is in names
like `CORE_MAX` or `drawCore`.

- `core-config.ts`: Basic values and test switches that all games share.
- `core-rng.ts`: Random numbers from a starting value, the seed (method: xorshift32).
- `core-input.ts`: Reading the keys.
- `core-i18n.ts`: All texts of the game, looked up by a key.
- `core-save.ts`: The save game with version and checksum, the top 5 with initials, and the volume.
- `core-audio.ts`: Sound effects, the music player for the intro, short jingles and the volume.
- `core-text.ts`: Text helpers, boxes, the big font, banners, short pop-up texts and the diagnostics line.
- `core-tutorial.ts`: The frame of the tutorial.
- `core-flow.ts`: The order of screens from power-on to the game, the menus and the main loop, all in one state machine
  (Flow.Mode says which screen is active).

The rules of the game are in `rules.ts`, without pictures or sound: packets, pattern, beam, combo, points and firewall.
They work in fixed steps of 10 ms and report what happened as events; `game.ts` runs a whole run and turns the events
into sounds and pictures. The waves and firewalls are tables in `waves.ts`. Everything you see is drawn by `art.ts`,
`game.ts`, `hud.ts` and `cinema.ts`.

## Building

- **In the browser:** Open arcade.makecode.com, choose "Import" and open the game file `bitstorm.hex`. The whole code is
  inside the game file. The simulator shows the game right away.
- **On a computer:** With the MakeCode command line tool (npm package `makecode`), run `makecode build` in this folder.
  The game file for the device is then in `built/n3/binary.hex`.

## Putting it on the device

Plug the Calliope mini 3 into the computer with a USB cable. It shows up as a drive. Drag the game file (`.hex`) onto
that drive; the game then starts by itself. The GameKit screen has 160 × 120 pixels and 16 colors.
When you load a different program, MakeCode deletes the saved game the next time it starts.

This game also exists in German, French and Spanish. All four versions are made from the same source project.
