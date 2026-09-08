# MorphoVision Lab

An interactive visual laboratory for exploring morphological binary operations, shape analysis, and feature detection algorithms in computer vision — built with React, TypeScript, and Vite.

---

## Overview

MorphoVision Lab renders every algorithm as a live, step-by-step animation on a pixel grid. Upload any image (or generate the built-in sample), choose an operation, hit Play, and watch the kernel scan across the image in real time. A sidebar provides algorithm theory, mathematical definitions, pixel-level statistics, and code snippets for each operation.

The app was designed as an educational tool: it makes the mechanics of classical computer vision algorithms tangible and inspectable rather than treating them as black boxes.

---

## Features

### Operations

| Operation | Category | What it does |
|---|---|---|
| **Erosion** | Morphology | Shrinks foreground pixels — a pixel survives only if the full kernel fits inside the foreground |
| **Dilation** | Morphology | Grows foreground pixels — a pixel is set if any part of the kernel overlaps the foreground |
| **Opening** | Morphology | Erosion then dilation — removes small noise spots while preserving larger shapes |
| **Closing** | Morphology | Dilation then erosion — fills small holes inside foreground objects |
| **Skeletonization** | Morphology | Iterative Zhang-Suen thinning — reduces shapes to a one-pixel-wide medial axis |
| **Convex Hull** | Feature Analysis | Monotone chain scan — wraps the smallest convex polygon around all foreground pixels |
| **Corner Detection** | Feature Analysis | Neighbor-count heuristic based on Harris-style structure tensor — marks stable corner landmarks |

### UI & Interaction

- **Multi-panel layout** — up to 4 independent analysis panels, each with its own image and operation; single-column or 2-column grid
- **Sync mode** — mirrors image uploads and parameter changes across all panels simultaneously, ideal for side-by-side algorithm comparison
- **Animated kernel scanner** — a live bounding box and crosshair tracks the structuring element as it sweeps the image pixel-by-pixel
- **Commit to buffer** — after an operation completes, the result can be committed as the new source image for chaining operations
- **Zoom & follow** — adjustable magnification (1× – 48×) and a "Follow Signal" mode that auto-scrolls to keep the active kernel in view
- **Progress bar** — shows real-time processing progress while an operation is running
- **Comparison thumbnails** — side-by-side Input Buffer and Processing State thumbnails below the canvas
- **Speed control** — Slow / Medium / Fast presets that adjust both step size and frame delay
- **Kernel size slider** — adjustable from 3px to 21px (odd values only) with tick labels
- **Bitmask preview** — a live 5×5 downsampled grid and foreground-density percentage showing the binary state of the image

### Sidebar (HUD)

- **Stats tab** — pipeline state, kernel window size, compute mode (pixel mutation vs. feature analysis), and the bitmask preview
- **More Info tab** — for each operation: intuition, mathematical definition, step-by-step breakdown, classical example, mini pixel-grid illustrations, real-world use cases, and known limitations

### Keyboard Shortcuts

| Key | Action |
|---|---|
| `Space` | Play / Pause |
| `R` | Stop / Reset |
| `C` | Clear image |
| `S` | Restore original source image |

---

## Tech Stack

| Layer | Library / Tool |
|---|---|
| UI Framework | React 19 with TypeScript |
| Build Tool | Vite 6 |
| Styling | Tailwind CSS v4 (via `@tailwindcss/vite` plugin) |
| Animation | Motion (Framer Motion v12) |
| Icons | Lucide React |
| Fonts | Inter (body), JetBrains Mono (code/HUD) via Google Fonts |
| Type Checking | TypeScript 5.8 |

---

## Project Structure

```
IPP3-MAIN/
├── index.html                  # HTML entry point
├── vite.config.ts              # Vite config — React plugin, Tailwind, path alias
├── tsconfig.json               # TypeScript compiler options
├── package.json                # Dependencies and npm scripts
├── metadata.json               # App name and description metadata
└── src/
    ├── main.tsx                # React root — mounts <App /> in StrictMode
    ├── App.tsx                 # All UI components and application logic
    ├── types.ts                # TypeScript types and enums (VisionOperation, PanelState, etc.)
    ├── constants.ts            # Operation descriptions and OpenCV / JS code snippets
    ├── index.css               # Global styles — Tailwind base, glass panels, HUD, canvas
    └── lib/
        └── vision-algorithms.ts  # Pure algorithm implementations (no canvas dependency)
```

### Key Files

**`src/types.ts`**
Defines the `VisionOperation` enum (7 operations), `PanelState` (per-panel UI state), and `PanelParams` (kernel size, threshold, speed).

**`src/constants.ts`**
Human-readable descriptions for each operation and paired OpenCV Python / vanilla JS code snippets displayed in the sidebar.

**`src/lib/vision-algorithms.ts`**
All algorithm logic lives here, independent of any React or browser APIs:
- `getBinaryData` — converts RGBA pixel data to a 2D binary grid using a luminance threshold
- `applyMorphology` — erosion, dilation, opening, closing via full-kernel structuring element scan
- `skeletonizeStep` / `skeletonize` — Zhang-Suen thinning with two-pass boundary-pixel removal
- `getConvexHull` — Andrew's monotone chain algorithm; O(n log n)
- `drawHullOnGrid` — Bresenham line drawing to rasterise hull edges onto a binary grid
- `getPointsFromBinary` — extracts `{x, y}` foreground pixel coordinates
- `detectCorners` — neighbor-count heuristic for corner detection

