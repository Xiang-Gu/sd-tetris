(function () {
  const BOARD_WIDTH = 10;
  const BOARD_HEIGHT = 20;
  const CELL_SIZE = 30;

  const DIFFICULTY_CONFIGS = {
    EASY: { label: "Easy", tickIntervalMs: 1000 },
    MEDIUM: { label: "Medium", tickIntervalMs: 800 },
    HARD: { label: "Hard", tickIntervalMs: 500 },
    EXTREME: { label: "Extremely Hard", tickIntervalMs: 200 },
  };

  const PIECE_DEFS = {
    I: {
      color: "#59d6ff",
      rotations: [
        [[0, 1], [1, 1], [2, 1], [3, 1]],
        [[2, 0], [2, 1], [2, 2], [2, 3]],
        [[0, 2], [1, 2], [2, 2], [3, 2]],
        [[1, 0], [1, 1], [1, 2], [1, 3]],
      ],
    },
    O: {
      color: "#ffd166",
      rotations: [
        [[1, 0], [2, 0], [1, 1], [2, 1]],
        [[1, 0], [2, 0], [1, 1], [2, 1]],
        [[1, 0], [2, 0], [1, 1], [2, 1]],
        [[1, 0], [2, 0], [1, 1], [2, 1]],
      ],
    },
    T: {
      color: "#bc7cff",
      rotations: [
        [[1, 0], [0, 1], [1, 1], [2, 1]],
        [[1, 0], [1, 1], [2, 1], [1, 2]],
        [[0, 1], [1, 1], [2, 1], [1, 2]],
        [[1, 0], [0, 1], [1, 1], [1, 2]],
      ],
    },
    S: {
      color: "#50e3a4",
      rotations: [
        [[1, 0], [2, 0], [0, 1], [1, 1]],
        [[1, 0], [1, 1], [2, 1], [2, 2]],
        [[1, 1], [2, 1], [0, 2], [1, 2]],
        [[0, 0], [0, 1], [1, 1], [1, 2]],
      ],
    },
    Z: {
      color: "#ff6b6b",
      rotations: [
        [[0, 0], [1, 0], [1, 1], [2, 1]],
        [[2, 0], [1, 1], [2, 1], [1, 2]],
        [[0, 1], [1, 1], [1, 2], [2, 2]],
        [[1, 0], [0, 1], [1, 1], [0, 2]],
      ],
    },
    J: {
      color: "#4d7cff",
      rotations: [
        [[0, 0], [0, 1], [1, 1], [2, 1]],
        [[1, 0], [2, 0], [1, 1], [1, 2]],
        [[0, 1], [1, 1], [2, 1], [2, 2]],
        [[1, 0], [1, 1], [0, 2], [1, 2]],
      ],
    },
    L: {
      color: "#ff9f43",
      rotations: [
        [[2, 0], [0, 1], [1, 1], [2, 1]],
        [[1, 0], [1, 1], [1, 2], [2, 2]],
        [[0, 1], [1, 1], [2, 1], [0, 2]],
        [[0, 0], [1, 0], [1, 1], [1, 2]],
      ],
    },
  };

  const PIECE_TYPES = Object.keys(PIECE_DEFS);

  function deepCopyGrid(grid) {
    return grid.map((row) => row.slice());
  }

  function clampNumber(value, min, max, fallback) {
    const parsed = Number.parseInt(value, 10);
    if (Number.isNaN(parsed)) {
      return fallback;
    }
    return Math.max(min, Math.min(max, parsed));
  }

  class Board {
    constructor(width, height) {
      this.width = width;
      this.height = height;
      this.grid = Array.from({ length: height }, () => Array(width).fill(null));
    }

    spawnPosition() {
      return { row: 0, col: 3 };
    }

    canPlace(piece) {
      return piece.getAbsoluteBlockPositions().every(({ row, col }) => {
        if (row < 0 || row >= this.height || col < 0 || col >= this.width) {
          return false;
        }

        return this.grid[row][col] === null;
      });
    }

    place(piece) {
      for (const { row, col } of piece.getAbsoluteBlockPositions()) {
        this.grid[row][col] = piece.type;
      }
    }

    clearCompletedRows() {
      let cleared = 0;

      for (let row = this.height - 1; row >= 0; row -= 1) {
        if (this.grid[row].every(Boolean)) {
          this.grid.splice(row, 1);
          this.grid.unshift(Array(this.width).fill(null));
          cleared += 1;
          row += 1;
        }
      }

      return cleared;
    }

    getGridCopy() {
      return deepCopyGrid(this.grid);
    }

    restoreGrid(gridCopy) {
      this.grid = deepCopyGrid(gridCopy);
    }
  }

  class ActivePiece {
    constructor(type, anchor, rotationState = 0) {
      this.type = type;
      this.anchor = anchor;
      this.rotationState = rotationState;
    }

    static from(type, spawnPosition) {
      return new ActivePiece(type, { ...spawnPosition }, 0);
    }

    clone() {
      return new ActivePiece(this.type, { ...this.anchor }, this.rotationState);
    }

    get color() {
      return PIECE_DEFS[this.type].color;
    }

    get shapeStates() {
      return PIECE_DEFS[this.type].rotations;
    }

    getAbsoluteBlockPositions() {
      return this.shapeStates[this.rotationState].map(([dCol, dRow]) => ({
        row: this.anchor.row + dRow,
        col: this.anchor.col + dCol,
      }));
    }

    movedLeft() {
      return new ActivePiece(this.type, { row: this.anchor.row, col: this.anchor.col - 1 }, this.rotationState);
    }

    movedRight() {
      return new ActivePiece(this.type, { row: this.anchor.row, col: this.anchor.col + 1 }, this.rotationState);
    }

    movedDownByOne() {
      return new ActivePiece(this.type, { row: this.anchor.row + 1, col: this.anchor.col }, this.rotationState);
    }

    rotatedClockwise() {
      return new ActivePiece(this.type, { ...this.anchor }, (this.rotationState + 1) % this.shapeStates.length);
    }

    rotatedCounterClockwise() {
      return new ActivePiece(
        this.type,
        { ...this.anchor },
        (this.rotationState + this.shapeStates.length - 1) % this.shapeStates.length
      );
    }

    afterApplying(command) {
      switch (command) {
        case "LEFT":
          return this.movedLeft();
        case "RIGHT":
          return this.movedRight();
        case "ROTATE_CW":
          return this.rotatedClockwise();
        case "ROTATE_CCW":
          return this.rotatedCounterClockwise();
        default:
          return this;
      }
    }
  }

  class PieceGenerator {
    constructor() {
      this.generatedPieces = [];
      this.cursor = 0;
    }

    getNextPiece() {
      if (this.cursor === this.generatedPieces.length) {
        const randomIndex = Math.floor(Math.random() * PIECE_TYPES.length);
        this.generatedPieces.push(PIECE_TYPES[randomIndex]);
      }

      const piece = this.generatedPieces[this.cursor];
      this.cursor += 1;
      return piece;
    }

    getState() {
      return { cursor: this.cursor };
    }

    restoreState(state) {
      this.cursor = state.cursor;
    }
  }

  class ScoreManager {
    constructor() {
      this.score = 0;
      this.multiplier = 1;
    }

    onPieceLocked(rowsCleared) {
      if (rowsCleared === 0) {
        this.multiplier = 1;
        return;
      }

      this.score += rowsCleared * 10 * this.multiplier;
      this.multiplier += rowsCleared;
    }

    restore(score, multiplier) {
      this.score = score;
      this.multiplier = multiplier;
    }
  }

  class GameConfig {
    static fromDifficulty(difficulty, maxUndoCount) {
      const difficultyConfig = DIFFICULTY_CONFIGS[difficulty] || DIFFICULTY_CONFIGS.EASY;
      return {
        difficulty,
        difficultyLabel: difficultyConfig.label,
        tickIntervalMs: difficultyConfig.tickIntervalMs,
        maxPauseCount: 3,
        maxUndoCount,
      };
    }
  }

  class GameRenderer {
    constructor(elements) {
      this.boardCanvas = elements.boardCanvas;
      this.boardCtx = elements.boardCanvas.getContext("2d");
      this.nextCanvas = elements.nextCanvas;
      this.nextCtx = elements.nextCanvas.getContext("2d");
      this.scoreNode = elements.scoreNode;
      this.multiplierNode = elements.multiplierNode;
      this.stateNode = elements.stateNode;
      this.speedNode = elements.speedNode;
      this.pauseRemainingNode = elements.pauseRemainingNode;
      this.undoRemainingNode = elements.undoRemainingNode;
      this.overlayNode = elements.overlayNode;
      this.blackoutOverlay = elements.blackoutOverlay;
      this.blackoutDetailNode = elements.blackoutDetailNode;
      this.pauseButton = elements.pauseButton;
      this.undoButton = elements.undoButton;
      this.resumeButton = elements.resumeButton;
    }

    draw(model) {
      const {
        board,
        currentPiece,
        nextPiece,
        score,
        multiplier,
        gameState,
        difficultyLabel,
        tickIntervalMs,
        pauseCountUsed,
        maxPauseCount,
        undoCountUsed,
        maxUndoCount,
        canUndo,
      } = model;

      this.drawBoard(board, currentPiece);
      this.drawNextPiece(nextPiece);
      this.scoreNode.textContent = String(score);
      this.multiplierNode.textContent = `${multiplier}x`;
      this.stateNode.textContent = this.getStateLabel(gameState);
      this.speedNode.textContent = `${difficultyLabel} (${(tickIntervalMs / 1000).toFixed(1)}s)`;
      this.pauseRemainingNode.textContent = String(maxPauseCount - pauseCountUsed);
      this.undoRemainingNode.textContent = String(Math.max(0, maxUndoCount - undoCountUsed));

      this.pauseButton.disabled = gameState !== "RUNNING" || pauseCountUsed >= maxPauseCount;
      this.undoButton.disabled = !canUndo || gameState === "PAUSED";
      this.resumeButton.disabled = gameState !== "PAUSED";

      if (gameState === "GAME_OVER") {
        this.overlayNode.innerHTML = "GAME OVER<br /><span class=\"overlay-subtext\">Undo or restart to keep playing.</span>";
        this.overlayNode.classList.remove("hidden");
      } else {
        this.overlayNode.classList.add("hidden");
      }

      if (gameState === "PAUSED") {
        this.blackoutDetailNode.textContent = `Pauses used: ${pauseCountUsed}/${maxPauseCount}`;
        this.blackoutOverlay.classList.remove("hidden");
        this.blackoutOverlay.setAttribute("aria-hidden", "false");
      } else {
        this.blackoutOverlay.classList.add("hidden");
        this.blackoutOverlay.setAttribute("aria-hidden", "true");
      }
    }

    getStateLabel(gameState) {
      switch (gameState) {
        case "PAUSED":
          return "Paused";
        case "GAME_OVER":
          return "Game Over";
        default:
          return "Running";
      }
    }

    drawBoard(board, currentPiece) {
      const ctx = this.boardCtx;
      ctx.clearRect(0, 0, this.boardCanvas.width, this.boardCanvas.height);

      ctx.fillStyle = "#0b1727";
      ctx.fillRect(0, 0, this.boardCanvas.width, this.boardCanvas.height);

      for (let row = 0; row < board.height; row += 1) {
        for (let col = 0; col < board.width; col += 1) {
          this.drawCellFrame(ctx, row, col);

          const lockedType = board.grid[row][col];
          if (lockedType) {
            this.drawCell(ctx, row, col, PIECE_DEFS[lockedType].color);
          }
        }
      }

      if (currentPiece) {
        for (const { row, col } of currentPiece.getAbsoluteBlockPositions()) {
          this.drawCell(ctx, row, col, currentPiece.color);
        }
      }
    }

    drawNextPiece(nextPiece) {
      const ctx = this.nextCtx;
      ctx.clearRect(0, 0, this.nextCanvas.width, this.nextCanvas.height);

      ctx.fillStyle = "#112035";
      ctx.fillRect(0, 0, this.nextCanvas.width, this.nextCanvas.height);

      if (!nextPiece) {
        return;
      }

      const previewBlocks = PIECE_DEFS[nextPiece].rotations[0];
      const minCol = Math.min(...previewBlocks.map(([col]) => col));
      const maxCol = Math.max(...previewBlocks.map(([col]) => col));
      const minRow = Math.min(...previewBlocks.map(([, row]) => row));
      const maxRow = Math.max(...previewBlocks.map(([, row]) => row));
      const previewCellSize = 24;
      const pieceWidth = (maxCol - minCol + 1) * previewCellSize;
      const pieceHeight = (maxRow - minRow + 1) * previewCellSize;
      const offsetX = (this.nextCanvas.width - pieceWidth) / 2;
      const offsetY = (this.nextCanvas.height - pieceHeight) / 2;

      for (const [col, row] of previewBlocks) {
        this.drawPreviewCell(
          ctx,
          offsetX + (col - minCol) * previewCellSize,
          offsetY + (row - minRow) * previewCellSize,
          PIECE_DEFS[nextPiece].color
        );
      }
    }

    drawCellFrame(ctx, row, col) {
      ctx.strokeStyle = "rgba(158, 176, 197, 0.12)";
      ctx.strokeRect(col * CELL_SIZE, row * CELL_SIZE, CELL_SIZE, CELL_SIZE);
    }

    drawCell(ctx, row, col, color) {
      const x = col * CELL_SIZE;
      const y = row * CELL_SIZE;

      ctx.fillStyle = color;
      ctx.fillRect(x + 1, y + 1, CELL_SIZE - 2, CELL_SIZE - 2);

      ctx.fillStyle = "rgba(255, 255, 255, 0.18)";
      ctx.fillRect(x + 3, y + 3, CELL_SIZE - 12, 6);

      ctx.fillStyle = "rgba(0, 0, 0, 0.14)";
      ctx.fillRect(x + 5, y + 17, CELL_SIZE - 10, 8);
    }

    drawPreviewCell(ctx, x, y, color) {
      ctx.fillStyle = color;
      ctx.fillRect(x + 1, y + 1, 22, 22);

      ctx.fillStyle = "rgba(255, 255, 255, 0.18)";
      ctx.fillRect(x + 3, y + 3, 12, 5);
    }
  }

  class InputHandler {
    constructor(game) {
      this.game = game;
      this.keyToCommand = {
        ArrowLeft: "LEFT",
        ArrowRight: "RIGHT",
        ArrowDown: "DOWN",
        j: "ROTATE_CW",
        J: "ROTATE_CW",
        k: "ROTATE_CCW",
        K: "ROTATE_CCW",
        p: "PAUSE",
        P: "PAUSE",
        r: "RESUME",
        R: "RESUME",
        u: "UNDO",
        U: "UNDO",
      };
    }

    attach() {
      window.addEventListener("keydown", (event) => {
        if (this.shouldIgnoreTarget(event.target)) {
          return;
        }

        const command = this.keyToCommand[event.key];
        if (!command) {
          return;
        }

        event.preventDefault();
        this.game.enqueueEvent({ type: "USER_COMMAND", command });
      });
    }

    shouldIgnoreTarget(target) {
      return target instanceof HTMLElement && ["INPUT", "SELECT", "TEXTAREA", "BUTTON"].includes(target.tagName);
    }
  }

  class TetrisGame {
    constructor(renderer, config) {
      this.renderer = renderer;
      this.inputHandler = new InputHandler(this);
      this.eventQueue = [];
      this.isProcessing = false;
      this.tickTimer = null;
      this.config = config;
      this.resetState();
    }

    resetState() {
      this.board = new Board(BOARD_WIDTH, BOARD_HEIGHT);
      this.scoreManager = new ScoreManager();
      this.pieceGenerator = new PieceGenerator();
      this.currentPiece = null;
      this.nextPiece = null;
      this.eventQueue = [];
      this.history = [];
      this.pauseCountUsed = 0;
      this.undoCountUsed = 0;
      this.gameState = "RUNNING";
      this.tickIntervalMs = this.config.tickIntervalMs;
    }

    attachInputs() {
      this.inputHandler.attach();
    }

    startGame(config = this.config) {
      this.stopTickTimer();
      this.config = config;
      this.resetState();
      this.nextPiece = this.pieceGenerator.getNextPiece();
      this.spawnNextPiece();
      if (this.gameState === "RUNNING") {
        this.startTickTimer();
      }
      this.render();
    }

    enqueueEvent(event) {
      this.eventQueue.push(event);

      if (!this.isProcessing) {
        this.processNextEvent();
      }
    }

    processNextEvent() {
      this.isProcessing = true;

      while (this.eventQueue.length > 0) {
        const event = this.eventQueue.shift();

        if (event.type === "TICK") {
          if (this.gameState === "RUNNING") {
            this.handleTick();
          }
          continue;
        }

        switch (event.command) {
          case "LEFT":
          case "RIGHT":
          case "DOWN":
          case "ROTATE_CW":
          case "ROTATE_CCW":
            if (this.gameState === "RUNNING") {
              this.handleMovementCommand(event.command);
            }
            break;
          case "PAUSE":
            this.handlePause();
            break;
          case "RESUME":
            this.handleResume();
            break;
          case "UNDO":
            this.handleUndo();
            break;
          default:
            break;
        }
      }

      this.isProcessing = false;
    }

    startTickTimer() {
      this.stopTickTimer();
      this.tickTimer = window.setInterval(() => {
        this.enqueueEvent({ type: "TICK" });
      }, this.tickIntervalMs);
    }

    stopTickTimer() {
      if (this.tickTimer) {
        window.clearInterval(this.tickTimer);
        this.tickTimer = null;
      }
    }

    updateDifficulty(difficulty) {
      this.config = GameConfig.fromDifficulty(difficulty, this.config.maxUndoCount);
      this.tickIntervalMs = this.config.tickIntervalMs;

      if (this.gameState === "RUNNING") {
        this.startTickTimer();
      }

      this.render();
    }

    updateUndoLimit(maxUndoCount) {
      this.config.maxUndoCount = maxUndoCount;
      this.render();
    }

    spawnNextPiece() {
      this.currentPiece = ActivePiece.from(this.nextPiece, this.board.spawnPosition());
      this.nextPiece = this.pieceGenerator.getNextPiece();

      if (!this.board.canPlace(this.currentPiece)) {
        this.endGame();
      }
    }

    handleTick() {
      const candidate = this.currentPiece.movedDownByOne();

      if (this.board.canPlace(candidate)) {
        this.currentPiece = candidate;
      } else {
        this.lockCurrentPiece();
      }

      this.render();
    }

    handleMovementCommand(command) {
      if (command === "DOWN") {
        this.hardDropCurrentPiece();
        this.render();
        return;
      }

      const candidate = this.currentPiece.afterApplying(command);
      if (this.board.canPlace(candidate)) {
        this.currentPiece = candidate;
      }

      this.render();
    }

    hardDropCurrentPiece() {
      let candidate = this.currentPiece;

      while (true) {
        const nextCandidate = candidate.movedDownByOne();
        if (!this.board.canPlace(nextCandidate)) {
          break;
        }
        candidate = nextCandidate;
      }

      this.currentPiece = candidate;
      this.lockCurrentPiece();
    }

    saveUndoSnapshotBeforeLock() {
      this.history.push({
        boardGridCopy: this.board.getGridCopy(),
        score: this.scoreManager.score,
        multiplier: this.scoreManager.multiplier,
        currentPiece: this.currentPiece.clone(),
        nextPiece: this.nextPiece,
        pieceGeneratorState: this.pieceGenerator.getState(),
      });
    }

    lockCurrentPiece() {
      this.saveUndoSnapshotBeforeLock();
      this.board.place(this.currentPiece);
      const rowsCleared = this.board.clearCompletedRows();
      this.scoreManager.onPieceLocked(rowsCleared);
      this.spawnNextPiece();
    }

    handlePause() {
      if (this.gameState !== "RUNNING") {
        return;
      }

      if (this.pauseCountUsed >= this.config.maxPauseCount) {
        return;
      }

      this.pauseCountUsed += 1;
      this.gameState = "PAUSED";
      this.stopTickTimer();
      this.render();
    }

    handleResume() {
      if (this.gameState !== "PAUSED") {
        return;
      }

      this.gameState = "RUNNING";
      this.startTickTimer();
      this.render();
    }

    handleUndo() {
      if (this.gameState === "PAUSED") {
        return;
      }

      if (this.undoCountUsed >= this.config.maxUndoCount) {
        return;
      }

      if (this.history.length === 0) {
        return;
      }

      const snapshot = this.history.pop();
      this.restoreSnapshot(snapshot);
      this.undoCountUsed += 1;
      this.startTickTimer();
      this.render();
    }

    restoreSnapshot(snapshot) {
      this.board.restoreGrid(snapshot.boardGridCopy);
      this.scoreManager.restore(snapshot.score, snapshot.multiplier);
      this.currentPiece = snapshot.currentPiece.clone();
      this.nextPiece = snapshot.nextPiece;
      this.pieceGenerator.restoreState(snapshot.pieceGeneratorState);
      this.gameState = "RUNNING";
    }

    endGame() {
      this.gameState = "GAME_OVER";
      this.stopTickTimer();
      this.render();
    }

    canUndo() {
      return this.history.length > 0 && this.undoCountUsed < this.config.maxUndoCount;
    }

    render() {
      this.renderer.draw({
        board: this.board,
        currentPiece: this.currentPiece,
        nextPiece: this.nextPiece,
        score: this.scoreManager.score,
        multiplier: this.scoreManager.multiplier,
        gameState: this.gameState,
        difficultyLabel: this.config.difficultyLabel,
        tickIntervalMs: this.tickIntervalMs,
        pauseCountUsed: this.pauseCountUsed,
        maxPauseCount: this.config.maxPauseCount,
        undoCountUsed: this.undoCountUsed,
        maxUndoCount: this.config.maxUndoCount,
        canUndo: this.canUndo(),
      });
    }
  }

  const difficultySelect = document.getElementById("difficulty-select");
  const undoLimitInput = document.getElementById("undo-limit-input");
  const pauseButton = document.getElementById("pause-button");
  const undoButton = document.getElementById("undo-button");
  const restartButton = document.getElementById("restart-button");
  const resumeButton = document.getElementById("resume-button");

  const initialConfig = GameConfig.fromDifficulty(
    difficultySelect.value,
    clampNumber(undoLimitInput.value, 0, 20, 5)
  );

  const renderer = new GameRenderer({
    boardCanvas: document.getElementById("board-canvas"),
    nextCanvas: document.getElementById("next-canvas"),
    scoreNode: document.getElementById("score-value"),
    multiplierNode: document.getElementById("multiplier-value"),
    stateNode: document.getElementById("game-state-value"),
    speedNode: document.getElementById("speed-value"),
    pauseRemainingNode: document.getElementById("pause-remaining-value"),
    undoRemainingNode: document.getElementById("undo-remaining-value"),
    overlayNode: document.getElementById("overlay-message"),
    blackoutOverlay: document.getElementById("blackout-overlay"),
    blackoutDetailNode: document.getElementById("blackout-detail"),
    pauseButton,
    undoButton,
    resumeButton,
  });

  const game = new TetrisGame(renderer, initialConfig);
  game.attachInputs();
  game.startGame(initialConfig);

  difficultySelect.addEventListener("change", () => {
    game.updateDifficulty(difficultySelect.value);
  });

  undoLimitInput.addEventListener("change", () => {
    const nextLimit = clampNumber(undoLimitInput.value, 0, 20, game.config.maxUndoCount);
    undoLimitInput.value = String(nextLimit);
    game.updateUndoLimit(nextLimit);
  });

  pauseButton.addEventListener("click", () => {
    game.enqueueEvent({ type: "USER_COMMAND", command: "PAUSE" });
  });

  undoButton.addEventListener("click", () => {
    game.enqueueEvent({ type: "USER_COMMAND", command: "UNDO" });
  });

  resumeButton.addEventListener("click", () => {
    game.enqueueEvent({ type: "USER_COMMAND", command: "RESUME" });
  });

  restartButton.addEventListener("click", () => {
    const nextConfig = GameConfig.fromDifficulty(
      difficultySelect.value,
      clampNumber(undoLimitInput.value, 0, 20, 5)
    );
    game.startGame(nextConfig);
  });
})();
