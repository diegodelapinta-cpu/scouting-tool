// Fuentes de vídeo con una interfaz común: YouTube, archivo local y partido de ejemplo animado.
const DEMO = (() => {
  const TEAMS = {
    a: { name: 'Faro Norte', color: '#2f55e6', ink: '#fff', pl: { 1: '4 Rivas', 2: '11 Okoye', 3: '7 Salcedo', 4: '21 Brandt', 5: '15 Mbaye' } },
    b: { name: 'Puerto Alto', color: '#e0592a', ink: '#fff', pl: { 1: '5 Luque', 2: '9 Ferrán', 3: '23 Duarte', 4: '32 Novak', 5: '44 Traoré' } },
  };
  const NATIVE = {
    'Horns, bloqueo directo': 'Bloqueo directo, continuación', 'Spain pick and roll': 'Salida de bloqueo', 'Floppy': 'Salida de bloqueo', 'Flex': 'Tiro tras recepción',
    'Corte UCLA': 'Corte', 'Princeton chin': 'Corte', 'Iverson': 'Bloqueo directo, continuación', 'Hammer': 'Tiro tras recepción', 'Pistol, mano a mano': 'Tiro tras recepción',
    'Drag': 'Transición', 'Fondo, caja': 'Corte', 'Banda, zipper': 'Bloqueo directo, continuación', 'Sobrecarga contra 2-3': 'Poste bajo',
  };
  const LIKES = { a: ['Horns, bloqueo directo', 'Horns, bloqueo directo', 'Spain pick and roll', 'Spain pick and roll', 'Corte UCLA', 'Iverson'], b: ['Flex', 'Princeton chin', 'Princeton chin', 'Iverson', 'Horns, bloqueo directo', 'Floppy'] };
  function build(d) {
    const base = PLAYBOOK.find(p => p.name === d.play), steps = base.steps.map(s => [...s]);
    if (d.end === 'solo') { steps[steps.length - 1] = steps[steps.length - 1].filter(a => a[0] !== 'p'); if (!steps[steps.length - 1].length) steps.pop(); }
    if (d.end > 0) steps.push([['p', courtAt(base, 99).ball, d.end]]);
    return { ...base, steps };
  }
  const IN = 2.2, STEP = 1.35, OUT = 2.3;
  function game() {
    let s = 253408; const R = () => (s = (s * 16807) % 2147483647) / 2147483647, pick = a => a[Math.floor(R() * a.length)];
    const poss = []; let t = 1, team = 'a', last = null;
    for (let q = 1; q <= 4; q++) {
      let clock = 600; team = q % 2 ? 'a' : 'b';
      for (let i = 0; i < 18; i++) {
        let start = !i ? (q === 1 ? 'Salto' : 'Saque de banda') : last.res === 'PER' ? (R() < .6 ? 'Robo' : 'Saque de banda') : /X$/.test(last.res) ? 'Rebote defensivo' : 'Tras canasta';
        if (i && R() < .13) start = 'Tras tiempo muerto'; else if (i && R() < .1) start = 'Saque de fondo';
        const zone = team === 'b' && R() < .22;
        const play = start === 'Tras tiempo muerto' ? (team === 'a' ? 'Hammer' : 'Floppy') : start === 'Saque de fondo' ? 'Fondo, caja' : start === 'Saque de banda' ? 'Banda, zipper'
          : start === 'Robo' ? 'Drag' : start === 'Rebote defensivo' && R() < .6 ? (team === 'a' ? 'Drag' : 'Pistol, mano a mano') : zone ? 'Sobrecarga contra 2-3' : pick(LIKES[team]);
        const pb = PLAYBOOK.find(p => p.name === play), fin = courtAt(pb, 99), lastPass = pb.steps.at(-1).find(a => a[0] === 'p');
        const open3 = Object.keys(fin.pos).filter(k => +k !== fin.ball && isThree(...fin.pos[k]));
        const inb = [pb.pos[pb.ball]].some(([x, y]) => y < 0 || x > 15) && courtAt(pb, pb.steps.length - 1).ball === pb.ball; // el que saca no puede tirar
        const r = R(), end = r < .56 || inb || start === 'Tras tiempo muerto' ? 'native' : r < .8 && open3.length ? +pick(open3) : lastPass ? 'solo' : 'native';
        const demo = { play, end }, st = courtAt(build(demo), 99), k = st.ball, [x, y] = st.pos[k], three = isThree(x, y), d = hoopDist(x, y);
        const screened = pb.steps.flat().some(a => a[0] === 's' && a[1] === 5) && pb.steps.flat().some(a => a[0] === 'd');
        const p = { id: 'd' + poss.length, q, team, start, type: end === 'native' ? NATIVE[play] : end === 'solo' ? (screened ? 'Bloqueo directo, manejador' : 'Aislamiento') : 'Tiro tras recepción',
          set: play, def: zone ? 'Zona 2-3' : 'Individual', cov: screened && !zone ? (team === 'a' ? pick(['Contención (drop)', 'Contención (drop)', 'Contención (drop)', 'Cambio']) : pick(['Cambio', 'Cambio', 'Flash (show)', 'Contención (drop)'])) : '',
          player: TEAMS[team].pl[k], or: R() < .1, ft: 0, note: '', star: false, demo };
        const z = R();
        if (z < .14) p.res = 'PER';
        else if (z < .24 && d < 4) { p.res = 'TL'; p.ft = Math.floor(R() * 2.4); }
        else {
          const made = R() < (d < 2 ? .6 : three ? (y < 3 ? .43 : .34) : .44);
          p.res = (three ? 'T3' : 'T2') + (made ? 'M' : 'X'); p.x = +(x + (R() - .5) * .5).toFixed(2); p.y = +(y + (R() - .5) * .5).toFixed(2);
          if (isThree(p.x, p.y) !== three) { p.x = x; p.y = y; }
        }
        const dur = IN + build(demo).steps.length * STEP + OUT;
        p.t0 = +t.toFixed(1); p.t1 = +(t + dur).toFixed(1); t += dur + .8;
        p.clock = clock; clock -= 14 + Math.floor(R() * 16); last = p; poss.push(p); team = team === 'a' ? 'b' : 'a';
      }
    }
    return { id: 'demo', a: TEAMS.a.name, b: TEAMS.b.name, date: '', comp: 'Partido de ejemplo', src: { type: 'demo' }, dur: Math.ceil(t), poss };
  }

  // Pista completa vista desde arriba: 'a' ataca a la izquierda y 'b' a la derecha.
  const K = 32, OX = 32, OY = 12;
  const map = (tm, [x, y]) => tm === 'a' ? [OX + y * K, OY + x * K] : [OX + (28 - y) * K, OY + (15 - x) * K];
  function floor(c) {
    c.fillStyle = '#1d1a18'; c.fillRect(0, 0, 960, 540);
    c.fillStyle = '#d9ae74'; c.fillRect(OX - 14, OY - 8, 28 * K + 28, 15 * K + 16);
    for (let i = 0; i < 31; i++) { c.fillStyle = i % 2 ? 'rgba(120,70,20,.07)' : 'rgba(255,240,210,.09)'; c.fillRect(OX - 14, OY - 8 + i * 16, 28 * K + 28, 16); }
    for (const tm of ['a', 'b']) {
      const P = p => map(tm, p), [x1, y1] = P([5.05, 0]), [x2, y2] = P([9.95, 5.8]);
      c.fillStyle = '#28418f'; c.fillRect(Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1));
      c.strokeStyle = '#fff'; c.lineWidth = 2; c.strokeRect(Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1));
      c.beginPath(); c.arc(...P([7.5, 5.8]), 1.8 * K, 0, 7); c.stroke();
      c.beginPath(); c.moveTo(...P([.9, 0]));
      const a0 = Math.atan2(2.99 - HOOP[1], .9 - 7.5), a1 = Math.atan2(2.99 - HOOP[1], 14.1 - 7.5);
      for (let i = 0; i <= 40; i++) { const g = a0 + (a1 - a0) * i / 40; c.lineTo(...P([7.5 + 6.75 * Math.cos(g), HOOP[1] + 6.75 * Math.sin(g)])); }
      c.lineTo(...P([14.1, 0])); c.stroke();
      c.lineWidth = 4; c.beginPath(); c.moveTo(...P([6.6, 1.2])); c.lineTo(...P([8.4, 1.2])); c.stroke();
      c.strokeStyle = '#ff6a2b'; c.lineWidth = 3; c.beginPath(); c.arc(...P(HOOP), 8, 0, 7); c.stroke();
    }
    c.strokeStyle = '#fff'; c.lineWidth = 2; c.strokeRect(OX, OY, 28 * K, 15 * K);
    c.beginPath(); c.moveTo(OX + 14 * K, OY); c.lineTo(OX + 14 * K, OY + 15 * K); c.stroke();
    c.beginPath(); c.arc(OX + 14 * K, OY + 7.5 * K, 1.8 * K, 0, 7); c.stroke();
  }
  let cache; // las posesiones originales del ejemplo, no las editadas
  function draw(c, t) {
    cache ||= game().poss;
    let i = cache.findIndex(p => p.t1 + .8 > t); if (i < 0) i = cache.length - 1;
    const p = cache[i], play = build(p.demo), n = play.steps.length, u = Math.max(0, Math.min(t, p.t1) - p.t0);
    floor(c);
    const inn = Math.min(1, u / IN), eas = 1 - (1 - inn) ** 2, fr = playFrame(play, Math.max(0, Math.min(n, (u - IN) / STEP)));
    const shift = q => [q[0], q[1] + (1 - eas) * (p.start === 'Saque de fondo' || p.start === 'Saque de banda' ? 1.2 : 11)];
    const def = TEAMS[p.team === 'a' ? 'b' : 'a'], off = TEAMS[p.team];
    const dot = ([x, y], tm, txt, r) => { c.fillStyle = 'rgba(40,20,0,.28)'; c.beginPath(); c.ellipse(x + 3, y + 5, r, r * .8, 0, 0, 7); c.fill(); c.fillStyle = tm.color; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 2; c.stroke(); c.fillStyle = tm.ink; c.font = '700 14px "Barlow Condensed",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt, x, y + 1); };
    for (const k in fr.pos) {
      const q = shift(fr.pos[k]); let g;
      if (p.def === 'Zona 2-3') { const z = { 1: [5.6, 6.4], 2: [9.4, 6.4], 3: [3.2, 3.2], 4: [11.8, 3.2], 5: [7.5, 3] }[k], b = fr.ball; g = [z[0] + (b[0] - 7.5) * .25, z[1] + (b[1] - 6) * .1]; }
      else { const h = hoopDist(...q) || 1, r = Math.min(1.3, h * .42); g = [q[0] + (7.5 - q[0]) / h * r, q[1] + (HOOP[1] - q[1]) / h * r]; }
      dot(map(p.team, g), def, def.pl[k].split(' ')[0], 12);
    }
    for (const k in fr.pos) dot(map(p.team, shift(fr.pos[k])), off, off.pl[k].split(' ')[0], 14);
    // balón: conducción, pase, tiro o pérdida
    let b = shift(fr.ball), lift = 0; const after = u - IN - n * STEP, done = after > 1;
    if (after > 0) {
      const f = Math.min(1, after);
      if (p.res === 'PER') b = [b[0] + f * 1.4, b[1] + f * 5];
      else if (p.res !== 'FIN') { b = bez(b, null, HOOP, f); lift = Math.sin(f * Math.PI) * 26; if (done && !RESULTS[p.res].made && p.res !== 'TL') { const g = Math.min(1, after - 1); b = [7.5 + g * 1.5, 1.6 + g * 2.2]; } }
    }
    const [bx, by] = map(p.team, b);
    c.fillStyle = '#f08a2c'; c.strokeStyle = '#4a2408'; c.lineWidth = 1.5; c.beginPath(); c.arc(bx, by - lift, 7 + lift * .08, 0, 7); c.fill(); c.stroke();
    // marcador
    const sc = { a: 0, b: 0 }; cache.slice(0, i).forEach(z => sc[z.team] += pts(z)); if (done) sc[p.team] += pts(p);
    const ck = Math.max(0, Math.round(p.clock - u)), bar = (x, w, col, txt, al, ink = '#fff') => { c.fillStyle = col; c.fillRect(x, 500, w, 32); c.fillStyle = ink; c.textAlign = al; c.font = '700 20px "Barlow Condensed",sans-serif'; c.textBaseline = 'middle'; c.fillText(txt, al === 'left' ? x + 12 : x + w / 2, 517); };
    bar(230, 150, TEAMS.a.color, TEAMS.a.name, 'left'); bar(380, 50, '#fff', sc.a, 'center', '#15161a'); bar(430, 100, '#15161a', `${QNAMES[p.q]}  ${Math.floor(ck / 60)}:${String(ck % 60).padStart(2, '0')}`, 'center');
    bar(530, 50, '#fff', sc.b, 'center', '#15161a'); bar(580, 150, TEAMS.b.color, TEAMS.b.name, 'left');
    if (done) { const w = 150, m = p.team === 'a' ? 230 : 580; bar(m, w, 'rgba(0,0,0,.001)', '', 'left'); c.fillStyle = '#15161a'; c.fillRect(m, 470, w, 28); c.fillStyle = '#fff'; c.font = '600 16px "Barlow Condensed",sans-serif'; c.textAlign = 'left'; c.fillText(RESULTS[p.res].name + (p.ft ? ` (${p.ft})` : ''), m + 12, 485); }
  }
  return { game, draw, build };
})();

