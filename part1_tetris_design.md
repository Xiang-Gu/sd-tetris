# Tetris Part 1: High-Level Design Pseudocode

Goal: capture the essential classes, member variables, and methods for a system design interview.

Non-goal: runnable code. Logic is intentionally expressed as pseudocode / structured notes.

---

## 1. Main Objects

### `TetrisGame`

Owns the full game state and coordinates the main loop.

**Member variables**

- `board: Board`
- `scoreManager: ScoreManager`
- `pieceGenerator: PieceGenerator`
- `renderer: GameRenderer`
- `inputHandler: InputHandler`
- `currentPiece: ActivePiece`
- `nextPiece: Piece`
- `eventQueue: Queue<GameEvent>`
- `gameState: GameState`  
Possible values: `RUNNING`, `GAME_OVER`
- `tickIntervalMs: int = 1000`

**Main methods**

- `startGame()`
- `enqueueEvent(event: GameEvent)`
- `processNextEvent()`
- `handleTick()`
- `handleCommand(command: UserCommand)`
- `spawnNextPiece()`
- `lockCurrentPiece()`
- `endGame()`
- `render()`

**Pseudocode**

```text
startGame():
  initialize board
  initialize scoreManager
  nextPiece = pieceGenerator.getNextPiece()
  spawnNextPiece()
  start repeating timer every tickIntervalMs:
    enqueueEvent(TICK)
  start game loop thread:
    forever processNextEvent()
  render()

enqueueEvent(event):
  eventQueue.push(event)

processNextEvent():
  event = eventQueue.pop()

  if gameState != RUNNING:
    return

  switch event.type:
    TICK:
      handleTick()
    USER_COMMAND:
      handleCommand(event.command)

spawnNextPiece():
  currentPiece = ActivePiece.from(nextPiece, board.spawnPosition())
  nextPiece = pieceGenerator.getNextPiece()

  if board.cannotPlace(currentPiece):
    endGame()

handleTick():
  candidate = currentPiece.movedDownByOne()

  if board.canPlace(candidate):
    currentPiece = candidate
  else:
    lockCurrentPiece()

  render()

lockCurrentPiece():
  board.place(currentPiece)
  rowsCleared = board.clearCompletedRows()
  scoreManager.onPieceLocked(rowsCleared)
  spawnNextPiece()

handleCommand(command):
  candidate = currentPiece.afterApplying(command)

  if board.canPlace(candidate):
    currentPiece = candidate

  render()

endGame():
  gameState = GAME_OVER
  stop repeating timer
  render()

render():
  renderer.draw(
    board = board,
    currentPiece = currentPiece,
    nextPiece = nextPiece,
    score = scoreManager.score
  )
```

Interview note:

- `TetrisGame` is the only component allowed to mutate `board` and `currentPiece`.
- The timer and UI input are only event producers.
- This avoids races between tick events and user input because state changes are serialized through `eventQueue`.

---

### `Board`

Represents the fixed cells already locked into the board.

**Member variables**

- `width: int = 10`
- `height: int = 20`
- `grid: Cell[height][width]`
Each cell is either `EMPTY` or contains a piece/block type.

**Main methods**

- `canPlace(piece: ActivePiece): bool`
- `cannotPlace(piece: ActivePiece): bool`
- `place(piece: ActivePiece)`
- `clearCompletedRows(): int`
- `isRowFull(row: int): bool`
- `removeRow(row: int)`
- `shiftRowsAboveDown(startRow: int)`
- `spawnPosition(): Position`

**Pseudocode**

