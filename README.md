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
