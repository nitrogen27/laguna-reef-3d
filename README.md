# Laguna Reef 3D

[**Launch on GitHub Pages**](https://nitrogen27.github.io/laguna-reef-3d/) · [Alternate demo](https://laguna-reef-3d.nitrogen2772.chatgpt.site/) · [Screenshots](docs/README.md) · [Videos](#videos) · [Run locally](#run-locally)

Eight tropical fish swim above a coral reef. Tap the water to feed them, or leave the aquarium running and watch the light fade to black and return. The scene runs in the browser with Three.js and scales up to 3840 × 2160.

[![Animated preview of tropical fish swimming above the reef](docs/images/laguna.gif)](https://nitrogen27.github.io/laguna-reef-3d/)

## Try it

| Action | Mouse or touch | Keyboard |
| --- | --- | --- |
| Drop food | Click or tap the water | Enter |
| Add a red-bellied piranha | Right-click or hold a finger still for 0.55 seconds | — |
| Pause or resume | Use the pause button | Space |
| Toggle fullscreen | Use the expand button | F |

Move the pointer or tap the screen to reveal the controls. Fullscreen depends on browser support. The interface labels are in Russian.

## Predator mode

The reef starts with eight peaceful fish. Add up to three piranhas. A second hunter can flank the same target. If its jaws reach the free end of a struggling fish, it can reinforce the grip. An alarm spreads across the entire school. Fish sprint, weave, bank away from the glass and dive behind the right coral. Piranhas lead moving targets and briefly commit to a lunge, allowing the prey to dodge. A fish that reaches a quiet corner can settle and ignore further alarms until an active hunter spots it. Each fish calms at its own rate when the hunt ends. With no piranhas the original swimming and feeding routines are unchanged. 

The lower jaw opens on approach and closes on contact. Bite placement, relative size, speed, angle and variation set the initial grip. Tail beats can break that grip as the fish struggles, before the predator commits to four feeding pulls. A fish that escapes leaves a fading trail of blood. Local bite marks heal after 14 seconds and tail damage slows the fish more than flank damage. The hunter rests for four seconds. Until its previous catch returns, further bites by the same hunter always slip free. Its prey returns after 12 seconds near a clear edge of the tank and has six seconds of protection. Pausing freezes all timers. Reload to return to the peaceful reef.

## Screenshots

Open a landscape image to see the full 4K frame.

| Day | Night |
| --- | --- |
| [![Blue water and sunlit coral](docs/images/day.jpg)](docs/images/uhd-day.jpg) | [![Lit fish and coral against dark water](docs/images/night.jpg)](docs/images/uhd-night.jpg) |
| **Feeding** | **Passing** |
| [![Two groups of food near the center of the reef](docs/images/feeding.jpg)](docs/images/uhd-feeding.jpg) | [![Fish swimming past each other at different heights](docs/images/passing.jpg)](docs/images/uhd-passing.jpg) |

[Open the full gallery](docs/README.md) for portrait views, lighting transitions, the two reference screenshots and earlier builds.

## Videos

The clips are stored in this repository. Open a file and select **View raw** or **Download** if GitHub does not show a player.

| Clip | Duration | Frame size | What to watch |
| --- | ---: | --- | --- |
| [Current aquarium](docs/video/Laguna-Reef.mp4) | 12 s | 1920 × 1080 | A feeding at four seconds and the fish approaching from different sides |
| [Before and after](docs/video/Aquarium-Before-After.mp4) | 12 s | 1080 × 1350 | Two synchronized views of the passing and feeding fixes, with Russian captions |
| [4K reef study](docs/video/Aquarium-4K.mp4) | 12 s | 3840 × 2160 | Scales, fin rays and coral detail in the earlier UHD build |
| [Full lighting cycle](docs/video/Aquarium-Day-Night.mp4) | 50 s | 1280 × 720 | Day, dusk, night and dawn in the lighting prototype |
| [Original prototype](docs/video/Aquarium.mp4) | 16 s | 1536 × 864 | The initial reef and swimming motion |

## Run locally

The complete static application lives in [dist](dist/). The Three.js modules and all runtime textures ship with it. A local HTTP server is enough.

```sh
git clone https://github.com/nitrogen27/laguna-reef-3d.git
cd laguna-reef-3d
python3 -m http.server 8080 --bind 127.0.0.1 --directory dist
```

Open [http://127.0.0.1:8080](http://127.0.0.1:8080). To host the aquarium elsewhere, serve the contents of `dist/` from any static web server. The videos and gallery are separate from the files loaded by the application.

## How it works

- **Swimming.** [anatomy.js](dist/anatomy.js) builds each fish from body cross sections. A flexible spine drives the body and tail. The eyes and pectoral fins have their own geometry.
- **Passing.** [passing.js](dist/passing.js) projects each fish's changing outline into the camera view. Approaching fish steer to different heights. A final spacing check accounts for fins and tight turns. Food lands in two groups so the nearest fish can approach separately.
- **Lighting.** [light.js](dist/light.js) keeps the water bright for 15 seconds, fades it over 10 seconds, holds the dark background for 15 seconds, then restores the light over 10 seconds. Fish and coral stay visible throughout.
- **Rendering.** [main.js](dist/main.js) uses WebGL 2 when available. [software.js](dist/software.js) draws the same meshes on a 2D canvas when WebGL 2 is unavailable. Resolution follows display density, aspect ratio and hardware limits.
- **Artwork.** The layered reef backdrop and fish textures use the supplied aquarium screenshots as references. Fine detail was reconstructed with AI assistance. The reef is a static image behind the animated meshes and particles.

## Tests

With Node.js 20 or newer, run the tests from the repository root.

```sh
node --test tests/*.test.mjs
```

The tests cover head-on passes, feeding near the glass, viewport rotation, lighting and resolution limits. The [gallery notes](docs/README.md#passing-and-feeding) show the original overlap and the corrected motion.

## Credits

The application bundles [Three.js](https://threejs.org/) r180 under its [MIT license](dist/lib/three.LICENSE.txt). That license covers Three.js. The screenshots and video archive are included for reference.


### Behavior references

The burst escape draws on [reef fish fast-start observations](https://pmc.ncbi.nlm.nih.gov/articles/PMC4728351/). Tail strikes and unsuccessful bites draw on [juvenile red-bellied piranha feeding trials](https://doi.org/10.1093/iob/obad032). The mixed freshwater and marine setting, probabilities, hold duration and population controls are artistic choices. The trail uses advected, expanding dye particles.
