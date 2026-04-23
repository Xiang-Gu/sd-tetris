This is a system design for a simple Tetris game where we need to implement the main game logic of piece falling down with the goal to clear rows and continue the game as long as possible. The user is able to perform 5 operations on the actively falling piece (move_left, move_right, drop_down, rotate_clockwise, rotate_counterclockwise) + 3 game-wise operations (pause game, resume game, undo) with limited use.

There are four main classes: - ActivePiece - Track the location of the actively falling piece - Board - Use an internal 2D array to track all "set"/"locked" pieces - Provide helper method to check if a piece can be "locked"/"placed" onto the board - TetrisGame: - The main control and orchestration of the main game logic - During initialization, it starts a periodic timer that "ticks" every X second, within each tick a TICK operation is enqueued for the main thread loop to handle - The main loop simply pulls an operation from the queue and execute it - InputHandler: - Handles all the 8 possible user-input operation by putting the corresponding operation into the queue

The main loop's logic for handling an operation is as follows:

- For TICK operation

```text
    -> try moving current piece down 1 row
    -> if valid, update current piece
    -> else lock piece into board
        -> clear rows
        -> update score/multiplier
        -> spawn next piece
    -> render
```

- For the 5 active piece USER COMMAND:

```text
    -> build candidate piece state
    -> if board.canPlace(candidate), accept it
    -> render
```

- For the PAUSE/RESUME user command:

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

    handleResume():
    if gameState != PAUSED:
        return

    gameState = RUNNING
    startTickTimer()
    render()
```

Part 2 adds complexity to this design around the UNDO operation, which requires us to augment the design by adding a new class:

- PieceGenerator
  - Tracks all the pieces generated and an index that points to the current active piece; If index is at the end, then the next piece is randomly generated.

The main idea to support the UNDO operation is to create a GameSnapshot right before locking the active piece onto the board and push it into a list `gameSnapshotHistory`. Then when handing the UNDO operation, we will pop the most recent GameState from the history list and change our active piece, board, pieceGenerator, etc to that stored inside the snapshot. This way, we allow the player to traverse back in time to the point immediately right before the previous piece was locked onto the board, so the player gets another chance to re-play the currently falling piece.
