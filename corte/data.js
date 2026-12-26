// Vocabulario de etiquetas, jugadas de partida y cálculo de estadísticas.
const FIELDS = {
  start: { name: 'Inicio', opts: ['Rebote defensivo', 'Tras canasta', 'Robo', 'Saque de fondo', 'Saque de banda', 'Tras tiempo muerto', 'Salto'] },
  type: { name: 'Finalización', opts: ['Transición', 'Bloqueo directo, manejador', 'Bloqueo directo, continuación', 'Tiro tras recepción', 'Aislamiento', 'Poste bajo', 'Salida de bloqueo', 'Mano a mano', 'Corte', 'Rebote ofensivo', 'Otra'] },
  def: { name: 'Defensa', opts: ['Individual', 'Zona 2-3', 'Zona 3-2', 'Press', 'Mixta'] },
  cov: { name: 'Defensa del bloqueo', opts: ['Contención (drop)', 'Cambio', 'Flash (show)', '2 contra 1 (blitz)', 'Por detrás (under)', 'Negar centro (ice)'] },
};
const RESULTS = {
  T2M: { name: '2 anotado', short: '+2', key: '1', pts: 2, shot: 2, made: true },
  T2X: { name: '2 fallado', short: '2 fallado', key: '2', pts: 0, shot: 2 },
  T3M: { name: '3 anotado', short: '+3', key: '3', pts: 3, shot: 3, made: true },
  T3X: { name: '3 fallado', short: '3 fallado', key: '4', pts: 0, shot: 3 },
  TL: { name: 'Tiros libres', short: 'TL', key: '5', pts: 0 },
  PER: { name: 'Pérdida', short: 'Pérdida', key: '6', pts: 0 },
  FIN: { name: 'Fin de cuarto', short: 'Fin', key: '7', pts: 0 },
};
const QNAMES = { 1: '1C', 2: '2C', 3: '3C', 4: '4C', 5: 'PR1', 6: 'PR2', 7: 'PR3' };
const pts = p => (RESULTS[p.res]?.pts || 0) + (+p.ft || 0);

// Medidas FIBA en metros. Aro arriba, x de 0 a 15.
const HOOP = [7.5, 1.575];
const hoopDist = (x, y) => Math.hypot(x - HOOP[0], y - HOOP[1]);
const isThree = (x, y) => (y < 2.99 ? x < 0.9 || x > 14.1 : hoopDist(x, y) > 6.75);
function zoneOf(x, y) {
  if (isThree(x, y)) return y < 2.99 ? 'Triple de esquina' : 'Triple frontal';
  if (hoopDist(x, y) < 2) return 'Bajo aro';
  return x > 5.05 && x < 9.95 && y < 5.8 ? 'Resto de la zona' : 'Media distancia';
}

function statsOf(list) {
  const s = { n: list.length, pts: 0, fga: 0, fgm: 0, t2a: 0, t2m: 0, t3a: 0, t3m: 0, tov: 0, or: 0, tlp: 0, ft: 0 };
  for (const p of list) {
    const r = RESULTS[p.res];
    s.pts += pts(p); s.ft += +p.ft || 0;
    if (p.or) s.or++;
    if (p.res === 'PER') s.tov++;
    if (p.res === 'TL') s.tlp++;
    if (r?.shot) {
      s.fga++; s['t' + r.shot + 'a']++;
      if (r.made) { s.fgm++; s['t' + r.shot + 'm']++; }
    }
  }
  s.ppp = s.n ? s.pts / s.n : null;
  s.efg = s.fga ? (s.fgm + 0.5 * s.t3m) / s.fga : null;
  s.tovp = s.n ? s.tov / s.n : null;
  s.t3p = s.fga ? s.t3a / s.fga : null;
  s.orp = s.n ? s.or / s.n : null;
  return s;
}
const pc = v => v == null ? '–' : Math.round(v * 100) + '%';
const dec = v => v == null ? '–' : v.toFixed(2).replace('.', ',');

/* Una jugada = posiciones iniciales + pasos. Acciones:
   ['p',de,a] pase · ['c',j,[x,y],[cx,cy]?] corte · ['d',j,[x,y],[cx,cy]?] bote · ['s',j,[x,y]] bloqueo */
