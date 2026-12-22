# Bramblewood

A small open-world forest you explore as Bramble, a spiky blue forest runner, either fighting through five levels or just walking around. It runs in any modern desktop or phone browser.

## Play

Double-click `index.html`. Everything (3D engine, textures, models, sound) is inside that one file, so it needs no install, server or internet connection.

| Input | Action |
| --- | --- |
| W A S D or arrow keys | Move |
| Shift | Sprint |
| Space | Jump |
| J, F or click | Attack; three in a row ends in a spin kick |
| Jump, then attack | Spin dash that homes in on a nearby monster |
| Land on a monster | Stomp and bounce |
| Esc or P | Pause, restart the level, or leave the adventure |
| 1 Wiggle, 2 Dance, 3 Wave, 4 Hero pose, 5 Backflip | Play an animation; press the same key again (or 0) to stop |
| Drag the mouse, or Q / E | Look around |
| Scroll | Zoom |
| M / H | Sound / controls list |

On a touch screen, use the stick, the Jump and Attack buttons and the animation buttons; drag to look and pinch to zoom.

An animation keeps looping until you stop it. Walk off mid-dance and Bramble runs normally, then picks the dance up again when you stop.

If it runs slowly, click **Graphics** at the top right to step the quality down. The game also lowers it by itself when the frame rate drops.

## Adventure

Each level asks for the same two things: collect every gem and beat every monster. That opens a gate at the Standing Stones; walk through it to clear the level. You have five hearts, monsters sometimes drop more, and losing them all restarts the level. The map shows gems in green and monsters in red. The furthest level you reach is remembered in your browser.

| Monster | How it fights |
| --- | --- |
| Mossling | Leaps when close |
| Gloomcap | Backs away and spits spores |
| Thornback | Charges, then stands dazed |
| Old Hollow (level 5) | Slams out a shockwave to jump over, throws spores, calls for help at half health |

Every monster glows before it attacks. **Just explore** on the title screen has no monsters at all.

## The war

Levels 6 to 10 move into the Hex Queen's domain: a burning, half-dead version of the forest. Woodfolk fight beside you (blue on the map) and enemy reinforcements arrive in waves. **Go to war** on the title screen starts there directly.

| Enemy | How it fights |
| --- | --- |
| Husk | Shield and spiked club; its shield stops weak blows from the front |
| Brute | Slow, tough, takes two hearts |
| Hex Witch | Throws hexes, sets the ground alight, teleports away when crowded |
| Blood Altar | Raises husks until you break it |
| The Hex Queen (level 10) | All of the witch's spells, faster, plus reinforcements; takes extra damage just after a spell |

| Key | Move |
| --- | --- |
| J, F or click | Staff combo: strike, backhand, spin kick, overhead slam |
| K or right mouse button | Block. Raise it just before a blow lands to parry; a parried hex flies back |
| C or L | Dodge roll |
| R, T, G | Fire bolt, frost ring, lightning |
| X | Change stick: oak staff, thorn club (from level 6), ember staff (from level 9) |

Swings, rolls and blocks use stamina (yellow). Spells use magic (blue), which you refill by landing hits and collecting gems.

## Change it

Needs Node 18 or newer.

```bash
npm install
```

```bash
npm start
```

This rebuilds `index.html` and serves it at http://localhost:8080. `npm run build` only rebuilds.

| File | What to edit there |
| --- | --- |
| `src/hero/moves.js` | Walk, run and the five animations |
| `src/hero/body.js` | Bramble's shape, colours, fur, boots, gloves, face |
| `src/game/game.js` | Levels, hearts, hero damage, scoring |
| `src/game/monsters.js` | Monster looks, health, speed and behaviour |
| `src/game/fx.js` | Gems, hearts, sparks, gate |
| `src/world/layout.js` | Terrain, paths, landmarks and the boundary (`edge`) |
| `src/world/plants.js` | Trees, grass, ferns, flowers |
| `src/world/props.js` | Rocks, fence, logs, camp |
| `src/main.js` | Movement speeds, camera, quality levels |

## Credits

