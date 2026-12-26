// Listas, tendencias, playbook y navegación.
function listsView() {
  if (!S.lists.find(l => l.id === U.lid)) U.lid = S.lists[0]?.id || null;
  const l = S.lists.find(x => x.id === U.lid), run = {};
  $('#main').innerHTML = `<section class="page"><div class="head"><h1>Listas</h1><button class="main" id="l-new">Nueva lista</button></div>
  ${!l ? '<p class="none">Filtra posesiones en Vídeo y pulsa «Guardar estas en una lista».</p>' : `<div class="split"><nav class="nav" aria-label="Listas">${S.lists.map(x => `<button data-lid="${esc(x.id)}" aria-current="${x.id === U.lid}"><span>${esc(x.name)}</span><span class="num">${x.items.filter(P).length}</span></button>`).join('')}</nav>
  <div><div class="head sub"><input id="l-name" aria-label="Nombre de la lista" value="${esc(l.name)}"><button class="main" id="l-play"${l.items.length ? '' : ' disabled'}>Ver seguidas</button><button id="l-links">Copiar enlaces</button><button class="danger" id="l-del">Borrar lista</button></div>
  ${l.items.length ? `<ol class="clips">${l.items.map((it, i) => { const p = P(it); if (!p) return ''; const g = G(it[0]), r = (run[g.id] ||= running(g))[p.id]; return `<li><button class="clip" data-play="${i}">${p.x != null ? `<svg class="court tiny" viewBox="0 0 15 9.8" aria-hidden="true">${COURT_LINES}<circle class="mk" cx="${+p.x}" cy="${+p.y}" r=".6"/></svg>` : `<svg class="court tiny" viewBox="0 0 15 9.8" aria-hidden="true">${COURT_LINES}</svg>`}<span><b>${esc(p.type || 'Sin etiquetar')}${p.player ? ', ' + esc(p.player) : ''}</b><small>${esc(g.a)} – ${esc(g.b)}, ${QNAMES[p.q]}, posesión ${r.n}${p.set ? ', ' + esc(p.set) : ''}</small>${p.note ? `<small class="note">${esc(p.note)}</small>` : ''}</span></button>${resCell(p)}<span class="mv"><button data-mv="${i},-1" aria-label="Subir"${i ? '' : ' disabled'}>↑</button><button data-mv="${i},1" aria-label="Bajar"${i < l.items.length - 1 ? '' : ' disabled'}>↓</button><button data-rm="${i}" aria-label="Quitar de la lista">×</button></span></li>`; }).join('')}</ol>` : '<p class="none">Esta lista está vacía.</p>'}</div></div>`}</section>`;
  $('#l-new').onclick = () => { change(() => { const n = { id: uid(), name: 'Lista nueva', items: [] }; S.lists.push(n); U.lid = n.id; }); listsView(); $('#l-name').select(); };
  $$('[data-lid]').forEach(b => b.onclick = () => { U.lid = b.dataset.lid; listsView(); });
  if (!l) return;
  $('#l-name').onchange = e => { change(() => l.name = e.target.value.trim() || 'Lista sin nombre'); listsView(); };
  $('#l-play').onclick = () => { U.end = 'next'; saveUI(); openSet(l.name, l.items); };
  $('#l-del').onclick = () => { change(() => S.lists = S.lists.filter(x => x !== l)); listsView(); toast('Lista borrada. Ctrl+Z la recupera.'); };
  $('#l-links').onclick = async () => {
    const its = l.items.filter(i => P(i) && G(i[0]).src.type === 'yt'); if (!its.length) return toast('Solo hay enlaces para partidos de YouTube');
    const txt = l.name + '\n' + its.map(i => { const p = P(i), g = G(i[0]); return `${g.a} – ${g.b}, ${QNAMES[p.q]}: ${[p.type, p.player, RESULTS[p.res]?.name].filter(Boolean).join(', ')} https://youtu.be/${g.src.id}?t=${Math.floor(p.t0)}`; }).join('\n');
    try { await navigator.clipboard.writeText(txt); toast('Enlaces copiados con su minuto'); } catch { modal(`<h2>Enlaces</h2><textarea rows="10" readonly>${esc(txt)}</textarea><div class="acts"><span class="grow"></span><button data-close>Cerrar</button></div>`); }
  };
  $$('[data-play]').forEach(b => b.onclick = () => { openSet(l.name, l.items); const it = l.items[+b.dataset.play]; setTimeout(() => go(it), 90); });
  $$('[data-mv]').forEach(b => b.onclick = () => { const [i, d] = b.dataset.mv.split(',').map(Number); change(() => l.items.splice(i + d, 0, l.items.splice(i, 1)[0])); listsView(); });
  $$('[data-rm]').forEach(b => b.onclick = () => { change(() => l.items.splice(+b.dataset.rm, 1)); listsView(); });
}

