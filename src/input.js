const MAP = { KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r', ShiftLeft: 'run', ShiftRight: 'run', KeyQ: 'cl', KeyE: 'cr' };

export function makeInput(canvas, on) {
  const tap = { x: 0, y: 0, t: 0 }, down = new Set(), st = { x: 0, y: 0, run: false, stick: null, yaw: 0, pitch: 0, zoom: 1, lastLook: -9 };
  addEventListener('keydown', (e) => {
    if (e.code === 'Space' && e.target.closest?.('#panel,#intro')) return; // let focused buttons work
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (MAP[e.code]) { down.add(MAP[e.code]); if (e.code.startsWith('Arrow')) e.preventDefault(); return; }
    if (e.repeat) { if (e.code === 'Space') e.preventDefault(); return; }
    const d = /^(?:Digit|Numpad)([0-5])$/.exec(e.code);
    if (d) on.move(+d[1] - 1);
    else if (e.code === 'Space') { e.preventDefault(); on.jump(); }
    else if (e.code === 'KeyJ' || e.code === 'KeyF') on.attack();
    else if (e.code === 'KeyK') on.block(true);
    else if (e.code === 'KeyC' || e.code === 'KeyL') on.roll();
    else if (e.code === 'KeyR') on.cast(0);
    else if (e.code === 'KeyT') on.cast(1);
    else if (e.code === 'KeyG') on.cast(2);
    else if (e.code === 'KeyX') on.swap();
    else if (e.code === 'Escape' || e.code === 'KeyP') on.pause();
    else if (e.code === 'KeyM') on.sound();
    else if (e.code === 'KeyH') on.help();
  });
  addEventListener('keyup', (e) => { if (e.code === 'KeyK') on.block(false); });
  addEventListener('mouseup', (e) => { if (e.button === 2) on.block(false); });
  addEventListener('keyup', (e) => MAP[e.code] && down.delete(MAP[e.code]));
  addEventListener('blur', () => { down.clear(); on.block(false); });

  // Drag to look; two fingers or wheel to zoom.
  const ptr = new Map(); let pinch = 0;
  canvas.addEventListener('pointerdown', (e) => { if (e.button === 2) { on.block(true); return; } Object.assign(tap, { x: e.clientX, y: e.clientY, t: performance.now() }); ptr.set(e.pointerId, [e.clientX, e.clientY]); try { canvas.setPointerCapture(e.pointerId); } catch { /* synthetic */ } canvas.classList.add('drag'); });
  canvas.addEventListener('pointermove', (e) => {
    const p = ptr.get(e.pointerId); if (!p) return;
    if (ptr.size === 1) { const k = e.pointerType === 'touch' ? 0.0065 : 0.0048; st.yaw -= (e.clientX - p[0]) * k; st.pitch += (e.clientY - p[1]) * k; st.lastLook = performance.now() / 1000; }
    p[0] = e.clientX; p[1] = e.clientY;
    if (ptr.size === 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) st.zoom *= pinch / d; pinch = d; }
  });
  const up = (e) => { ptr.delete(e.pointerId); pinch = 0; if (!ptr.size) canvas.classList.remove('drag'); };
  canvas.addEventListener('pointerup', (e) => { if (e.button === 0 && e.pointerType !== 'touch' && performance.now() - tap.t < 230 && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 6) on.attack(); up(e); }); // a click attacks, a drag looks
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); st.zoom *= Math.exp(Math.sign(e.deltaY) * Math.min(0.25, Math.abs(e.deltaY) * 0.0012)); }, { passive: false });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  // Touch stick
  const pad = document.getElementById('stick'), nub = pad.firstElementChild;
  const mv = (e) => {
    const r = pad.getBoundingClientRect(), R = r.width / 2; let x = (e.clientX - r.left - R) / R, y = (e.clientY - r.top - R) / R;
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
    st.stick = [x, -y, l]; nub.style.transform = `translate(${x * R * 0.6}px,${y * R * 0.6}px)`;
  };
  pad.addEventListener('pointerdown', (e) => { pad.setPointerCapture(e.pointerId); mv(e); });
  pad.addEventListener('pointermove', (e) => st.stick && mv(e));
  const off = () => { st.stick = null; nub.style.transform = ''; };
  pad.addEventListener('pointerup', off); pad.addEventListener('pointercancel', off);

  st.read = (dt) => {
    const h = (k) => (down.has(k) ? 1 : 0);
    st.yaw += (h('cl') - h('cr')) * dt * 2;
    if (h('cl') || h('cr')) st.lastLook = performance.now() / 1000;
    if (st.stick) { [st.x, st.y] = st.stick; st.run = st.stick[2] > 1.15; st.mag = Math.min(1, st.stick[2]); } else {
      st.x = h('r') - h('l'); st.y = h('f') - h('b'); st.mag = st.x || st.y ? 1 : 0; const l = Math.hypot(st.x, st.y) || 1; st.x /= l; st.y /= l; st.run = !!h('run');
    }
    return st;
  };
  return st;
}
