# PULSE architecture notes

PULSE is deliberately dependency-free: three files (`index.html`, `styles.css`, `app.js`) plus a small PWA shell (`manifest.webmanifest`, `sw.js`, icons). Everything runs client-side; there is no build step.

## Runtime loop

- `app.js` is a single IIFE with module-level state (`state`, `particles`, `pointer`, renderer globals `W/H/ctx/pxScale`).
- `frame(now)` runs via `requestAnimationFrame`, paces the simulation at a fixed 60 Hz timestep (max two steps per frame, backlog dropped), and updates the fps readout.
- `step()` advances every particle, computes its field angle from one of eight motion fields, paints trail segments into per-colour `Path2D` buckets and strokes them with an additive glow pass, then composites the cached film layer (vignette + grain).

## Motion fields

Selected by `state.field` inside `step()`: Flow, Vortex, Waves, Curl (noise gradient), Ripple (interfering wave sources), Galaxy (spiral + inward pull), Loom (vertical weaving threads) and Orbit (de Jong strange-attractor map). Symmetry is applied in `addSegment()` by replicating each segment (mirror, quad, 6-fold kaleidoscope).

## Colour system

- Palettes live in `PALETTES` (twelve built-ins plus user palettes loaded from `localStorage` at startup).
- Colour modes: Palette (fixed per-particle palette index), Spectrum (hue from particle heading), Duotone (two palette colours), Bands (radial palette bands) and Heat (palette index from particle speed).
- `bucketIndex(p)` maps a particle to a colour bucket multiplied by three depth tiers; `DEPTH_WIDTHS` scale stroke weight per tier.

## Offline renders

`renderAt(width, height, px, maxSteps)` re-runs the deterministic simulation on an offscreen canvas with swapped module globals (`W`, `H`, `ctx`, `pxScale`, `particles`, `noise`, `rnd`) and restores them afterwards. It powers 2×/4× PNG, square/portrait posters, the 3×3 variation sheet, WebM clips (live canvas + `MediaRecorder`) and the SVG exporter, which swaps in a recording path stub instead of `Path2D`.

## Persistence

- `localStorage`: current session (`pulse.session`), saved looks (`pulse.looks`), custom palettes (`pulse.palettes`), starred seeds (`pulse.stars`), signature toggle (`pulse.signature`), panel/tab (`pulse.panel`, `pulse.tab`), welcome flag (`pulse.welcomed`).
- `IndexedDB` (`pulse-gallery`): captured still blobs, capped at 10.
- `history.replaceState`: the entire state is mirrored into the URL hash for sharing; `applyConfig()` clamps all values against `LIMITS`.
- JSON backup/restore (`exportBackup` / `restoreBackup`) round-trips looks, palettes, stars, signature and session.

## UI shell

- Top bar: undo/redo, play/pause, reseed, shuffle, capture, export menu.
- Panel: presets, palettes (+ custom builder), tabbed Motion/Form/Look controls, seed stepper/favourites, reset.
- Overlays: welcome card, help/shortcuts + studio data, gallery lightbox with keyboard/swipe navigation.
- Undo/redo snapshots are recorded centrally from `syncHash` (debounced 350 ms) into an `undoStack`.

## Testing

`tests/smoke.mjs` launches headless Chrome/Edge with a throw-away profile, drives the page over CDP and asserts the main flows. `PULSE_BROWSER` overrides browser detection. CI runs the same script on push.
