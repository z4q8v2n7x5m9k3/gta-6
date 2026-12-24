# Neon Tide: image prompts

Every image here is optional. The game draws its own version of each one, and an image you add replaces it.

## How to add an image

1. Save the file into the `assets/` folder with the exact file name given below.
2. Open `js/assets.js` and add the name to the list, for example `window.PN_ASSETS = ['facade_d.jpg', 'sky_sunset.jpg'];`
3. Reload the page.

## Rules for every image

- No real brand names, logos, celebrities or characters from other games or films.
- No people in the texture images (facades, shops, roads, skies).
- "Seamless tile" means the left edge must match the right edge, and the top must match the bottom.
- Texture images must be shot straight on: no perspective, no camera tilt, flat even light, no strong shadows. The game adds its own sun and shadows.
- Add this to the end of every texture prompt: `orthographic front view, flat even overcast lighting, no perspective distortion, no people, no text watermark, photorealistic, high detail`

---

## A. Building facades (used in the game)

Size 2048 x 2048 px, JPG, seamless tile. One tile covers 16 m wide by 14 m high, so it must show **exactly 4 window bays across and 4 floors up**, on an even grid. The game lights the windows at night using that 4 x 4 grid, so keep each window centred in its cell.

| File | Prompt |
|---|---|
| `facade_a.jpg` | Seamless tileable texture of a modern mid-rise apartment building wall, smooth white and pale cream stucco, 4 by 4 even grid of large dark-glass windows with slim aluminium frames, frameless glass balcony rails below each window, thin floor lines, clean coastal city architecture |
| `facade_b.jpg` | Seamless tileable texture of a restored art deco beachfront hotel wall, pastel cream plaster with horizontal speed-line grooves, 4 by 4 even grid of tall windows with teal frames and louvred shutters, rounded sills, subtle weathering, tropical coastal city |
| `facade_c.jpg` | Seamless tileable texture of a 1970s concrete office building wall, 4 floors of continuous dark ribbon windows divided into 4 bays by slim grey mullions, light precast concrete bands between floors, a few blinds half drawn |
| `facade_d.jpg` | Seamless tileable texture of a glass curtain-wall skyscraper, 4 by 4 grid of floor-to-ceiling blue-tinted reflective glass panels, thin dark aluminium mullions, faint sky reflection, very clean and modern |
| `facade_e.jpg` | Seamless tileable texture of a luxury residential tower wall, 4 by 4 even grid, floor-to-ceiling dark glass with white concrete floor slabs, glass balcony railings, off-white cladding, high-end coastal condominium |

## B. Street-level shopfronts (used in the game)

Size 4096 x 1024 px (4:1), JPG, tiles left to right only. One image is a row of **4 shopfronts side by side**, each exactly one quarter of the width, 4 m wide and 4 m tall. Sign band across the top third, shop window and door below, a low concrete kerb line at the very bottom. Signs are also what glows at night, so use dark sign boards with bright lettering.

| File | Prompt |
|---|---|
| `shops_a.jpg` | Straight-on photo of a row of four small city shopfronts side by side, equal widths: a retro diner, a surf and skate shop, a 24-hour convenience market and a coffee bar. Dark sign boards with glowing pink, cyan and yellow neon-style lettering using invented shop names, large glass windows showing lit interiors, striped awnings on two of them, coastal city at dusk |
| `shops_b.jpg` | Straight-on photo of a row of four small city shopfronts side by side, equal widths: a record and video store, a gym, a tattoo studio and a taco restaurant. Dark sign boards with glowing purple, orange and white neon-style lettering using invented shop names, glass fronts, one rolled-down metal shutter with clean paint, coastal city at dusk |

## C. Ground and roof surfaces (used in the game)

Size 1024 x 1024 px, JPG, seamless tile, shot straight down.