function demoPlayer(box, dur) {
  const cv = document.createElement('canvas'); cv.width = 960; cv.height = 540; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'Animación del partido de ejemplo'); box.append(cv);
  const c = cv.getContext('2d'); let t = 0, on = false, rate = 1, prev = 0, raf = 0, dead = false;
  const paint = () => DEMO.draw(c, t);
  const loop = now => { if (!on || dead) return; t = Math.min(dur, t + (now - prev) / 1000 * rate); prev = now; paint(); if (t >= dur) on = false; else raf = requestAnimationFrame(loop); };
  paint(); document.fonts?.ready.then(() => dead || paint());
  return { play() { if (on) return; on = true; prev = performance.now(); raf = requestAnimationFrame(loop); }, pause() { on = false; cancelAnimationFrame(raf); }, seek(x) { t = Math.max(0, Math.min(dur, x)); paint(); }, time: () => t, dur: () => dur, playing: () => on, rate(r) { rate = r; }, destroy() { dead = true; on = false; box.replaceChildren(); } };
}

function filePlayer(box, url, onMsg) {
  const v = document.createElement('video'); v.playsInline = true; v.preload = 'auto'; v.src = url; box.append(v);
  let want = null; v.onloadedmetadata = () => { if (want != null) v.currentTime = want; want = null; };
  v.onerror = () => onMsg('El navegador no puede abrir este vídeo. Prueba con un MP4 (H.264).');
  return { play() { v.play().catch(() => {}); }, pause() { v.pause(); }, seek(x) { if (v.readyState) v.currentTime = Math.max(0, x); else want = x; }, time: () => want ?? v.currentTime, dur: () => v.duration || 0, playing: () => !v.paused, rate(r) { v.playbackRate = r; }, destroy() { v.pause(); v.removeAttribute('src'); v.load(); box.replaceChildren(); } };
}

