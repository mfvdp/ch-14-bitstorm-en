// All fixed numbers of the game. Here are the sizes and places on the screen, times, points, the formulas of the waves,
// and at the end of the file the lists Packet, GameMode and Phase. Change a number here and the game changes.
//
// Units: ms = milliseconds, px = pixels, px/s = pixels per second; colors are roles of the palette (see Art in art.ts).
// The rules (rules.ts) count positions in 1/10000 of a pixel, so even slow motion moves without rounding errors.
//
// Values of the template are not repeated here: Core.STEP_MS, MAX_STEPS_PER_FRAME, MAX_DT_MS, the banner and popup
// values, the tutorial values Core.TUT_*, the volume, TOP_COUNT and the key bits Input.*.

namespace Config {
    // ---- Test switches. A published game file always uses the values written here. ----
    // > 0: playStart(100) starts the campaign in this sector instead of endless
    export const DEBUG_SECTOR: number = 0
    // > 0: start at wave 1 to 6 of the start sector; 7 = straight to the firewall
    export const DEBUG_WAVE: number = 0
    export const NO_RING_LOSS: boolean = false // true: a core hit costs no ring
    export const PALETTE_SWAP: boolean = true  // false: always the palette of sector 1
    // true: show the borders of the lanes and, over every packet, the pattern it needs (in binary)
    export const SHOW_LANES: boolean = false
    // true: write every event of the rules to the log of the simulator (console.log): new packet, hit, miss, leak ...,
    // each with the number of its step
    export const LOG_EVENTS: boolean = false
    export const UNLOCK_ALL: boolean = false   // all sectors and endless open (only shown, never saved)
    // Draw less when the device is too slow: 0 = draw everything (published); 1 = at most 12 sparks, a warning line
    // without gaps, a core line without pulse; 2 = also only 6 columns of rain on the title and a flame edge without
    // teeth; 3 = the same as 2.
    export const DRAW_LESS_LEVEL: number = 0

    // ---- Screen layout ----
    // the bar at the top (y 0 to 9), the field with six lanes, the core line at y 92, the console from y 94
    export const HUD_H = 10, FIELD_Y0 = 10, FIELD_Y1 = 92, CORE_LINE_Y = 92, CONSOLE_Y = 94
    export const LANES = 6, LANE_W = 24, LANE_X0 = 8, PACKET_W = 22, PACKET_H = 12
    export const PACKET_X0 = 9 // packet in lane L at x = PACKET_X0 + LANE_W * L
    export const SPAWN_Y = -2, LEAK_Y = 80, WARN_Y = 58,
        TUT_SHIFT = 8, TUT_LEAK_Y = 72, TUT_WARN_Y = 50
    export const VISIBLE_Y = 8   // from y 8 the digit shows below the bar at the top
    export const PORT_X = 80, PORT_Y = 91, BEAM_MS = 80
    export const CELL4_X0 = 38, CELL4_DX = 20, CELL4_W = 16, CELL8_X0 = 36
    export const CELL8_DX = 13, CELL8_GAP = 4, CELL8_W = 12
    export const CELL_Y = 95, CELL_H = 12, ARROW_Y = 109,
        CORE_CX = 18, CORE_CY = 106, CORE_R = [10, 7, 4]
    export const CELL4_DIGIT_DX = 5, CELL8_DIGIT_DX = 3, CELL_DIGIT_DY = 2   // digit inside a cell
    export const ARROW4_DX = 4, ARROW8_DX = 2                  // arrow under a cell
    export const BRACKET_Y = 94                                 // 1 px line over the active half (8-bit)
    export const STATUS_X = 146, STATUS_Y = 96
    // two thin lines across the field (y 25 and 41) and the dashed warning line at y 70 (10 dashes of 8 pixels)
    export const DATA_LINE_Y1 = 25, DATA_LINE_Y2 = 41, WARN_LINE_Y = 70, WARN_DASH = 8, WARN_DASHES = 10
    // pulse of the core line: two light pieces of 8 pixels run to the edges in 300 ms
    export const CORE_PULSE_SEG = 8, CORE_PULSE_RUN_MS = 300
    export const JAM_DASH_ON = 4, JAM_DASH_OFF = 2             // jammed port: core line dashed, 4 on, 2 off

