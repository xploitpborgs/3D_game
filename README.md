# Bramblewood

A small open-world forest you explore as Bramble, a spiky blue forest runner. It runs in any modern desktop or phone browser.

## Play

Double-click `index.html`. Everything (3D engine, textures, models, sound) is inside that one file, so it needs no install, server or internet connection.

| Input | Action |
| --- | --- |
| W A S D or arrow keys | Move |
| Shift | Sprint |
| Space | Jump |
| 1 Wiggle, 2 Dance, 3 Wave, 4 Hero pose, 5 Backflip | Play an animation; press the same key again (or 0) to stop |
| Drag the mouse, or Q / E | Look around |
| Scroll | Zoom |
| M / H | Sound / controls list |

On a touch screen, use the stick, the Jump button and the animation buttons; drag to look and pinch to zoom.

An animation keeps looping until you stop it. Walk off mid-dance and Bramble runs normally, then picks the dance up again when you stop.

If it runs slowly, click **Graphics** at the top right to step the quality down. The game also lowers it by itself when the frame rate drops.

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
| `src/world/layout.js` | Terrain, paths, landmarks and the boundary (`edge`) |
| `src/world/plants.js` | Trees, grass, ferns, flowers |
| `src/world/props.js` | Rocks, fence, logs, camp |
| `src/main.js` | Movement speeds, camera, quality levels |

## Credits

- [three.js](https://threejs.org) (MIT), including the water ripple texture
- [ez-tree](https://github.com/dgreenheck/ez-tree) by Daniel Greenheck (MIT): tree generator, bark, leaf and ground textures, rocks, flowers, forest ambience
- [Poly Haven](https://polyhaven.com/a/forest_leaves_03) (CC0): fallen-leaf ground texture
- Bramble, the animations, terrain, grass and props were made for this project

# Ghost Company

A playable graphic novel in the same repository, in the spirit of episodic, choice-driven adventure games. Captain Eli Rusk survives an ambush on the Iran–Afghanistan border in 2012 and finds his own signature on the pay sheets of twenty-five soldiers who never existed. Most conversations run against a timer, saying nothing is an answer, and people bring up later what you did earlier. There are four endings. The towns, units and people are invented. It contains violence and adult themes.

Double-click `ghost-company.html` to play. It needs a computer or phone with hardware graphics (WebGL 2). Progress saves in the browser.

| Input | Action |
| --- | --- |
| W A S D, Shift, C, Space | Move, sprint, crouch, jump |
| Mouse, right button, left button, R | Look, aim, fire, reload |
| E, 1 to 5 | Talk or search, choose what to say |
| F | Choke out an unaware guard from behind |
| J, Esc | Clues, pause and settings |

In a fight, time slows and a prompt appears: press the letter shown before its ring closes, hammer E, or move the mark onto a target and click. On a touch screen, tap the prompts.

`npm run ghost` rebuilds it and serves it at http://localhost:8081; `npm run ghost:build` only rebuilds.

| File | What to edit there |
| --- | --- |
| `ghost/src/story.ink` | Every line, choice and consequence |
| `ghost/src/main.js` | Mission flow, what the script can trigger, saving, menus |
| `ghost/src/fight.js` | The prompt fights, beat by beat (`FIGHTS`) |
| `ghost/src/people/face.js` | Expressions (`MOODS`), lip movement, blinking and eye direction. In `story.ink`, `# mood: sad` sets the speaker's face and `# react: hurt` the listener's |
| `ghost/src/comic.js` | The comic look: brush, stepped light, shadows, outlines |
| `ghost/src/ai.js`, `player.js` | Enemies, the player |
| `ghost/src/world/` | Terrain, town, depot, border, materials, sky |
| `ghost/src/people/` | Characters, movement, rifles |
| `tools/blender/vehicles.py`, `tools/people/` | Blender scripts for the vehicles and characters, and the motion converter |

Credits: [three.js](https://threejs.org) and [inkjs](https://github.com/y-lohse/inkjs) (MIT); bodies, skin and hair from [MakeHuman](http://www.makehumancommunity.org) (CC0); lettering in Anton and Barlow Condensed (SIL Open Font License); ground textures from [Poly Haven](https://polyhaven.com) (CC0); movement recordings from Adobe [Mixamo](https://www.mixamo.com), converted for use in this game (the original files are not included and may not be redistributed on their own); vehicles, buildings, clothing, sound and story made for this project.
