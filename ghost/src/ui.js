// Everything drawn on top of the picture.
const $ = (id) => document.getElementById(id);
export const esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
export function makeUi() {
  const el = { hud: $('hud'), goal: $('goal'), notes: $('notes'), cross: $('cross'), eyes: $('eyes'), ammo: $('ammo'), mag: $('mag'), res: $('res'), prompt: $('prompt'), hint: $('hint'), clock: $('clock'), hot: $('hot'), qte: $('qte'), epi: $('epi'), talk: $('talk'), who: $('who'), line: $('line'), timer: $('timer'), picks: $('picks'), bars: $('bars'), card: $('card'), menu: $('menu'), panel: $('panel'), nav: $('nav'), load: $('load') };
  let goalT = 0, hintT = 0, hitT = 0, last = {}; const once = (k, v, f) => { if (last[k] !== v) { last[k] = v; f(v); } };
  const ui = {
    el,
    note(text, clue = false) { const d = document.createElement('div'); d.className = clue ? 'note clue' : 'note'; d.textContent = text; el.notes.append(d); while (el.notes.children.length > 4) el.notes.firstChild.remove(); setTimeout(() => d.classList.add('out'), clue ? 7500 : 5000); setTimeout(() => d.remove(), clue ? 8400 : 5900); },
    goals(list) { once('goals', JSON.stringify(list), () => { el.goal.innerHTML = '<ul>' + list.map(([t, d]) => `<li class="${d ? 'done' : ''}">${esc(t)}</li>`).join('') + '</ul>'; el.goal.classList.add('on'); goalT = 9; }); },
    showGoals() { el.goal.classList.add('on'); goalT = 6; },
    hint(html, t = 6) { el.hint.innerHTML = html; el.hint.classList.add('on'); hintT = t; },
    prompt(html, p) { once('prompt', html ? html + (p === undefined ? '' : Math.round(p * 50)) : '', (v) => { el.prompt.classList.toggle('on', !!v); if (v) { el.prompt.innerHTML = html + (p === undefined ? '' : '<u></u>'); el.prompt.style.setProperty('--p', (p ?? 0) * 100 + '%'); } }); },
    ammo(m, r, on) { once('ammo', m + '/' + r + on, () => { el.mag.textContent = m; el.res.textContent = r; el.ammo.classList.toggle('low', m < 8); el.ammo.style.opacity = on ? 1 : 0; }); },
    cross(on, gap) { el.cross.classList.toggle('on', on); el.cross.style.setProperty('--g', gap + 'px'); },
    hit(kill) { el.cross.classList.remove('hit', 'kill'); void el.cross.offsetWidth; el.cross.classList.add(kill ? 'kill' : 'hit'); hitT = kill ? 0.35 : 0.14; },
    /** Dots and labels pinned to things in the world. list: [x, y (0..1), label, key or '', near, far] */
    hot(list) { while (el.hot.children.length < list.length) { const d = document.createElement('div'); d.innerHTML = '<i></i><b></b><span></span>'; el.hot.append(d); } [...el.hot.children].forEach((d, i) => { const q = list[i]; d.hidden = !q; if (!q) return; const [x, y, t, k, near, far] = q; d.className = far ? 'far' : near ? 'near' : ''; d.style.transform = `translate(${x * innerWidth | 0}px,${y * innerHeight | 0}px)`; d.classList.toggle('left', x > (far ? 0.88 : 0.72)); d.classList.toggle('right', far && x < 0.12); const s = near || far ? t : '', b = d.children[1], c = d.children[2]; if (c.textContent !== s) c.textContent = s; if (b.textContent !== k) b.textContent = k; }); },
    /** A fight prompt: a key to press, or targets to aim at. */
    qte(o) {
      el.qte.hidden = !o; if (!o) { el.qte.dataset.k = ''; return; } const Q = el.qte, m = o.aim ? 'aim' : o.mash ? 'mash' : 'dir'; if (Q.dataset.k !== m + (o.d ?? '')) { Q.dataset.k = m + (o.d ?? ''); Q.className = m + ' ' + (o.d ?? ''); Q.innerHTML = o.aim ? `<p>${esc(o.k)}</p><u></u>${o.spots.map(([n]) => `<button data-n="${n}"><i></i><span>${n}</span></button>`).join('')}` : `<button><i></i><b>${esc(o.k)}</b></button><p>${esc(o.label)}</p>`; for (const b of Q.querySelectorAll('button')) b.onpointerdown = (e) => { e.preventDefault(); e.stopPropagation(); globalThis.__ghost.duel?.tap(b.dataset.n); }; }
      Q.style.setProperty('--f', o.fill * 100 + '%'); if (o.aim) { Q.querySelector('u').style.transform = `translate(${o.aim[0] * innerWidth}px,${o.aim[1] * innerHeight}px)`; for (const [n, x, y] of o.spots) { const b = Q.querySelector(`[data-n="${n}"]`); if (!b) continue; b.style.transform = `translate(${x * innerWidth}px,${y * innerHeight}px)`; b.classList.toggle('on', o.on === n); } }
    },
    /** Big lettering over the picture. */
    episode(a, b) { el.epi.innerHTML = `<h2>${esc(a)}</h2><p>${esc(b)}</p>`; el.epi.classList.add('on'); clearTimeout(ui.epiT); ui.epiT = setTimeout(() => el.epi.classList.remove('on'), 5200); },
    eyes(list) { el.eyes.innerHTML = list.map(([a, f, hot]) => `<div style="transform:rotate(${a}rad)"><i style="--f:${f * 100 | 0}%;--c:${hot ? '#e0532b' : '#f3d08a'}"></i></div>`).join(''); },
    clock(k) { el.clock.classList.toggle('on', k !== null); if (k !== null) el.clock.firstElementChild.style.transform = `scaleX(${Math.max(0, k)})`; },
    card(text, on = true) { if (text !== null) el.card.firstElementChild.textContent = text; el.card.classList.toggle('on', on); },
    bars(on) { el.bars.classList.toggle('on', on); document.body.classList.toggle('talking', on); },
    line(who, text) { el.talk.hidden = false; el.who.textContent = who ?? ''; el.line.textContent = text; el.line.classList.toggle('nar', !who); },
    timer(k) { el.timer.classList.toggle('on', k !== null); if (k !== null) el.timer.firstElementChild.style.transform = `scaleX(${k})`; el.timer.classList.toggle('low', k !== null && k < 0.3); },
    picks(list, cb) { el.picks.innerHTML = ''; list.forEach((t, i) => { const b = document.createElement('button'); b.innerHTML = `<kbd>${i + 1}</kbd><span>${esc(t)}</span>`; if (t === '…') b.className = 'mute'; b.onclick = () => { b.blur(); cb(i); }; el.picks.append(b); }); },
    talkOff() { el.talk.hidden = true; el.picks.innerHTML = ''; ui.timer(null); },
    menu(items, { panel = null, veil = false, off = false, fine = '' } = {}) { el.menu.classList.toggle('off', off); if (off) { el.panel.hidden = true; document.activeElement?.blur?.(); el.nav.innerHTML = ''; return; } el.menu.classList.toggle('veil', veil); el.menu.classList.toggle('sub', !!panel); el.nav.innerHTML = ''; for (const [t, f, dis] of items) { const b = document.createElement('button'); b.textContent = t; b.disabled = !!dis; b.onclick = f; el.nav.append(b); } el.panel.hidden = !panel; if (typeof panel === 'string') el.panel.innerHTML = panel; else if (panel) el.panel.replaceChildren(panel); el.load.textContent = fine; },
    tick(dt) { if (goalT > 0 && (goalT -= dt) <= 0) el.goal.classList.remove('on'); if (hintT > 0 && (hintT -= dt) <= 0) el.hint.classList.remove('on'); if (hitT > 0 && (hitT -= dt) <= 0) el.cross.classList.remove('hit', 'kill'); },
    reset() { last = {}; el.notes.innerHTML = ''; el.hint.classList.remove('on'); ui.talkOff(); ui.bars(false); ui.clock(null); ui.qte(null); ui.hot([]); el.epi.classList.remove('on'); ui.prompt(''); ui.eyes([]); },
  };
  return ui;
}