const PLAYBOOK = [
  { name: 'Horns, bloqueo directo', cat: 'Contra individual', note: 'El 5 bloquea y continúa; el 4 se abre arriba para el pase corto.', ball: 1,
    pos: { 1: [7.5, 9.6], 2: [0.6, 1.7], 3: [14.4, 1.7], 4: [5, 5.8], 5: [10, 5.8] },
    steps: [[['s', 5, [8.5, 8.7]]], [['d', 1, [11.3, 6.9], [10, 9.6]], ['c', 5, [8.1, 2.7]], ['c', 4, [4.6, 8.4]]], [['p', 1, 5]]] },
  { name: 'Spain pick and roll', cat: 'Contra individual', note: 'El 2 bloquea por la espalda al defensor del 5 y sale al triple.', ball: 1,
    pos: { 1: [7.5, 9.8], 2: [7.2, 3.4], 3: [0.6, 1.7], 4: [14.4, 1.7], 5: [9.8, 7] },
    steps: [[['s', 5, [8.5, 8.9]]], [['d', 1, [11, 7.1], [10.2, 9.7]], ['s', 2, [7.7, 5.6]]], [['c', 5, [8.3, 2.5]], ['c', 2, [6.3, 8.7]]], [['p', 1, 2]]] },
  { name: 'Floppy', cat: 'Contra individual', note: 'El tirador elige lado saliendo de los bloqueos bajos.', ball: 1,
    pos: { 1: [7.5, 9.2], 2: [7.9, 2.5], 3: [6.9, 1.2], 4: [4.4, 2.8], 5: [10.6, 2.8] },
    steps: [[['s', 4, [3.7, 3.5]], ['s', 5, [11.3, 3.5]]], [['c', 2, [13.4, 6.3], [12.6, 1.2]], ['c', 3, [1.6, 6.3], [2.4, 0.8]]], [['p', 1, 2]]] },
  { name: 'Flex', cat: 'Contra individual', note: 'Bloqueo de línea de fondo y bloqueo al bloqueador.', ball: 1,
    pos: { 1: [10.7, 8.8], 2: [4.3, 8.8], 3: [14.4, 1.7], 4: [0.6, 1.7], 5: [10.3, 2.8] },
    steps: [[['p', 1, 2]], [['s', 5, [12, 2.4]]], [['c', 3, [5.3, 2.5], [9.6, 0.4]]], [['s', 1, [11.3, 3.8]]], [['c', 5, [10.6, 8.6], [9.6, 5.6]]], [['p', 2, 5]]] },
  { name: 'Corte UCLA', cat: 'Contra individual', note: 'Pase al ala y corte del base por el bloqueo del poste alto.', ball: 1,
    pos: { 1: [8.6, 9.4], 2: [13.4, 6.4], 3: [1.6, 6.4], 4: [4.3, 2.8], 5: [9.9, 5.9] },
    steps: [[['p', 1, 2]], [['s', 5, [9.2, 7.4]]], [['c', 1, [10.2, 2.7], [10.8, 6]]], [['p', 2, 1]]] },
  { name: 'Princeton chin', cat: 'Contra individual', note: 'Inversión del balón y puerta atrás con bloqueo ciego.', ball: 1,
    pos: { 1: [4.3, 8.8], 2: [10.7, 8.8], 3: [13.5, 5.6], 4: [1.5, 5.6], 5: [5.2, 5.6] },
    steps: [[['p', 1, 2]], [['p', 2, 3], ['s', 5, [5.4, 7.4]]], [['c', 1, [9, 2.5], [6.4, 5]]], [['p', 3, 1]]] },
  { name: 'Iverson', cat: 'Contra individual', note: 'El 2 cruza por encima de los dos codos y juega bloqueo directo.', ball: 1,
    pos: { 1: [7.5, 10], 2: [1.5, 6.6], 3: [13.6, 5.2], 4: [5, 5.9], 5: [10, 5.9] },
    steps: [[['c', 2, [13.4, 7.2], [7.5, 8.4]], ['c', 3, [1.4, 4.6], [7.5, 1.6]]], [['p', 1, 2]], [['s', 5, [12.1, 7.4]]], [['d', 2, [9, 4.9], [11.4, 8.6]], ['c', 5, [11.3, 2.6]]], [['p', 2, 5]]] },
  { name: 'Hammer', cat: 'Contra individual', note: 'Penetración por fondo y pase a la esquina contraria.', ball: 1,
    pos: { 1: [12.4, 8.2], 2: [1.5, 6.2], 3: [6.4, 9.4], 4: [4.6, 5], 5: [10.4, 6] },
    steps: [[['s', 5, [12.2, 6.8]]], [['d', 1, [11.4, 1.3], [14.9, 4.2]], ['s', 4, [2.6, 4.6]]], [['c', 2, [0.6, 1.7], [0.7, 4.6]]], [['p', 1, 2]]] },
  { name: 'Pistol, mano a mano', cat: 'Transición', note: 'Entrega en banda y bloqueo directo enseguida.', ball: 1,
    pos: { 1: [11.8, 10.6], 2: [13.8, 6], 3: [0.6, 1.7], 4: [3.4, 8.4], 5: [8.4, 6.4] },
    steps: [[['d', 1, [12.8, 8.2]]], [['p', 1, 2]], [['s', 5, [12, 6.6]], ['c', 1, [14.4, 2]]], [['d', 2, [9, 5.8], [11.6, 8.6]], ['c', 5, [10.4, 2.6]]], [['p', 2, 4]]] },
  { name: 'Drag', cat: 'Transición', note: 'Bloqueo directo del primer grande que llega.', ball: 1,
    pos: { 1: [9.6, 11], 2: [0.6, 1.7], 3: [14.4, 1.7], 4: [3.8, 9.4], 5: [6.8, 8.6] },
    steps: [[['s', 5, [8.7, 9.8]]], [['d', 1, [5.9, 5.4], [6.6, 9.9]], ['c', 5, [9, 2.6]]], [['p', 1, 5]]] },
  { name: 'Fondo, caja', cat: 'Saque de fondo', note: 'Bloqueo diagonal para el 5 y salida del bloqueador.', ball: 1,
    pos: { 1: [4, -0.3], 2: [5, 2.9], 3: [10, 5.8], 4: [5, 5.8], 5: [10, 2.9] },
    steps: [[['s', 2, [8.9, 3.4]], ['c', 3, [13.8, 6.4]]], [['c', 5, [5.4, 2.1], [7.6, 3.6]], ['s', 4, [7.6, 5]]], [['c', 2, [7, 8.7], [9.2, 6.8]]], [['p', 1, 5]]] },
  { name: 'Banda, zipper', cat: 'Saque de banda', note: 'El 1 sube por el bloqueo, recibe y juega con el 5.', ball: 3,
    pos: { 1: [10.2, 2.6], 2: [0.6, 1.7], 3: [15.2, 8.4], 4: [3.8, 7.4], 5: [10, 6] },
    steps: [[['s', 5, [9.9, 4.4]]], [['c', 1, [9.2, 9.3], [8.4, 6]]], [['p', 3, 1]], [['s', 5, [8.2, 8.7]], ['c', 3, [14.2, 5]]], [['d', 1, [5.4, 6.2], [6.6, 9.6]], ['c', 5, [7.6, 2.8]]], [['p', 1, 5]]] },
  { name: 'Sobrecarga contra 2-3', cat: 'Contra zona', note: 'Corre el fondo el 4 y el 5 cae al hueco.', ball: 1,
    pos: { 1: [7.5, 9.4], 2: [1.5, 6.6], 3: [13.5, 6.6], 4: [2.6, 1.8], 5: [7.5, 5.4] },
    steps: [[['p', 1, 3], ['c', 4, [14.4, 1.7], [8, -0.4]]], [['p', 3, 4], ['c', 1, [11.2, 8.8]]], [['c', 5, [10, 2.8]], ['c', 2, [4.6, 8.4]]], [['p', 4, 5]]] },
];
const PLAY_CATS = ['Contra individual', 'Contra zona', 'Transición', 'Saque de fondo', 'Saque de banda'];

