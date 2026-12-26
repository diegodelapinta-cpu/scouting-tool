// Estado, guardado y vista de vídeo.
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const KEY = 'corte.v1', uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const mmss = t => { t = Math.max(0, t || 0); const h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, s = Math.floor(t % 60); return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s).padStart(2, '0'); };
const parseT = s => { const a = String(s).trim().replace(',', '.').split(':').map(Number); return a.length && !a.some(isNaN) ? a.reduce((x, y) => x * 60 + y, 0) : null; };

function freshState() {
  const g = DEMO.game(), pick = f => g.poss.filter(f).map(p => [g.id, p.id]);
  return { v: 1, games: [g], plays: PLAYBOOK.map((p, i) => ({ id: 'j' + i, ...structuredClone(p) })),
    lists: [{ id: 'l1', name: 'Tras tiempo muerto', items: pick(p => p.start === 'Tras tiempo muerto') }, { id: 'l2', name: 'Triples de Faro Norte', items: pick(p => p.team === 'a' && RESULTS[p.res].shot === 3) }] };
}
const validState = s => !!s && Array.isArray(s.games) && Array.isArray(s.lists) && Array.isArray(s.plays) && s.games.every(g => g && g.id && g.src && Array.isArray(g.poss)) && s.plays.every(p => p && p.pos && Array.isArray(p.steps)) && s.lists.every(l => Array.isArray(l.items));
let S, U = { gid: null, ctx: null, sel: null, tab: 'tag', filters: {}, end: 'loop', rate: 1, pid: null, lid: null, cat: '', q: '', checked: new Set(), tg: '', tt: '', ts: 'of' };
try { const raw = localStorage.getItem(KEY); S = raw ? JSON.parse(raw) : freshState(); if (!validState(S)) { localStorage.setItem(KEY + '.roto', raw); S = freshState(); } } catch { S = freshState(); }
try { Object.assign(U, JSON.parse(localStorage.getItem(KEY + '.ui') || '{}')); } catch {}
let saveT, saveOk = true;
function persist() { clearTimeout(saveT); saveT = null; try { localStorage.setItem(KEY, JSON.stringify(S)); saveOk = true; } catch { if (saveOk) toast('No se ha podido guardar en este navegador. Haz una copia de datos.'); saveOk = false; } }
const save = () => { clearTimeout(saveT); saveT = setTimeout(persist, 300); };
const saveUI = () => { try { localStorage.setItem(KEY + '.ui', JSON.stringify({ gid: U.gid, end: U.end, tab: U.tab })); } catch {} };
addEventListener('pagehide', () => saveT && persist());
// Otra pestaña ha guardado: se adopta lo suyo para no pisarlo.
addEventListener('storage', e => { if (e.key !== KEY || !e.newValue) return; try { const n = JSON.parse(e.newValue); if (validState(n)) { S = n; undoStack = []; route(); } } catch {} });
let undoStack = [];
function change(fn) { undoStack.push(JSON.stringify(S)); if (undoStack.length > 30) undoStack.shift(); const r = fn(); save(); return r; }
function undo() { const s = undoStack.pop(); if (!s) return toast('No hay nada que deshacer'); S = JSON.parse(s); save(); route(); toast('Deshecho'); }
let toastT; function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 3200); }

const G = id => S.games.find(g => g.id === id);
const P = ([g, p]) => G(g)?.poss.find(x => x.id === p);
const teamName = (g, t) => g[t];
const sorted = g => [...g.poss].sort((a, b) => a.t0 - b.t0);
function running(g) { const s = { a: 0, b: 0 }, m = {}; sorted(g).forEach((p, i) => { s[p.team] += pts(p); m[p.id] = { n: i + 1, a: s.a, b: s.b }; }); return m; }
const opts = (list, v, blank = '–') => `<option value="">${blank}</option>` + [...new Set([...list, ...(v && !list.includes(v) ? [v] : [])])].map(o => `<option${o === v ? ' selected' : ''}>${esc(o)}</option>`).join('');

/* ---------- Vídeo ---------- */
const V = { ad: null, gid: null, clip: null, files: {} };
function openVideo(g) {
  if (V.gid === g.id && V.ad && document.contains(V.box)) return;
  V.ad?.destroy(); V.ad = null; V.gid = g.id; V.box = $('#video'); V.box.replaceChildren(); msg('');
  if (g.src.type === 'demo') V.ad = demoPlayer(V.box, g.dur);
  else if (g.src.type === 'yt') V.ad = ytPlayer(V.box, g.src.id, msg);
  else if (V.files[g.id]) V.ad = filePlayer(V.box, V.files[g.id], msg);
  else msg(`Vuelve a elegir «${g.src.name || 'el vídeo'}» en tu equipo. El navegador no lo recuerda entre visitas.`, true);
  V.ad?.rate(U.rate);
}
function msg(text, pick) {
  const m = $('#vmsg'); if (!m) return; m.hidden = !text; m.replaceChildren(); if (!text) return;
  const p = document.createElement('p'); p.textContent = text; m.append(p);
  if (pick) { const b = document.createElement('button'); b.className = 'main'; b.textContent = 'Elegir vídeo'; b.onclick = () => pickFile(f => { V.files[V.gid] = URL.createObjectURL(f); const g = G(V.gid); V.gid = null; openVideo(g); if (cur()) V.ad.seek(cur().t0); }); m.append(b); }
}
function pickFile(cb) { const i = document.createElement('input'); i.type = 'file'; i.accept = 'video/*'; i.onchange = () => i.files[0] && cb(i.files[0]); i.click(); }
const cur = () => U.sel && P(U.sel);
const items = () => U.ctx ? U.ctx.items.filter(P) : (G(U.gid) ? sorted(G(U.gid)).map(p => [U.gid, p.id]) : []);

