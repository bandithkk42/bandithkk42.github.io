# Repository guide

- `studio/` is the owner's game for making **all** of their YouTube / TikTok / Instagram clips. New clip = new episode in this game, never a new engine.
- `tiktok-site/` is a separate small site. Leave it alone unless asked.
- The owner is Thai and not a programmer: answer in simple Thai, do the work for them, deliver finished files.
- The site is GitHub Pages from `main`: `studio/` is served at https://bandithkk42.github.io/studio/.

# Two looks, one engine

- **Anime line art (`style: 'ink'`) is the default for new clips**: the owner asked for thin ink lines, two-tone shading, painted backgrounds, natural sound only (no music), every cooking step clearly visible in close shots, hands that look natural, and brisk, smooth actions (30 drawings per second, everything about 1.35 times faster than real life). Full example: `episodes/wellington-anime/`.
- Rounded 3D toon (no `style`): the first clip, `episodes/beef-wellington/`, with music and play mode.
- Both share the stage, director, cameras, renderer and game pages. `openStage(R, ep)` in `js/engine/open.js` picks the right stage.

# Making a clip with `studio/`

Paths below are relative to `studio/`. First time on a machine: `bash tools/setup.sh` (Blender as a Python module, ffmpeg, FluidSynth). Then `PY=.cache/venv/bin/python`.

