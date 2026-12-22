// Keyboard, mouse, gamepad-free and touch input, all reduced to one object.
const MAP = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', ShiftLeft: 'run', ShiftRight: 'run', KeyC: 'crouch', ControlLeft: 'crouch', Space: 'jump', KeyR: 'reload', KeyF: 'melee', KeyE: 'use', Enter: 'use', KeyQ: 'aim', KeyJ: 'journal', Tab: 'journal' };
export function makeInput(canvas, on) {
  const I = { held: {}, hit: {}, mx: 0, my: 0, x: 0, z: 0, touch: matchMedia('(pointer:coarse)').matches, locked: false, sens: 1, canLock: () => false };
  const press = (k) => { if (!I.held[k]) I.hit[k] = true; I.held[k] = true; }, lift = (k) => { I.held[k] = false; };
  addEventListener('keydown', (e) => { if (e.target.closest?.('input,select')) return; if (/^(Digit|Numpad)[1-9]$/.test(e.code)) on.pick?.(+e.code.at(-1) - 1); if (e.code === 'Escape' || e.code === 'KeyP') on.pause?.(); const k = MAP[e.code]; if (k && !(e.target.closest?.('button') && k === 'use')) { if (I.canLock()) e.preventDefault(); if (!e.repeat) press(k); } });
  addEventListener('keyup', (e) => { const k = MAP[e.code]; if (k) lift(k); }); addEventListener('blur', () => { I.held = {}; });
  canvas.addEventListener('mousedown', (e) => { if (I.touch) return; if (!I.locked && I.canLock()) { try { canvas.requestPointerLock()?.catch?.(() => {}); } catch { /* not allowed here */ } } press(e.button === 2 ? 'aim' : 'fire'); });
  addEventListener('mouseup', (e) => lift(e.button === 2 ? 'aim' : 'fire')); addEventListener('contextmenu', (e) => e.preventDefault());
  let skip = 0; document.addEventListener('pointerlockchange', () => { const was = I.locked; I.locked = document.pointerLockElement === canvas; skip = 2; if (was && !I.locked) { if (I.freed) I.freed = false; else on.unlock?.(); } }); I.free = () => { if (document.pointerLockElement) { I.freed = true; document.exitPointerLock?.(); } };
  addEventListener('mousemove', (e) => { if (skip-- > 0 || Math.abs(e.movementX) > 400) return; if (I.locked || (e.buttons && e.target === canvas)) { I.mx += e.movementX * I.sens; I.my += e.movementY * I.sens; } });
  // touch
  const T = document.getElementById('touch'), stick = document.getElementById('stick'), nub = stick.firstElementChild; let sid = null, lid = null, lx = 0, ly = 0;
  addEventListener('touchstart', () => { if (!I.touch || T.hidden) { I.touch = true; document.body.classList.add('touch'); T.hidden = false; } }, { passive: true });
  const mv = (t) => { const r = stick.getBoundingClientRect(); let x = (t.clientX - r.left - r.width / 2) / 50, y = (t.clientY - r.top - r.height / 2) / 50; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } I.x = x; I.z = -y; I.held.run = l > 1.25; nub.style.transform = `translate(${x * 38}px,${y * 38}px)`; };
  stick.addEventListener('touchstart', (e) => { const t = e.changedTouches[0]; sid = t.identifier; mv(t); }, { passive: true });
  canvas.addEventListener('touchstart', (e) => { const t = e.changedTouches[0]; lid = t.identifier; lx = t.clientX; ly = t.clientY; }, { passive: true });
  addEventListener('touchmove', (e) => { for (const t of e.changedTouches) { if (t.identifier === sid) mv(t); else if (t.identifier === lid) { I.mx += (t.clientX - lx) * 2.4 * I.sens; I.my += (t.clientY - ly) * 2.4 * I.sens; lx = t.clientX; ly = t.clientY; } } }, { passive: true });
  const end = (e) => { for (const t of e.changedTouches) { if (t.identifier === sid) { sid = null; I.x = I.z = 0; I.held.run = false; nub.style.transform = ''; } if (t.identifier === lid) lid = null; } }; addEventListener('touchend', end); addEventListener('touchcancel', end);
  for (const b of T.querySelectorAll('button')) { const k = b.dataset.k; b.addEventListener('touchstart', (e) => { e.preventDefault(); if (k === 'pause') on.pause?.(); else if (k === 'aim' && !on.duel?.()) { I.held.aim = !I.held.aim; b.style.background = I.held.aim ? '#d9b47a99' : ''; } else press(k); }); b.addEventListener('touchend', (e) => { e.preventDefault(); if (k !== 'aim' || on.duel?.()) lift(k); }); }
  I.move = () => { let x = I.x, z = I.z; if (I.held.right) x += 1; if (I.held.left) x -= 1; if (I.held.up) z += 1; if (I.held.down) z -= 1; const l = Math.hypot(x, z); return l > 1 ? [x / l, z / l] : [x, z]; };
  I.take = (k) => { const v = I.hit[k]; I.hit[k] = false; return !!v; }; I.endFrame = () => { I.hit = {}; I.mx = I.my = 0; }; I.release = () => { I.held = {}; I.hit = {}; };
  return I;
}