const FILTERS = [
  ['q', 'Cuarto', (p) => QNAMES[p.q]], ['team', 'Equipo', (p, g) => g[p.team]], ['start', 'Inicio', p => p.start], ['set', 'Sistema', p => p.set], ['type', 'Finalización', p => p.type],
  ['player', 'Jugador', p => p.player], ['def', 'Defensa', p => p.def], ['cov', 'Def. bloqueo', p => p.cov], ['res', 'Resultado', p => { const r = RESULTS[p.res]; return r && [r.name, ...(r.shot ? [r.made ? 'Todos los anotados' : 'Todos los fallados', r.shot === 3 ? 'Todos los triples' : 'Todos los de 2'] : [])]; }],
  ['star', 'Marcas', p => [p.star && 'Destacadas', p.or && 'Con rebote ofensivo', !p.res && 'Sin etiquetar', p.note && 'Con nota'].filter(Boolean)],
];
const fval = (f, it) => { const v = f[2](P(it), G(it[0])); return Array.isArray(v) ? v : v ? [v] : []; };
const visible = () => items().filter(it => FILTERS.every(f => !U.filters[f[0]] || fval(f, it).includes(U.filters[f[0]])));

function go(it, play = true) {
  const g = G(it[0]), p = P(it); if (!p) return;
  U.sel = it; U.gid = it[0]; saveUI(); openVideo(g); V.clip = p.t1 != null ? p.id : null; V.ad?.seek(p.t0); if (play) V.ad?.play();
  drawBar(); drawTable(); drawPanel(); drawTimeline(); clearInk();
}
function step(d) { const v = visible(); if (!v.length) return; const i = v.findIndex(x => U.sel && x[0] === U.sel[0] && x[1] === U.sel[1]); go(v[i < 0 ? 0 : Math.max(0, Math.min(v.length - 1, i + d))]); }
function toggle() { if (!V.ad) return; if (V.ad.playing()) V.ad.pause(); else { const p = cur(); if (V.clip && p && V.ad.time() >= p.t1 - .1) V.ad.seek(p.t0); V.ad.play(); clearInk(); } }
function free(t) { V.clip = null; V.ad?.seek(t); tick(); }
function tick() {
  if (!$('#video') || !V.ad) return;
  const t = V.ad.time(), p = cur(), on = V.ad.playing();
  if (V.clip && p && on && t >= p.t1) {
    if (U.end === 'loop') V.ad.seek(p.t0);
    else if (U.end === 'next') { const v = visible(), i = v.findIndex(x => x[1] === p.id && x[0] === U.sel[0]); if (i >= 0 && i < v.length - 1) go(v[i + 1]); else V.ad.pause(); }
    else if (U.end === 'stop') V.ad.pause(); else V.clip = null;
  }
  $('#play').textContent = on ? 'Pausa' : 'Reproducir';
  $('#clock').textContent = V.clip && p ? `${(Math.max(0, t - p.t0)).toFixed(1).replace('.', ',')} / ${(p.t1 - p.t0).toFixed(1).replace('.', ',')} s` : mmss(t) + ' / ' + mmss(V.ad.dur());
  const d = V.ad.dur() || 1; $('#head').style.left = Math.min(100, t / d * 100) + '%';
  const sc = $('#scrub'); if (document.activeElement !== sc || !sc.dataset.drag) sc.value = V.clip && p ? Math.min(1000, (t - p.t0) / (p.t1 - p.t0) * 1000) : t / d * 1000;
  sc.style.setProperty('--p', sc.value / 10 + '%');
  if (!V.durSet && V.ad.dur() > 1) { const g = G(V.gid); if (g && Math.abs((g.dur || 0) - V.ad.dur()) > 1) { g.dur = V.ad.dur(); save(); drawTimeline(); } }
}
setInterval(tick, 100);

/* ---------- Cortar ---------- */
function newPoss() {
  if (!V.ad) return; const g = G(V.gid), t = +V.ad.time().toFixed(1); U.ctx = null; U.filters = {};
  const before = sorted(g).filter(p => p.t0 < t).at(-1);
  if (before && t - before.t0 < 1) return toast('Ya hay una posesión que empieza aquí');
  change(() => {
    if (before && (before.t1 == null || before.t1 > t)) before.t1 = t;
    const r = before?.res, start = !before ? '' : r === 'PER' ? '' : /X$/.test(r) ? 'Rebote defensivo' : /M$/.test(r) ? 'Tras canasta' : '';
    const next = sorted(g).find(p => p.t0 > t), p = { id: uid(), t0: t, t1: null, q: before?.q || 1, team: before ? (r === 'FIN' ? before.team : before.team === 'a' ? 'b' : 'a') : 'a', start, type: '', set: '', def: before ? sorted(g).filter(x => x.team !== before.team && x.t0 < t).at(-1)?.def || '' : '', cov: '', player: '', res: '', ft: 0, or: false, star: false, note: '' };
    if (next) p.t1 = next.t0;
    g.poss.push(p); U.sel = [g.id, p.id];
  });
  V.clip = null; drawFilm(); 
}
function closePoss() { const p = cur(); if (!p || !V.ad) return toast('Elige antes una posesión'); const t = +V.ad.time().toFixed(1); if (V.gid !== U.sel[0] || t <= p.t0) return toast('El final tiene que ir después del inicio'); change(() => p.t1 = t); V.clip = null; drawFilm(); toast('Posesión cerrada en ' + mmss(t)); }
function setP(patch) { const p = cur(); if (!p) return toast('Elige antes una posesión'); change(() => Object.assign(p, patch)); drawTable(); drawPanel(); drawTimeline(); drawBar(); }
function setRes(k) { const p = cur(); if (!p) return toast('Elige antes una posesión'); const patch = { res: p.res === k ? '' : k }; if (patch.res !== 'TL' && !/M$/.test(patch.res)) patch.ft = 0; if (!RESULTS[patch.res]?.shot) { patch.x = undefined; patch.y = undefined; } else if (p.x != null && isThree(p.x, p.y) !== (RESULTS[patch.res].shot === 3)) { patch.x = undefined; patch.y = undefined; } setP(patch); }
function delPoss(its) { change(() => { for (const [g, id] of its) { const x = G(g); x.poss = x.poss.filter(p => p.id !== id); } S.lists.forEach(l => l.items = l.items.filter(P)); }); if (U.sel && !P(U.sel)) { U.sel = null; V.clip = null; } U.checked.clear(); drawFilm(); toast(its.length === 1 ? 'Posesión borrada. Ctrl+Z la recupera.' : its.length + ' posesiones borradas. Ctrl+Z las recupera.'); }

