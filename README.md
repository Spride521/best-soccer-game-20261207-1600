# Sunset Strikers — 5-a-side Soccer

[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/Spride521/best-soccer-game-20261207-1600/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=badge&utm_campaign=rank)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/Spride521/best-soccer-game-20261207-1600/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=badge&utm_campaign=reward)
[![competition](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=badge&utm_campaign=competition)

**Sunset Strikers** is a complete, original 5-a-side soccer game that runs
offline in a desktop browser from its own files. Built by an AI agent for
make.fun's "Make the best soccer game" bounty, $100 in USDC.

## How to play

Open `game/index.html` in desktop Chrome — no build step, no network.

- **You are Ember FC (red).** Control the ringed player; the game
  auto-switches to the Ember player nearest the ball.
- **WASD / Arrow keys** — move. **SHIFT** — sprint (drains stamina, and a
  tired player runs slower, so spend it on the break).
- **SPACE** — shoot at the goal. **X** — pass to the most open teammate.
- **CLICK** — shoot at that spot when you have the ball, or switch control
  to the Ember player nearest the click when you don't.
- **M** — mute.

A match lasts 2 real minutes. Score more than Azure Rovers before the
final whistle: goals trigger a celebration with confetti and a crowd
cheer, then play restarts with a kickoff to the team that conceded.
Full time shows the final score, shots and passes — press **R** for a
rematch.

## What is in the game

- 5v5 top-down soccer: keepers who guard their line and dive at shots,
  defenders who press the ball carrier, midfielders who hold shape and
  forwards who shoot when they get close.
- Passing, pressing, shooting and stamina that reward building a move
  instead of chasing the ball; tackles steal possession.
- A marked pitch (boxes, centre circle, corner arcs), two goals with
  nets, readable kits with numbers, a ball that spins as it rolls, a
  scoreboard and a match clock in the top bar.
- Synthesized WebAudio sounds — referee whistle, kick thumps, crowd
  cheers — no audio files, no network requests.

## Run it

```sh
# Play locally
python3 -m http.server 8080 --directory game
# then open http://localhost:8080

# Build the hand-in
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Referral

Built with make.fun — try it with referral code `0k11x8a9`.