| File | Prompt |
|---|---|
| `road_asphalt.jpg` | Seamless tileable top-down texture of dark city asphalt, fine aggregate, a few hairline cracks and faint oil stains, no road markings, no manhole covers. Tile covers 12 m |
| `pavement.jpg` | Seamless tileable top-down texture of a clean city sidewalk made of large light-grey square concrete slabs, 4 by 4 slabs in the tile, thin dark joints, light wear. Tile covers 4 m |
| `roof_concrete.jpg` | Seamless tileable top-down texture of a flat rooftop, weathered light-grey waterproofing membrane with patch repairs, faint water stains and fine cracks, no objects. Tile covers 10 m |

## D. Billboards (used in the game)

Size 2048 x 768 px (8:3), JPG. These are adverts for invented brands, and they may contain people or products. Keep text large and short.

| File | Prompt |
|---|---|
| `billboard_1.jpg` | Wide billboard advert for an invented airline called "Marlin Air", a white jet over a turquoise ocean at sunset, bold yellow headline "FLY MARLIN AIR", navy background, clean modern graphic design |
| `billboard_2.jpg` | Wide billboard advert for an invented radio station "TIDE FM 98.6", hot pink background, white bold italic lettering, palm tree silhouettes, 1980s coastal style |
| `billboard_3.jpg` | Wide billboard advert for an invented soft drink "Solara Cola", an ice-cold orange can with condensation, sunburst background, white bold lettering |
| `billboard_4.jpg` | Wide billboard advert for an invented sports car dealer, a low wedge-shaped concept sports car in cyan on wet black tarmac with neon reflections, headline "RIDE THE COAST", no real car brand or badge |
| `billboard_5.jpg` | Wide billboard advert for an invented luxury hotel "Hotel Coraline", a rooftop pool overlooking a city skyline at golden hour, cream background panel with elegant pink serif lettering |
| `billboard_6.jpg` | Wide billboard advert for an invented energy drink "WAVE", a teal can bursting through a wave of water, dark navy lettering on a teal background |

## E. Wall murals (used in the game)

Size 2048 x 2048 px (square), JPG. Painted on the side of a building.

| File | Prompt |
|---|---|
| `mural_1.jpg` | Large street-art mural painted on a plaster wall: a flamingo and palm leaves in pink, teal and orange spray paint, bold outlines, slight wall texture showing through, no text |
| `mural_2.jpg` | Large street-art mural painted on a concrete wall: an abstract ocean wave turning into a city skyline, purple, cyan and yellow, graffiti style, no text |
| `mural_3.jpg` | Large street-art mural painted on a brick wall: a vintage convertible driving into a huge setting sun, retro travel-poster style, orange, magenta and navy, no text |

## F. Skies (used in the game)

Size 4096 x 2048 px (2:1), JPG, **equirectangular 360-degree panorama**, horizon exactly on the horizontal middle line, left and right edges matching. Sky only: no buildings, trees, people or ground detail. The bottom half should be a plain soft haze in the horizon colour. The sun or moon must sit where stated so it matches the direction of the game's light and shadows.

| File | Prompt |
|---|---|
| `sky_sunset.jpg` | 360 degree equirectangular HDRI sky panorama at sunset over the sea, deep indigo zenith fading through magenta and coral to a warm orange horizon, long thin pink and orange clouds, glowing sun very low, placed 5% from the left edge and just above the horizon line |
| `sky_day.jpg` | 360 degree equirectangular HDRI sky panorama on a clear tropical afternoon, rich blue zenith fading to pale haze at the horizon, a few bright white cumulus clouds, sun placed 11% from the left edge and 27% down from the top |
| `sky_night.jpg` | 360 degree equirectangular HDRI sky panorama of a clear city night, very dark navy sky with stars, faint purple glow along the horizon from city lights, thin dark clouds, full moon placed 63% from the left edge and 26% down from the top |

## G. Small graphics (used in the game)

