// Template: reading the keys. Every real key press counts exactly once.
// How to use it: Input.init() once at the start, Input.frame() once per frame (gives a State),
// Input.flush() forgets presses that are known but not handed out yet (Flow calls it on every change of mode).
// A game reads the keys ONLY from the State that Flow passes to its update functions. Never call
// controller.X.isPressed() or onEvent() in a game yourself: that would skip the counting and the pause.
//
// Why it is so tricky: the engine first marks a key as held (isPressed) and runs our Pressed handler later,
// 0 or more frames afterwards. So one press can show up as an edge (key held now, not held in the frame
// before), as an event, or both, in different frames. For each key i (bit 1 << i) we keep three counters:
//   evs = Pressed events since the last frame,
//   owe = presses already counted by their edge whose event is still to come (that event is then swallowed),
//   due = presses known only from an event and not handed out yet.
// A visible edge counts in the same frame. At most one press per key counts in one frame; more presses wait
// for the next frames. Because owe is never larger than the presses whose event is still missing, nothing counts
// twice, and once all events have arrived, every press has counted once. A press shorter than one frame (no
// visible edge) counts in the frame in which its event arrives. This only works if no Pressed event gets lost.
// Bouncing keys: if a key's contact bounced, the engine would report two real events, and both would count.
// There is no extra filter here; this can only be checked on the real device.
// released is only an edge (never double). A press without a visible edge has no visible release either.
//
// Quiet window: an edge may be paid by the event of an EARLIER, very short press of the same key. The edge's own
// event then comes 0 to 2 frames later. If that press changed the mode, the late event would count as a press
// that nobody made in the new mode. So flush() opens a window of QUIET_FRAMES frames for every key: in it, a
// left-over event may only pay a visible edge of the same frame; all other left-over events are dropped.
// Visible edges keep counting. The price: a very short press whose event arrives inside the window is lost.
// Outside the window nothing changes.
// Three more rules:
// - If a left-over event pays a visible edge inside the window, the edge's own event is still to come. So the
//   window of that key starts again (QUIET_FRAMES - 1) and drops it. Without this the new press would count twice.
// - At most DUE_MAX (2) known presses wait per key, older ones are forgotten; owe is at most OWE_MAX (3).
//   In normal play this never matters. If someone presses a key very fast again and again, the presses stop at
//   most 2 frames after the last event instead of running on for seconds.
// - A key that is held while flush() runs is not reported as held (or released) until it has been let go
//   once (its bit is in `stuck`). So after "Resume" with A, a game does not see A as held until A is pressed again.

namespace Input {
    export const L = 1, R = 2, U = 4, D = 8, A = 16, B = 32, MENU = 64
    export const COUNT = 7
    export interface State { held: number; pressed: number; released: number }

    const evs = [0, 0, 0, 0, 0, 0, 0], owe = [0, 0, 0, 0, 0, 0, 0], due = [0, 0, 0, 0, 0, 0, 0]
    const quiet = [0, 0, 0, 0, 0, 0, 0]                      // frames left in the quiet window after flush
    const QUIET_FRAMES = 3                                   // events arrive at most 2 frames after their edge
    const DUE_MAX = 2, OWE_MAX = 3                           // limits for waiting presses (see the top of the file)
    let lastHeld = 0
    let stuck = 0                                            // keys held at the last flush, hidden until let go
    let ready = false
    const frameInput: State = { held: 0, pressed: 0, released: 0 }   // one object, filled again every frame

    // Bits of the keys held right now (L 1, R 2, U 4, D 8, A 16, B 32, MENU 64).
    export function poll(): number {
        let b = 0
        if (controller.left.isPressed()) b |= L
        if (controller.right.isPressed()) b |= R
        if (controller.up.isPressed()) b |= U
        if (controller.down.isPressed()) b |= D
        if (controller.A.isPressed()) b |= A
        if (controller.B.isPressed()) b |= B
        if (controller.menu.isPressed()) b |= MENU
        return b
    }

    // Registers the seven Pressed handlers (this also replaces the engine's own system menu on the menu key)
    // and reads which keys are held at power-on: a key held at power-on is not a press.
    // The device may report such a key as one event in the first frame; that gives at most one press.
    export function init(): void {
        if (ready) return
        ready = true
        controller.left.onEvent(ControllerButtonEvent.Pressed, () => { evs[0]++ })
        controller.right.onEvent(ControllerButtonEvent.Pressed, () => { evs[1]++ })
        controller.up.onEvent(ControllerButtonEvent.Pressed, () => { evs[2]++ })
        controller.down.onEvent(ControllerButtonEvent.Pressed, () => { evs[3]++ })
        controller.A.onEvent(ControllerButtonEvent.Pressed, () => { evs[4]++ })
        controller.B.onEvent(ControllerButtonEvent.Pressed, () => { evs[5]++ })
        controller.menu.onEvent(ControllerButtonEvent.Pressed, () => { evs[6]++ })
        lastHeld = poll()        // after the handlers
    }

    // Once per frame (from Flow's game.onUpdate). Returns the shared State object; do not keep it, it changes.
    export function frame(): State {
        const held = poll()
        const edge = held & ~lastHeld
        let pressed = 0
        for (let i = 0; i < COUNT; i++) {
            const e = evs[i], ed = (edge >> i) & 1
            let o = owe[i], d = due[i], q = quiet[i]
            const paid = Math.min(e, o)                        // late events of presses already counted by their edge
            o -= paid; d += e - paid
            if (q > 0) {                                       // quiet window: a left-over event may only pay
                q--                                            // this frame's visible edge, the rest is dropped
                d = Math.min(d, ed)
                if (d > 0) q = QUIET_FRAMES - 1                // the edge's own event is still to come
            }
            if (ed || d > 0) {
                pressed |= 1 << i
                if (d > 0) d--                                 // this edge (or press) is paid by an event already here
                else if (o < OWE_MAX) o++                      // edge first: its event is still to come
            }
            evs[i] = 0; owe[i] = o; quiet[i] = q
            due[i] = Math.min(d, DUE_MAX)                      // limit: older waiting presses are forgotten
        }
        const released = lastHeld & ~held & ~stuck             // only an edge; calculated BEFORE lastHeld changes
        stuck &= held                                          // let go once: reported again from the next press on
        lastHeld = held
        frameInput.held = held & ~stuck; frameInput.pressed = pressed; frameInput.released = released
        if (Core.LOG_INPUT && pressed) console.log("PR " + pressed + " ms=" + control.millis())
        return frameInput
    }

    // Reset on a change of mode: presses that are known (due) but not handed out yet are dropped, so a key that was
    // pressed very fast again and again cannot leak into the next screen. owe stays on purpose: the late events of
    // presses already counted must still be swallowed, otherwise they would count again. The quiet window (see the top
    // of the file) also drops late events of presses from before the change that owe does not cover. Keys held right
    // now stay hidden from `held` (and `released`) until they are let go once.
    export function flush(): void {
        for (let i = 0; i < COUNT; i++) { due[i] = 0; quiet[i] = QUIET_FRAMES }
        stuck = lastHeld
    }

    // Small helper for game code: was the key with this bit pressed in this frame?
    export function hit(i: State, bit: number): boolean { return (i.pressed & bit) != 0 }
}