// Estado de la pista (posiciones y quién tiene el balón) antes del paso n.
function courtAt(play, n) {
  const pos = {}; for (const k in play.pos) pos[k] = [...play.pos[k]];
  let ball = play.ball;
  for (const step of play.steps.slice(0, n)) for (const a of step) {
    if (a[0] === 'p') ball = a[2]; else pos[a[1]] = [...a[2]];
  }
  return { pos, ball };
}
const bez = (a, c, b, t) => c
  ? [0, 1].map(i => (1 - t) ** 2 * a[i] + 2 * t * (1 - t) * c[i] + t * t * b[i])
  : [0, 1].map(i => a[i] + (b[i] - a[i]) * t);
// Fotograma de la jugada: u va de 0 al número de pasos.
function playFrame(play, u) {
  const n = Math.min(Math.floor(u), play.steps.length), f = u - n;
  const { pos, ball } = courtAt(play, n), from = { ...pos };
  const out = { pos, ball: null, holder: ball }, step = play.steps[n];
  const e = f < .5 ? 2 * f * f : 1 - (-2 * f + 2) ** 2 / 2;
  let pass = null;
  if (step) for (const a of step) {
    if (a[0] === 'p') pass = a; else pos[a[1]] = bez(from[a[1]], a[3], a[2], e);
  }
  if (pass) out.ball = bez(from[pass[1]], null, pos[pass[2]], e);
  else out.ball = [pos[ball][0] + .42, pos[ball][1] + .3];
  return out;
}