    // ---- Rules: the jam after a miss, the combo, the points ----
    export const JAM_MS = 500, COMBO_WINDOW_MS = 3500, COMBO_TIERS = [3, 6, 10, 15], BIT_BONUS = 15
    export const SCORE_N = 10, SCORE_H = 15, SCORE_M = 20, SCORE_D = 15
    export const SCORE_X = 25, SCORE_S = 20, SCORE_CHILD = 10
    export const SCORE_POWER = 10, SCORE_STONE = 50, SCORE_EMP_EACH = 10, SCORE_MAX = 999999
    export const SCORE_PROBE = 10                               // a probe hit
    export const WAVE_CLEAN_PER_SECTOR = 100, PERFECT_PER_SECTOR = 50
    export const FIREWALL_PER_SECTOR = 500, ENDING_BONUS = 1000
    export const ENDLESS_WAVE_BASE = 100, ENDLESS_WAVE_PER = 10
    export const ENDLESS_FIREWALL_BASE = 500, ENDLESS_FIREWALL_PER = 50
    export const ENDLESS_PERFECT = 50                           // "PERFECT!" bonus in endless
    export const CORE_MAX = 3, FIRST_SPAWN_MS = 600, PACKET_POOL = 12, MAX_PARTICLES = 24
    export const FLIPS_CLEAR_4BIT = 4   // B (all bits off) counts as 4 flips
    export const FLIPS_NIBBLE = 0       // switching the half (8-bit) counts no flip
    export const FLIPS_AUTOBIT = 0      // bits set by autobit count no flip
    // The values of a splitter (3, 5, 6, 7, 9 to 15: at least two bits set) are in waves.ts (Waves.SPLIT).
    export const HEX_MIN = 10, HEX_MAX = 15, MIRROR_MAX = 15, N8_MIN = 16, N8_MAX = 255

    // ---- Phases and times ----
    export const COUNTDOWN_MS = 1500, WAVE_CLEAR_MS = 1500, FIREWALL_INTRO_MS = 1500, FIREWALL_DOWN_MS = 1500
    // The core break lasts 1700 ms, so the banner "CORE LOST!" (Core.BANNER_MS = 1500 ms) nearly fills it.
    export const SECTOR_CLEAR_MS = 2500, ENDING_MS = 3000, CORE_BREAK_MS = 1700, CARD_SKIP_MS = 600
    export const ENDING_SKIP_MS = 1000    // ending card: A or B works after 1000 ms
    // "PERFECT!" and its sound come 300 ms after "CLEAN!"
    export const PERFECT_DELAY_MS = 300
    export const HINT_SLOW_MS = 1500, HINT_SLOW_PCT = 30
    export const OVERCLOCK_MS = 6000, OVERCLOCK_PCT = 50, AUTOBIT_MS = 10000
    export const FIREWALL_Y0 = 10, STONE_W = 24, STONE_GAP = 2, FIREWALL_PUSH_PX = 12, FIREWALL_DROP_PX = 6
    // A stone is 12 pixels high. The wall touches the core line (y 92) when its top reaches y 80. It glides in from
    // above (y -14) and has at most 6 stones.
    export const STONE_H = 12, FIREWALL_INTRO_Y = -14, STONES_MAX = 6, FIREWALL_LEAK_Y = 80
    export const FLAME_DY = 3, FLAME_STEP = 6, FLAME_TOOTH = 2                          // flame edge over the wall
    export const PROBE_MS = 4000, PROBE_MAX = 2, WARN_BLINK_MS = 250
    export const STONE_BLINK_MS = 250, CORE_PULSE_MS = 1000
    export const PROBE_MAX_ENDLESS = 3   // endless firewalls from number 3 on
    export const LEAK_FX_MS = 300, LEAK_DISSOLVE_MS = 200, HIT_STOP_LEAK_MS = 0
    export const HIT_STOP_STONE_MS = 60, HIT_STOP_CORE_BREAK_MS = 300
    export const SHAKE_LEAK = [200, 2], SHAKE_FIREWALL_LEAK = [300, 3]
    export const SHAKE_FIREWALL_DOWN = [300, 3], SHAKE_CORE_BREAK = [400, 3], SHAKE_EMP = [150, 1]