/* ---------- Pantalla de vídeo ---------- */
function filmView() {
  if (!G(U.gid)) U.gid = S.games[0]?.id || null;
  if (!U.gid) { $('#main').innerHTML = `<section class="empty"><h1>Añade tu primer partido</h1><p>Pega un enlace de YouTube o elige un vídeo de tu equipo.</p><button class="main" data-a="newgame">Nuevo partido</button></section>`; return; }
  $('#main').innerHTML = `<section class="film">
  <div class="bar" id="bar"></div>
  <div class="cols"><div class="left">
    <div class="stage" id="stage"><div class="ratio"><div id="video"></div><svg id="ink" hidden></svg></div><div id="vmsg" hidden></div></div>
    <div class="ctl"><input id="scrub" type="range" min="0" max="1000" value="0" aria-label="Posición en el vídeo">
      <button data-a="prev" title="Posesión anterior (↑)">Anterior</button><button data-a="toggle" id="play" class="main" title="Espacio">Reproducir</button><button data-a="next" title="Posesión siguiente (↓)">Siguiente</button>
      <span id="clock" class="num"></span>
      <span class="seg" role="group" aria-label="Velocidad">${[.25, .5, 1, 1.5, 2].map(r => `<button data-rate="${r}" aria-pressed="${U.rate === r}">${String(r).replace('.', ',')}x</button>`).join('')}</span>
      <select id="endmode" aria-label="Al acabar la posesión">${[['loop', 'Repetir posesión'], ['next', 'Pasar a la siguiente'], ['stop', 'Parar al final'], ['free', 'Seguir el partido']].map(([v, n]) => `<option value="${v}"${U.end === v ? ' selected' : ''}>${n}</option>`).join('')}</select></div>
    <div class="cut"><button class="cutb" data-a="new">Nueva posesión aquí <kbd>N</kbd></button><button data-a="close">Cerrar posesión <kbd>M</kbd></button><button data-a="back" title="Flecha izquierda">−3 s</button><button data-a="fwd" title="Flecha derecha">+3 s</button><button data-a="ink" id="inkbtn" aria-pressed="false" title="Dibujar sobre el vídeo (D)">Dibujar</button><button data-a="full" title="Pantalla completa (F)">Ampliar</button><button data-a="undo">Deshacer</button><button data-a="keys">Atajos</button></div>
    <div class="tlwrap"><div class="tlab"><span id="tla"></span><span id="tlb"></span></div><div id="tl"><div id="segs"></div><i id="head"></i></div></div>
  </div><aside class="side"><div class="tabs" role="tablist">${[['tag', 'Etiquetas'], ['score', 'Marcador'], ['players', 'Jugadores']].map(([k, n]) => `<button role="tab" data-tab="${k}">${n}</button>`).join('')}</div><div id="panel"></div></aside></div>
  <div class="rows" id="rows"></div></section>`;
  V.gid = null; const first = U.sel && P(U.sel) && (U.ctx || U.sel[0] === U.gid) ? U.sel : items()[0];
  if (U.ctx && first) U.gid = first[0];
  U.sel = first || null; openVideo(G(U.gid)); if (first) { V.clip = P(first).t1 != null ? P(first).id : null; V.ad?.seek(P(first).t0); }
  drawFilm(); wireInk();
  const sc = $('#scrub'); sc.onpointerdown = () => sc.dataset.drag = 1; sc.onpointerup = () => { delete sc.dataset.drag; sc.blur(); };
  sc.oninput = () => { const p = cur(), f = sc.value / 1000; if (V.clip && p) V.ad?.seek(p.t0 + f * (p.t1 - p.t0) - .02); else V.ad?.seek(f * V.ad.dur()); };
  $('#tl').onclick = e => { const s = e.target.closest('[data-p]'); if (s) return go([U.gid, s.dataset.p]); const r = $('#tl').getBoundingClientRect(); free((e.clientX - r.left) / r.width * (V.ad?.dur() || G(U.gid).dur || 0)); };
  $('#endmode').onchange = e => { U.end = e.target.value; saveUI(); e.target.blur(); };
}
function drawFilm() { drawBar(); drawTable(); drawPanel(); drawTimeline(); tick(); }
function drawBar() {
  const g = G(U.gid), s = { a: 0, b: 0 }; g.poss.forEach(p => s[p.team] += pts(p));
  $('#bar').innerHTML = `<select id="gsel" aria-label="Partido">${S.games.map(x => `<option value="${esc(x.id)}"${x.id === g.id ? ' selected' : ''}>${esc(x.a)} – ${esc(x.b)}${x.comp ? ', ' + esc(x.comp) : ''}${x.date ? ', ' + esc(x.date.split('-').reverse().join('/')) : ''}</option>`).join('')}</select>
  <span class="score num"><i class="ta"></i>${s.a}<span> – </span>${s.b}<i class="tb"></i></span><span class="grow"></span><button data-a="editgame">Editar</button><button class="main" data-a="newgame">Nuevo partido</button>`;
  $('#gsel').onchange = e => { U.gid = e.target.value; U.ctx = null; U.sel = null; U.filters = {}; U.checked.clear(); saveUI(); filmView(); };
}
function drawTimeline() {
  const g = G(U.gid), d = V.ad?.dur() || g.dur || Math.max(1, ...g.poss.map(p => p.t1 || p.t0)) || 1;
  $('#tla').textContent = g.a; $('#tlb').textContent = g.b;
  $('#segs').innerHTML = g.poss.map(p => `<b class="t${p.team}${U.sel?.[1] === p.id ? ' on' : ''}" data-p="${esc(p.id)}" style="left:${p.t0 / d * 100}%;width:${Math.max(.15, ((p.t1 ?? p.t0 + 2) - p.t0) / d * 100)}%" title="${mmss(p.t0)} ${esc(p.type || '')} ${esc(RESULTS[p.res]?.name || '')}"></b>`).join('');
}
const resCell = p => { const r = RESULTS[p.res]; return r ? `<span class="r ${r.made || (p.res === 'TL' && p.ft) ? 'ok' : p.res === 'PER' ? 'to' : ''}">${r.short}${p.ft ? (r.made ? ` y ${p.ft} TL` : ` +${p.ft}`) : ''}</span>` : '<span class="mut">Sin etiquetar</span>'; };
function drawTable() {
  const all = items(), v = visible(), run = {}; const multi = new Set(all.map(i => i[0])).size > 1;
  const st = statsOf(v.map(P));
  const sels = FILTERS.map(f => { const c = {}; all.forEach(it => fval(f, it).forEach(x => c[x] = (c[x] || 0) + 1)); const ks = Object.keys(c); if (!ks.length && !U.filters[f[0]]) return ''; return `<select data-f="${f[0]}" aria-label="${f[1]}" class="${U.filters[f[0]] ? 'on' : ''}"><option value="">${f[1]}</option>${ks.sort((a, b) => f[0] === 'q' ? a.localeCompare(b) : c[b] - c[a]).map(k => `<option value="${esc(k)}"${U.filters[f[0]] === k ? ' selected' : ''}>${esc(k)} (${c[k]})</option>`).join('')}</select>`; }).join('');
  const nchk = v.filter(i => U.checked.has(i.join())).length;
  const keep = $('#rows .scroll')?.scrollTop || 0;
  $('#rows').innerHTML = `${U.ctx ? `<div class="ctx"><strong>${esc(U.ctx.title)}</strong><button data-a="leavectx">Ver el partido entero</button></div>` : ''}
  <div class="filters">${sels}${Object.values(U.filters).some(Boolean) ? '<button data-a="clearf">Quitar filtros</button>' : ''}</div>
  <div class="sum"><span><b class="num">${v.length}</b> ${v.length === 1 ? 'posesión' : 'posesiones'}</span><span><b class="num">${dec(st.ppp)}</b> puntos por posesión</span><span><b class="num">${pc(st.efg)}</b> eFG</span><span class="grow"></span>
    ${nchk ? `<button data-a="delchk">Borrar ${nchk}</button>` : ''}<button data-a="tolist"${v.length ? '' : ' disabled'}>${nchk ? `Guardar ${nchk} en una lista` : 'Guardar estas en una lista'}</button><button data-a="csv">CSV</button></div>
  ${v.length ? `<div class="scroll"><table><thead><tr><th><input type="checkbox" id="chkall" aria-label="Elegir todas"${nchk && nchk === v.length ? ' checked' : ''}></th><th>Nº</th>${multi ? '<th>Partido</th>' : ''}<th>Cuarto</th><th>Ataque</th><th>Resultado</th><th>Finalización</th><th>Jugador</th><th>Sistema</th><th>Inicio</th><th>Defensa</th><th>Def. bloqueo</th><th>Marcador</th><th>Dura</th></tr></thead><tbody>${v.map(it => {
    const p = P(it), g = G(it[0]), r = (run[g.id] ||= running(g))[p.id], id = it.join();
    return `<tr data-it="${esc(id)}" class="${U.sel?.join() === id ? 'on' : ''}"><td><input type="checkbox" data-chk="${esc(id)}" aria-label="Elegir la posesión ${r.n}"${U.checked.has(id) ? ' checked' : ''}></td><td class="num"><button class="lnk" data-go="${esc(id)}" aria-label="Ver la posesión ${r.n}">${r.n}</button>${p.star ? '<span class="st" title="Destacada">★</span>' : ''}</td>${multi ? `<td>${esc(g.a)} – ${esc(g.b)}</td>` : ''}<td>${QNAMES[p.q]}</td><td><i class="t${p.team}"></i>${esc(g[p.team])}</td><td>${resCell(p)}</td><td>${esc(p.type)}</td><td>${esc(p.player)}</td><td>${esc(p.set)}</td><td>${esc(p.start)}</td><td>${esc(p.def)}</td><td>${esc(p.cov)}</td><td class="num">${r.a}–${r.b}</td><td class="num">${p.t1 == null ? 'abierta' : Math.round(p.t1 - p.t0) + ' s'}</td></tr>`;
  }).join('')}</tbody></table></div>` : `<p class="none">${all.length ? 'Ninguna posesión cumple esos filtros.' : 'Aún no hay posesiones. Reproduce el vídeo y pulsa N cada vez que empiece una.'}</p>`}`;
  const sc = $('#rows .scroll'); if (sc) { sc.scrollTop = keep; const on = $('tr.on', sc); if (on) { const a = on.offsetTop, h = sc.clientHeight; if (a < sc.scrollTop + 36 || a + 40 > sc.scrollTop + h) sc.scrollTop = a - h / 2; } }
}

