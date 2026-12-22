// Everything drawn on top of the picture.
const $ = (id) => document.getElementById(id);
export const esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
const DIR = [['N', 0, -1], ['E', 1, 0], ['S', 0, 1], ['W', -1, 0]];
export function makeUi() {
  const el = { hud: $('hud'), marks: $('marks'), goal: $('goal'), notes: $('notes'), cross: $('cross'), eyes: $('eyes'), ammo: $('ammo'), mag: $('mag'), res: $('res'), prompt: $('prompt'), hint: $('hint'), clock: $('clock'), duel: $('duel'), cue: $('cue'), talk: $('talk'), who: $('who'), line: $('line'), timer: $('timer'), picks: $('picks'), bars: $('bars'), card: $('card'), menu: $('menu'), panel: $('panel'), nav: $('nav'), load: $('load') };
  let hintT = 0, hitT = 0, last = {}; const once = (k, v, f) => { if (last[k] !== v) { last[k] = v; f(v); } };
  const ui = {
    el,
    note(text, clue = false) { const d = document.createElement('div'); d.className = clue ? 'note clue' : 'note'; d.textContent = text; el.notes.append(d); while (el.notes.children.length > 4) el.notes.firstChild.remove(); setTimeout(() => d.classList.add('out'), clue ? 7500 : 5000); setTimeout(() => d.remove(), clue ? 8400 : 5900); },
    goals(list) { once('goals', JSON.stringify(list), () => { el.goal.innerHTML = '<ul>' + list.map(([t, d]) => `<li class="${d ? 'done' : ''}">${esc(t)}</li>`).join('') + '</ul>'; }); },
    hint(html, t = 6) { el.hint.innerHTML = html; el.hint.classList.add('on'); hintT = t; },
    prompt(html, p) { once('prompt', html ? html + (p === undefined ? '' : Math.round(p * 50)) : '', (v) => { el.prompt.classList.toggle('on', !!v); if (v) { el.prompt.innerHTML = html + (p === undefined ? '' : '<u></u>'); el.prompt.style.setProperty('--p', (p ?? 0) * 100 + '%'); } }); },
    ammo(m, r, on) { once('ammo', m + '/' + r + on, () => { el.mag.textContent = m; el.res.textContent = r; el.ammo.classList.toggle('low', m < 8); el.ammo.style.opacity = on ? 1 : 0; }); },
    cross(on, gap) { el.cross.classList.toggle('on', on); el.cross.style.setProperty('--g', gap + 'px'); },
    hit(kill) { el.cross.classList.remove('hit', 'kill'); void el.cross.offsetWidth; el.cross.classList.add(kill ? 'kill' : 'hit'); hitT = kill ? 0.35 : 0.14; },
    compass(yaw, p, marks) { // yaw: camera yaw; forward = (sin, cos)
      const W = el.marks.parentElement.clientWidth || 400, at = (dx, dz) => { let a = yaw - Math.atan2(dx, dz); a = Math.atan2(Math.sin(a), Math.cos(a)); return Math.abs(a) > 1.25 ? null : W / 2 + a * W / 2.2; };
      let h = ''; for (const [n, x, z] of DIR) { const q = at(x, z); if (q !== null) h += `<span style="left:${q | 0}px">${n}</span>`; }
      const used = []; for (const m of marks) { const q = at(m.x - p.x, m.z - p.z); if (q === null) continue; const d = Math.hypot(m.x - p.x, m.z - p.z) | 0; const near = used.some((u) => Math.abs(u - q) < 90); used.push(q); h += `<span class="m" style="left:${q | 0}px">${`${esc(m.name)} ${d}m`}</span>`.replace('class="m"', near ? 'class="m low"' : 'class="m"'); } el.marks.innerHTML = h;
    },
    eyes(list) { el.eyes.innerHTML = list.map(([a, f, hot]) => `<div style="transform:rotate(${a}rad)"><i style="--f:${f * 100 | 0}%;--c:${hot ? '#e0532b' : '#f3d08a'}"></i></div>`).join(''); },
    clock(k) { el.clock.classList.toggle('on', k !== null); if (k !== null) el.clock.firstElementChild.style.transform = `scaleX(${Math.max(0, k)})`; },
    duel(me, him, cue) { el.duel.hidden = me === null; if (me === null) return; el.duel.querySelector('.me i').style.transform = `scaleX(${Math.max(0, me)})`; el.duel.querySelector('.him i').style.transform = `scaleX(${Math.max(0, him)})`; once('cue', cue, () => { el.cue.innerHTML = cue; }); },
    card(text, on = true) { if (text !== null) el.card.firstElementChild.textContent = text; el.card.classList.toggle('on', on); },
    bars(on) { el.bars.classList.toggle('on', on); document.body.classList.toggle('talking', on); },
    line(who, text) { el.talk.hidden = false; el.who.textContent = who ?? ''; el.line.textContent = text; el.line.classList.toggle('nar', !who); },
    timer(k) { el.timer.classList.toggle('on', k !== null); if (k !== null) el.timer.firstElementChild.style.width = k * 100 + '%'; },
    picks(list, cb) { el.picks.innerHTML = ''; list.forEach((t, i) => { const b = document.createElement('button'); b.innerHTML = `<kbd>${i + 1}</kbd><span>${esc(t)}</span>`; b.onclick = () => cb(i); el.picks.append(b); }); },
    talkOff() { el.talk.hidden = true; el.picks.innerHTML = ''; ui.timer(null); },
    menu(items, { panel = null, veil = false, off = false, fine = '' } = {}) { el.menu.classList.toggle('off', off); if (off) { el.panel.hidden = true; return; } el.menu.classList.toggle('veil', veil); el.menu.classList.toggle('sub', !!panel); el.nav.innerHTML = ''; for (const [t, f, dis] of items) { const b = document.createElement('button'); b.textContent = t; b.disabled = !!dis; b.onclick = f; el.nav.append(b); } el.panel.hidden = !panel; if (typeof panel === 'string') el.panel.innerHTML = panel; else if (panel) el.panel.replaceChildren(panel); el.load.textContent = fine; },
    tick(dt) { if (hintT > 0 && (hintT -= dt) <= 0) el.hint.classList.remove('on'); if (hitT > 0 && (hitT -= dt) <= 0) el.cross.classList.remove('hit', 'kill'); },
    reset() { last = {}; el.notes.innerHTML = ''; el.hint.classList.remove('on'); ui.talkOff(); ui.bars(false); ui.clock(null); ui.duel(null); ui.prompt(''); ui.eyes([]); },
  };
  return ui;
}
