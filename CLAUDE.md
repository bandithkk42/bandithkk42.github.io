# Repository guide

- `studio/` is the owner's game for making **all** of their YouTube / TikTok / Instagram clips. New clip = new episode in this game, never a new engine.
- `tiktok-site/` is a separate small site. Leave it alone unless asked.
- The owner is Thai and not a programmer: answer in simple Thai, do the work for them, deliver finished files.
- The site is GitHub Pages from `main`: `studio/` is served at https://bandithkk42.github.io/studio/.

# Two looks, one engine

- **Anime line art (`style: 'ink'`) is the default for new clips**: the owner asked for thin ink lines, two-tone shading, painted backgrounds, natural sound only (no music) and every cooking step clearly visible in close shots. Full example: `episodes/wellington-anime/`.
- Rounded 3D toon (no `style`): the first clip, `episodes/beef-wellington/`, with music and play mode.
- Both share the stage, director, cameras, renderer and game pages. `openStage(R, ep)` in `js/engine/open.js` picks the right stage.

# Making a clip with `studio/`

Paths below are relative to `studio/`. First time on a machine: `bash tools/setup.sh` (Blender as a Python module, ffmpeg, FluidSynth). Then `PY=.cache/venv/bin/python`.

1. Copy `episodes/_template/` (anime) or `episodes/_template-toon/` to `episodes/<id>/`, write the scenes, add the episode to `episodes/index.json` with a `cover.jpg`.
2. Need a new thing? See "Models" below.
3. Preview stills while working: `node tools/devserver.mjs 8123 dev.html`, then POST JS to `/__img` or `/__eval` (see the top of that file).
4. Check acting without rendering: `checkContinuity(D)` in `js/engine/continuity.js` lists hands and props that jump inside a shot. `checkPure(D)` draws the clip forwards and then in another order and lists pictures that changed; the list must be empty. `checkHands(D)` (anime people) lists fingers that sink into props; look at the ones that are in view, worn mitts are fine.
5. Sound: cues only, or music from `episodes/<id>/score.py` with `tools/musickit.py` (writes `music.mp3`). New sounds: `tools/make_sfx.py [name]`. Every sound is synthesized, so there is nothing to credit.
6. Render: `node tools/render_clip.mjs <id> --shoot-only` (resumable, 2 s segments in `.render/`; about 1.3 s per 1080x1920 frame on 4 CPU cores, so ~2 h for 3 minutes; run it in the background). Fix a part with `--redo 12-14,30-32`. Anime episodes: add `--fps 24` (about 50 min for 2:44, because pictures that repeat are not drawn again). After changing only cues run it with `--cues-only`.
7. Sound and file: `$PY tools/mix_audio.py <id>` (-14 LUFS, or the episode's `loud`), then `node tools/render_clip.mjs <id> --mux-only --audio .render/<id>-mix.wav --crf 20 --maxrate 9M --out <file>.mp4` (3 minutes: 5 min of work, 110 MB). Make a second, smaller file with `--crf 25 --maxrate 6M`: TikTok's Android app is reported to refuse files over 72 MB. Other shapes: `--size 1920x1080`; cameras adapt by themselves.
8. Look at a contact sheet of the finished file and at the first and last second before delivering.

## Rules of the engine

- Every frame is a **pure function of time**. `act(S, t)` starts from an empty stage each frame; never keep state between frames. This is what makes rendering, scrubbing, play mode and per-shot cameras work.
- Scene: `{ id, name, dur, set, mood, mood2, moodK, clock, in, out, act(S,t), cams: [[start, (S,t,l) => S.camera(...) | S.fpv(...)]], cues: [[t, sound, {gain,rate,dur,pan}]] }`. 120 BPM: cut on multiples of .5 s.
- Metres, Y up, characters face +Z, their right hand is at -X. Blender (x, y, z) = game (x, z, -y).
- Props move first, hands follow: place the prop, then `S.grab(h, 'R', prop, 'knife')` (grips in `js/grips.js`). `S.carry` / `S.hold` do the opposite.
- Hands must not teleport: use `A.during(...)` for gestures and `h.snap(side)` + `h.ease(side, from, k)` between poses.
- Camera `fov` is written for 9:16; other shapes are corrected in `Stage.#lens`.
- Keep text out of the footage unless the owner asks; UI is HTML over the canvas and never gets into a clip.
- In first person check that sleeves do not cover the food; move the elbow with `pole`.

## Anime episodes

- Episode fields: `style: 'ink'`, `fps: 24`, `step: 1 / 12` (12 new drawings per second, like the owner's sample; put `step: 0` on scenes where the camera or a person travels), `music: null`, `loud: -18`, `lead: 'girl'`, `menu(S, t, wide)` (title-page scene, returns the character that reacts to taps), `menuSound: 'amb_home'`.
- Start from `js/ink/kit.js`: `cook table stove slab eyes front rest pinch over pool TOP BT`. Ready cooking actions live in `episodes/wellington-anime/*.js` (slice, mince, sear, season, wrap, roll dough, crack egg, pour sauce, plate, eat); import them instead of rewriting.
- `eyes(S, look, fov)` = what the cook sees, `front(S, look, {a, d, h, fov})` = facing the cook. Keep hands and food large: `fov` 34-50, and `S.R.look.soft` 1.5-3 blurs the background.
- Aim first-person cameras 2-5 cm towards the working hand (screen right = -X), so the hand and the tool are in the picture with the food.
- `S.shadowBox([x, y, z], r)` tight around the action keeps shadow edges crisp; `S.light([x, y, z])` turns the light for one shot.
- Proportions are human, not toon: eye height 1.46, table top .84, board top `BT` .882. Grips are in `js/ink/grips.js` (`logL` / `logR` = both hands on a roll of meat from above), hand shapes in `js/ink/hands.js` (`guide` = holding food next to the blade), faces in `js/ink/face.js` (calm smile happy joy laugh focus down surprise wow smell blow bite chew savor).
- Sounds: use only `n_*` and `amb_*`. Put each cue on the contact moment computed from the motion, not by eye.
- Known names. Characters: girl auntie uncle walker1 walker2. Sets: kitchen (day/late), market (day). `ink_props`: bleaf bowl_pink bowl_red bowl_teal bowl_yellow coals dish herbs herbs2 icedtea mitt_L2 mitt_R2 mush mush_cut parcel pepperdish pinroll saltdish shal shal_cut slab steelbowl stove towel; and everything in goods, props, wellington.

## Models

- Toon. Prop: a function in `blender/goods.py`, `props.py` or `wellington.py`. Character: `characters.py`. Place: `blender/<set>.py` + entry in `js/sets.js`.
- Anime. Prop: `blender/ink_props.py`. Person: `ink_folk.py` (body, face shape, hair, clothes from `ink_body.py`, `ink_head.py`, `ink_hair.py`, `ink_hand.py`, `ink_cloth.py`) + entry in `js/ink/cast.js`. Place: `ink_kitchen.py` / `ink_market.py` built from the pieces in `ink_kit.py` + entry in `js/ink/sets.js`. Painted textures: `ink_tex.py`, food paint: `ink_food.py`.
- Anime people can be adjusted without Blender in `js/ink/cast.js`: `fit: { head, neck, sh }` (head size, neck length and shoulder width in metres), `face: { eye, iris, lids: 1 }` (`lids: 1` = the lead's narrower eyes). Her fringe is one sheet cut along `EDGE` in `blender/ink_hair.py` (angle around the head, height, 1 = tip / 0 = notch).
- Toon goods, props and wellington models are redrawn in ink automatically; colours and line weights per object are in `js/ink/goods.js`.

## Things that bite

- `checkContinuity` lists slices, shells and other things that are meant to appear; only `กระโดด` (jump) entries are mistakes.
- Fine-leaved plants turn into a black clump when they are far from the camera, because every leaf gets its own outline. Add a new one to `LEAFY` in `js/ink/stage.js` (leaf size in metres): its lines then get thinner with distance.
- After editing code reload the preview page (`curl localhost:8123/__reload`), otherwise it still shows the old code.
- A prop made of one single piece with a `loc` loses that offset on export (it ends up half inside the table): move the mesh itself, see `slab()` in `blender/ink_props.py`.
- Rebuilding `blender/kitchen.py` changes the light-map UVs, so bake again: `cd blender && for m in day night; do $PY bake.py kitchen $m --lm lmF 1024 32; done` (use the absolute path of the Python).
- After changing `blender/goods.py` run `blender/lod.py` (light far-away versions in `goods_lo.glb`).
- Build scripts export through `lib.export`, which also shrinks the `.glb` (lossless meshopt, `tools/pack_models.mjs`). The game reads packed and unpacked files alike.
- Build scripts overwrite `blender/scenes/*.blend`. If the owner edited a .blend by hand, ask before running its script.
- Do not edit `js/` or `episodes/` with broken code while a render runs: it reloads the page every 30 segments.
- `goods` models are reused by the market stalls; check the market after changing one.
- H.264/AAC encoding in the browser depends on the machine; headless Linux falls back to Opus audio. The delivery file always comes from `render_clip.mjs`.

## Play mode

`episodes/<id>/play.js` holds data only: market items and kitchen steps `{ s: scene, a, b, do: swipe|roll|spin|hold|tap|stop, hits }`. The same `act(t)` is scrubbed by the player, so a finished clip becomes playable by listing its steps. An episode without `play` simply has no "เล่นเกม" button.

## Names you can use (toon)

- Characters: chef, butcher, veggie, baker, walker1, walker2. Sets: kitchen (day/night), market (day).
- goods: apple asparagus bacon baguette bottle broccoli butter carrot cheese_wedge cheese_wheel corn croissant egg egg_tray eggplant flour_bag flowers flowers2 garlic ham jar jar_g jar_w jar_y lemon lettuce loaf milk mushroom mushroom_slice oil oil_open onion pastry_roll pepper pepper_r plant plant2 potato pumpkin rosemary sausages shallot thyme tomato
- props: basket beef_pack board bowl brush candle coin coin_tray film_box fork glass gravy knife list_paper mitt_L mitt_R mustard_jar napkin pan pepper_mill plate ramekin rolling_pin salt spatula spoon tableknife tongs tray whisk
- wellington: beef_raw beef_seared beef_whole bite cut_end cut_main dough eggwash filmlog ham_slice hamlog mash sauce_pool slice_a slice_b slice_bitten well yolk
- sounds: see `assets/audio/sfx.json`.