| File | Size | Prompt |
|---|---|---|
| `emblem.png` | 512 x 512 px, PNG, transparent background | Round jacket-back patch logo, a striped retro setting sun in yellow to hot pink gradient with a small palm tree silhouette, flat vector style, transparent background, no text |
| `bus_ad.jpg` | 2048 x 330 px, JPG | Very wide banner advert for the side of a city bus, invented beach festival "TIDE FEST", pink to orange gradient, white bold italic lettering, wave pattern |

---

### The web strand (optional)

The swing web is drawn by the game. These two images replace its look if you supply them. Both need a transparent background, so save them as PNG.

| File | Size | Prompt |
|---|---|---|
| `web_strand.png` | 512×64 | A single thick strand of white sticky web fibre running exactly left to right across the whole image, seamless so the left and right edges join, slightly twisted with fine cross fibres, bright white core with soft translucent edges, on a fully transparent background, no shadow |
| `web_splat.png` | 512×512 | A burst of white sticky web stuck flat on a surface, seen straight on: a dense white centre with about ten uneven strands radiating outward and two rough rings joining them, soft translucent edges, centred, on a fully transparent background, no shadow |

## H. 3D models for the character and cars

Images cannot make the character or the cars look real on their own. Those are 3D shapes, so a realistic version needs a 3D model file (`.glb`). The game can load these models, and it keeps its built-in character and cars for anything you have not supplied.

### How to add a model

1. Save the `.glb` file into `assets/models/`.
2. Open `js/assets.js` and remove the `//` in front of the matching line in `window.PN_MODELS` (change the file name there if yours is different).
3. Reload the page. The start screen lists which models are in use, and says why if one did not load.

| Line in `js/assets.js` | File | Replaces |
|---|---|---|
| `character` | `character.glb` | The player |
| `cars.sport` | `car_sport.glb` | Sports cars, including the pink one at the start |
| `cars.muscle` | `car_muscle.glb` | Muscle cars |
| `cars.sedan` | `car_sedan.glb` | Sedans |
| `cars.hatch` | `car_hatch.glb` | Hatchbacks |
| `cars.suv` | `car_suv.glb` | SUVs |
| `cars.pickup` | `car_pickup.glb` | Pickups |
| `cars.taxi` | `car_taxi.glb` | Taxis |
| `cars.bus` | `bus.glb` | Buses |

### What every model needs

- Format `.glb`, exported **without Draco or Meshopt compression**.
- Facing forward along +Z (the Blender default "front" after export) and standing upright. If one comes in backwards, write the line as `sport: { file: 'car_sport.glb', rotate: 180 }`.
- Any size and position is fine. The game scales the character to 1.8 m and each car to its type's length, and puts them on the ground.
- Keep files small: under 5 MB each, about 30,000 triangles for the character and 20,000 per car. There can be 15 or more of each car type on screen at once.

### Character

- A normal humanoid skeleton (Mixamo, Rigify and Unreal-style rigs all work). The game finds the hands by name, so the two hand bones must have "hand" in their names.
- Animations inside the same file. The game picks them by name, so each name must contain one of these words:

| Name contains | Used for | If it is missing |
|---|---|---|
| `idle` | Standing | Stays in its rest pose |
| `walk` | Slow movement | Uses run |
| `run` | Normal movement | Uses sprint or walk |
| `sprint` | Shift held | Uses run, played faster |
| `jump` | Going up | Uses fall |
| `fall` | Coming down | Uses jump |
| `land` | Landing (plays once) | Skipped |
| `roll` | Hard landing at speed (plays once) | Uses land |
| `hang` or `swing` | On the rope | Uses fall |
| `dive` | Diving | Uses fall, tilted head-first |

- Walk, run and sprint should loop. "In place" clips are best, but clips that travel forward also work, because the game cancels the forward travel.
- On the rope the game points one arm at the anchor by itself, whichever clip is playing.

### Cars

