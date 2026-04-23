# Simple Tetris

A small browser-based Tetris project built from a system design interview prompt, then extended into a playable implementation.

This repo contains:
- a playable HTML/CSS/JavaScript Tetris game
- part 1 and part 2 high-level design notes
- a short design summary

## Run

From the project root:

```bash
python3 -m http.server 8000
```

Then open:

```text
http://localhost:8000
```

You can also open `index.html` directly in a browser.

## Controls

- `Left Arrow`: move left
- `Right Arrow`: move right
- `Down Arrow`: hard drop
- `j`: rotate clockwise
- `k`: rotate counterclockwise
- `p`: pause
- `r`: resume
- `u`: undo

There are also on-screen buttons for `Pause`, `Undo`, `Resume Game`, and `Restart`.

## Implemented Features

### Part 1
- falling piece updated on a timer
- row clearing
- score tracking with multiplier
- next-piece preview
- browser UI rendering

### Part 2
- pause/resume with blackout screen
- maximum 3 pauses per game
- configurable speed:
  - Easy: `1.0s`
  - Medium: `0.8s`
  - Hard: `0.5s`
  - Extremely Hard: `0.2s`
- configurable undo limit
- undo restores the exact pre-lock state of the previously locked piece
- deterministic future-piece order across undo operations

## Files

- [index.html](/Users/xiangu/codingPractice/tetris/index.html): page structure
- [styles.css](/Users/xiangu/codingPractice/tetris/styles.css): UI styling
- [app.js](/Users/xiangu/codingPractice/tetris/app.js): game logic and rendering
- [part1_tetris_design.md](/Users/xiangu/codingPractice/tetris/part1_tetris_design.md): part 1 design
- [part2_tetris_design.md](/Users/xiangu/codingPractice/tetris/part2_tetris_design.md): part 2 design
- [tetris_design_summary.md](/Users/xiangu/codingPractice/tetris/tetris_design_summary.md): compact summary

## Design Notes

The implementation follows the same structure as the interview design:

- `Board` stores locked cells
- `ActivePiece` stores the current falling piece
- `TetrisGame` is the main controller
- `ScoreManager` owns score and multiplier logic
- `PieceGenerator` owns future piece generation
- `GameRenderer` handles UI rendering
- input and timer updates are serialized through a queue in `TetrisGame`

For part 2, undo is implemented with snapshots taken immediately before a piece is locked. Each snapshot restores:
- board state
- score
- multiplier
- current active piece
- next piece
- piece-generator cursor/state

## Notes

- This is a small standalone frontend project with no build step and no external dependencies.
- The implementation is intended to stay close to the interview design rather than emulate every modern Tetris rule.