    // ---- Effects ----
    export const PART_HIT = 6, PART_HIT_MS = 250,
        PART_SPEED_MIN = 40, PART_SPEED_MAX = 80, PART_GRAVITY = 120
    export const PART_STONE = 8, PART_STONE_MS = 300, PART_LEAK = 10, PART_LEAK_MS = 300
    export const PART_FIREWALL_DOWN = 24, PART_FIREWALL_DOWN_MS = 500
    export const PART_CORE = 12, PART_CORE_MS = 600, PART_SPLIT = 4
    // EMP: three rings with radius 10, 20 and 30 that all grow by 90 pixels in 400 ms
    export const EMP_RING_MS = 400, EMP_RING_R0 = 10, EMP_RING_DR = 10, EMP_RING_GROW = 90
    export const POPUP_COMBO_X = 50, POPUP_COMBO_Y = 22,
        POPUP_PERFECT_X = 62, POPUP_PERFECT_Y = 50
    export const POPUP_X_MIN = 4, POPUP_Y_MIN = 12, POPUP_X_MAX = 156   // popups stay inside the field
    // The "x2" popup starts at y 22 and rises 10 pixels to y 12, so it never covers the bar at the top (y 0 to 9).
    // Splitter: the points stand POPUP_SPLIT_DY pixels above the packet, because its two children appear beside it at
    // the same height.
    export const POPUP_SPLIT_DY = 12

    // ---- Waves ----
    export const V_CAP_4BIT = 34, V_CAP_8BIT = 21,
        COUNT_CAP = 24, INTERVAL_MIN = 1000, MIN_LANE_GAP_PX = 20
    // endless wave w: count = min(12 + w / 4, 24) packets, speed v = min(14 + w / 3, 21) px/s (the
    // divisions round down)
    export const ENDLESS_COUNT_BASE = 12, ENDLESS_V_BASE = 14
    // the two divisors of the formula above
    export const ENDLESS_COUNT_DIV = 4, ENDLESS_V_DIV = 3
    // time between two packets in endless: max(2000 - 14 w, 1000) ms
    export const ENDLESS_INTERVAL_BASE = 2000, ENDLESS_INTERVAL_STEP = 14
    // from wave 20 to 40 the mix of packet kinds slowly changes (Waves.endless)
    export const ENDLESS_MIX_FROM = 20, ENDLESS_MIX_TO = 40
    // stones of endless firewall j: min(4 + j, 6)
    export const ENDLESS_STONES_START = 4
    // speed of endless firewall j: 2.5 + 0.25 j px/s (here times 100)
    export const ENDLESS_FIREWALL_SPEED100_BASE = 250, ENDLESS_FIREWALL_SPEED100_PER = 25
    // from endless firewall 3 on: 4.0 px/s
    export const ENDLESS_FIREWALL_SPEED100_FAST = 400, ENDLESS_FIREWALL_FAST_J = 3
    // largest numbers that still fit on a packet
    export const XOR_MAX = 9, DOUBLE_MAX = 9, POWER_MIN = 1, POWER_MAX = 15
    // For reading only: at most about 10 % of the normal packets may be a 0. The wave generator in rules.ts keeps
    // this rule itself.
    export const ZERO_MAX_PCT = 10
    // For the test programs of the developers (not in this project): a firewall needs at least 17.5 s to sink to the
    // core when nobody hits it. The game does not read this number.
    export const FIREWALL_MIN_MS = 17500
    // Pairs: every PAIR_EVERY-th time a second normal packet comes along at the same height, at least PAIR_LANE_GAP
    // lanes away. It counts as one packet of the wave; when all 12 places for packets are taken, it is left out. Pairs
    // come only in the campaign, in the 4-bit sectors: wave number (sector - 1) * 6 + wave from PAIR_FROM_WAVE to
    // PAIR_TO_WAVE, that is waves 1.4 to 3.6. In endless they would start at wave PAIR_FROM_ENDLESS; 9999 means never.
    export const PAIR_EVERY = 3, PAIR_FROM_WAVE = 4, PAIR_TO_WAVE = 18
    export const PAIR_FROM_ENDLESS = 9999, PAIR_LANE_GAP = 2
    // In the first 8-bit wave of the campaign (sector 4, wave 1) the first two big numbers are multiples of 16
    // (16, 32, 48 ...): only bits of the left half are needed.
    export const N8_ROUND_FIRST = 2

