# Tetris Part 2: High-Level Design Pseudocode

This builds directly on [part1_tetris_design.md](/Users/xiangu/codingPractice/tetris/part1_tetris_design.md).

Part 1 already gave us:

- `TetrisGame` as the single owner of mutable state
- `Board` for locked cells
- `ActivePiece` for the current falling piece
- `ScoreManager` for score and multiplier
- `PieceGenerator` for future pieces
- `GameRenderer` for UI
- `InputHandler` + `eventQueue` so all mutations are serialized

For part 2, we mainly extend that architecture rather than replace it.

---

## 1. New Requirements And Architectural Impact

### Pause / Resume + Blackout

We need:

- at most 3 pauses total
- pause freezes the game
- pause blackouts the screen
- resume continues the same game

Architectural impact:

- extend `GameState`
- track pause usage count
- timer should stop advancing while paused
- renderer needs a blackout mode

### Configurable Falling Speed

We need:

- easy: `1.0s`
- medium: `0.8s`
- hard: `0.5s`
- extremely hard: `0.2s`

Architectural impact:

- move speed into configuration
- `TetrisGame` should not hardcode `1000 ms`
- timer can be recreated when speed changes

### Undo Locked Pieces

We need:

- user can undo up to `X` times globally
- undo restores the previously locked piece as the active piece
- undo also restores rows that were cleared by that piece
- user may undo multiple times in a row
- future piece order must remain exactly the same as before undo

Architectural impact:

- we need snapshot-based history around piece-lock boundaries
- generator state must be deterministic and restorable
- score and multiplier should also be restored during undo

---

## 2. Updated Main Objects

### `TetrisGame`

Still the main orchestrator, but with more state and more event types.

**New / updated member variables**

- `config: GameConfig`
- `board: Board`
- `scoreManager: ScoreManager`
- `pieceGenerator: PieceGenerator`
- `renderer: GameRenderer`
- `inputHandler: InputHandler`
- `currentPiece: ActivePiece`
- `nextPiece: Piece`
- `eventQueue: Queue<GameEvent>`
- `gameState: GameState`
- `tickIntervalMs: int`
- `pauseCountUsed: int = 0`
- `undoCountUsed: int = 0`
- `history: Stack<GameSnapshot>`
- `tickTimer`

**New / updated methods**

- `startGame(config: GameConfig)`
- `enqueueEvent(event: GameEvent)`
- `processNextEvent()`
- `handleTick()`
- `handleCommand(command: UserCommand)`
- `handlePause()`
- `handleResume()`
- `handleUndo()`
- `saveUndoSnapshotBeforeLock()`
- `restoreSnapshot(snapshot: GameSnapshot)`
- `updateSpeed(newSpeedMs: int)`
- `startTickTimer()`
- `stopTickTimer()`
- `render()`

---

### `GameConfig`

Keeps configuration separate from gameplay state.

**Member variables**

- `tickIntervalMs: int`
- `maxPauseCount: int = 3`
- `maxUndoCount: int`

**Optional helper**

- `static fromDifficulty(level: Difficulty): GameConfig`

**Pseudocode**

```text
fromDifficulty(level):
  switch level:
    EASY -> tickIntervalMs = 1000
    MEDIUM -> tickIntervalMs = 800
    HARD -> tickIntervalMs = 500
    EXTREME -> tickIntervalMs = 200
```

Interview note:

- This makes speed configuration explicit and easy to extend later.

---

### `GameSnapshot`

Captures the exact state needed to undo one previously locked piece.

**Member variables**

- `boardGridCopy`
- `score: int`
- `multiplier: int`
- `currentPiece: ActivePiece`
- `nextPiece: Piece`
- `pieceGeneratorState`

Why this shape:

- `boardGridCopy` restores any row clearings
- `score` and `multiplier` restore scoring effects
- `currentPiece` restores the piece that had been locked
- `nextPiece` preserves preview / future flow
- `pieceGeneratorState` guarantees future pieces remain identical after undo

