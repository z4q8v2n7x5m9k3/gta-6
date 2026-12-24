# Krish City

An open-city browser game: swing between buildings on a web, drive any car, ride a motorbike, and go home to sleep until morning. Built with three.js, no build step.

## Run it

```bash
python3 -m http.server 8765 --bind 127.0.0.1
```

Then open http://localhost:8765 in a browser.

## Controls

| Keys | What they do |
| --- | --- |
| W A S D, Shift | Move, run |
| Q / E (hold) | Throw a web from the left or right hand at what you look at |
| A / D in the air | Steer: he turns that way and the next web goes to that side |
| Space, X | Jump (let go of the web with a flip), dive |
| F | Get in or out of a car or onto the bike; sleep at your bed |
| H | Go home (on foot) |
| T, G, L, C | Time of day, graphics, headlights, camera near or far |
| M, N | Sound on or off, next song on the radio |
| R, Esc | Back to the start, pause and settings (Spawn at: Rooftop or Home) |

## Layout

- `index.html`: the page, menus and styles
- `js/core.js`, `js/fx.js`: renderer, sky, lights, screen effects
- `js/city.js`: streets, buildings, parks, highways
- `js/burger.js`, `js/home.js`: the burger shop and your house
- `js/character.js`, `js/people.js`, `js/vehicles.js`: the player, pedestrians, traffic and drivable vehicles
- `js/game.js`: movement, web swinging, camera, HUD
- `tools/`: scripts that convert 3D models and images for the game

## Radio

The radio plays the .mp3 files in `assets/radio/`, listed in `js/assets.js` under `PN_RADIO`. Music files are not in this repository: add your own, then set the radio's volume, song and on/off under Esc. Apart from the radio, the only sounds are those of the car or bike you drive.

## Models and credits

See [CREDITS.md](CREDITS.md). The player character model (`assets/models/hero.glb`) is not in this repository; without it the game uses its built-in character.