    // ---- For the test programs of the developers (not in this project); the game does not read these numbers ----
    export const BOT_REACT_MS = 390, BOT_LEARNER_MS = 260
    export const BOT_PRACTICE_MS = 160, BOT_EXPERT_MS = 100, BOT_BEAM_MS = 150
    export const READ_RESERVE_MS = 500 // spare time in the reading time of a packet (slow screen)
    export const WARN_MIN_MS = 900     // the warning zone leaves at least 0.9 s

    // ---- Bar at the top of the screen (y 0 to 9) ----
    export const HUD_TEXT_Y = 1, HUD_SECTOR_X = 2, HUD_DOTS_X = 16
    export const HUD_DOTS_DX = 5, HUD_DOTS_Y = 3, HUD_DOT = 3
    export const HUD_DOT_BLINK_MS = 500
    export const HUD_FLAME_X = 16, HUD_FLAME_Y = 1, HUD_STONES_X = 25
    export const HUD_STONES_Y = 3, HUD_STONES_W = 18, HUD_STONES_H = 3
    export const HUD_FLAME_X_ENDLESS = 28, HUD_STONES_ENDLESS = [37, 3, 12, 3]
    export const HUD_COMBO_X = 50, HUD_WINDOW_X = 64,
        HUD_WINDOW_Y = 3, HUD_WINDOW_W = 24, HUD_WINDOW_H = 2
    export const HUD_WINDOW_Y_X5 = 7   // from x5: combo number small at y 1, combo bar at y 7 to 8
    export const HUD_SUM_X = 92, HUD_SCORE_RIGHT = 157
    export const TUT_SUM_X = 118, TUT_SUM_Y = 89, TUT_COMBO_Y = 100   // tutorial: sum and combo right of the cells

    // ---- Sector card and ending card ----
    export const CARD_X0 = 12, CARD_Y0 = 24, CARD_X1 = 148, CARD_Y1 = 100
    export const CARD_TITLE_Y = 32, CARD_SCORE_Y = 48, CARD_RINGS_Y = 62, CARD_NEXT_Y = 78
    export const CARD_LINE_Y = 52, CARD_END_SCORE_Y = 66, CARD_RING_R = 3
    // card after firewall 3: check mark and the word "Endless"
    export const CARD_ENDLESS_Y = 89, CARD_ICON_W = 7, CARD_ICON_GAP = 3
    // The Calliope Hacker (32 x 20 pixels, Art.drawHackerCard): on the sector card left of the rings, between the score
    // line (y 48 to 55) and "Next:" (y 78); on the ending card left of the pulsing rings, under the score
    // line (y 66 to 73).
    //
    // Core break: at BREAK_FIG_MS, when the shaking (400 ms) is over, a box covers the field (y 10 to 91); the figure
    // sits under the banner "CORE LOST!" (y 44 to 60) and its monitor turns red.
    //
    // HACKER_CURSOR_MS: the cursor on the monitor changes only once a second, so nothing on the screen flashes fast.
    export const CARD_FIG_X = 16, CARD_FIG_Y = 57, CARD_END_FIG_Y = 77, HACKER_CURSOR_MS = 1000
    export const BREAK_FIG_MS = 400, BREAK_FIG_X = 64, BREAK_FIG_Y = 66

    // ---- Modes, values of playStart and starting values (seeds) of the random numbers ----
    // The number "extra" is stored with a score: 1 to 5 = the sector of a campaign run, 6 = campaign done, 100
    // + wave = endless.
    export const WAVES_PER_SECTOR = 6, SECTORS = 5, ENDLESS_FIREWALL_EVERY = 5
    export const ARG_ENDLESS = 100, EXTRA_ENDLESS_BASE = 100, EXTRA_CAMPAIGN_DONE = 6
    export const SEED_WAVE_BASE = 0x1B57, SEED_WAVE_SECTOR = 101
    export const SEED_WAVE_WAVE = 7, SEED_FIREWALL_BASE = 0x2F00, SEED_FIREWALL_SECTOR = 31
    export const SEED_ENDLESS_MIX = 0x9E37, TUT_SEED = 1, TITLE_SEED = 42

