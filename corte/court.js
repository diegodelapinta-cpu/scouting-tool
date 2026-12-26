// Dibujo de la pista y de las jugadas en SVG. El aro va arriba.
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const COURT_LINES = `<g class="paint"><rect x="5.05" y="0" width="4.9" height="5.8"/></g>
<g class="lines"><path d="M0 0H15V14H0Z"/><path d="M5.05 0V5.8H9.95V0"/><circle cx="7.5" cy="5.8" r="1.8"/>
<path d="M.9 0V2.99A6.75 6.75 0 0 0 14.1 2.99V0"/><path d="M6.25 1.2V1.575A1.25 1.25 0 0 0 8.75 1.575V1.2"/>
<path d="M6.6 1.2H8.4"/><circle cx="7.5" cy="1.575" r=".23"/></g>`;
const f2 = n => (+n).toFixed(2);

function actionPath(a, from, posAfter) {
  const [x1, y1] = from, to = a[0] === 'p' ? posAfter[a[2]] : a[2], c = a[0] === 'p' ? null : a[3];
  const near = c || from, back = Math.hypot(to[0] - near[0], to[1] - near[1]) || 1;
  const gap = a[0] === 'p' ? .62 : 0; // el pase se detiene antes del receptor
  const x2 = to[0] - (to[0] - near[0]) / back * gap, y2 = to[1] - (to[1] - near[1]) / back * gap;
  const ang = Math.atan2(to[1] - near[1], to[0] - near[0]);
  let d = c ? `M${f2(x1)} ${f2(y1)}Q${f2(c[0])} ${f2(c[1])} ${f2(x2)} ${f2(y2)}` : `M${f2(x1)} ${f2(y1)}L${f2(x2)} ${f2(y2)}`;
  if (a[0] === 'd') { // bote: línea ondulada
    const len = Math.hypot(x2 - x1, y2 - y1) * (c ? 1.2 : 1), n = Math.max(24, Math.round(len * 14));
    d = '';
    for (let i = 0; i <= n; i++) {
      const t = i / n, p = bez(from, c, [x2, y2], t), q = bez(from, c, [x2, y2], Math.min(1, t + .01)), o = bez(from, c, [x2, y2], Math.max(0, t - .01));
      const h = Math.hypot(q[0] - o[0], q[1] - o[1]) || 1, w = t > .9 ? 0 : Math.sin(t * len * 5.2) * .17;
      d += (i ? 'L' : 'M') + f2(p[0] - (q[1] - o[1]) / h * w) + ' ' + f2(p[1] + (q[0] - o[0]) / h * w);
    }
  }
  const pt = (r, da) => `${f2(x2 + Math.cos(ang + da) * r)} ${f2(y2 + Math.sin(ang + da) * r)}`;
  const end = a[0] === 's' ? `<path class="tip" d="M${pt(.5, Math.PI / 2)}L${pt(.5, -Math.PI / 2)}"/>`
    : `<path class="head" d="M${pt(.12, 0)}L${pt(.5, 2.65)}L${pt(.5, -2.65)}Z"/>`;
  return `<g class="act a-${a[0]}"><path d="${d}"/>${end}</g>`;
}
function chip(k, [x, y], ball) {
  return `<g class="pl${ball ? ' has' : ''}" data-k="${k}" transform="translate(${f2(x)} ${f2(y)})"><circle r=".56"/><text y=".24">${k}</text></g>`;
}
function defenders(pos) {
  return Object.values(pos).map(([x, y]) => {
    const h = hoopDist(x, y) || 1, r = Math.min(1.25, h * .45);
    return `<text class="x" x="${f2(x + (HOOP[0] - x) / h * r)}" y="${f2(y + (HOOP[1] - y) / h * r + .25)}">×</text>`;
  }).join('');
}
// n = paso que se dibuja; all = todos los pasos a la vez (miniatura).
function playSVG(play, n = 0, { all = false, def = false, cls = '', extra = '' } = {}) {
  const steps = all ? play.steps.map((_, i) => i) : [n];
  const { pos, ball } = courtAt(play, all ? 0 : n);
  const acts = steps.map(i => {
    const a0 = courtAt(play, i), a1 = courtAt(play, i + 1);
    return (play.steps[i] || []).map(a => actionPath(a, a0.pos[a[1]], a1.pos)).join('');
  }).join('');
  return `<svg class="court ${cls}" viewBox="-.8 -1 16.6 12.8" role="img" aria-label="${esc(play.name)}">${COURT_LINES}${def ? defenders(pos) : ''}${acts}${Object.keys(pos).map(k => chip(k, pos[k], +k === ball)).join('')}${extra}</svg>`;
}
