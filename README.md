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
