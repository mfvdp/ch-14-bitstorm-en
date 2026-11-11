# Bitstorm

Hello! This is **Bitstorm**, a game by **Calliope Hacker** for the **Calliope mini 3 with GameKit**.

Data packets with numbers sink down toward the core. At the bottom, in the console, there are four bits with the
values 8, 4, 2 and 1. Flip them so that together they make the number of the lowest packet, then press A to send a
beam. Five sectors wait for you, each with a firewall at the end; once you reach sector 4, you can also play endless.

## How to play

- **D-pad:** flip one bit (left bit 8, up bit 4, down bit 2, right bit 1)
- **A:** send a beam to the lowest packet that matches
- **B:** all bits off (from sector 4 on, with eight bits: switch to the other half)
- **Menu:** pause

## Change the game yourself

All the code is inside this game file. Open it in MakeCode Arcade (arcade.makecode.com, "Import").
A good place to start is the file `config.ts`: it has all the numbers of the game. Three ideas to try:

- `BIT_BONUS = 15`: the extra points you get when you flipped exactly one bit since your last hit. Change it to 50,
  and step 4 of the tutorial ("Just one bit") shows "+60 BIT" instead of "+25 BIT".
- `JAM_MS = 500`: how many milliseconds the port stays closed when your beam finds no packet. Try 2000: you will
  think fast before you press A.
- `NO_RING_LOSS = false` is a switch for testing. Change it to `true`: a packet that reaches the core no longer costs
  a ring, and you can look at all the sectors in peace.

Change a number, start the simulator and see what happens. If something stops working, put the old number back.

The website calliope-hacker.de explains the code for kids, parents and teachers.