```text
canPlace(piece):
  for each blockPosition in piece.getAbsoluteBlockPositions():
    if blockPosition is out of bounds:
      return false
    if grid[blockPosition.row][blockPosition.col] is not EMPTY:
      return false
  return true

place(piece):
  for each blockPosition in piece.getAbsoluteBlockPositions():
    grid[row][col] = piece.type

clearCompletedRows():
  cleared = 0

  for row from bottom to top:
    if isRowFull(row):
      removeRow(row)
      shiftRowsAboveDown(row)
      cleared += 1
      row = row + 1
      // re-check same row index because rows moved down

  return cleared

removeRow(row):
  set every cell in grid[row] to EMPTY

shiftRowsAboveDown(startRow):
  for row from startRow down to 1:
    grid[row] = grid[row - 1]
  grid[0] = EMPTY_ROW

spawnPosition():
  return top-center position for a new piece
```

---

### `ActivePiece`

Represents the currently falling piece with position and orientation.

**Member variables**

- `type: PieceType`  
Examples: `I, O, T, S, Z, J, L`
- `rotationState: int`
- `anchor: Position`
- `shapeStates: List<List<Offset>>`
Each rotation state maps to 4 relative block offsets.

**Main methods**

- `getAbsoluteBlockPositions(): List<Position>`
- `movedLeft(): ActivePiece`
- `movedRight(): ActivePiece`
- `movedDownByOne(): ActivePiece`
- `rotatedClockwise(): ActivePiece`
- `rotatedCounterClockwise(): ActivePiece`
- `afterApplying(command: UserCommand): ActivePiece`
- `static from(piece: Piece, spawn: Position): ActivePiece`

**Pseudocode**

```text
afterApplying(command):
  switch command:
    LEFT -> return movedLeft()
    RIGHT -> return movedRight()
    DOWN -> return movedDownByOne()
    ROTATE_CW -> return rotatedClockwise()
    ROTATE_CCW -> return rotatedCounterClockwise()

getAbsoluteBlockPositions():
  offsets = shapeStates[rotationState]
  return anchor + each offset
```

Interview note:

- Keep `ActivePiece` immutable in design discussion if possible.
- Each movement/rotation returns a new candidate state.
- `Board.canPlace(...)` decides whether the candidate is valid.

---

### `PieceGenerator`

Produces the current and next pieces.

**Member variables**

- `random: Random`

**Main methods**

- `getNextPiece(): Piece`

**Pseudocode**

```text
getNextPiece():
  return random piece type
```

Interview note:

- For part 1, simple randomness is enough.
- In production-quality Tetris, you might mention a "7-bag" generator for better fairness.

---

### `ScoreManager`

Tracks score and multiplier.

**Member variables**

- `score: int = 0`
- `multiplier: int = 1`

**Main methods**

- `onPieceLocked(rowsCleared: int)`

**Pseudocode**

```text
onPieceLocked(rowsCleared):
  if rowsCleared == 0:
    multiplier = 1
    return

  score += rowsCleared * 10 * multiplier
  multiplier += rowsCleared
```

Interview note:

- This follows the requirement literally:
  - each cleared row gives 10 points
  - for every row cleared, multiplier increases by 1
  - if a piece lock clears 0 rows, multiplier resets to 1

Example:

- start `multiplier = 1`
- clear 2 rows -> add `2 * 10 * 1 = 20`, multiplier becomes `3`
- next piece clears 1 row -> add `1 * 10 * 3 = 30`, multiplier becomes `4`
- next piece clears 0 rows -> multiplier resets to `1`

---

### `GameRenderer`

Responsible only for visualization.

**Member variables**

- `boardView`
- `scoreView`
- `nextPieceView`

**Main methods**

- `draw(board, currentPiece, nextPiece, score)`

**Pseudocode**

```text
draw(board, currentPiece, nextPiece, score):
  boardWithOverlay = overlay currentPiece on top of board grid
  boardView.render(boardWithOverlay)
  scoreView.render(score)
  nextPieceView.render(nextPiece)
```

Interview note:

- Renderer should not own core game logic.
- It reads state from `TetrisGame` and turns it into UI.

---

### `InputHandler`

Converts UI events into game commands.

**Main methods**

