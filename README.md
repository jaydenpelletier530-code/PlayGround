# PlayGround

<!-- omgithub:readme:start -->
## 🚀 Build, play, and remix with OMGithub

**Created using [OMGithub.com](https://go.ondev.store/).**

[![OMGithub](https://img.shields.io/badge/OMGithub-Open%20project-orange?style=for-the-badge)](https://go.ondev.store/jaydenpelletier530-code/PlayGround)
[![GitHub](https://img.shields.io/badge/GitHub-Source-181717?logo=github&style=for-the-badge)](https://github.com/jaydenpelletier530-code/PlayGround)

- 🎮 [Open the project](https://go.ondev.store/jaydenpelletier530-code/PlayGround).
- ✨ [Remix this project](https://go.ondev.store/jaydenpelletier530-code/PlayGround?remix=1).
- 💻 [Explore the source](https://github.com/jaydenpelletier530-code/PlayGround).
- 🛠️ [Check build runs](https://github.com/jaydenpelletier530-code/PlayGround/actions).
- 🐛 [Report an issue](https://github.com/jaydenpelletier530-code/PlayGround/issues).
- 👤 [Explore the creator's projects](https://go.ondev.store/jaydenpelletier530-code).
- 🌍 [Create with OMGithub](https://go.ondev.store/).
<!-- omgithub:readme:end -->

## 🎮 Liberty City: Shore Leave

A fan-made, GTA IV–inspired open-world browser game built with Three.js and Vite. Explore a golden-hour waterfront district, steal cabs, run four story missions, trade shots with the Bohan crew, and outrun the LCPD.

### Run locally

```bash
npm install
npm run dev      # http://localhost:3002
npm run build    # production bundle in dist/
```

### Controls

| Input | On foot | In a vehicle |
| --- | --- | --- |
| `W A S D` / arrows | Move | Drive / steer |
| Mouse drag | Look around | Look around |
| `E` | Enter / exit vehicle | Exit vehicle |
| `G` / `T` | Open hood / trunk (near a stopped car) | Open hood / trunk |
| `Tab` / `Q` | Open old phone menu | Open old phone menu |
| `F` / left click | Shoot (right-click aims) | Horn |
| `Shift` | Sprint / fast swim | — |
| `Space` | Jump / swim up | Handbrake |
| `C` or `Ctrl` | Dive underwater (look down + move also dives) | — |
| `R` | Reload | — |
| `H` / `M` | Horn / mute | Horn / mute |
| `Esc` / `P` | Pause (or close / back in phone) | Pause |

On phones and tablets, use the on-screen joystick and the `PHONE`, `FIRE`, `JUMP`, and `ENTER` buttons.

### Mobile touch controls

On phones and touch devices the on-screen buttons are always shown: the directional pad in the lower-left moves forward/back/left/right on foot, while swimming and while driving. On the right, `JUMP` becomes `UP` and `FIRE` becomes `DIVE` in the water, and in a vehicle they become `BRAKE` and `HORN`. `ENTER` interacts with vehicles and `PHONE` opens the old phone. Drag anywhere on the game view to look around.

### Swimming & the sea

Walk off the Castle Gardens waterfront past the shallows and the character switches to swimming. Hold `Space` to rise and `C` to dive (or look down and swim forward); tilt the view underwater with the mouse. The sea bed drops to a deep basin holding coral, kelp, swaying schools of sardines, blue fish and yellow tangs, plus a prowling great white shark. All fish, the shark, the sea bed and particles are generated procedurally in code (`src/ocean.js`) — no external 3D models. Underwater the camera fogs to a deep teal, light shifts, and bubbles drift past.

### Old phone

Press `Tab` (or `Q`, or the touch `PHONE` button) to bring up the retro Badger M2 candybar phone. Browse with the arrow keys / D-pad, select with `Enter` / `OK`, and dial with the keypad or number keys. It includes a phonebook with callable contacts, text messages from Little Vinny, a mission job log, a working keypad dialer, and sound settings.

### Features

- Hand-built waterfront city: boardwalk, docks, skyline, suspension bridge, traffic, and pedestrians
- Continuous, drivable suspension bridge with a smooth arched deck leading to the open Northwood waterfront district
- Third-person character controller with gunplay, hit markers, and tracers
- Detailed vehicles with animated doors on entry / exit, opening hoods with engine bays, trunks with cargo, and working lights
- Retro GTA IV-style phone menu with phonebook, messages, mission log, dialer, and settings
- Realistic animated water shader with swell, ripples, reflections, and sparkle
- Swimming, diving and underwater exploration with procedural fish schools, reefs, kelp, bubbles and an animated great white shark
- Four connected missions with banners, toasts, objective markers, and a story-complete screen
- Wanted system with pursuing LCPD units, siren audio, and evasion countdown
- Live minimap (including the far shore), money / ammo / health / speed HUD, and responsive mobile touch controls
- Procedural Web Audio sound effects (gunfire, engine, siren, doors, latches, DTMF keypad, UI blips)

Fan-made tribute; not affiliated with Rockstar Games.
