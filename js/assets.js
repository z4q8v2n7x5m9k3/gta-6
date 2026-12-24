/* Image files that have been added to the assets/ folder.
   Names must match image-prompts.md, for example ['facade_d.jpg','billboard_1.jpg','sky_sunset.jpg'].
   Anything not listed here uses the built-in procedural art instead. */
window.PN_ASSETS = ['facade_a.jpg', 'facade_b.jpg', 'facade_c.jpg', 'facade_d.jpg', 'facade_e.jpg', 'shops_a.jpg', 'shops_b.jpg', 'road_asphalt.jpg', 'pavement.jpg', 'roof_concrete.jpg', 'billboard_1.jpg', 'billboard_2.jpg', 'billboard_3.jpg', 'billboard_4.jpg', 'billboard_5.jpg', 'billboard_6.jpg', 'mural_1.jpg', 'mural_2.jpg', 'mural_3.jpg', 'sky_sunset.jpg', 'sky_day.jpg', 'sky_night.jpg', 'emblem.png', 'bus_ad.jpg', 'web_strand.png', 'web_splat.png', 'cover.jpg', 'menu_bg.jpg', 'grass.jpg', 'concrete.jpg', 'sign_highway.jpg', 'leaf_tree.png', 'leaf_palm.png', 'bark_tree.jpg', 'flare_sun.png', 'glow_lamp.png', 'headlight.png', 'loading_1.jpg', 'loading_2.jpg', 'loading_3.jpg', 'portrait_hero.png', 'icons.png'];

/* Music for the radio: .mp3 files in the assets/radio/ folder, one line each. They play in this order, round and round.
   A file that is not there is skipped. "Marlin Bay Nights" is the game's own track, made by tools/make_radio_track.py. */
window.PN_RADIO = [
  { file: 'speedboat-sunset.mp3', title: 'Speedboat Sunset', by: 'Justice' },
  { file: 'marlin-bay-nights.mp3', title: 'Marlin Bay Nights', by: 'Krish City Radio' },
];

/* 3D models (.glb) that have been added to the assets/models/ folder.
   Remove the // in front of a line to switch that model on. Anything left out keeps the built-in model.
   A model that faces the wrong way can be turned:  sport: { file: 'car_sport.glb', rotate: 180 }  */
window.PN_MODELS = {
  /* a rigged model with no animations is worn over the built-in motion.
     shades: the hero's sunglasses. For the hero suit and mask instead, use { file: 'hero.glb', suit: true } */
  character: { file: 'hero.glb', shades: true, hair: 'fade', jacket: 'hero_shirt.jpg', trousers: '#16161a', tee: '#f1f1ee', crowd: 6,
    hide: { T__rt__n_: [0, 1.06] }, under: { Std_Skin_Body: [0, 1.085], Std_Skin_Leg: [0.33, 9] } },   /* hide: heights (metres) of a mesh to leave out (the T-shirt's ragged tail below the belt). under: heights of the body that sit under the trousers and are painted their colour, so a stretched pose never shows skin or a hole at the waist */   /* jacket: the white pinstripe shirt picture with the logo on the back. trousers, tee: plain colours. hair: 'fade' = short sides, length on top (leave it out for the original cut). crowd: how many nearby pedestrians are shown as this model in other clothes (0 = none) */
  cars: {
    /* file = the car you drive, traffic = a lighter copy for the other cars, color = the start car's paint */
    sport:  { file: 'car_p1.glb', traffic: 'car_p1_traffic.glb', color: '#050506', oneColor: true },
    muscle: { file: 'car_gtr.glb', traffic: 'car_gtr_traffic.glb' },
    // sedan:  'car_sedan.glb',
    // hatch:  'car_hatch.glb',
    // suv:    'car_suv.glb',
    // pickup: 'car_pickup.glb',
    // taxi:   'car_taxi.glb',
    // bus:    'bus.glb',
  }
};
