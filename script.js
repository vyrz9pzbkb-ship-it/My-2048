(() => {
  "use strict";

  const SIZE = 4;
  const WIN_VALUE = 2048;
  const BEST_SCORE_KEY = "game2048-best-score";

  let tileIdCounter = 0;

  class Grid {
    constructor(size) {
      this.size = size;
      this.cells = Grid.empty(size);
    }

    static empty(size) {
      const cells = [];
      for (let row = 0; row < size; row++) {
        cells.push(new Array(size).fill(null));
      }
      return cells;
    }

    eachCell(callback) {
      for (let row = 0; row < this.size; row++) {
        for (let col = 0; col < this.size; col++) {
          callback(row, col, this.cells[row][col]);
        }
      }
    }

    availableCells() {
      const cells = [];
      this.eachCell((row, col, tile) => {
        if (!tile) cells.push({ row, col });
      });
      return cells;
    }

    cellsAvailable() {
      return this.availableCells().length > 0;
    }

    randomAvailableCell() {
      const cells = this.availableCells();
      if (!cells.length) return null;
      return cells[Math.floor(Math.random() * cells.length)];
    }

    withinBounds(pos) {
      return pos.row >= 0 && pos.row < this.size && pos.col >= 0 && pos.col < this.size;
    }

    cellContent(pos) {
      return this.withinBounds(pos) ? this.cells[pos.row][pos.col] : null;
    }

    insertTile(tile) {
      this.cells[tile.row][tile.col] = tile;
    }

    removeTile(tile) {
      this.cells[tile.row][tile.col] = null;
    }
  }

  class Tile {
    constructor(pos, value) {
      this.id = tileIdCounter++;
      this.row = pos.row;
      this.col = pos.col;
      this.previousRow = pos.row;
      this.previousCol = pos.col;
      this.value = value;
      this.mergedFrom = null;
      this.isNew = true;
    }

    savePosition() {
      this.previousRow = this.row;
      this.previousCol = this.col;
    }
  }

  class Game2048 {
    constructor(root) {
      this.gridContainer = root.querySelector("#grid-container");
      this.gridBackground = root.querySelector("#grid-background");
      this.tileContainer = root.querySelector("#tile-container");
      this.scoreEl = root.querySelector("#score");
      this.bestScoreEl = root.querySelector("#best-score");
      this.messageEl = root.querySelector("#game-message");
      this.messageTextEl = root.querySelector("#game-message-text");
      this.keepPlayingBtn = root.querySelector("#keep-playing-btn");
      this.tryAgainBtn = root.querySelector("#try-again-btn");
      this.newGameBtn = root.querySelector("#new-game-btn");

      this.bestScore = Number(localStorage.getItem(BEST_SCORE_KEY)) || 0;
      this.bestScoreEl.textContent = this.bestScore;

      this.buildBackgroundCells();
      this.bindEvents();
      this.setupMetrics();
      this.start();
    }

    buildBackgroundCells() {
      const fragment = document.createDocumentFragment();
      for (let i = 0; i < SIZE * SIZE; i++) {
        const cell = document.createElement("div");
        cell.className = "cell";
        fragment.appendChild(cell);
      }
      this.gridBackground.appendChild(fragment);
    }

    setupMetrics() {
      const update = () => {
        const cells = this.gridBackground.children;
        if (!cells.length) return;
        const r0 = cells[0].getBoundingClientRect();
        const r1 = cells[1].getBoundingClientRect();
        const step = r1.left - r0.left;
        if (step > 0) {
          this.tileContainer.style.setProperty("--cell-size", `${r0.width}px`);
          this.tileContainer.style.setProperty("--step", `${step}px`);
        }
      };
      update();
      window.addEventListener("resize", update);
      window.addEventListener("orientationchange", update);
      if (window.ResizeObserver) {
        new ResizeObserver(update).observe(this.gridContainer);
      }
    }

    start() {
      this.grid = new Grid(SIZE);
      this.score = 0;
      this.won = false;
      this.keepPlaying = false;
      this.over = false;
      this.lastMergeSources = [];

      this.tileContainer.innerHTML = "";
      this.hideMessage();
      this.addRandomTile();
      this.addRandomTile();
      this.setScore(0);
      this.render();
    }

    addRandomTile() {
      const cell = this.grid.randomAvailableCell();
      if (!cell) return;
      const value = Math.random() < 0.9 ? 2 : 4;
      const tile = new Tile(cell, value);
      this.grid.insertTile(tile);
    }

    getVector(direction) {
      return {
        up: { row: -1, col: 0 },
        down: { row: 1, col: 0 },
        left: { row: 0, col: -1 },
        right: { row: 0, col: 1 },
      }[direction];
    }

    buildTraversals(vector) {
      const rows = [];
      const cols = [];
      for (let i = 0; i < SIZE; i++) {
        rows.push(i);
        cols.push(i);
      }
      if (vector.row === 1) rows.reverse();
      if (vector.col === 1) cols.reverse();
      return { rows, cols };
    }

    findFarthestPosition(cell, vector) {
      let previous;
      let current = cell;
      do {
        previous = current;
        current = { row: previous.row + vector.row, col: previous.col + vector.col };
      } while (this.grid.withinBounds(current) && !this.grid.cellContent(current));

      return { farthest: previous, next: current };
    }

    moveTileTo(tile, cell) {
      this.grid.cells[tile.row][tile.col] = null;
      tile.row = cell.row;
      tile.col = cell.col;
      this.grid.cells[cell.row][cell.col] = tile;
    }

    prepareTiles() {
      this.grid.eachCell((row, col, tile) => {
        if (tile) {
          tile.mergedFrom = null;
          tile.isNew = false;
          tile.savePosition();
        }
      });
    }

    move(direction) {
      if (this.over || (this.won && !this.keepPlaying)) return;

      const vector = this.getVector(direction);
      if (!vector) return;
      const traversals = this.buildTraversals(vector);
      let moved = false;

      this.prepareTiles();
      this.lastMergeSources = [];

      traversals.rows.forEach((row) => {
        traversals.cols.forEach((col) => {
          const cell = { row, col };
          const tile = this.grid.cellContent(cell);
          if (!tile) return;

          const positions = this.findFarthestPosition(cell, vector);
          const next = this.grid.cellContent(positions.next);

          if (next && next.value === tile.value && !next.mergedFrom) {
            const merged = new Tile(positions.next, tile.value * 2);
            merged.mergedFrom = [tile, next];
            merged.isNew = false;

            this.grid.insertTile(merged);
            this.grid.removeTile(tile);

            tile.row = positions.next.row;
            tile.col = positions.next.col;

            this.lastMergeSources.push(tile, next);

            this.score += merged.value;
            if (merged.value === WIN_VALUE && !this.won) {
              this.won = true;
            }
            moved = true;
          } else {
            const from = cell;
            this.moveTileTo(tile, positions.farthest);
            if (from.row !== positions.farthest.row || from.col !== positions.farthest.col) {
              moved = true;
            }
          }
        });
      });

      if (!moved) return;

      this.addRandomTile();
      this.setScore(this.score);
      this.render();

      if (this.won && !this.keepPlaying) {
        this.showWin();
      } else if (!this.movesAvailable()) {
        this.over = true;
        this.showGameOver();
      }
    }

    movesAvailable() {
      if (this.grid.cellsAvailable()) return true;
      for (let row = 0; row < SIZE; row++) {
        for (let col = 0; col < SIZE; col++) {
          const tile = this.grid.cells[row][col];
          if (!tile) continue;
          const neighbors = [
            { row: row + 1, col },
            { row, col: col + 1 },
          ];
          for (const pos of neighbors) {
            const other = this.grid.cellContent(pos);
            if (other && other.value === tile.value) return true;
          }
        }
      }
      return false;
    }

    setScore(score) {
      this.scoreEl.textContent = score;
      if (score > this.bestScore) {
        this.bestScore = score;
        this.bestScoreEl.textContent = this.bestScore;
        localStorage.setItem(BEST_SCORE_KEY, String(this.bestScore));
      }
    }

    render() {
      this.tileContainer.innerHTML = "";

      this.lastMergeSources.forEach((tile) => {
        this.renderTile(tile, { slide: true, ghost: true });
      });

      this.grid.eachCell((row, col, tile) => {
        if (!tile) return;
        if (tile.mergedFrom) {
          this.renderTile(tile, { pop: true });
        } else if (tile.isNew) {
          this.renderTile(tile, { newTile: true });
        } else {
          this.renderTile(tile, { slide: true });
        }
      });
    }

    renderTile(tile, opts) {
      const wrapper = document.createElement("div");
      wrapper.className = "tile-wrapper" + (opts.ghost ? " tile-ghost" : "");

      const startRow = opts.slide ? tile.previousRow : tile.row;
      const startCol = opts.slide ? tile.previousCol : tile.col;
      wrapper.style.setProperty("--row", startRow);
      wrapper.style.setProperty("--col", startCol);

      const inner = document.createElement("div");
      inner.className = `tile-inner digits-${String(tile.value).length}`;
      inner.dataset.value = tile.value > WIN_VALUE ? "super" : String(tile.value);
      inner.textContent = tile.value;
      if (opts.pop) inner.classList.add("tile-pop");
      if (opts.newTile) inner.classList.add("tile-new");

      wrapper.appendChild(inner);
      this.tileContainer.appendChild(wrapper);

      if (opts.slide && (startRow !== tile.row || startCol !== tile.col)) {
        requestAnimationFrame(() => {
          wrapper.style.setProperty("--row", tile.row);
          wrapper.style.setProperty("--col", tile.col);
        });
      }
    }

    showWin() {
      this.messageTextEl.textContent = "You Win!";
      this.messageEl.classList.remove("hidden", "game-over");
      this.messageEl.classList.add("win");
      this.keepPlayingBtn.classList.remove("hidden");
    }

    showGameOver() {
      this.messageTextEl.textContent = "Game Over!";
      this.messageEl.classList.remove("hidden", "win");
      this.messageEl.classList.add("game-over");
      this.keepPlayingBtn.classList.add("hidden");
    }

    hideMessage() {
      this.messageEl.classList.add("hidden");
      this.messageEl.classList.remove("win", "game-over");
    }

    bindEvents() {
      const keyMap = {
        ArrowUp: "up",
        ArrowDown: "down",
        ArrowLeft: "left",
        ArrowRight: "right",
        w: "up",
        s: "down",
        a: "left",
        d: "right",
        W: "up",
        S: "down",
        A: "left",
        D: "right",
      };

      document.addEventListener("keydown", (e) => {
        const direction = keyMap[e.key];
        if (!direction) return;
        e.preventDefault();
        this.move(direction);
      });

      this.newGameBtn.addEventListener("click", () => this.start());
      this.tryAgainBtn.addEventListener("click", () => this.start());
      this.keepPlayingBtn.addEventListener("click", () => {
        this.keepPlaying = true;
        this.hideMessage();
      });

      let touchStartX = 0;
      let touchStartY = 0;
      let touching = false;
      const threshold = 24;

      this.gridContainer.addEventListener(
        "touchstart",
        (e) => {
          if (e.touches.length !== 1) return;
          touching = true;
          touchStartX = e.touches[0].clientX;
          touchStartY = e.touches[0].clientY;
        },
        { passive: true }
      );

      this.gridContainer.addEventListener(
        "touchmove",
        (e) => {
          if (!touching) return;
          e.preventDefault();
        },
        { passive: false }
      );

      const endTouch = (e) => {
        if (!touching) return;
        touching = false;
        const touch = e.changedTouches[0];
        const dx = touch.clientX - touchStartX;
        const dy = touch.clientY - touchStartY;
        const absDx = Math.abs(dx);
        const absDy = Math.abs(dy);

        if (Math.max(absDx, absDy) < threshold) return;

        if (absDx > absDy) {
          this.move(dx > 0 ? "right" : "left");
        } else {
          this.move(dy > 0 ? "down" : "up");
        }
      };

      this.gridContainer.addEventListener("touchend", endTouch, { passive: true });
      this.gridContainer.addEventListener(
        "touchcancel",
        () => {
          touching = false;
        },
        { passive: true }
      );
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    new Game2048(document);
  });
})();
