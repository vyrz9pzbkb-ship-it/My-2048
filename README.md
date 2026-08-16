# 2048

A complete, polished implementation of the classic 2048 puzzle game, built with plain HTML, CSS, and vanilla JavaScript — no frameworks, no build step, no dependencies.

## How to play

- **Desktop:** use the arrow keys (or W/A/S/D) to slide all tiles in a direction.
- **Mobile:** swipe up/down/left/right anywhere on the board.
- When two tiles with the same number touch, they merge into one tile with double the value, and the score increases by the merged tile's value.
- After every move, a new tile (a `2`, or occasionally a `4`) appears in a random empty cell.
- Reach a `2048` tile to win — you'll get the option to keep playing for a higher score.
- The game ends when the board is full and no more merges are possible.
- Your best score is saved automatically in your browser (`localStorage`) and persists between visits.
- Use the **New Game** button at any time to restart.

## Running it locally

This is a static site — there is nothing to install or build.

**Option 1: Just open the file**

Double-click `index.html`, or open it from your browser with `File → Open`. Everything works from the local filesystem.

**Option 2: Serve it locally (optional, closer to production)**

From the project folder, run a tiny local server and visit the printed URL:

```bash
# Python 3
python3 -m http.server 8000

# or, if you have Node.js
npx serve .
```

Then open `http://localhost:8000` in your browser.

## Deploying to GitHub Pages

Same process used for the Tetris project:

1. Push this repository to GitHub (if it isn't already there).
2. On GitHub, go to your repository's **Settings → Pages**.
3. Under **Build and deployment**, set **Source** to **Deploy from a branch**.
4. Choose the branch that contains this code (e.g. `main`) and the `/ (root)` folder, then click **Save**.
5. GitHub will publish the site at `https://<your-username>.github.io/<repository-name>/` within a minute or two — refresh the Pages settings screen to see the live link once it's ready.

No build configuration is needed since the game is plain static HTML/CSS/JS.

## Project structure

```
index.html   Page structure and markup
style.css    Layout, responsive design, tile colors, and animations
script.js    Game logic: grid/tile model, move & merge algorithm, input handling, rendering
```

## Implementation notes

- The board is a 4×4 grid. Game state is tracked as a grid of `Tile` objects (row, column, value) inside a `Grid` model, kept separate from the DOM.
- Moves are resolved with the classic traversal algorithm: cells are visited starting from the edge closest to the move direction, each tile slides as far as it can, and merges with a matching neighbor at most once per move.
- Tiles are rendered as absolutely-positioned elements whose position is driven by CSS custom properties (`--row`, `--col`) combined with a `transform: translate(...)`, so sliding animates smoothly via a CSS transition. New tiles scale in, and merged tiles get a short "pop" animation.
- Touch handling uses a minimum swipe distance (24px) and calls `preventDefault()` on `touchmove` within the board so swiping doesn't scroll the page — tuned to feel right on iPhone Safari.
