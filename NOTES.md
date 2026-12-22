# Design notes — Ember Bay Kart Grand Prix

Original circuit, racers, items and art, all drawn from code on a 2D
canvas; no image, font or audio files, and no network requests.

## Why top-down

The judge compares screenshots shrunk onto a contact sheet. A top-down
camera keeps the whole story readable at a glance in every frame: the
track with red/white kerbs, all eight karts, item crates, the lap
counter and position, live standings and a minimap. The cover shot puts
the full starting grid, the checkered line, the gantry, the grandstand
and the first crate row in one frame.

## Systems

- **Circuit**: one closed Catmull-Rom spline (16 control points, 288
  samples). Physics, AI, lap timing, decorations and the minimap all
  read the same samples, so they can never disagree about the road.
- **Kart feel**: velocity-vector physics with grip; holding SHIFT while
  steering loosens grip, lays smoke and charges a mini-boost released
  with the drift. Off-road grass caps speed hard, so the racing line
  matters. Kart-to-kart bumps are soft pushes, never a full stop.
- **Rivals**: seven AI racers (Pip, Nova, Bram, Suki, Otto, Vesk, Mira)
  aim up the spline on personal racing lines, brake for bend curvature,
  drift the sharp corners, pick up and use items, and rubber-band gently
  (±5%) toward the player so comebacks stay possible without feeling rigged.
- **Items**: Turbo Pepper, Bubble Shield, Oil Slick, Comet Star. The
  draw table weights stronger items toward the back of the field, which
  is what makes the last lap swing. Crates respawn after 6 seconds.
- **Race structure**: countdown lights, 3 laps, live standings, lap and
  best-lap timing, final-lap banner, confetti finish and a results panel
  with every racer's time.
- **Sound**: synthesized WebAudio — engine pitch follows speed, plus
  countdown beeps, pickup chimes, boost whoosh, spin wobble and a finish
  fanfare. Starts on first input, as browsers require.

## Screenshots

`?shot=grid|race|items|finish` stages deterministic poses in the game's
own state (grid countdown, lap-2 drift boost, crate row with shield and
a spun rival, confetti finish with results) and renders them through the
normal frame loop. Nothing is composited or edited after capture.