let ytApi;
function loadYT() {
  return ytApi ||= new Promise((ok, no) => {
    if (window.YT?.Player) return ok(window.YT);
    const fail = () => { ytApi = null; no(new Error('yt')); }, timer = setTimeout(fail, 10000);
    window.onYouTubeIframeAPIReady = () => { clearTimeout(timer); ok(window.YT); };
    const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; s.onerror = () => { clearTimeout(timer); fail(); }; document.head.append(s);
  });
}
function ytPlayer(box, id, onMsg) {
  let p = null, ready = false, dead = false, queue = [], want = 0, wantRate = 1;
  const host = document.createElement('div'); box.append(host);
  const run = f => ready ? f() : queue.push(f);
  loadYT().then(YT => {
    if (dead) return;
    p = new YT.Player(host, {
      width: '100%', height: '100%', videoId: id, playerVars: { playsinline: 1, rel: 0, disablekb: 1, fs: 0, ...(location.origin.startsWith('http') ? { origin: location.origin } : {}) },
      events: {
        onReady() { ready = true; queue.splice(0).forEach(f => f()); },
        onError(e) {
          onMsg({ 2: 'El enlace no parece un vídeo de YouTube válido.', 100: 'El vídeo no existe o es privado. Los vídeos ocultos sí funcionan.', 101: 'El dueño de este vídeo no permite verlo fuera de YouTube. Descárgalo si tienes derecho a hacerlo y ábrelo como archivo, o usa otra copia.', 150: 'El dueño de este vídeo no permite verlo fuera de YouTube. Descárgalo si tienes derecho a hacerlo y ábrelo como archivo, o usa otra copia.', 153: 'YouTube no reconoce esta página. Abre la app desde su dirección web, no como archivo suelto.' }[e.data] || `YouTube ha dado el error ${e.data}.`);
        },
      },
    });
  }).catch(() => dead || onMsg('YouTube está bloqueado en esta página. Abre la app desde su dirección web, o usa un vídeo de tu equipo.'));
  return {
    play() { run(() => p.playVideo()); }, pause() { run(() => p.pauseVideo()); }, seek(x) { want = Math.max(0, x); run(() => p.seekTo(want, true)); },
    time: () => ready ? p.getCurrentTime() || 0 : want, dur: () => ready ? p.getDuration() || 0 : 0, playing: () => ready && [1, 3].includes(p.getPlayerState()),
    rate(r) { wantRate = r; run(() => p.setPlaybackRate(wantRate)); }, destroy() { dead = true; try { p?.destroy(); } catch {} box.replaceChildren(); },
  };
}
function ytId(s) {
  s = s.trim(); if (/^[\w-]{11}$/.test(s)) return s;
  try { const u = new URL(/^https?:/.test(s) ? s : 'https://' + s), h = u.hostname.replace(/^(www|m|music)\./, ''); let id = null;
    if (h === 'youtu.be') id = u.pathname.slice(1, 12);
    else if (h === 'youtube.com' || h === 'youtube-nocookie.com') id = u.searchParams.get('v') || u.pathname.match(/^\/(?:embed|shorts|live|v)\/([\w-]{11})/)?.[1];
    return /^[\w-]{11}$/.test(id || '') ? id : null; } catch { return null; }
}