**`src/App.tsx`**
All React components in a single file:
- `App` — root component; manages the panel list, layout mode, and sync mode
- `VisionPanel` — per-panel container with image upload, controls bar, comparison area, and sidebar
- `VisualizerEngine` — canvas rendering engine; runs the simulation loop with `setTimeout`, draws the pixel grid, kernel overlay, hull polygon, and corner markers
- `BitmaskPreview` — decodes the current image into a 5×5 downsampled binary grid with density stats
- `OperationDropdown` / `SpeedDropdown` — custom animated dropdowns
- `AlgorithmInfoPanel` — structured algorithm documentation with `MiniGrid` pixel illustrations
- `Header`, `StatCard`, `Tooltip`, `IconButton`, helper sub-components

---

## Getting Started

### Prerequisites

- Node.js 18 or later
- npm 9 or later

### Install

```bash
npm install
```

### Run development server

```bash
npm run dev
```

The app is served at `http://localhost:3000`.

### Build for production

```bash
npm run build
```

Output goes to `dist/`.

### Type-check

```bash
npm run lint
```

Runs `tsc --noEmit` — no output files are emitted, just type errors.

### Preview production build

```bash
npm run preview
```

---

## How It Works

### Image Pipeline

1. A user uploads an image (drag-and-drop, file picker, or the built-in "Try Sample Image" button which draws a bold "A" onto a canvas).
2. The image is drawn onto a hidden 100×100 canvas to normalise its size.
3. `getBinaryData` converts each pixel to 0 (background) or 1 (foreground) using a luminance threshold of 128.
4. The resulting `number[][]` binary grid is stored in a ref (`inputDataRef`) and a working copy (`workingRef`) is initialised.
5. For Convex Hull and Corner Detection, features are pre-computed once from the input binary data and stored in `featuresRef`.

### Simulation Loop

The `VisualizerEngine` runs a `setTimeout`-based loop when `panel.isPlaying` is true.

- **Kernel operations (Erosion, Dilation, Opening, Closing):** The kernel sweeps left-to-right, top-to-bottom. At each position, the structuring element check is applied and `workingRef` is mutated in place. The kernel position is tracked in state (`kernelPos`) to drive the canvas overlay and scroll-follow behaviour. Opening and Closing delegate to `applyMorphology` for the final two-pass result.
- **Skeletonization:** Calls `skeletonizeStep` each tick. The loop terminates when no pixels change in a full pass.
- **Feature operations (Convex Hull, Corner Detection):** Sweep through the grid at high multiplier speed purely to animate progress; the actual result was pre-computed and is drawn immediately on the canvas.

### Canvas Rendering

`VisualizerEngine` renders on every `kernelPos` change with a `useEffect`. The render pipeline:

1. Creates a temporary offscreen canvas at the full grid resolution (100×100).
2. For each pixel: white if the working value is 1; grey ghost if the original was 1 but the working value is now 0; transparent otherwise.
3. Draws the offscreen buffer onto the main canvas scaled by the zoom factor.
4. If zoom > 12, draws faint grid lines.
5. For kernel operations in progress: draws the kernel bounding box and crosshair overlay.
6. When complete (or for feature operations): draws the hull polygon or corner dot markers on top.

### Commit to Buffer

After an operation completes, the result `number[][]` is rendered to a canvas and exported as a data URL. This becomes the new source image for the panel, enabling operation chaining (e.g. Erosion → Skeletonization).

---

## Algorithms — Technical Notes

### Erosion / Dilation
Standard flat structuring element (square kernel of size N×N). Boundary pixels use zero-padding for erosion, so pixels near the border erode naturally.

### Opening / Closing
Two-pass: the final result always uses `applyMorphology` for correctness. The live animation shows an approximation (single pass of the first operation) for visual feedback.

### Skeletonization (Zhang-Suen)
Two sub-iterations per pass. A pixel is marked for removal if:
- It has between 2 and 6 foreground neighbours
- There is exactly one 0→1 transition in its circular 8-neighbourhood
- Sub-iteration 1 condition: `P2·P4·P6 = 0` and `P4·P6·P8 = 0`
- Sub-iteration 2 condition: `P2·P4·P8 = 0` and `P2·P6·P8 = 0`

All marked pixels are removed simultaneously at the end of each sub-iteration.

### Convex Hull (Andrew's Monotone Chain)
Points sorted lexicographically. Upper and lower hulls built separately using counter-clockwise cross-product tests. O(n log n) time. The hull is then rasterised using Bresenham's line algorithm for display.

### Corner Detection
A lightweight structural heuristic: a foreground pixel is considered a corner if it has between 2 and 4 foreground neighbours in its 8-neighbourhood. This approximates the sparsity condition from the Harris detector without requiring gradient computation on a binary image.

---

## Configuration Notes

- The Vite config exposes `GEMINI_API_KEY` from the environment, though the current UI does not call any AI API. This is a scaffolding remnant from the project template.
- HMR can be disabled by setting the `DISABLE_HMR=true` environment variable (used in the AI Studio hosting environment to prevent flickering during agent edits).
- The `@` path alias resolves to the project root.

---

## License

Apache-2.0
