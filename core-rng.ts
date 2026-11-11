// Template: random numbers from a starting value, the seed (method: xorshift32).
// The same seed always gives the same numbers. That is why orders and the tutorial are the same every time,
// and the developers' test programs on a computer calculate exactly like the game. Only freshSeed() uses the device.
// Example: const r = new Rng.Gen(seed); r.next(), r.range(min, max), r.chance(permille).
// A permille is a part of a thousand: chance(250) is true about 250 times in 1000.

namespace Rng {
    export class Gen {
        private s: number
        constructor(seed: number) { this.s = (seed | 0) == 0 ? 0x9e3779b9 : (seed | 0) }
        next(): number {            // 0 to 2^31-1
            let x = this.s
            x ^= x << 13; x ^= x >>> 17; x ^= x << 5
            this.s = x | 0
            return this.s & 0x7fffffff
        }
        range(min: number, max: number): number { return min + this.next() % (max - min + 1) }
        chance(permille: number): boolean { return this.next() % 1000 < permille }
    }
    export function freshSeed(): number { return randint(1, 0x7ffffffe) }   // real randomness from the device
}