    // ---- Title and sector screen (SEL_ = sector selection) ----
    export const TITLE_RAIN_COLS = 12, TITLE_RAIN_X0 = 6
    export const TITLE_RAIN_DX = 13, RAIN_TAIL = 5, TITLE_RAIN_SPEED = 30
    export const RAIN_CHAR_MS = 300
    export const TITLE_BOX_X0 = 24, TITLE_BOX_Y0 = 8, TITLE_BOX_X1 = 136, TITLE_BOX_Y1 = 40
    export const TITLE_LETTER_Y = 14, TITLE_BAND_Y0 = 52, TITLE_BAND_Y1 = 104
    export const TITLE_LINE_RIGHT = 152, TITLE_LINE_Y = 108, TITLE_STRIP_Y0 = 105, TITLE_STRIP_Y1 = 116
    export const TITLE_RECORD_Y0 = 42 // the menu covers the rain from y 42: the record line of the template is at y 45
    export const SEL_TITLE_Y = 6, SEL_ROW_Y0 = 20, SEL_ROW_DY = 15
    export const SEL_ICON_X = 10, SEL_CODE_X = 22, SEL_NAME_X = 42
    export const SEL_RIGHT_X = 150, SEL_LOCKED_Y = 99,
        SEL_KEYS_Y = 108, SEL_FRAME_X0 = 6, SEL_FRAME_X1 = 154
    export const SEL_REPEAT_DELAY_MS = 400, SEL_REPEAT_MS = 150
    export const SEL_WAVE_FIREWALL = 7 // best wave 7 of a sector = the firewall was reached
    export const ENDLESS_UNLOCK = 4   // endless opens when sector 4 is reached (then you know the 8-bit mode)
    // locked endless screen (Screens.endless)
    export const ENDLESS_TITLE_Y = 52, ENDLESS_ICON_Y = 64, ENDLESS_LOCKED_Y = 76, ENDLESS_BACK_Y = 92

    // ---- Tutorial ----
    export const TUT_KEY_X = 149, TUT_KEY_Y = 97, TUT_HOLD_Y = 50, TUT_FLASH_MS = 15000
    export const TUT_V_HOLD = 5, TUT_WAVE_V = 10, TUT_WAVE_GAP_MS = 2500, TUT_ARROW_MS = 300
    // Held packets start at y 16 (their lowest 5 pixels already show below the text strip, y 0 to 22) and count as
    // visible from y 21, when the digit shows. At 5 px/s they become targets 1 second after the step starts.
    export const TUT_START_Y = 16, TUT_VISIBLE_Y = 21
    export const TUT_STEPS = 6

    // ---- Intro (the tables of its packets and beams are in cinema.ts) ----
    export const INTRO_SCENES_MS = 58000                        // 8000 + 10000 + 10000 + 12000 + 11000 + 7000
    export const INTRO_CORE_LINE_Y = 84, INTRO_LEAK_Y4 = 72
    export const INTRO_WARN_Y4 = 50, INTRO_LEAK_Y5 = 46, INTRO_WARN_Y5 = 24
    export const INTRO_CONSOLE_Y = 60

    // ---- Hint bits (HB_ = hint bit) ----
    // number of the bit in the save game; when the bit is set, that hint was already shown once
    export const HB_HEX = 0, HB_MIRROR = 1, HB_DOUBLE = 2,
        HB_XOR = 3, HB_8BIT = 4, HB_SPLIT = 5, HB_EMP = 6
    export const HB_OVERCLOCK = 7, HB_AUTOBIT = 8, HB_FIREWALL = 9, HB_JAM = 10, HB_LEAK = 11

    export const NO_INPUT: Input.State = { held: 0, pressed: 0, released: 0 }
}

// Kinds of packets. Waves.codeOf turns the letters N H M D X S E O A B of the wave tables into these numbers (B = a
// stone of the firewall).
enum Packet {
    None = 0, Normal = 1, Hex = 2, Mirror = 3, Double = 4, Xor = 5,
    Split = 6, Emp = 7, Overclock = 8, Autobit = 9, Stone = 10, Probe = 11
}
// Kinds of run for Game.start. Title = only the console behind the title, without packets.
enum GameMode { Campaign = 0, Endless = 1, Tutorial = 2, Title = 3 }
// Phases of a run. Finished: the run is over (after the core break or the ending card).
enum Phase {
    Countdown = 0, Wave = 1, WaveClear = 2, FirewallIntro = 3, Firewall = 4,
    FirewallDown = 5, SectorClear = 6, Ending = 7, CoreBreak = 8, Finished = 9
}