const pistaTiro = p => `<svg class="court shot" id="shotmap" viewBox="-.3 -.3 15.6 9.8" role="img" aria-label="Toca la pista para situar el tiro">${COURT_LINES}${p.x != null ? `<circle class="mk" cx="${+p.x}" cy="${+p.y}" r=".36"/>` : ''}</svg>`;
function drawPanel() {
  $$('.tabs button').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === U.tab));
  const el = $('#panel'), g = G(U.gid), p = cur();
  if (U.tab === 'score') return el.innerHTML = scorePanel(g);
  if (U.tab === 'players') return el.innerHTML = playersPanel(g);
  if (!p) return el.innerHTML = '<p class="none">Elige una posesión en la tabla o crea una con N mientras ves el vídeo.</p>';
  const r = running(g)[p.id], names = [...new Set(S.games.flatMap(x => ['a', 'b'].filter(t => x[t] === g[p.team]).flatMap(t => x.poss.filter(q => q.team === t).map(q => q.player))).filter(Boolean))].sort();
  const sel = k => `<label>${FIELDS[k].name}<select data-k="${k}">${opts(FIELDS[k].opts, p[k])}</select></label>`;
  el.innerHTML = `<div class="ph"><strong>Posesión ${r.n}</strong><button data-a="star" aria-pressed="${!!p.star}">${p.star ? '★ Destacada' : '☆ Destacar'}</button></div>
  <div class="res">${Object.entries(RESULTS).map(([k, x]) => `<button data-res="${k}" aria-pressed="${p.res === k}">${x.name}<kbd>${x.key}</kbd></button>`).join('')}</div>
  ${p.res === 'TL' || RESULTS[p.res]?.made ? `<div class="row"><span>${p.res === 'TL' ? 'Libres anotados' : 'Adicional anotado'}</span><span class="seg">${(p.res === 'TL' ? [0, 1, 2, 3] : [0, 1]).map(n => `<button data-ft="${n}" aria-pressed="${(+p.ft || 0) === n}">${n}</button>`).join('')}</span></div>` : ''}
  <div class="row"><span class="seg wide">${['a', 'b'].map(t => `<button data-team="${t}" aria-pressed="${p.team === t}"><i class="t${t}"></i>${esc(g[t])}</button>`).join('')}</span></div>
  <div class="form">${sel('type')}<label>Jugador que finaliza<input data-k="player" list="dl-p" value="${esc(p.player)}" autocomplete="off"></label><label>Sistema<input data-k="set" list="dl-s" value="${esc(p.set)}" autocomplete="off"></label>${sel('start')}${sel('def')}${sel('cov')}
  <label>Cuarto<select data-k="q">${Object.entries(QNAMES).map(([k, n]) => `<option value="${k}"${+k === p.q ? ' selected' : ''}>${n}</option>`).join('')}</select></label><label class="chk"><input type="checkbox" data-k="or"${p.or ? ' checked' : ''}>Hubo rebote ofensivo</label></div>
  ${RESULTS[p.res]?.shot ? `<div class="sm"><span>Toca dónde fue el tiro${p.x != null ? ': <b>' + zoneOf(p.x, p.y).toLowerCase() + '</b>' : ''}</span>${pistaTiro(p)}</div>` : ''}
  <label>Nota<textarea data-k="note" rows="2">${esc(p.note)}</textarea></label>
  <div class="form times"><label>Empieza<input data-t="t0" value="${mmss(p.t0)}" inputmode="numeric"></label><label>Acaba<input data-t="t1" value="${p.t1 == null ? '' : mmss(p.t1)}" placeholder="abierta" inputmode="numeric"></label><button data-a="t0">Inicio aquí</button><button data-a="t1">Final aquí</button></div>
  <button class="danger" data-a="delone">Borrar posesión</button>
  <datalist id="dl-p">${names.map(n => `<option value="${esc(n)}">`).join('')}</datalist><datalist id="dl-s">${[...new Set(S.plays.map(x => x.name))].map(n => `<option value="${esc(n)}">`).join('')}</datalist>`;
}
function scorePanel(g) {
  const ps = sorted(g); if (!ps.length) return '<p class="none">El marcador se calcula al etiquetar resultados.</p>';
  const qs = [...new Set(ps.map(p => p.q))].sort((a, b) => a - b), sum = (t, q) => ps.filter(p => p.team === t && (!q || p.q === q)).reduce((s, p) => s + pts(p), 0);
  let d = 0; const diff = ps.map(p => (d += p.team === 'a' ? pts(p) : -pts(p), d)), mx = Math.max(5, ...diff.map(Math.abs)), n = diff.length;
  const line = 'M0 0' + diff.map((v, i) => `H${((i + 1) / n * 300).toFixed(1)}V${(-v / mx * 60).toFixed(1)}`).join('');
  const s = { a: statsOf(ps.filter(p => p.team === 'a')), b: statsOf(ps.filter(p => p.team === 'b')) };
  const qx = qs.slice(1).map(q => ps.findIndex(p => p.q === q) / n * 300);
  const best = Math.max(...diff), worst = Math.min(...diff);
  return `<table class="mini"><thead><tr><th>Equipo</th>${qs.map(q => `<th>${QNAMES[q]}</th>`).join('')}<th>Total</th></tr></thead><tbody>${['a', 'b'].map(t => `<tr><td><i class="t${t}"></i>${esc(g[t])}</td>${qs.map(q => `<td class="num">${sum(t, q)}</td>`).join('')}<td class="num"><b>${sum(t)}</b></td></tr>`).join('')}</tbody></table>
  <h3>Diferencia en el marcador</h3><svg class="flow" viewBox="-2 -70 304 140" role="img" aria-label="Diferencia de puntos posesión a posesión"><clipPath id="up"><rect x="0" y="-70" width="300" height="70"/></clipPath><clipPath id="dn"><rect x="0" y="0" width="300" height="70"/></clipPath>${qx.map(x => `<path class="gr" d="M${x} -64V64"/>`).join('')}<path class="ax" d="M0 0H300"/><path class="fa" clip-path="url(#up)" d="${line}V0Z"/><path class="fb" clip-path="url(#dn)" d="${line}V0Z"/></svg>
  <p class="mut">${best > 0 ? `Máxima de ${esc(g.a)}: +${best}. ` : ''}${worst < 0 ? `Máxima de ${esc(g.b)}: +${-worst}.` : ''}</p>
  <table class="mini"><thead><tr><th>Por posesión</th><th><i class="ta"></i>${esc(g.a)}</th><th><i class="tb"></i>${esc(g.b)}</th></tr></thead><tbody>${[['Posesiones', 'n', x => x], ['Puntos por posesión', 'ppp', dec], ['eFG', 'efg', pc], ['Pérdidas', 'tovp', pc], ['Tiros que son triples', 't3p', pc], ['Con rebote ofensivo', 'orp', pc]].map(([n, k, f]) => `<tr><td>${n}</td><td class="num">${f(s.a[k])}</td><td class="num">${f(s.b[k])}</td></tr>`).join('')}</tbody></table>`;
}
function playersPanel(g) {
  const out = ['a', 'b'].map(t => { const m = Map.groupBy ? Map.groupBy(g.poss.filter(p => p.team === t && p.player), p => p.player) : g.poss.filter(p => p.team === t && p.player).reduce((m, p) => m.set(p.player, [...(m.get(p.player) || []), p]), new Map());
    if (!m.size) return ''; return `<table class="mini"><thead><tr><th><i class="t${t}"></i>${esc(g[t])}</th><th title="Posesiones que finaliza">Pos.</th><th>Pts</th><th>T2</th><th>T3</th><th title="Pérdidas">Pér.</th><th title="Puntos por posesión">PPP</th></tr></thead><tbody>${[...m].map(([k, l]) => [k, statsOf(l)]).sort((a, b) => b[1].pts - a[1].pts).map(([k, s]) => `<tr><td><button class="lnk" data-pl="${esc(t + k)}">${esc(k)}</button></td><td class="num">${s.n}</td><td class="num">${s.pts}</td><td class="num">${s.t2m}/${s.t2a}</td><td class="num">${s.t3m}/${s.t3a}</td><td class="num">${s.tov}</td><td class="num">${dec(s.ppp)}</td></tr>`).join('')}</tbody></table>`; }).join('');
  return out ? out + '<p class="mut">Cuenta solo las posesiones que finaliza cada jugador. Toca un nombre para ver las suyas.</p>' : '<p class="none">Aparecerán al etiquetar el jugador que finaliza.</p>';
}