- [three.js](https://threejs.org) (MIT), including the water ripple texture
- [ez-tree](https://github.com/dgreenheck/ez-tree) by Daniel Greenheck (MIT): tree generator, bark, leaf and ground textures, rocks, flowers, forest ambience
- [Poly Haven](https://polyhaven.com/a/forest_leaves_03) (CC0): fallen-leaf ground texture
- Bramble, the monsters, the animations, terrain, grass and props were made for this project

# Ghost Company

A second game in the same repository, in the spirit of episodic, choice-driven adventure games. Captain Eli Rusk survives an ambush on the Iran–Afghanistan border in 2012 and finds his own signature on the pay sheets of twenty-five soldiers who never existed. Most conversations run against a timer, saying nothing is an answer, and people bring up later what you did earlier. There are four endings. The towns, units and people are invented. It contains violence and adult themes.

Run `npm install` once, then `npm run ghost`, and open http://localhost:8081. The game is the `ghost/` folder: any web host can serve it as it is, but browsers will not load it by double-clicking the page. It needs a computer or phone with hardware graphics (WebGL 2). Progress saves in the browser.

| Input | Action |
| --- | --- |
| W A S D, Shift, C, Space | Move, sprint, crouch, jump |
| Mouse, right button, left button, R | Look, aim, fire, reload |
| E, 1 to 5 | Talk or search, choose what to say |
| F | Choke out an unaware guard from behind |
| J, Esc | Clues, pause and settings |

In a fight, time slows and a prompt appears: press the letter shown before its ring closes, hammer E, or move the mark onto a target and click. On a touch screen, tap the prompts.

`npm run ghost` rebuilds and serves it; `npm run ghost:build` only rebuilds.

```
ghost/
  index.html, style.css   the page and its look
  story/                  the script, one file per episode
  src/                    the game's code
  assets/models/          people, vehicles, items, movement
  assets/textures/        people, world, items, sky
  assets/sounds/          shots, steps, wind, music: made by tools/assets/sounds.py
  assets/voices/          who sounds like what (cast.json) and every spoken line
  assets/fonts/
  game/                   built from src/ and story/: do not edit
```

| File | What to edit there |
| --- | --- |
| `ghost/story/episode-1.ink`, `episode-2.ink` | Every line, choice and consequence |
| `ghost/src/main.js`, `ep2.js` | Mission flow, what the script can trigger, saving, menus |
| `ghost/src/fights.js` | The prompt fights, beat by beat, and what is said in them |
| `ghost/src/fight.js` | How a fight plays: blows, holds, reactions, cameras |
| `ghost/src/cards.js` | The texts that fill the screen: opening, deaths, endings |
| `ghost/src/people/clearance.js` | Keeps a gun outside the body of whoever holds it |
| `ghost/src/people/feet.js` | Pins planted feet to the ground; small steps when turning on the spot |
| `ghost/src/people/face.js` | Expressions (`MOODS`), lip movement, blinking and eye direction. In the script, `# mood: sad` sets the speaker's face and `# react: hurt` the listener's |
| `ghost/src/people/cast.js` | Skin, eyes, hair and cloth |
| `ghost/src/film.js`, `stage.js` | Contact shade, soft background in close-ups, light and colour |
| `ghost/src/ai.js`, `player.js` | Enemies, the player |
| `ghost/src/audio.js` | Sound: `FILES` sets how loud each one is and how far it carries |
| `ghost/src/world/` | Terrain, town, depot, border, kilns, burial ground, materials, sky |
| `ghost/src/world/items.js` | The scanned items: `item('jerrycan', x, z, turn)` puts one down |
| `tools/blender/`, `tools/people/`, `tools/assets/` | Blender and Python scripts that make the vehicles, characters, items and surfaces |

### Voices

Every line has a voice, the narrator's and the fights' included, made with [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M), an open speech model. `ghost/assets/voices/cast.json` says how each character sounds: a mix of voices, a pitch and a speed. After changing the script or a voice:

```
node tools/assets/phonemes.mjs MISAKI-JS > lines.json
python tools/assets/voices.py lines.json KOKORO.onnx VOICES ghost/assets/voices NADIA,RAHIM
```

`tools/assets/voices.py` says where the model comes from. A speech recogniser listens to every line and has it spoken again if the words are not clear. A line without a voice is shown as text.

[Voice Studio](https://github.com/debpalash/VoiceStudio) can record the lines instead: with the app open on your own computer, `npm run voices -- --try` does one line per character and `npm run voices` does them all. The game then uses those.

Credits: [three.js](https://threejs.org) and [inkjs](https://github.com/y-lohse/inkjs) (MIT); bodies, skin, eyebrows and hair from [MakeHuman](http://www.makehumancommunity.org) (CC0); lettering in Anton and Barlow Condensed (SIL Open Font License); skies, surfaces, plants, rocks and street items from [Poly Haven](https://polyhaven.com) (CC0); voices made with Kokoro-82M (Apache 2.0) and pronunciation from [misaki-js](https://www.npmjs.com/package/misaki-js) (Apache 2.0); sound effects built from [SFX Kit by Wyzowl](https://github.com/wyzowl/sfx-kit) (CC0); music, dogs, birds and door creak played with the Fluid R3 soundfont by Frank Wen (MIT); movement recordings from Adobe [Mixamo](https://www.mixamo.com), converted for use in this game (the original files are not included and may not be redistributed on their own); karate moves from the [CMU motion capture database](http://mocap.cs.cmu.edu), created with funding from NSF EIA-0196217; vehicles, buildings, clothing, sound and story made for this project.