- One model per file, with the paint, glass, lights and wheels as separate materials.
- The four wheels must be separate objects with `wheel` in their names (for example `Wheel_FL`). The game spins them and steers the front pair. A car without named wheels still works, but the wheels will not turn.
- Give the body paint material a name containing `paint` or `body`, and make its colour white or very light. The game then tints each car a different colour. Without it, every car of that type has the model's own colour.

### Reference art prompts

These make the reference sheets a 3D artist, or an image-to-3D tool, needs to build the models.

| What | Prompt |
|---|---|
| Character turnaround | Character design turnaround sheet for a video game, one original character shown in four full-body views (front, left side, back, three-quarter) standing in a relaxed A-pose on a plain light-grey background: athletic adult in their twenties, short dark hair, dark sunglasses, teal satin bomber jacket with white ribbed cuffs and hem and a round sunset patch on the back, white t-shirt, mid-blue slim jeans, white sneakers with black soles, fingerless grip gloves. Realistic proportions, photorealistic materials, even studio lighting, consistent in every view |
| Character face | Close-up head reference sheet of the same character, front, side and three-quarter views, neutral expression, with and without sunglasses, plain grey background, even studio lighting |
| Sports car | Vehicle design reference sheet of an original, unbranded low wedge-shaped mid-engine sports car, white paint, pop-up style headlights, rear wing, shown in front, side, rear, top and three-quarter views on a plain grey background, studio lighting, no badges or logos |
| Muscle car | Vehicle design reference sheet of an original, unbranded two-door muscle car with a long bonnet and short rear deck, white paint, chrome bumpers, shown in front, side, rear, top and three-quarter views on a plain grey background, studio lighting, no badges or logos |
| Pickup, SUV, sedan, hatchback, taxi, bus | Same sheet layout, one vehicle per image, all in white paint and unbranded: a full-size pickup truck; a modern SUV; a four-door sedan; a small hatchback; the same sedan as a city taxi with a roof light (paint it yellow); a city bus with a teal and pink stripe |

## I. Marketing art (not loaded by the game)

| What | Prompt |
|---|---|
| Cover art, 16:9 | Cinematic key art for an open-world city game called "Neon Tide": a character in a teal bomber jacket swinging on a grapple line between glass towers above a palm-lined coastal avenue at sunset, a pink sports car drifting through the intersection below, magenta and orange sky, neon shop signs, dramatic low camera angle, photorealistic, original characters and unbranded vehicles |
| Logo | Wordmark logo "NEON TIDE" in bold condensed italic capitals with a yellow to orange to hot pink to violet gradient, on a dark navy background, clean vector style, no extra symbols |


## J. Second batch: trees, lights, ground, highway, entry screens, icons

Save each file with the exact name into `Neon Tide images/assets/`. Then run `python3 tools/sync_images.py "~/Downloads/Neon Tide images"` from the game folder and reload. In the game now: `grass.jpg`, `menu_bg.jpg`, `leaf_tree.png`, `leaf_palm.png`, `flare_sun.png`, `glow_lamp.png`, `sign_highway.jpg`, `loading_1.jpg` to `loading_3.jpg` and `icons.png`. Also in the game: `bark_tree.jpg` (tree trunks), `concrete.jpg` (flyovers), `headlight.png` (beams on the road at night). Not used yet: `portrait_hero.png` (no clean place for it on the menus), `bark_palm.jpg` (not made yet).

Add this line to every prompt: *photorealistic, neutral even lighting, no text, no watermark, no logo, no people.*

### Trees and ground

| File | Size | Prompt |
|---|---|---|
| `leaf_tree.png` | 1024×1024, transparent PNG | A dense cluster of fresh green broadleaf tree foliage, small overlapping leaves on thin twigs, filling the frame edge to edge with an irregular leafy outline, seen straight on, fully transparent background, no shadow, no trunk |
| `leaf_palm.png` | 2048×768, transparent PNG | One single coconut palm frond lying flat, stem starting at the exact middle of the left edge and running horizontally to the right tip, long narrow leaflets on both sides, deep glossy green with slightly yellow tips, fully transparent background, no shadow |
| `bark_tree.jpg` | 512×1024 | Seamless tileable close-up of grey-brown tree bark with vertical ridges, flat front view, even light, tiles on all four edges |
| `bark_palm.jpg` | 512×1024 | Seamless tileable close-up of a palm tree trunk with horizontal ring scars, warm grey-brown, flat front view, tiles on all four edges |
| `grass.jpg` **live** | 1024×1024 | Seamless tileable top-down photo of short dry coastal grass with a little sandy soil showing, muted olive green, no flowers, no shadows, tiles on all four edges |