/* ---------- Dibujar sobre el vídeo ---------- */
function clearInk() { const s = $('#ink'); if (s) s.replaceChildren(); }
function toggleInk() { const s = $('#ink'), on = s.hasAttribute('hidden'); s.toggleAttribute('hidden', !on); $('#inkbtn').setAttribute('aria-pressed', on); if (on) { V.ad?.pause(); toast('Dibuja con el ratón o el dedo. Al reproducir se borra.'); } else clearInk(); }
function wireInk() {
  const s = $('#ink'); let path = null, a = null; const at = e => { const r = s.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  s.onpointerdown = e => { s.setPointerCapture(e.pointerId); a = [at(e)]; path = document.createElementNS('http://www.w3.org/2000/svg', 'path'); s.append(path); };
  s.onpointermove = e => { if (!path) return; a.push(at(e)); path.setAttribute('d', 'M' + a.map(p => p.map(n => n.toFixed(1)).join(' ')).join('L')); };
  s.onpointerup = s.onpointercancel = () => { if (path && a.length > 6) { const e = a.at(-1), b = a[Math.max(0, a.length - 8)], g = Math.atan2(e[1] - b[1], e[0] - b[0]), q = d => `${e[0] - 16 * Math.cos(g + d)} ${e[1] - 16 * Math.sin(g + d)}`; if (Math.hypot(e[0] - a[0][0], e[1] - a[0][1]) > 40) path.setAttribute('d', path.getAttribute('d') + `M${q(.5)}L${e.join(' ')}L${q(-.5)}`); } path = null; };
}

/* ---------- Partidos, copias y ventanas ---------- */
const dlg = $('#dlg');
function modal(html) { dlg.innerHTML = html; if (!dlg.open) dlg.showModal(); return dlg; }
function gameForm(g) {
  const src = g?.src;
  modal(`<form id="gf"><h2>${g ? 'Editar partido' : 'Nuevo partido'}</h2>
  ${src?.type === 'demo' ? '' : `<label>Enlace de YouTube<input id="g-yt" value="${src?.type === 'yt' ? 'https://youtu.be/' + esc(src.id) : ''}" placeholder="https://www.youtube.com/watch?v=…" autocomplete="off"></label><div class="or"><span>o</span><button type="button" id="g-file">Elegir un vídeo de mi equipo</button><span id="g-fn">${src?.type === 'file' ? esc(src.name) : ''}</span></div>`}
  <div class="form"><label>Local<input id="g-a" required value="${esc(g?.a)}"></label><label>Visitante<input id="g-b" required value="${esc(g?.b)}"></label><label>Competición<input id="g-c" value="${esc(g?.comp)}"></label><label>Fecha<input id="g-d" type="date" value="${esc(g?.date)}"></label></div>
  <p class="err" id="g-err" role="alert"></p><div class="acts">${g ? '<button type="button" class="danger" id="g-del">Borrar partido</button>' : ''}<span class="grow"></span><button type="button" data-close>Cancelar</button><button class="main">Guardar</button></div></form>`);
  let file = null; const yt = $('#g-yt'); if ($('#g-file')) $('#g-file').onclick = () => pickFile(f => { file = f; $('#g-fn').textContent = f.name; yt.value = ''; });
  if ($('#g-del')) $('#g-del').onclick = () => { change(() => { S.games = S.games.filter(x => x !== G(g.id)); S.lists.forEach(l => l.items = l.items.filter(P)); }); U.gid = null; U.sel = null; U.ctx = null; dlg.close(); route(); toast('Partido borrado. Ctrl+Z lo recupera.'); };
  $('#gf').onsubmit = e => { e.preventDefault(); let s = src;
    if (yt?.value.trim()) { const id = ytId(yt.value); if (!id) return $('#g-err').textContent = 'Ese enlace no es de un vídeo de YouTube.'; s = { type: 'yt', id }; } else if (file) s = { type: 'file', name: file.name };
    if (!s) return $('#g-err').textContent = 'Pega un enlace o elige un vídeo.';
    const d = { a: $('#g-a').value.trim(), b: $('#g-b').value.trim(), comp: $('#g-c').value.trim(), date: $('#g-d').value, src: s }; if (d.a === d.b) return $('#g-err').textContent = 'Los dos equipos no pueden llamarse igual.';
    const id = g?.id || uid(); if (file) V.files[id] = URL.createObjectURL(file);
    change(() => g ? Object.assign(G(id), d) : S.games.push({ id, dur: 0, poss: [], ...d })); U.gid = id; if (!g) { U.sel = null; U.ctx = null; U.filters = {}; } saveUI(); dlg.close(); location.hash === '#video' || !location.hash ? route() : location.hash = '#video'; };
}
function download(name, text, type) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
function dataForm() {
  modal(`<h2>Copia de datos</h2><p>Todo se guarda solo en este navegador. Descarga una copia de vez en cuando, o para pasar tu trabajo a otro dispositivo. Los vídeos de tu equipo no van dentro.</p><p>${S.games.length} partidos, ${S.games.reduce((n, g) => n + g.poss.length, 0)} posesiones, ${S.lists.length} listas y ${S.plays.length} jugadas.</p>
  <div class="acts left"><button class="main" id="d-out">Descargar copia</button><button id="d-in">Abrir una copia</button><button id="d-demo">Recuperar el partido de ejemplo</button></div><p class="err" id="d-err" role="alert"></p><div class="acts"><span class="grow"></span><button data-close>Cerrar</button></div>`);
  $('#d-out').onclick = () => download(`corte-${today()}.json`, JSON.stringify(S), 'application/json');
  $('#d-demo').onclick = () => { change(() => { S.games = S.games.filter(g => g.id !== 'demo'); S.games.push(DEMO.game()); }); dlg.close(); route(); };
  $('#d-in').onclick = () => { const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json'; i.onchange = async () => { try { const n = JSON.parse(await i.files[0].text()); if (!validState(n)) throw 0; change(() => S = n); U.sel = null; U.ctx = null; U.gid = null; dlg.close(); route(); toast('Copia abierta. Ctrl+Z vuelve a lo que tenías.'); } catch { $('#d-err').textContent = 'Ese archivo no es una copia de Corte.'; } }; i.click(); };
}
function csv() {
  const q = v => { v = String(v ?? ''); if (/^[=+\-@]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; }, run = {};
  const rows = [['partido', 'n', 'inicio_s', 'fin_s', 'cuarto', 'ataque', 'inicio', 'sistema', 'finalizacion', 'jugador', 'defensa', 'defensa_bloqueo', 'resultado', 'puntos', 'rebote_ofensivo', 'tiro_x_m', 'tiro_y_m', 'nota']];
  visible().forEach(it => { const p = P(it), g = G(it[0]); rows.push([g.a + ' – ' + g.b, (run[g.id] ||= running(g))[p.id].n, p.t0, p.t1, QNAMES[p.q], g[p.team], p.start, p.set, p.type, p.player, p.def, p.cov, RESULTS[p.res]?.name, pts(p), p.or ? 1 : 0, p.x, p.y, p.note]); });
  download(`corte-posesiones-${today()}.csv`, '\ufeff' + rows.map(r => r.map(q).join(';')).join('\n'), 'text/csv');
}
function listPicker(its) {
  modal(`<form id="lf"><h2>Guardar ${its.length} ${its.length === 1 ? 'posesión' : 'posesiones'}</h2>${S.lists.length ? `<label>En la lista<select id="l-id"><option value="">Una lista nueva</option>${S.lists.map(l => `<option value="${esc(l.id)}">${esc(l.name)}</option>`).join('')}</select></label>` : ''}<label id="l-nl">Nombre de la lista<input id="l-n" value="${esc(U.ctx?.title || Object.values(U.filters).filter(Boolean).join(', '))}"></label><div class="acts"><span class="grow"></span><button type="button" data-close>Cancelar</button><button class="main">Guardar</button></div></form>`);
  if ($('#l-id')) $('#l-id').onchange = e => $('#l-nl').hidden = !!e.target.value;
  $('#lf').onsubmit = e => { e.preventDefault(); const id = $('#l-id')?.value; change(() => { let l = S.lists.find(x => x.id === id); if (!l) S.lists.push(l = { id: uid(), name: $('#l-n').value.trim() || 'Lista sin nombre', items: [] }); const has = new Set(l.items.map(String)); its.forEach(i => has.has(String(i)) || l.items.push([...i])); U.lid = l.id; }); U.checked.clear(); dlg.close(); drawTable(); toast('Guardado en Listas'); };
}
function keysForm() { modal(`<h2>Atajos de teclado</h2><dl class="keys">${[['N', 'Empieza una posesión y cierra la anterior'], ['M', 'Cierra la posesión'], ['1 a 7', 'Resultado'], ['T', 'Cambia el equipo que ataca'], ['Espacio', 'Reproducir o pausar'], ['← →', 'Atrás o adelante 3 s'], [', .', 'Un fotograma'], ['↑ ↓', 'Posesión anterior o siguiente'], ['S', 'Destacar'], ['D', 'Dibujar sobre el vídeo'], ['F', 'Pantalla completa'], ['Ctrl+Z', 'Deshacer']].map(([k, t]) => `<dt><kbd>${k}</kbd></dt><dd>${t}</dd>`).join('')}</dl><div class="acts"><span class="grow"></span><button class="main" data-close>Cerrar</button></div>`); }

function openSet(title, its, play = true) { its = its.filter(P); if (!its.length) return toast('No hay posesiones que ver'); U.ctx = { title, items: its }; U.filters = {}; U.checked.clear(); U.sel = its[0]; U.gid = its[0][0]; if (location.hash === '#video') { filmView(); } else location.hash = '#video'; if (play) setTimeout(() => go(its[0]), 60); scrollTo(0, 0); }

const ACTS = {
  prev: () => step(-1), next: () => step(1), toggle, new: newPoss, close: closePoss, undo, keys: keysForm, ink: toggleInk,
  back: () => free(V.ad.time() - 3), fwd: () => free(V.ad.time() + 3), full: () => document.fullscreenElement ? document.exitFullscreen() : $('#stage').requestFullscreen?.().catch(() => {}),
  newgame: () => gameForm(), editgame: () => gameForm(G(U.gid)), leavectx: () => { U.ctx = null; U.filters = {}; U.checked.clear(); drawFilm(); }, clearf: () => { U.filters = {}; drawTable(); }, csv,
  tolist: () => { const v = visible(), c = v.filter(i => U.checked.has(i.join())); listPicker(c.length ? c : v); }, delchk: () => delPoss(visible().filter(i => U.checked.has(i.join()))), delone: () => delPoss([U.sel]),
  star: () => setP({ star: !cur().star }), t0: () => { const t = +V.ad.time().toFixed(1), p = cur(); if (p.t1 != null && t >= p.t1) return toast('El inicio tiene que ir antes del final'); setP({ t0: t }); }, t1: closePoss,
};
document.addEventListener('click', e => {
  const b = e.target.closest('button,[data-it],[data-close]'); if (!b) return;
  if (b.dataset.close != null) return dlg.close();
  if (b.dataset.a && ACTS[b.dataset.a]) { if (V.ad || !['back', 'fwd', 't0', 't1'].includes(b.dataset.a)) ACTS[b.dataset.a](); if (b.closest('.film')) b.blur(); return; }
  if (b.dataset.rate) { U.rate = +b.dataset.rate; V.ad?.rate(U.rate); $$('[data-rate]').forEach(x => x.setAttribute('aria-pressed', x === b)); b.blur(); return; }
  if (b.dataset.tab) { U.tab = b.dataset.tab; saveUI(); return drawPanel(); }
  if (b.dataset.res) return setRes(b.dataset.res);
  if (b.dataset.ft) return setP({ ft: +b.dataset.ft });
  if (b.dataset.team) return setP({ team: b.dataset.team });
  if (b.dataset.pl) { const t = b.dataset.pl[0], n = b.dataset.pl.slice(1), g = G(U.gid); return openSet(n, sorted(g).filter(p => p.team === t && p.player === n).map(p => [g.id, p.id])); }
  if (b.dataset.go) return go(b.dataset.go.split(','));
  if (b.dataset.it && !e.target.closest('input')) return go(b.dataset.it.split(','));
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.f) { U.filters[t.dataset.f] = t.value; drawTable(); }
  else if (t.id === 'chkall') { visible().forEach(i => t.checked ? U.checked.add(i.join()) : U.checked.delete(i.join())); drawTable(); }
  else if (t.dataset.chk) { t.checked ? U.checked.add(t.dataset.chk) : U.checked.delete(t.dataset.chk); drawTable(); }
  else if (t.closest('#panel') && t.dataset.k) { const k = t.dataset.k, v = t.type === 'checkbox' ? t.checked : k === 'q' ? +t.value : t.value.trim(); const p = cur(); change(() => p[k] = v); drawTable(); drawTimeline(); }
  else if (t.dataset.t) { const p = cur(), v = parseT(t.value); if (v == null || (t.dataset.t === 't0' ? p.t1 != null && v >= p.t1 : v <= p.t0)) { toast('Escribe un tiempo válido, como 12:34'); return drawPanel(); } if (mmss(v) !== mmss(p[t.dataset.t])) setP({ [t.dataset.t]: v }); }
});
document.addEventListener('click', e => { const s = e.target.closest('#shotmap'); if (!s) return; const q = new DOMPoint(e.clientX, e.clientY).matrixTransform(s.getScreenCTM().inverse()), x = +Math.max(0, Math.min(15, q.x)).toFixed(2), y = +Math.max(0, Math.min(14, q.y)).toFixed(2), p = cur(); setP({ x, y, res: (isThree(x, y) ? 'T3' : 'T2') + p.res[2] }); });
document.addEventListener('keydown', e => {
  const typing = e.target.matches('input:not([type=checkbox]):not([type=range]),textarea,select');
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !typing && !dlg.open) { e.preventDefault(); return undo(); }
  if (typing || dlg.open || e.ctrlKey || e.metaKey || e.altKey || !$('#video')) return;
  if (e.key === ' ' && e.target.matches('button,input')) return;
  const k = e.key.toLowerCase(), r = Object.entries(RESULTS).find(x => x[1].key === k);
  const m = { n: newPoss, m: closePoss, ' ': toggle, arrowleft: () => V.ad && free(V.ad.time() - 3), arrowright: () => V.ad && free(V.ad.time() + 3), arrowup: () => step(-1), arrowdown: () => step(1), ',': () => { V.ad?.pause(); V.ad?.seek(V.ad.time() - .04); }, '.': () => { V.ad?.pause(); V.ad?.seek(V.ad.time() + .04); }, s: () => cur() && ACTS.star(), t: () => cur() && setP({ team: cur().team === 'a' ? 'b' : 'a' }), d: toggleInk, f: ACTS.full, '?': keysForm };
  if (r) { e.preventDefault(); setRes(r[0]); } else if (m[k]) { e.preventDefault(); m[k](); }
});
// Un clic en el reproductor de YouTube se lleva el teclado: se recupera para que sigan los atajos.
addEventListener('blur', () => setTimeout(() => { if (document.activeElement?.tagName === 'IFRAME') { document.activeElement.blur(); window.focus(); } }, 150));
$('#btn-data').onclick = dataForm;
dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