- `onLeftPressed()`
- `onRightPressed()`
- `onDownPressed()`
- `onRotateClockwisePressed()`
- `onRotateCounterClockwisePressed()`

**Pseudocode**

```text
onLeftPressed():
  game.enqueueEvent(USER_COMMAND(LEFT))

onRightPressed():
  game.enqueueEvent(USER_COMMAND(RIGHT))

onDownPressed():
  game.enqueueEvent(USER_COMMAND(DOWN))

onRotateClockwisePressed():
  game.enqueueEvent(USER_COMMAND(ROTATE_CW))

onRotateCounterClockwisePressed():
  game.enqueueEvent(USER_COMMAND(ROTATE_CCW))
```

Interview note:

- `InputHandler` should not mutate game state directly.
- It only converts UI actions into events for `TetrisGame`.

---

## 2. Supporting Types

### `enum UserCommand`

```text
LEFT
RIGHT
DOWN
ROTATE_CW
ROTATE_CCW
```

### `class GameEvent`

- `type: GameEventType`
- `command: UserCommand?`

### `enum GameEventType`

```text
TICK
USER_COMMAND
```

### `enum GameState`

```text
RUNNING
GAME_OVER
```

### `class Position`

- `row: int`
- `col: int`

### `class Offset`

- `dRow: int`
- `dCol: int`

### `class Piece`

- `type: PieceType`
- `shapeStates`

### `enum PieceType`

```text
I, O, T, S, Z, J, L
```

---

## 3. End-to-End Flow

### Game startup

```text
UI creates TetrisGame
TetrisGame.startGame()
  -> create first current piece
  -> create next piece
  -> start timer
  -> render board + score + next piece
```

### Every 1 second

```text
timer fires
  -> enqueue TICK event

game loop processes TICK
  -> try moving current piece down 1 row
  -> if valid, update current piece
  -> else lock piece into board
     -> clear rows
     -> update score/multiplier
     -> spawn next piece
  -> render
```

### User presses a key

```text
InputHandler receives key/button
  -> converts to USER_COMMAND event
  -> TetrisGame.enqueueEvent(...)

game loop processes USER_COMMAND
  -> build candidate piece state
  -> if board.canPlace(candidate), accept it
  -> render
```

---

## 4. Why This Decomposition Works In An Interview

This design separates the concerns cleanly:

- `TetrisGame` orchestrates the game lifecycle and tick loop
- `Board` owns collision detection and row clearing
- `ActivePiece` owns movement and rotation state
- `ScoreManager` owns score rules
- `PieceGenerator` owns future piece generation
- `GameRenderer` owns visualization
- `InputHandler` owns user event translation

It also makes concurrency safe at interview level:

- the timer and UI thread do not mutate shared state directly
- all mutations happen inside `TetrisGame` through serialized event processing
- this avoids races without needing fine-grained locks around board and piece state

This makes it easy to extend later for part 2:

- pause/resume becomes `TetrisGame` state + timer behavior
- blackout screen fits naturally into `GameRenderer`
- speed levels fit naturally into `tickIntervalMs`
- undo requires storing board snapshots / piece history around `lockCurrentPiece()`

---

## 5. What I Would Say Verbally In The Interview

If time is limited, the shortest good explanation is:

```text
I would have one TetrisGame controller that owns the Board, current piece,
next piece, score manager, renderer, piece generator, and an event queue.

A repeating timer emits a TICK event every 1 second, and user input emits
USER_COMMAND events. Only TetrisGame consumes those events and mutates state,
so the Board and ActivePiece are effectively single-threaded.

When it processes a TICK, the game tries to move the current piece down by one
row. If that fails, it locks the piece into the board, clears any completed
rows, updates score and multiplier, and spawns the next piece.

User inputs do not mutate the board directly. They create a candidate moved or
rotated piece, and the board validates whether that candidate can be placed.

The renderer only displays board state, score, and next piece; it does not
contain game logic.
```
