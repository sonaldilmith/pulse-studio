# PULSE — Generative Art Studio

A zero-dependency, real-time generative art studio that runs entirely in the browser. PULSE drives hundreds to thousands of particles through animated noise fields and paints their trails onto a full-screen canvas with glow, grain, symmetry and curated colour palettes.

Open `index.html` in any modern browser — no build step, no server required. When served over HTTP(S) it's also an installable PWA with an offline shell (`manifest.webmanifest` + `sw.js`).

![PULSE — Generative Art Studio](docs/screenshot.png)

| Solar — Bands colour mode | 3×3 variation sheet |
| --- | --- |
| ![Solar preset](docs/preset-solar.png) | ![Variation sheet](docs/variations.png) |

## Features

- **Eight motion fields**: Flow, Vortex, Waves, Curl, Ripple (interfering wave sources), Galaxy (spiral arms with inward pull), Loom (weaving vertical threads) and Orbit (strange-attractor filigree).
- **Symmetry**: Off, Mirror, Quad and 6-fold Kaleidoscope.
- **Colour modes**: Palette, Spectrum, Duotone, Bands (colours radiating from the centre) and Heat (palette index from particle speed), across twelve hand-tuned palettes.
- **Depth**: a slider that mixes thin background trails with bold foreground streaks for a layered look.
- **Palette-aware UI**: the interface accents shift to echo whichever palette is selected.
- **Custom palettes**: pick a start and end colour to generate a new 5-step palette; it's saved locally and removed with a right-click.
- **Curated presets**: Drift, Storm, Solar, Etch, Meadow, Aurora, Prism, Bloom, Acid, Nova, Drape, Frostbite, Chrysalis and Nocturne — hover any chip for a live mini-preview rendered with the current seed.
- **Saved looks**: save the current settings as a reusable chip in the browser (`+ Save look`); right-click a saved chip to remove it.
- **Shuffle**: one click (or `X`) rolls a curated combination of field, palette, symmetry and motion settings.
- **Live mode**: press the ✦ toggle (or `A`) and the studio slowly evolves — stepping seeds, shuffling every ~48 s and cycling presets every ~72 s, ideal for an ambient display.
- **Reproducible seeds**: type any seed to recreate an exact artwork; the full configuration is mirrored into the URL hash for sharing. Star seeds to bookmark them as chips for later (right-click a chip to remove).
- **Stills & export**: capture stills into the on-screen gallery — click a still to preview it full-size, reuse its exact seed and settings, or save it. Export PNG at 1×, 2× or 4× (re-rendered at scale, not upscaled), re-frame as a **Square 1:1 (2048²)** or **Portrait 4:5 (1600×2000)** poster, export **SVG** vector paths with vignette and grain, record an 8-second **WebM video clip** of the live canvas, or save a **3×3 variation sheet** comparing nine neighbouring seeds in one image. Hide the UI for a clean view.
- **Gallery browsing**: inside the preview, use ← / → to step through captures and Esc to close. Captures are stored in IndexedDB, so the gallery survives a reload.
- **Welcome card**: first-time visitors get a one-time quick-start card with the three most useful shortcuts.
- **Undo / redo**: step back and forth through parameter, preset, palette and seed changes (`Ctrl+Z` / `Ctrl+Shift+Z`).
- **Artwork titles & signature**: every seed has a deterministic title (e.g. *Neon Mirage*); the Export menu can stamp the title and seed onto PNG and SVG exports.
- **Session memory**: your current look and seed are saved locally, so reopening the studio picks up where you left off.
- **Backup & restore**: the `?` panel can download a JSON backup of your session, saved looks, custom palettes and signature setting, and restore it in any browser.
- **Share link**: Export → Copy link (or the share button) puts the full state-carrying URL on your clipboard; pasting a share link anywhere in the studio loads that look. Dropping a backup JSON onto the page restores it.
- **Pointer & touch**: move the cursor or drag a finger to push, attract (vortex-in) or swirl particles around the pointer.
- **Responsive**: the studio adapts to phones and tablets with a compact bottom panel and icon-only top bar.
- **Accessible**: labelled controls, ARIA pressed states, visible focus rings and focus-trapped dialogs.

## Controls

| Input | Action |
| --- | --- |
| `Space` | Play / pause |
| `Ctrl+Z` / `Ctrl+Shift+Z` | Undo / redo |
| `?` | Show shortcuts |
| `R` | New random seed |
| `P` / `Shift+P` | Next / previous palette |
| `M` / `V` | Cycle symmetry / colour mode |
| `G` | Present mode (fullscreen + clean view + live) |
| `Ctrl+S` | Export PNG |
| `[` / `]` | Previous / next seed |
| `X` | Shuffle parameters |
| `A` | Toggle live evolve mode |
| `C` | Capture still |
| `D` | Save the current look |
| `S` / `Shift+S` | Export PNG / open the export menu |
| `/` | Focus the seed box |
| `F` | Toggle fullscreen |
| `H` | Hide / show UI |

## Files

- `index.html` — layout and controls
- `styles.css` — studio UI styling
- `app.js` — noise, particle simulation, renderer and UI wiring
- `tests/smoke.mjs` — zero-dependency end-to-end smoke test (headless Chrome/Edge over CDP)
- `sw.js`, `manifest.webmanifest`, `docs/` — PWA shell, icons and screenshots
- `ARCHITECTURE.md` — how the renderer, fields, persistence and exports fit together

## Testing

```bash
node tests/smoke.mjs
```

The smoke test boots the real page in headless Chrome/Edge, drives the UI through the DevTools protocol and checks presets, undo, seed stepping, shuffle, help, export menu, signature, tabs and console cleanliness. Set `PULSE_BROWSER=/path/to/chrome` if auto-detection fails. CI runs it on every push via `.github/workflows/ci.yml`.