---

### `PieceGenerator`

Part 2 requires deterministic behavior, so simple "call random every time" is not enough by itself.

Two acceptable designs:

### Option A: Sequence + cursor

- keep `generatedPieces: List<PieceType>`
- keep `cursor: int`
- if `cursor` reaches end, append another random piece
- `getNextPiece()` returns `generatedPieces[cursor]` and increments `cursor`
- snapshot stores `cursor`

### Option B: Random seed + RNG state

- use a deterministic RNG with stored state
- snapshot stores RNG state

For interview simplicity, Option A is easier to explain.

**Member variables**

- `generatedPieces: List<PieceType>`
- `cursor: int`
- `random`

**Methods**

- `getNextPiece(): Piece`
- `getState(): PieceGeneratorState`
- `restoreState(state: PieceGeneratorState)`

**Pseudocode**

```text
getNextPiece():
  if cursor == generatedPieces.size:
    generatedPieces.append(random piece)

  piece = generatedPieces[cursor]
  cursor += 1
  return piece

getState():
  return { cursor }

restoreState(state):
  cursor = state.cursor
```

Interview note:

- This is the key to supporting multiple consecutive undos while keeping future pieces unchanged.

---

### `GameRenderer`

Renderer now needs to support blackout mode.

**New behavior**

- if `gameState == PAUSED`, draw blackout overlay instead of the normal game board contents
- can optionally still show a centered `PAUSED` / `RESUME` message
- on resume, render normal board again

---

## 3. Updated Supporting Types

### `enum GameState`

```text
RUNNING
PAUSED
GAME_OVER
```

### `enum Difficulty`

```text
EASY
MEDIUM
HARD
EXTREME
```

### `enum UserCommand`

```text
LEFT
RIGHT
DOWN
ROTATE_CW
ROTATE_CCW
PAUSE
RESUME
UNDO
```

### `enum GameEventType`

```text
TICK
USER_COMMAND
```

---

## 4. Pause / Resume Flow

### Pause

Important rule:

- only allowed if game is currently `RUNNING`
- only allowed if `pauseCountUsed < maxPauseCount`

**Pseudocode**

```text
handlePause():
  if gameState != RUNNING:
    return

  if pauseCountUsed == config.maxPauseCount:
    return

  pauseCountUsed += 1
  gameState = PAUSED
  stopTickTimer()
  render()
```

### Resume

**Pseudocode**

```text
handleResume():
  if gameState != PAUSED:
    return

  gameState = RUNNING
  startTickTimer()
  render()
```

Renderer behavior while paused:

```text
if gameState == PAUSED:
  hide / blackout board, score, and next piece
  draw dark overlay
  optionally show "PAUSED"
```

Interview note:

- Pause and resume should still go through the event queue.
- That preserves the same "single writer" concurrency model as part 1.

---

## 5. Speed Configuration Flow

### At startup

```text
startGame(config):
  this.config = config
  this.tickIntervalMs = config.tickIntervalMs
  ...
  startTickTimer()
```

### If speed can change during the game

```text
updateSpeed(newSpeedMs):
  tickIntervalMs = newSpeedMs

  if gameState == RUNNING:
    stopTickTimer()
    startTickTimer()
```

Interview note:

- The timer interval is infrastructure-level state, so it belongs in `TetrisGame` / `GameConfig`, not in `Board`.

---

## 6. Undo Flow

This is the most important part of part 2.

### Key idea

Save a snapshot **immediately before** locking the current piece into the board.

Why this timing works:

- before lock:
  - `currentPiece = B`
  - `nextPiece = C`
  - board does not yet contain `B`
- after lock:
  - board contains `B`
  - completed rows may be cleared
  - `currentPiece = C`
  - `nextPiece = D`

If we undo, we want to return to:

- board before `B` was locked
- `currentPiece = B`
- `nextPiece = C`
- generator positioned so the next generated piece is still `D`

That is exactly the pre-lock snapshot.

### Snapshot creation

