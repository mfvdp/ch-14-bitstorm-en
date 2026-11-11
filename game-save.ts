// Fields of this game in the save game, on top of the save of the template (core-save.ts, Save).
// 32 bytes after the 56 bytes of the template (GameConfig.SAVE_SIZE = 88). The positions count from Save.GAME_OFFSET.
// U8 and U16 = whole numbers of 8 or 16 bits without a sign, I32 = a whole number of 32 bits; numbers of more than one
// byte are stored low byte first.
// The set... functions only change the copy in memory. The template writes it in Flow.gameOver, when you leave a run
// through the pause and after the initials. The game itself writes only in commitSector (when a sector is cleared).
//
// During a run only fields may change that may also be saved when a run ends early: hint bits, best wave per sector,
// best combo, number of packets, title palette.
//
//  pos size field
//    0  1   highest unlocked sector 1 to 5 (0 in an empty save = 1)
//    1  1   cleared sectors: bit k - 1 for sector k, bit 5 = campaign done (sector 5 cleared)
//    2  2   hint bits 0 to 11 (Config.HB_*), U16
//    4  4   best campaign score (I32)
//    8  4   best endless score (I32)
//   12  2   best endless wave (U16)
//   14  1   best combo in older saves (U8, up to 255; only read)
//   15  1   color scheme (not built; 0 = sector palettes)
//   16  4   packets hit in total (I32)
//   20  5   best wave per sector 1 to 5 (U8: 0 none, 1 to 6 waves, 7 = firewall reached)
//   25  1   title palette (sector 1 to 5 of the last run; 0 = 1)
//   26  2   record of a daily code (not built, U16)
//   28  2   last daily code (not built, U16)
//   30  2   best combo (U16; the combo goes on over waves and firewalls, a clean campaign gives about 480)

namespace GameSave {
    const OFF_UNLOCKED = 0, OFF_CLEARED = 1, OFF_HINTS = 2, OFF_BEST_CAMPAIGN = 4, OFF_BEST_ENDLESS = 8
    const OFF_BEST_WAVE = 12, OFF_BEST_COMBO_U8 = 14, OFF_PACKETS = 16
    const OFF_SECTOR_WAVE = 20, OFF_TITLE_PAL = 25, OFF_BEST_COMBO = 30
    const BIT_CAMPAIGN_DONE = 5

    // highest unlocked sector, 1 to 5 (0 in the save counts as 1)
    export function unlocked(): number {
        return Math.max(1, Math.min(Config.SECTORS, Save.getU8(OFF_UNLOCKED)))
    }
    // was this sector cleared? bit sector - 1 of byte 1
    export function cleared(sector: number): boolean {
        return (Save.getU8(OFF_CLEARED) & (1 << (sector - 1))) != 0
    }
    // campaign done: bit 5, set together with sector 5
    export function campaignDone(): boolean {
        return (Save.getU8(OFF_CLEARED) & (1 << BIT_CAMPAIGN_DONE)) != 0
    }
    // sets the cleared bit and opens the next sector (unlocked = max(unlocked, sector + 1), at most 5); sector 5 also
    // sets "campaign done"; does not write
    export function markCleared(sector: number): void {
        if (sector < 1 || sector > Config.SECTORS) return
        let c = Save.getU8(OFF_CLEARED) | (1 << (sector - 1))
        if (sector == Config.SECTORS) c |= 1 << BIT_CAMPAIGN_DONE
        Save.setU8(OFF_CLEARED, c)
        const u = Math.min(Config.SECTORS, sector + 1)
        if (u > unlocked()) Save.setU8(OFF_UNLOCKED, u)
    }

    export function hintSeen(bit: number): boolean { return (Save.getU16(OFF_HINTS) & (1 << bit)) != 0 }
    // changes only the copy in memory; it is written with the next save (end of the run, leaving through the
    // pause, cleared sector)
    export function markHint(bit: number): void {
        Save.setU16(OFF_HINTS, Save.getU16(OFF_HINTS) | (1 << bit))
    }

    // Simple read and write functions: whoever calls them compares first (a record is only raised by the caller).
    export function bestCampaign(): number { return Save.getI32(OFF_BEST_CAMPAIGN) }
    export function setBestCampaign(v: number): void { Save.setI32(OFF_BEST_CAMPAIGN, v) }
    export function bestEndless(): number { return Save.getI32(OFF_BEST_ENDLESS) }
    export function setBestEndless(v: number): void { Save.setI32(OFF_BEST_ENDLESS, v) }
    export function bestWave(): number { return Save.getU16(OFF_BEST_WAVE) }
    export function setBestWave(v: number): void { Save.setU16(OFF_BEST_WAVE, v) }
    // U16 in bytes 30 and 31; an older save still has its record in the U8 at byte 14, so the larger one counts
    export function bestCombo(): number {
        return Math.max(Save.getU16(OFF_BEST_COMBO), Save.getU8(OFF_BEST_COMBO_U8))
    }
    export function setBestCombo(v: number): void { Save.setU16(OFF_BEST_COMBO, Math.min(0xffff, v)) }
    export function packets(): number { return Save.getI32(OFF_PACKETS) }
    export function addPackets(n: number): void {
        Save.setI32(OFF_PACKETS, Math.min(0x7fffffff, packets() + n))
    }

    // 0 to 7 (0 none, 1 to 6 waves, 7 = firewall reached), sector 1 to 5
    export function sectorBestWave(sector: number): number {
        return sector >= 1 && sector <= Config.SECTORS ? Save.getU8(OFF_SECTOR_WAVE + sector - 1) : 0
    }
    export function setSectorBestWave(sector: number, w: number): void {
        if (sector >= 1 && sector <= Config.SECTORS) {
            Save.setU8(OFF_SECTOR_WAVE + sector - 1, Math.max(0, Math.min(Config.SEL_WAVE_FIREWALL, w)))
        }
    }

    // sector 1 to 5 whose palette the title shows (0 in the save counts as 1)
    export function titlePalette(): number {
        return Math.max(1, Math.min(Config.SECTORS, Save.getU8(OFF_TITLE_PAL)))
    }
    export function setTitlePalette(sector: number): void {
        Save.setU8(OFF_TITLE_PAL, Math.max(1, Math.min(Config.SECTORS, sector)))
    }

    // Sector cleared: markCleared, title palette of the next sector, and exactly one Save.commit() (it writes only when
    // bytes have changed). Hint bits, best waves and other fields that changed during the run are written with it.
    export function commitSector(sector: number): void {
        markCleared(sector)
        setTitlePalette(Math.min(Config.SECTORS, sector + 1))
        Save.commit()
    }
}