1. Copy `episodes/_template/` (anime) or `episodes/_template-toon/` to `episodes/<id>/`, write the scenes, add the episode to `episodes/index.json` with a `cover.jpg`.
2. Need a new thing? See "Models" below.
3. Preview stills while working: `node tools/devserver.mjs 8123 dev.html`, then POST JS to `/__img` or `/__eval` (see the top of that file).
4. Check acting without rendering: `checkContinuity(D)` in `js/engine/continuity.js` lists hands and props that jump inside a shot. `checkPure(D)` draws the clip forwards and then in another order and lists pictures that changed; the list must be empty. `checkHands(D)` (anime people) lists fingers that sink into props; look at the ones that are in view, worn mitts are fine. `checkWrists(D)` (anime people) lists wrists bent or twisted further than a person can: that is what makes a hand look distorted, so fix those first. `checkTouch(D)` (anime) lists props that hover above what they rest on and pairs of props that sink into each other. `checkGrip(D)` (anime) lists hands that were told to hold or touch something but whose fingers do not reach it (`far` = millimetres per finger): zoom in on those, a hand that only hovers beside a bowl looks wrong. `checkTwitch(D)` (anime people) lists fingers and wrists that jerk between two frames; no finger should be in it.
5. Sound: cues only, or music from `episodes/<id>/score.py` with `tools/musickit.py` (writes `music.mp3`). New sounds: `tools/make_sfx.py [name]`. Every sound is synthesized, so there is nothing to credit.
6. Render: `node tools/render_clip.mjs <id> --shoot-only` (resumable, 2 s segments in `.render/`; about 1.3 s per 1080x1920 frame on 4 CPU cores, so ~2 h for 3 minutes; run it in the background). Two processes at once with different seconds (`--range 0-62` and `--range 62-125`) finish about a third sooner; each needs 5 GB of memory, so stop the preview server first, and run them from a copy of `studio/` if you want to keep editing. Fix a part with `--redo 12-14,30-32` (clip seconds). Use the episode's own `fps` (`--fps 30`). After changing only cues run it with `--cues-only`.
7. Sound and file: `$PY tools/mix_audio.py <id>` (-14 LUFS, or the episode's `loud`), then `node tools/render_clip.mjs <id> --mux-only --audio .render/<id>-mix.wav --crf 20 --maxrate 9M --out <file>.mp4` (3 minutes: 5 min of work, 110 MB). Make a second, smaller file with `--crf 25 --maxrate 6M`: TikTok's Android app is reported to refuse files over 72 MB. Other shapes: `--size 1920x1080`; cameras adapt by themselves.
8. Look at a contact sheet of the finished file and at the first and last second before delivering.

## Filming on the owner's computer

The owner decided to film the next clips on their own computer: its graphics card needs 40-80 ms per frame instead of 1.3 s here. `tools/film_pc.mjs` is one file that needs only Node 22 and the Chrome that is already there.

1. Commit and push here (it plays the game files of one commit from GitHub, each file checked against its git hash).
2. Copy that one file to the computer and run `node film_pc.mjs <id> --commit <full 40-digit commit id> --out <file>.mp4` (`--range 0-5`, `--stills 0,2.5` = PNG pictures to compare with). It works without a window and with a temporary Chrome profile. `--local <studio folder>` uses files on that disk instead.
3. Hand it over through the hidden draft release `film-box` of this repository (nobody else sees a draft): on the computer `gh release upload film-box <file> --clobber`, here `gh api repos/<owner>/<repo>/releases` for the asset id and `gh api -H "Accept: application/octet-stream" repos/<owner>/<repo>/releases/assets/<asset id> > <file>`. Do not publish that draft, and do not delete it either: deleting stops at a question on the computer.
4. The film is large and sharp (`--qp 14`, full colour range, with sound). Encode it once more for phones: `ffmpeg -i <film> -i .render/<id>-mix.wav -map 0:v -map 1:a -vf "scale=in_range=full:out_range=tv:in_color_matrix=bt709:out_color_matrix=bt709,format=yuv420p" -c:v libx264 -preset slow -crf 17 -maxrate 14M -bufsize 28M -profile:v high -level 4.1 -g 60 -color_range tv -colorspace bt709 -color_primaries bt709 -color_trc bt709 -c:a aac -b:a 192k -movflags +faststart <out>.mp4`.
- `js/game/h264.js` is the encoder for this and for the "ถ่ายเป็นไฟล์ MP4" button. H.264 stores blocks of 16, so 1080 becomes 1088: it fills the extra columns with the colour of the edge and writes the crop itself (left to the card they are green or black, and phones show them as a thin line). Where the card allows it every frame gets the same quality (`qp`), because cards that only aim at a file size leave faint coloured patches on plain backgrounds during the first two seconds.
- Compare the first two seconds with the `--stills` pictures before sending a film from another computer.

## Rules of the engine

- Every frame is a **pure function of time**. `act(S, t)` starts from an empty stage each frame; never keep state between frames. This is what makes rendering, scrubbing, play mode and per-shot cameras work. `act` is also called for moments just before and after the picture (to smooth the elbows of anime people), so it may only place things.
- Scene: `{ id, name, dur, speed, set, mood, mood2, moodK, clock, in, out, act(S,t), cams: [[start, (S,t,l) => S.camera(...) | S.fpv(...)]], cues: [[t, sound, {gain,rate,dur,pan}]] }`. 120 BPM: cut on multiples of .5 s (when there is music).
- Speed: every time written in an episode (`dur`, `act`, `cams`, `cues`, play steps) is in action seconds, as if filmed in real time. `speed` (on a scene or on the whole episode; a number, or `[[action second, speed], ...]` that changes at a camera cut) plays them faster or slower and moves the sounds along (rubbing sounds also get shorter and brighter, `RUB` in `js/engine/director.js`). So never rewrite timings to change the pace. `s.t0`, `s.t1`, `D.duration`, `--range` are clip seconds; `D.when('scene', actionSecond)` converts. Breathing, blinking, camera sway, steam and flames keep their natural speed.
- Metres, Y up, characters face +Z, their right hand is at -X. Blender (x, y, z) = game (x, z, -y).
- Props move first, hands follow: place the prop, then `S.grab(h, 'R', prop, 'knife')` (grips in `js/grips.js`). `S.carry` / `S.hold` do the opposite.
- `S.prop('butter').hide(/foil/)` leaves out parts of a prop for that frame, by material name (butter without its paper).
- Hands must not teleport: use `A.during(...)` for gestures and `h.snap(side)` + `h.ease(side, from, k)` between poses.
- Camera `fov` is written for 9:16; other shapes are corrected in `Stage.#lens`.
- Keep text out of the footage unless the owner asks; UI is HTML over the canvas and never gets into a clip.
- In first person check that sleeves do not cover the food; move the elbow with `pole`.

## Anime episodes

- Episode fields: `style: 'ink'`, `fps: 30`, `step: 0` (a new drawing every frame: the owner asked for smoother motion; `1 / 12` gives the choppier cartoon rhythm), `speed: 1.35` (calm or emotional shots 1.1-1.25, plain hand work 1.4-1.6), `music: null`, `loud: -18`, `lead: 'girl'`, `menu(S, t, wide)` (title-page scene, returns the character that reacts to taps), `menuSound: 'amb_home'`.
- Start from `js/ink/kit.js`: `cook table stove slab eyes front rest pinch over pool faces TOP BT` (`cook` also lets the body follow the working hand a little, `body({ follow: 1 })`). Ready cooking actions live in `episodes/wellington-anime/*.js` (slice, mince, sear, season, wrap, roll dough, crack egg, pour sauce, plate, eat); import them instead of rewriting.
- `eyes(S, look, fov)` = what the cook sees, `front(S, look, {a, d, h, fov})` = facing the cook. Keep hands and food large: `fov` 34-50, and `S.R.look.soft` 1.5-3 blurs the background.
- Aim first-person cameras 2-5 cm towards the working hand (screen right = -X), so the hand and the tool are in the picture with the food.
- `S.shadowBox([x, y, z], r)` tight around the action keeps shadow edges crisp; `S.light([x, y, z])` turns the light for one shot.
- Proportions are human, not toon: eye height 1.46, table top .84, board top `BT` .882. Tool grips are in `js/ink/grips.js`, hand shapes in `js/ink/hands.js` (open relax flat press cup hold grip fist pinch guide claw nip dust round roll dab mitt point edge thumbup), faces in `js/ink/face.js` (calm smile happy joy laugh focus down surprise wow smell blow bite chew savor).
- Natural hands, in this order: (1) the wrist. Point the hand (`f` = towards the fingertips, `d` = where the palm faces) so that it continues the forearm; twist within 90 degrees, bend -35..45, sideways 20. When a hand cannot reach without bending, turn the tool, lean the body or step closer. The elbow is placed by itself and glides: its direction is averaged over about .3 s inside a shot (`#elbows` in `js/engine/director.js`). `pole` only hints, `elbow: 0` = exactly there; use that when the elbow swings to another side in the middle of a movement. `h.dbg.R` holds the angles of the last frame, `checkWrists(D)` checks the clip. (2) the shape: fingers together, bending a little more from index to little finger, thumb beside the index finger; start from a named pose and blend, `pose: ['cup', 'relax', k]`. (3) the contact: `anchor` = the point of the hand that touches (`palm grip tip index thumb touch nip pinch3`, or metres from the wrist such as `EDGE`).
- What to use when: a big roll or a basket from both sides = `cup` + `palm` (see `lay`, `roll`, `dough`); pressing down = `press`; a slice of ham or a sheet = `nip`; a leaf or a tray edge = `edge` + `EDGE`; egg, shell = `hold` + `pinch3`; sprinkling = `dust`; a tool = `S.grab(h, 'R', prop, 'knife', { pole, spin, ofs, elbow })`. A new tool grip: fit it to the hand with `tools/ink_fit.js` (usage at the top of the file), do not guess finger angles.
- Contact: whatever touches must really touch, neither hovering nor passing through (the owner asked for this). Distances are measured on the real models (`js/ink/touch.js`), so use the helpers instead of guessing heights.
  - Prop on a flat top: `S.sit(prop, BT)`. Prop on another prop: put it a little above, then `S.settle(prop, other)`. Height of a prop at (x, z): `S.topOf(prop, x, z)`; the same as a function for salt and crumbs: `onTop(S, prop)`. Tip of a brush or spatula: `onSkin(S, prop, from, towards)`; a sauce or oil decal on food: `S.food.sauce(..., { on: prop })`.
  - Hands: say what the hand touches, `h.hand('L', { ..., touch: beef })`, and the fingers bend until their pads lie on the surface. `touch: 'deck'` = table and board. More control: `{ on: prop | 'deck' | [several], palm: 1 (the palm lies on it too), reach (how far a finger may go to find it, metres), fall, k (0-1, fade it in or out), fingers: ['index'], drape (0-1), thin: true for sheets }`, or a list of these. `S.grab` does it by itself. All other props near a hand are avoided; `through: prop` allows one. Hands glide in and out of contact: the result is averaged over about .1 s inside a shot (`#touches` in `js/engine/director.js`).
  - Tongs: `tongsOn(S, h, food, tip, back)` closes both jaws on the real sides of the food; `jaws` + `mixJaws` + `hold2` for moving from one piece to the next. The tongs point about 50 degrees to the left of the forearm, so place the cook for that. Oven mitts on a bar: `mittOn`. Cheek: `touch: { on: cheek(h) }` and `onCheek`. A sheet that is being rolled: `touch: { on: rolled(roll, { core, lead }) }`. Simple shapes for things without a model: `new Rod(...)`, `new Ball(...)`.
  - Piles (a full basket, a tray of mushrooms): never by hand. Describe them in `episodes/<id>/piles.spec.mjs`, run `node tools/pile.mjs <id> <pile>` (Blender physics lets everything fall and come to rest, pieces must not overlap at the start) and place the result with `pile(S, piles.<pile>, origin or container)`; `fallTo` drops one piece into its place.
  - Contact shadows come from `ao` in `js/ink/ink.js` (`S.R.look.ao` = reach in metres, `aoK`, `aoC`).
  - Nothing painted on a table or board may look like a shadow. A dark stain with a crisp edge under the food reads as a shadow that has come loose, and the food seems to float (`table()` and `board()` in `blender/ink_tex.py` therefore only have slow tones and thin grain lines).
- Walking: `h.walk(phase, amp)` (one step = PI; heels touch at phase 1.79 + i PI) moves hips, knees, feet, arms and head together. Speed and step must fit or the feet slide: phase = distance / `A.stepLen(amp)` * PI. Example with step sounds: `episodes/_walk/`.
- Ready-made gestures with natural hands are in `js/ink/emotes.js`: `waveHand(h, side, T)` and `wai(h, m, bow)` give a hand target to blend in with `A.during`, `EMOTES` holds the ten gestures of the free-walk mode (wave wai joy dance clap love think ok point sleepy). Do not use `wave`, `pump` or `cheeks` from `js/acting.js` on anime people: those are written for the toon body.
- Volume: bodies must not look flat (the owner asked for this). What makes it work:
  - Clothes, arms and hands are not shaded with the main sun but with a modelling light that always grazes the body from above and one side of the picture, wherever the camera is (`BODY_LIGHT` in `js/ink/stage.js`: side, up, front, strength; `body: 1` in `js/ink/cast.js` turns it on for a material). It takes the side the main light comes from. When the main light comes from behind the camera the side is undefined and can flip during the shot: say it, `S.light([x, y, z], -1)` = light on the clothes from screen left, `1` = from screen right. Cast shadows still come from the main light.
  - The shape of the shadow on a shirt or apron is designed, not left to the cloth: `vol: SLIM | OLDER | STOUT` in `js/ink/cast.js` bends the surface directions (not the mesh) towards a round torso, `y` = points of a smooth curve [height, faces up + / down -]. A new body type gets its own curve there.
  - Weight: `form: [towards the shadow, lift on the lit side, depth of the deep shadow, width]` and `deep` = colour factor of the deep shadow, per material in `js/ink/cast.js`; `FORM` in `js/ink/toon.js` for everything else.
  - Sculpted clothes and bodies (`blender/ink_cloth.py`, `ink_body.py`), and `S.light([x, y, z])` with a clear sideways part, not from behind the camera.
- Smooth movement: nothing may change in one frame except what a blow does. Expressions blend with `faces(t, [[0, 'smile'], [.75, 'smell'], [2.5, 'happy']])` (in `h.face(...)` or `cook(S, { face })`), a hand that changes its job gets one curved path instead of two targets, things that are needed later already lie on the table. Look at consecutive 30 fps frames of every new gesture, above all the first and last three frames of a shot: a tool that leaves or arrives right at a cut looks like a flash.
- Sounds: use only `n_*` and `amb_*`. Put each cue on the contact moment computed from the motion, not by eye.
- Known names. Characters: girl auntie uncle walker1 walker2. Sets: kitchen (day/late), market (day). `ink_props`: bleaf bowl_pink bowl_red bowl_teal bowl_yellow coals dish herbs herbs2 icedtea mitt_L2 mitt_R2 liner mush mush_cut parcel pepperdish pinroll roaster saltdish shal shal_cut slab steelbowl stove towel; and everything in goods, props, wellington.

## Models

- Toon. Prop: a function in `blender/goods.py`, `props.py` or `wellington.py`. Character: `characters.py`. Place: `blender/<set>.py` + entry in `js/sets.js`.
- Anime. Prop: `blender/ink_props.py`. Person: `ink_folk.py` (body, face shape, hair, clothes from `ink_body.py`, `ink_head.py`, `ink_hair.py`, `ink_hand.py`, `ink_cloth.py`) + entry in `js/ink/cast.js`. Place: `ink_kitchen.py` / `ink_market.py` built from the pieces in `ink_kit.py` + entry in `js/ink/sets.js`. Painted textures: `ink_tex.py`, food paint: `ink_food.py`.
- Anime people can be adjusted without Blender in `js/ink/cast.js`: `fit: { head, neck, sh }` (head size, neck length and shoulder width in metres), `face: { ... }` = eyes (`ex` distance, `eye` size, `eyeH`, `iris`), brows (`browW browY browA`, + = kinder), nose and mouth (`ny my mouthW lipK`), `old`, `mous`, `stubble` (all listed at the top of `FaceKit` in `js/ink/face.js`). `ny` and `my` must match the head shape: `KINDS` (girl, woman, man) in `blender/ink_head.py`. Hair: the lead's long hair is `blender/ink_mane.py` (see "Long hair"); short and tied-up styles are built from the pieces in `blender/ink_hair.py`: `auntie_hair` and `uncle_hair` in `ink_folk.py`.
- Toon goods, props and wellington models are redrawn in ink automatically; colours and line weights per object are in `js/ink/goods.js`.

## Long hair

The owner asked for hair that looks like strands, not flat, and that flows naturally when the character walks and when wind blows.

- Shape: `blender/ink_mane.py`. A thin dome, a blunt fringe sheet with V gaps (`CUT`, `TUFT`), and about 65 tapered locks in layers (`back mid in side thin`), each along a guide line. Build with `cd blender && ../.cache/venv/bin/python ink_body.py girl` (15 s). Strand lines, shine and dark tips are painted in the shader `MANE` in `js/ink/cast.js` (`mane: [...]` = strengths); the hair is a little lighter than black so that these lines stay visible.
- Movement: `js/ink/hair.js` moves the guide lines (weight, stiffness, air, neighbouring locks, collision with head, neck, shirt and arms) and the mesh follows them. Standing still gives the sculpted shape (locks that rest on the shoulders are carried by them). `KIND` = character of each layer, `RUB` `DRAG` `SOFT` = how fast swinging dies out and how limp slack hair is.
- Hair remembers, pictures must not: the director computes every shot from 2.5 s before it starts and stores it (`#hair`, `D.hr`), so a frame still depends on time only. Before the start of a scene the hair is taken as hanging still; when a scene starts in the middle of a walk or a gust, give it `pre: 3` and write `act` so that it also works for times down to -3 (clip seconds).
- Wind: `S.wind([x, y, z], { gust, wave, seed })` in `act`, metres per second in world directions: 1 = gentle, 2.5 = hair streams sideways, 4 = strong; walking adds its own speed. Let it swell and fade over about a second. A set can have its own `wind` in `js/ink/sets.js`.
- Pages without a director (title page, free walk, character viewer) use `mane.live`, which follows the clock.
- After any change to hair look at two test clips: `episodes/_walk/` (walking and a gust, camera goes once around) and `episodes/_moves/` (bow, quick turns of the head, leaning forward). Locks on the shoulders must slide down like a curtain, no tips that flick up or curl. New rest shape: `node tools/cast_sheet.mjs girl --four`.

## Showing a character to the owner

- The owner revises **one thing at a time in the chat** and wants a revised model as **one picture from 4 angles**: `node tools/cast_sheet.mjs <who> --four [--view hair|full|half|face]` writes `out/cast-<who>-four.jpg` (front, three-quarter, side, back). For things that move, add a clip of about 5 seconds: `episodes/_walk/` (`WHO` at the top) walks the character while the camera goes around.
- `cast.html` = turn a character around, tap a numbered part and write what to change, try sliders for proportions, face and colours (`?who=auntie` opens another one). `node tools/cast_sheet.mjs <who>` makes five picture sheets for the chat with the same numbers (`out/cast-<who>-1..5.jpg`, 15 seconds).
- The 18 numbers live in `js/ink/parts.js`. When the owner writes "4 bigger" they mean number 4 there. Never change an `id` or a number: what the owner has written is stored under it.
- `ch.refit({ head, neck, sh })` changes the proportions of a loaded person at once. A value the owner likes goes into `js/ink/cast.js` (`fit`, `face`, colours); hair, clothes and body shapes are sculpted in Blender.
- The set `paper` is an empty backdrop without a model, for looking at one character or prop.

## Things that bite

- Random numbers in shaders: use `RND` from `js/engine/core.js` (`rnd1 rnd2 rnd3`, whole-number arithmetic, the same on every graphics card). Never `fract(sin(x) * 43758.)`: every card computes the sine a little differently, so flour, hair shine and leaf shadows landed in other places on the owner's computer.
- `checkContinuity` lists slices, shells and other things that are meant to appear; only `กระโดด` (jump) entries are mistakes.
- Fine-leaved plants turn into a black clump when they are far from the camera, because every leaf gets its own outline. Add a new one to `LEAFY` in `js/ink/stage.js` (leaf size in metres): its lines then get thinner with distance.
- A hand in front of the neck or face lets thin strips of light through between the fingers, and they look like scratches on the skin: turn the light for that shot (`S.light([.45, 1, .75], -1)` in the scene `eat`).
- Trying several poses of one hand in the preview page: clear the remembered elbow and contact directions first (`D.elb?.clear(); D.tch?.clear()`), otherwise the picture still uses the old ones.
- A model with more than 9500 triangles is not smoothed any further when it loads: sculpt big ones finely enough in Blender.
- Thin flat things with a rounded rim (plates) get broken, dotted crease lines: add their name to `PLAINS` in `js/ink/goods.js` and only the outer line is drawn.
- Needle-thin triangles get no valid depth on the software renderer and used to show through hands as a row of dots; the first line of the fragment shader in `js/ink/toon.js` throws them away. Keep it.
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