**Pseudocode**

```text
saveUndoSnapshotBeforeLock():
  snapshot = GameSnapshot(
    boardGridCopy = deep copy of board.grid,
    score = scoreManager.score,
    multiplier = scoreManager.multiplier,
    currentPiece = deep copy of currentPiece,
    nextPiece = nextPiece,
    pieceGeneratorState = pieceGenerator.getState()
  )

  history.push(snapshot)
```

### Lock flow with snapshot

```text
lockCurrentPiece():
  saveUndoSnapshotBeforeLock()

  board.place(currentPiece)
  rowsCleared = board.clearCompletedRows()
  scoreManager.onPieceLocked(rowsCleared)
  spawnNextPiece()
```

### Undo flow

Important rule:

- only allowed if history is not empty
- only allowed if `undoCountUsed < maxUndoCount`

**Pseudocode**

```text
handleUndo():
  if undoCountUsed == config.maxUndoCount:
    return

  if history is empty:
    return

  snapshot = history.pop()
  restoreSnapshot(snapshot)
  undoCountUsed += 1
  render()

restoreSnapshot(snapshot):
  board.grid = deep copy of snapshot.boardGridCopy
  scoreManager.score = snapshot.score
  scoreManager.multiplier = snapshot.multiplier
  currentPiece = deep copy of snapshot.currentPiece
  nextPiece = snapshot.nextPiece
  pieceGenerator.restoreState(snapshot.pieceGeneratorState)
```

### Example: why generator state matters

```text
Before lock:
  current = B
  next = C
  generator cursor points to D as the next unseen piece

After lock:
  current = C
  next = D

Undo:
  restore current = B
  restore next = C
  restore generator cursor so next unseen piece is still D

When B is locked again:
  current becomes C
  next becomes D
```

Without restoring generator state, repeated undos would drift the future piece order.

---

## 7. Event Queue Changes

We keep the same part 1 rule:

- timer and UI produce events
- only `TetrisGame` consumes events and mutates state

Now we add more commands.

**Pseudocode**

```text
processNextEvent():
  event = eventQueue.pop()

  switch event.type:
    TICK:
      if gameState == RUNNING:
        handleTick()

    USER_COMMAND:
      switch event.command:
        LEFT, RIGHT, DOWN, ROTATE_CW, ROTATE_CCW:
          if gameState == RUNNING:
            handleMovementCommand(...)
        PAUSE:
          handlePause()
        RESUME:
          handleResume()
        UNDO:
          if gameState == RUNNING:
            handleUndo()
```

Interview note:

- This means pause / resume / undo still cannot race against the timer or movement commands.

---

## 8. Suggested Responsibility Split

Part 2 still stays clean if responsibilities are:

- `TetrisGame`
  - game lifecycle
  - event processing
  - pause/resume/undo orchestration
  - timer management
- `Board`
  - placement
  - collision checks
  - row clearing
- `ScoreManager`
  - score + multiplier rules
- `PieceGenerator`
  - deterministic future piece sequence
- `GameRenderer`
  - normal mode rendering
  - blackout rendering for pause
- `GameSnapshot`
  - restore point for undo

---

## 9. What I Would Say Verbally In The Interview

```text
For part 2, I would keep the same event-driven architecture from part 1 and
extend TetrisGame with configuration, pause state, and undo history.

Pause/resume is mostly a state-machine change: RUNNING -> PAUSED -> RUNNING.
When paused, I stop the tick timer and render a blackout screen. I also track
how many pauses have been used and reject further pauses after 3.

For speed configuration, I would move tick interval into GameConfig so the
controller can start the timer at 1.0s, 0.8s, 0.5s, or 0.2s.

Undo is the tricky part. I would store a snapshot immediately before each
piece is locked. That snapshot includes the board, score, multiplier, current
piece, next piece, and deterministic piece-generator state. Then undo simply
restores the snapshot. This correctly reverses row clears and guarantees that
future pieces remain exactly the same even across multiple consecutive undos.
```