### Lights and sun

These go on a pure black background, because the game adds them to the picture as light.

| File | Size | Prompt |
|---|---|---|
| `flare_sun.png` | 1024×1024 | A soft warm sun glow on pure black: bright white-gold core in the exact centre, smooth falloff, a few very faint thin rays, no rings, no lens ghosts |
| `glow_lamp.png` | 512×512 | A soft round street-lamp glow on pure black, warm white centre fading smoothly to nothing, perfectly centred, no rays |
| `headlight.png` | 512×1024 | The light pool of two car headlights on an asphalt road seen from directly above, on pure black: the car would be at the bottom edge, two overlapping soft beams spreading upward and fading out before the top edge, soft edges everywhere, warm white |

### Highway

| File | Size | Prompt |
|---|---|---|
| `sign_highway.jpg` | 2048×640 | A clean green overhead highway sign, flat front view filling the frame, white border, white bold sans-serif text reading "BAYLINE EXPRESSWAY" on the top line and "Downtown · Ocean Front · Harbor Lookout" below, one white arrow pointing down at each end |
| `concrete.jpg` | 1024×1024 | Seamless tileable smooth poured concrete, light warm grey, faint formwork lines and light weather staining, flat front view, tiles on all four edges |

### Entry and loading screens

Leave the lower left third dark and quiet in every one of these. The logo and menu sit there.

| File | Size | Prompt |
|---|---|---|
| `menu_bg.jpg` **live** | 3840×2160 | Cinematic key art of a modern coastal city at dusk: a low pink wedge-shaped sports car parked on a rooftop car park in the right half, glass towers with neon signs behind it, palm trees, the sea and a pink-orange sky, shallow depth of field, the lower left third in deep shadow with nothing in it |
| `loading_1.jpg` | 3840×2160 | A pink sports car at speed on an elevated coastal expressway at sunset, sea on one side and the skyline on the other, motion blur on the road, the lower left third dark |
| `loading_2.jpg` | 3840×2160 | Night view down a neon-lit shopping street in a coastal city, wet asphalt reflecting signs, a yellow taxi and a city bus passing, the lower left third dark |
| `loading_3.jpg` | 3840×2160 | Bright midday beach promenade with palm trees and white art-deco hotels, a black muscle car parked at the kerb, clear blue sky, the lower left third in the shade of a palm |
| `portrait_hero.png` | 1536×2048, transparent PNG | Waist-up portrait of the game's hero, the same young man as the character turnaround: short dark hair, dark sunglasses, teal satin bomber jacket over a white T-shirt, fingerless gloves, confident relaxed pose turned three-quarters to the left, cinematic rim light in pink and cyan, fully transparent background |

### Icons

| File | Size | Prompt |
|---|---|---|
| `icons.png` | 2048×2048, transparent PNG | A sheet of 16 minimal line icons in a 4 by 4 grid, each centred in its own equal square, thin uniform white strokes with rounded ends, no fill, no text, fully transparent background. Row 1: play triangle, pause bars, restart arrow, settings gear. Row 2: sun, half sun on a horizon, crescent moon, car headlight with beams. Row 3: video camera, speaker with sound waves, speaker crossed out, keyboard key. Row 4: car side view, grappling line with a hook, map pin, ring with a flag |

Real 3D trees, like real cars and a real person, come from `.glb` models (section H). The leaf and bark pictures above only improve how the built-in trees look.