/* ---------- Tendencias ---------- */
function tendView() {
  const withP = S.games.filter(g => g.poss.length);
  if (!withP.length) return $('#main').innerHTML = '<section class="page"><h1>Tendencias</h1><p class="none">Aparecerán cuando etiquetes posesiones en Vídeo.</p></section>';
  if (U.tg && !withP.find(g => g.id === U.tg)) U.tg = '';
  const gs = U.tg ? withP.filter(g => g.id === U.tg) : withP, teams = [...new Set(gs.flatMap(g => [g.a, g.b]))];
  if (!teams.includes(U.tt)) U.tt = teams[0];
  const off = U.ts !== 'def', its = gs.flatMap(g => sorted(g).filter(p => p.res && (off ? g[p.team] === U.tt : g[p.team] !== U.tt && [g.a, g.b].includes(U.tt))).map(p => [g.id, p.id]));
  const all = its.map(P), s = statsOf(all), sets = [], ref = (title, l) => sets.push([title, l]) - 1, who = off ? U.tt : 'Rivales de ' + U.tt;
  const by = f => { const m = new Map(); its.forEach(it => { const k = f(P(it), G(it[0])); if (k) m.set(k, [...(m.get(k) || []), it]); }); return [...m].sort((a, b) => b[1].length - a[1].length); };
  const F = f => its.filter(it => f(P(it)));
  const kpi = (n, v, sub, l, t) => `<button class="kpi" data-set="${ref(who + ', ' + t, l)}"><span>${n}</span><b class="num">${v}</b><small>${sub}</small></button>`;
  const sh = p => RESULTS[p.res]?.shot;
  // Pistas: contextos en los que una finalización pesa mucho más de lo normal.
  const base = Object.fromEntries(by(p => p.type).map(([k, l]) => [k, l.length / s.n])), tells = [];
  for (const [f, lab] of [[p => p.start, k => k], [p => p.set, k => 'Sistema ' + k], [p => p.player, k => 'Finaliza ' + k], [p => p.def !== 'Individual' && p.def, k => 'Contra ' + k.toLowerCase()], [p => p.cov, k => 'Contra ' + k.toLowerCase()]])
    for (const [k, l] of by(f)) { if (l.length < 4) continue; const c = {}; l.forEach(i => { const t = P(i).type; if (t) c[t] = (c[t] || 0) + 1; }); const [t, n] = Object.entries(c).sort((a, b) => b[1] - a[1])[0] || []; if (t && n / l.length >= .5 && n / l.length > base[t] * 1.6) tells.push({ k: lab(k), t, n, of: l.length, l: l.filter(i => P(i).type === t), z: (n / l.length - base[t]) * Math.sqrt(l.length) }); }
  tells.sort((a, b) => b.z - a.z);
  const tbl = (title, f, fixed) => { let r = by(f); if (fixed) r.sort((a, b) => fixed.indexOf(a[0]) - fixed.indexOf(b[0])); if (!r.length) return ''; const mx = Math.max(...r.map(x => x[1].length));
    return `<section class="tb"><h2>${title}</h2><table><thead><tr><th></th><th>Pos.</th><th class="use">Uso</th><th title="Puntos por posesión">PPP</th><th title="Tiro de campo efectivo">eFG</th><th title="Pérdidas">Pér.</th></tr></thead><tbody>${r.map(([k, l]) => { const q = statsOf(l.map(P)); return `<tr data-set="${ref(who + ', ' + k.toLowerCase(), l)}" class="${l.length < 5 ? 'few' : ''}"><td><button class="lnk">${esc(k)}</button></td><td class="num">${l.length}</td><td class="use"><i class="bar" style="width:${l.length / mx * 60}%"></i><span class="num">${pc(l.length / s.n)}</span></td><td class="num">${dec(q.ppp)}</td><td class="num">${pc(q.efg)}</td><td class="num">${pc(q.tovp)}</td></tr>`; }).join('')}</tbody></table></section>`; };
  const shots = F(p => sh(p) && p.x != null), zones = ['Bajo aro', 'Resto de la zona', 'Media distancia', 'Triple de esquina', 'Triple frontal'];
  const zl = zones.map(z => [z, shots.filter(i => zoneOf(P(i).x, P(i).y) === z)]).filter(x => x[1].length);
  $('#main').innerHTML = `<section class="page tend"><div class="head"><h1>Tendencias</h1><select id="t-g" aria-label="Partido"><option value="">Todos los partidos</option>${withP.map(g => `<option value="${esc(g.id)}"${g.id === U.tg ? ' selected' : ''}>${esc(g.a)} – ${esc(g.b)}</option>`).join('')}</select><select id="t-t" aria-label="Equipo">${teams.map(t => `<option${t === U.tt ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select><span class="seg" role="group" aria-label="Lado"><button data-ts="of" aria-pressed="${off}">En ataque</button><button data-ts="def" aria-pressed="${!off}">En defensa</button></span><button id="t-print">Imprimir</button></div>
  <p class="lead">${s.n} posesiones ${off ? 'en ataque de ' : 'defendidas por '}${esc(U.tt)}. Toca cualquier dato para ver esas posesiones en vídeo.${gs.some(g => g.src.type === 'demo') ? ' <span class="mut">Incluye el partido de ejemplo, con datos inventados.</span>' : ''}</p>
  ${s.n ? `<div class="kpis">${kpi('Puntos por posesión', dec(s.ppp), `${s.pts} puntos`, its, 'todas')}${kpi('eFG', pc(s.efg), `anota ${s.fgm} de ${s.fga}`, F(sh), 'tiros')}${kpi('Tiros que son triples', pc(s.t3p), `anota ${s.t3m} de ${s.t3a}`, F(p => sh(p) === 3), 'triples')}${kpi('Pérdidas', pc(s.tovp), `${s.tov} de ${s.n}`, F(p => p.res === 'PER'), 'pérdidas')}${kpi('Van a tiros libres', pc(s.tlp / s.n), `${s.tlp} de ${s.n}`, F(p => p.res === 'TL'), 'tiros libres')}${kpi('Con rebote ofensivo', pc(s.orp), `${s.or} de ${s.n}`, F(p => p.or), 'con rebote ofensivo')}</div>
  ${tells.length ? `<section class="tells"><h2>Lo que más delata</h2><ul>${tells.slice(0, 6).map(t => `<li><button data-set="${ref(who + ', ' + t.k.toLowerCase(), t.l)}"><b>${esc(t.k)}</b><span>${esc(t.t.toLowerCase())}</span><span class="num">${t.n} de ${t.of}</span>${t.of < 10 ? '<small>muestra pequeña</small>' : ''}</button></li>`).join('')}</ul></section>` : ''}
  <div class="grid2"><section class="tb"><h2>Mapa de tiro</h2><div class="legend"><span><i class="made"></i>Anotado</span><span><i class="miss"></i>Fallado</span></div><svg class="court shots" viewBox="-.3 -.3 15.6 10.2" role="img" aria-label="Mapa de tiro, ${shots.length} tiros situados">${COURT_LINES}${shots.map(i => { const p = P(i), m = RESULTS[p.res].made; return `<g class="${m ? 'made' : 'miss'}" data-one="${esc(i.join())}" transform="translate(${+p.x} ${+p.y})"><title>${esc(p.player || 'Sin jugador')}, ${RESULTS[p.res].name}${p.type ? ', ' + esc(p.type.toLowerCase()) : ''}</title><circle class="hit" r=".5"/>${m ? '<circle class="mkr" r=".24"/>' : '<path class="mkr" d="M-.2 -.2L.2 .2M-.2 .2L.2 -.2"/>'}</g>`; }).join('')}</svg></section>
  <section class="tb"><h2>Por zona de tiro</h2>${zl.length ? `<table><thead><tr><th></th><th>Tiros</th><th class="use">Reparto</th><th>Acierto</th><th title="Puntos por tiro">Pts/tiro</th></tr></thead><tbody>${zl.map(([z, l]) => { const q = statsOf(l.map(P)); return `<tr data-set="${ref(who + ', ' + z.toLowerCase(), l)}" class="${l.length < 5 ? 'few' : ''}"><td><button class="lnk">${z}</button></td><td class="num">${l.length}</td><td class="use"><i class="bar" style="width:${l.length / Math.max(...zl.map(x => x[1].length)) * 60}%"></i><span class="num">${pc(l.length / shots.length)}</span></td><td class="num">${q.fgm}/${q.fga}</td><td class="num">${dec((q.t2m * 2 + q.t3m * 3) / q.fga)}</td></tr>`; }).join('')}</tbody></table>` : '<p class="none">Sitúa los tiros en la pista al etiquetar.</p>'}<p class="mut">Las filas atenuadas tienen menos de 5 posesiones.</p></section>
  ${tbl('Finalización', p => p.type)}${tbl('Sistema', p => p.set)}${tbl('Jugador que finaliza', p => p.player)}${tbl('Inicio de la posesión', p => p.start)}${tbl('Defensa del bloqueo', p => p.cov)}${tbl('Tipo de defensa', p => p.def)}${tbl('Cuarto', p => QNAMES[p.q], Object.values(QNAMES))}</div>` : '<p class="none">Este equipo aún no tiene posesiones con resultado.</p>'}</section>`;
  $('#t-g').onchange = e => { U.tg = e.target.value; tendView(); }; $('#t-t').onchange = e => { U.tt = e.target.value; tendView(); };
  $$('[data-ts]').forEach(b => b.onclick = () => { U.ts = b.dataset.ts; tendView(); }); $('#t-print').onclick = () => print();
  $$('[data-set]').forEach(b => b.onclick = () => openSet(...sets[+b.dataset.set]));
  $$('[data-one]').forEach(b => b.onclick = () => openSet(who + ', tiro', [b.dataset.one.split(',')]));
}

/* ---------- Playbook ---------- */
const setItems = name => S.games.flatMap(g => sorted(g).filter(p => p.set === name).map(p => [g.id, p.id]));
function playbookView() {
  if (U.pid) { const p = S.plays.find(x => x.id === U.pid); if (p) return playView(p); U.pid = null; }
  const cats = [...new Set([...PLAY_CATS, ...S.plays.map(p => p.cat)])], q = U.q.toLowerCase(), l = S.plays.filter(p => (!U.cat || p.cat === U.cat) && (p.name + ' ' + (p.note || '')).toLowerCase().includes(q));
  $('#main').innerHTML = `<section class="page"><div class="head"><h1>Playbook</h1><input id="p-q" type="search" placeholder="Buscar jugada" aria-label="Buscar jugada" value="${esc(U.q)}"><button class="main" id="p-new">Nueva jugada</button></div>
  <div class="split"><nav class="nav" aria-label="Tipos de jugada"><button data-cat="" aria-current="${!U.cat}"><span>Todas</span><span class="num">${S.plays.length}</span></button>${cats.map(c => `<button data-cat="${esc(c)}" aria-current="${c === U.cat}"><span>${esc(c)}</span><span class="num">${S.plays.filter(p => p.cat === c).length}</span></button>`).join('')}</nav>
  <div class="cards">${l.map(p => { const s = statsOf(setItems(p.name).map(P)); return `<button class="card" data-pid="${esc(p.id)}">${playSVG(p, 0, { all: true })}<b>${esc(p.name)}</b><small>${s.n ? `${s.n} ${s.n === 1 ? 'posesión' : 'posesiones'}, ${dec(s.ppp)} PPP` : esc(p.cat)}</small></button>`; }).join('') || '<p class="none">Ninguna jugada coincide.</p>'}</div></div></section>`;
  $('#p-q').oninput = e => { U.q = e.target.value; playbookView(); const i = $('#p-q'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); };
  $$('[data-cat]').forEach(b => b.onclick = () => { U.cat = b.dataset.cat; playbookView(); });
  $$('[data-pid]').forEach(b => b.onclick = () => { U.pid = b.dataset.pid; ED = null; playbookView(); scrollTo(0, 0); });
  $('#p-new').onclick = () => { ED = { step: 0, tool: 'c', p: { id: uid(), name: '', cat: U.cat || PLAY_CATS[0], note: '', ball: 1, pos: { 1: [7.5, 9.4], 2: [1.6, 6.4], 3: [13.4, 6.4], 4: [4.4, 2.8], 5: [10.6, 2.8] }, steps: [[]] }, isNew: true }; editView(); };
}
let anim = 0, ED = null, PV = { n: 0, def: false };
function playView(p) {
  cancelAnimationFrame(anim); PV.n = Math.min(PV.n, p.steps.length - 1); const its = setItems(p.name), s = statsOf(its.map(P));
  $('#main').innerHTML = `<section class="page"><div class="head"><button id="v-back">Volver</button><h1>${esc(p.name)}</h1></div><div class="play"><div class="big"></div><div class="info">
  <p>${esc(p.note)}</p><div class="acts left"><button class="main" id="v-play">Ver en movimiento</button><button id="v-def" aria-pressed="${PV.def}">Defensores</button></div>
  <div class="steps" role="group" aria-label="Pasos">${p.steps.map((_, i) => `<button data-n="${i}" aria-pressed="${i === PV.n}">Paso ${i + 1}</button>`).join('')}</div>
  <ul class="key"><li><svg viewBox="0 0 40 10"><path d="M1 5H38"/></svg>Corte</li><li><svg viewBox="0 0 40 10"><path d="M1 5q3-6 6 0t6 0 6 0 6 0 6 0 6 0"/></svg>Bote</li><li><svg viewBox="0 0 40 10"><path stroke-dasharray="5 4" d="M1 5H38"/></svg>Pase</li><li><svg viewBox="0 0 40 10"><path d="M1 5H37M37 0V10"/></svg>Bloqueo</li></ul>
  ${its.length ? `<div class="linked"><b class="num">${dec(s.ppp)}</b><span>puntos por posesión en ${s.n} ${s.n === 1 ? 'posesión etiquetada' : 'posesiones etiquetadas'}</span><button id="v-vid">Ver en vídeo</button></div>` : '<p class="mut">Pon este nombre en «Sistema» al etiquetar y verás aquí su rendimiento.</p>'}
  <div class="acts left"><button id="v-edit">Editar</button><button id="v-dup">Duplicar</button><button class="danger" id="v-del">Borrar</button></div></div></div></section>`;
  const big = $('.big'), show = () => big.innerHTML = playSVG(p, PV.n, { def: PV.def }); show();
  $('#v-back').onclick = () => { cancelAnimationFrame(anim); U.pid = null; PV.n = 0; playbookView(); };
  $$('[data-n]').forEach(b => b.onclick = () => { cancelAnimationFrame(anim); PV.n = +b.dataset.n; $$('[data-n]').forEach(x => x.setAttribute('aria-pressed', x === b)); show(); });
  $('#v-def').onclick = e => { PV.def = !PV.def; e.target.setAttribute('aria-pressed', PV.def); show(); };
  $('#v-play').onclick = () => { cancelAnimationFrame(anim); const t0 = performance.now(), n = p.steps.length; const f = now => { if (!big.isConnected) return; const u = (now - t0) / 1400; if (u >= n + .6) { show(); return; } const fr = playFrame(p, Math.min(u, n)); big.innerHTML = `<svg class="court" viewBox="-.8 -1 16.6 12.8">${COURT_LINES}${PV.def ? defenders(fr.pos) : ''}${Object.keys(fr.pos).map(k => chip(k, fr.pos[k])).join('')}<circle class="ballc" cx="${fr.ball[0]}" cy="${fr.ball[1]}" r=".27"/></svg>`; anim = requestAnimationFrame(f); }; anim = requestAnimationFrame(f); };
  if ($('#v-vid')) $('#v-vid').onclick = () => openSet(p.name, its);
  $('#v-edit').onclick = () => { ED = { step: 0, tool: 'c', p: structuredClone(p) }; editView(); };
  $('#v-dup').onclick = () => { const c = { ...structuredClone(p), id: uid(), name: p.name + ' (copia)' }; change(() => S.plays.push(c)); U.pid = c.id; playbookView(); toast('Jugada duplicada'); };
  $('#v-del').onclick = () => { change(() => S.plays = S.plays.filter(x => x.id !== p.id)); U.pid = null; playbookView(); toast('Jugada borrada. Ctrl+Z la recupera.'); };
}
// Al cambiar un paso, quita de los siguientes los pases y botes de quien ya no tiene el balón.
function tidy(p) { let b = p.ball; for (let i = 0; i < p.steps.length; i++) { p.steps[i] = p.steps[i].filter(a => a[0] === 'p' ? a[1] === b : a[0] !== 'd' || a[1] === b); const pass = p.steps[i].find(a => a[0] === 'p'); if (pass) b = pass[2]; } }
function editView() {
  const p = ED.p, tools = [['c', 'Corte'], ['d', 'Bote'], ['p', 'Pase'], ['s', 'Bloqueo'], ['m', 'Mover']];
  $('#main').innerHTML = `<section class="page"><div class="head"><button id="e-x">Cancelar</button><h1>${ED.isNew ? 'Nueva jugada' : 'Editar jugada'}</h1><button class="main" id="e-ok">Guardar jugada</button></div><div class="play"><div><div class="tools" role="group" aria-label="Herramienta">${tools.map(([k, n]) => `<button data-tool="${k}" aria-pressed="${ED.tool === k}">${n}</button>`).join('')}</div><div class="big ed"></div><p class="mut" id="e-tip"></p></div>
  <div class="info"><label>Nombre<input id="e-name" value="${esc(p.name)}"></label><label>Tipo<select id="e-cat">${opts(PLAY_CATS, p.cat).replace('<option value="">–</option>', '')}</select></label><label>Explicación<textarea id="e-note" rows="3">${esc(p.note)}</textarea></label>
  <label>Empieza con el balón<select id="e-ball">${[1, 2, 3, 4, 5].map(k => `<option${k === p.ball ? ' selected' : ''}>${k}</option>`).join('')}</select></label>
  <div class="steps" role="group" aria-label="Pasos">${p.steps.map((_, i) => `<button data-n="${i}" aria-pressed="${i === ED.step}">Paso ${i + 1}</button>`).join('')}<button id="e-add">Añadir paso</button></div>
  <div class="acts left"><button id="e-undo"${ED.hist?.length ? '' : ' disabled'}>Deshacer</button><button id="e-clear">Vaciar paso</button><button id="e-rm"${p.steps.length > 1 ? '' : ' disabled'}>Quitar paso</button></div></div></div></section>`;
  const big = $('.big'), tip = $('#e-tip'), st = () => courtAt(p, ED.step);
  const TIPS = { c: 'Arrastra un jugador hasta donde corta.', d: 'Arrastra al jugador con balón.', p: 'Arrastra desde quien tiene el balón hasta un compañero.', s: 'Arrastra al bloqueador hasta donde pone el bloqueo.', m: 'Paso 1: arrastra jugadores a su sitio. En cualquier paso, mueve los puntos blancos para curvar o alargar.' };
  const handles = () => ED.tool !== 'm' ? '' : p.steps[ED.step].map((a, i) => { if (a[0] === 'p') return ''; const f = st().pos[a[1]], m = bez(f, a[3], a[2], .5); return `<circle class="hd" data-h="${i},m" cx="${m[0]}" cy="${m[1]}" r=".32"/><circle class="hd" data-h="${i},e" cx="${a[2][0]}" cy="${a[2][1]}" r=".32"/>`; }).join('');
  const show = (x = '') => { big.innerHTML = playSVG(p, ED.step, { extra: handles() + x }); tip.textContent = TIPS[ED.tool]; };
  const mark = () => { (ED.hist ||= []).push(JSON.stringify([p.pos, p.steps, p.ball])); }; show();
  const at = e => { const q = new DOMPoint(e.clientX, e.clientY).matrixTransform($('svg', big).getScreenCTM().inverse()); return [+Math.max(-.4, Math.min(15.4, q.x)).toFixed(2), +Math.max(-.7, Math.min(11.4, q.y)).toFixed(2)]; };
  const near = (pt, pos, r, not) => Object.keys(pos).filter(k => +k !== not).map(k => [k, Math.hypot(pos[k][0] - pt[0], pos[k][1] - pt[1])]).sort((a, b) => a[1] - b[1]).filter(x => x[1] < r)[0]?.[0];
  let drag = null;
  big.onpointerdown = e => { const h = e.target.dataset?.h, q = at(e), { pos, ball } = st(); if (h) { mark(); const [i, w] = h.split(','); drag = { h: +i, w }; }
    else { const k = near(q, pos, .95); if (!k) return; if (ED.tool === 'm') { if (ED.step) { tip.textContent = 'La posición inicial solo se cambia en el paso 1.'; return; } mark(); drag = { mv: k }; } else { if ('dp'.includes(ED.tool) && +k !== ball) { tip.textContent = `Ahora el balón lo tiene el ${ball}.`; return; } drag = { k: +k, from: pos[k] }; } }
    big.setPointerCapture(e.pointerId); e.preventDefault(); };
  big.onpointermove = e => { if (!drag) return; const q = at(e); if (drag.mv) { p.pos[drag.mv] = q; show(); } else if (drag.w) { const a = p.steps[ED.step][drag.h], f = st().pos[a[1]]; if (drag.w === 'e') a[2] = q; else if (a[0] === 's') return; else a[3] = [0, 1].map(i => +(2 * q[i] - (f[i] + a[2][i]) / 2).toFixed(2)); show(); } else { drag.to = q; show(actionPath([ED.tool === 'p' ? 'x' : ED.tool, drag.k, q], drag.from, {})); } };
  big.onpointerup = big.onpointercancel = () => { const d = drag; drag = null; if (!d) return; if (d.k && d.to && Math.hypot(d.to[0] - d.from[0], d.to[1] - d.from[1]) > .7) { const step = p.steps[ED.step];
      if (ED.tool === 'p') { const t = near(d.to, courtAt(p, ED.step + 1).pos, 1.3, d.k) || near(d.to, st().pos, 1.3, d.k); if (!t) { show(); return tip.textContent = 'Suelta el pase encima de un compañero.'; } mark(); p.steps[ED.step] = [...step.filter(a => a[0] !== 'p'), ['p', d.k, +t]]; }
      else { mark(); p.steps[ED.step] = [...step.filter(a => a[0] === 'p' || a[1] !== d.k), [ED.tool === 'c' && d.k === st().ball ? 'd' : ED.tool, d.k, d.to]]; } }
    tidy(p); editView(); };
  $$('[data-tool]').forEach(b => b.onclick = () => { ED.tool = b.dataset.tool; editView(); }); $$('[data-n]').forEach(b => b.onclick = () => { ED.step = +b.dataset.n; editView(); });
  $('#e-name').oninput = e => p.name = e.target.value; $('#e-note').oninput = e => p.note = e.target.value; $('#e-cat').onchange = e => p.cat = e.target.value; $('#e-ball').onchange = e => { mark(); p.ball = +e.target.value; tidy(p); editView(); };
  $('#e-add').onclick = () => { mark(); p.steps.push([]); ED.step = p.steps.length - 1; editView(); }; $('#e-clear').onclick = () => { mark(); p.steps[ED.step] = []; tidy(p); editView(); }; $('#e-rm').onclick = () => { mark(); p.steps.splice(ED.step, 1); ED.step = Math.max(0, ED.step - 1); tidy(p); editView(); };
  $('#e-undo').onclick = () => { [p.pos, p.steps, p.ball] = JSON.parse(ED.hist.pop()); ED.step = Math.min(ED.step, p.steps.length - 1); editView(); };
  $('#e-x').onclick = () => { ED = null; playbookView(); };
  $('#e-ok').onclick = () => { p.name = p.name.trim(); if (!p.name) { $('#e-name').focus(); return toast('Ponle un nombre a la jugada'); } while (p.steps.length > 1 && !p.steps.at(-1).length) p.steps.pop();
    change(() => { const i = S.plays.findIndex(x => x.id === p.id); if (i < 0) S.plays.push(p); else { const old = S.plays[i].name; S.plays[i] = p; if (old !== p.name) S.games.forEach(g => g.poss.forEach(q => { if (q.set === old) q.set = p.name; })); } }); U.pid = p.id; PV.n = 0; ED = null; playbookView(); toast('Jugada guardada'); };
}

/* ---------- Navegación ---------- */
const VIEWS = { video: filmView, listas: listsView, tendencias: tendView, playbook: () => ED ? editView() : playbookView() };
function route() {
  const k = location.hash.slice(1), v = VIEWS[k] ? k : 'video'; cancelAnimationFrame(anim);
  if (v !== 'video' && V.ad) { V.ad.destroy(); V.ad = null; V.gid = null; }
  document.body.dataset.v = v; $$('.top nav a').forEach(a => a.toggleAttribute('aria-current', a.hash === '#' + v)); VIEWS[v]();
}
addEventListener('hashchange', () => { route(); scrollTo(0, 0); });
route();
