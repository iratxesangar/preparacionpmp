{
const $ = s => document.querySelector(s), A = $('#app'), dlg = $('#dlg');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const DOM = { P: 'Personas', R: 'Procesos', N: 'Entorno de negocio' }, ENF = { P: 'Predictivo', A: 'Ágil', H: 'Híbrido' };
const MOT = ['Leí mal la pregunta', 'Primera acción equivocada', 'Autoridad o gobernanza', 'Concepto o fórmula', 'Dudé entre dos opciones', 'Adiviné', 'Falta de tiempo'];
const SEG = 80, DIA = 30, AVISO = 90;
// Dónde repasar: apartados comprobados en los apuntes y en el PMBOK 8 en español
const REF = {
  'Conflictos': 'Tema 2, Bloque 3; PMBOK 8, Guía 2.6.2.4 (Liderar al equipo)', 'Interesados': 'Tema 2, Bloque 5; PMBOK 8, Guía 2.5',
  'Equipo y liderazgo': 'Tema 2, Bloques 1 y 6; PMBOK 8, Guía 2.6.2.4 y Estándar 3.6', 'Comunicación': 'Tema 2, Bloque 4; PMBOK 8, Guía 2.5.2.5',
  'Alcance': 'Tema 3, Bloque B; PMBOK 8, Guía 2.2', 'Cronograma': 'Tema 3, Bloque C; PMBOK 8, Guía 2.3', 'Costes y EVM': 'Tema 3, Bloque D; PMBOK 8, Guía 2.4 y Tabla 5-1',
  'Calidad': 'Tema 3, Bloque F; PMBOK 8, Guía 2.1.6.5 y Estándar 3.5', 'Recursos': 'Tema 3, Bloque E; PMBOK 8, Guía 2.6', 'Adquisiciones': 'Tema 4, Bloque D; PMBOK 8, Guía 2.1.6.3',
  'Riesgos': 'Tema 3, Bloque G; PMBOK 8, Guía 2.7', 'Cambios': 'Tema 3, Bloque H; PMBOK 8, Guía 2.1.6.8', 'Gobernanza y cumplimiento': 'Tema 5, Bloque C; PMBOK 8, Guía 2.1',
  'Valor y beneficios': 'Tema 5, Bloque B; PMBOK 8, Estándar 3.4', 'Cambio organizacional': 'Tema 5, Bloque E; Tema 2, Bloque 8', 'Ágil e híbrido': 'Tema 4, Bloques F, G y H; PMBOK 8, Estándar 4.2',
  'Cierre': 'PMBOK 8, Guía 2.1.6.9', 'Otro': 'Tema 4, Bloque C; Tema 5, Bloque D'
};
const ref = q => q.id === 'G-eacs' ? 'PMBOK 8, Tabla 5-1 (no está en tus apuntes)' : REF[q.t];

/* ---------- datos y guardado ---------- */
let BANCO = [], BQ = {}, CASOS = {}, SES = {}, CUR = null, view = 'inicio', arg = null, db = null, sync = 'local', copied = '', aviso = '';
const LS = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)) } catch {} } };
let alFinal = LS.get('pmp-final', true), EXAMEN = LS.get('pmp-examen', '');
const WEB = !window.claude; // fuera de Claude: la app se instala en el móvil y guarda solo en él
const day = d => { d = new Date(d); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') };
const noon = s => new Date(s + 'T12:00'), fmtD = s => s.split('-').reverse().join('/');
const cola = new Map(); let busy = false;
async function pump() {
  if (busy || !db) return; busy = true;
  while (cola.size) {
    const [p, d] = cola.entries().next().value; cola.delete(p);
    try { await db.doc(p).set(d); if (SES[d.id] && SES[d.id].mod === d.mod) { delete SES[d.id]._p; LS.set('pmp-ses', SES) } sync = 'ok' }
    catch (e) { sync = 'error'; if (!cola.has(p)) cola.set(p, d); if (e?.code !== 'revoked') setTimeout(pump, 20000); break }
  }
  busy = false;
}
const put = (p, d) => { const c = JSON.parse(JSON.stringify(d)); delete c._p; cola.set(p, c); pump() };
const saveSes = s => { s.mod = Date.now(); s._p = 1; SES[s.id] = s; LS.set('pmp-ses', SES); put('sesiones/' + s.id, s) };
let tc = 0;
const saveCur = (now) => { if (CUR) CUR.mod = Date.now(); const d = CUR || { vacio: true, mod: Date.now() }; LS.set('pmp-cur', d); clearTimeout(tc); tc = setTimeout(() => put('estado/encurso', d), now ? 0 : 1500) };
async function conectar() {
  db = await window.claude?.use?.('db') ?? null; if (!db) return;
  const err = () => { sync = 'error' };
  db.collection('sesiones').onSnapshot(sn => {
    if (sn.metadata.fromCache) return;
    let ch = 0;
    for (const d of sn.docs) { const r = d.data(), l = SES[d.id]; if (!l || r.mod > l.mod) { SES[d.id] = JSON.parse(JSON.stringify(r)); ch = 1 } }
    for (const s of Object.values(SES)) if (s._p && !cola.has('sesiones/' + s.id)) put('sesiones/' + s.id, s);
    sync = 'ok'; if (ch) { LS.set('pmp-ses', SES); if (['inicio', 'diario', 'fallos', 'progreso'].includes(view)) render() }
  }, err);
  try {
    const s = await db.doc('estado/encurso').get(), r = s.exists && s.data(), l = LS.get('pmp-cur', null);
    if (r && view !== 'test' && r.mod > (l?.mod || 0)) { CUR = r.vacio ? null : JSON.parse(JSON.stringify(r)); LS.set('pmp-cur', r); if (view === 'inicio') render() }
  } catch { err() }
}

/* ---------- cálculos sobre lo hecho ---------- */
const lista = () => Object.values(SES).sort((a, b) => a.fin - b.fin);
const items = () => lista().flatMap(s => s.items.map(i => ({ ...i, s })));
const qOf = i => i.g || BQ[i.q];
function vistas() { const v = {}; for (const i of items()) { const x = v[i.q] ||= { n: 0, u: 0 }; x.n++; x.u = i.s.fin } return v }
function pendientes() {
  const H = {}; for (const s of lista()) H[s.dia] = (H[s.dia] || 0) + s.items.filter(i => i.r != null).length;
  const hoy = day(Date.now()), ds = Object.keys(H).sort(); let p = 0;
  if (ds.length) for (let d = noon(ds[0]); day(d) < hoy; d.setDate(d.getDate() + 1)) p = Math.max(0, p + DIA - (H[day(d)] || 0));
  return { atras: p, hechas: H[hoy] || 0, quedan: Math.max(0, p + DIA - (H[hoy] || 0)) };
}
function fallos() { // último resultado de cada pregunta: fallo o duda
  const u = {}; for (const i of items()) u[i.q] = i;
  return Object.values(u).filter(i => qOf(i) && (!i.ok || i.duda)).sort((a, b) => b.s.fin - a.s.fin);
}

function dias() { // lo hecho cada día, del más reciente al más antiguo
  const H = {}; for (const s of lista()) { const x = H[s.dia] ||= { it: [], seg: 0 }; x.seg += s.seg; x.it.push(...s.items.map((i, k) => ({ ...i, s, k }))) }
  return H;
}
function areas(l) { // temas con fallos o dudas, primero los que más fallan
  const g = {}; for (const i of l) { const x = g[i.tema] ||= { t: i.tema, d: i.d, n: 0, mal: 0, du: 0 }; x.n++; if (!i.ok) x.mal++; else if (i.duda) x.du++ }
  return Object.values(g).filter(x => x.mal + x.du).sort((a, b) => b.mal - a.mal || b.mal / b.n - a.mal / a.n || b.du - a.du);
}
const cuenta = l => ({ n: l.length, ok: l.filter(i => i.ok).length, du: l.filter(i => i.ok && i.duda).length, bl: l.filter(i => i.r == null).length });

/* ---------- selección ---------- */
const mez = a => { a = [...a]; for (let i = a.length; i > 1;) { const j = Math.floor(Math.random() * i--);[a[i], a[j]] = [a[j], a[i]] } return a };
function elige(pool, n) { const v = vistas(); return mez(pool).sort((a, b) => (v[a.id]?.n || 0) - (v[b.id]?.n || 0) || (v[a.id]?.u || 0) - (v[b.id]?.u || 0)).slice(0, n) }
const sueltas = d => BANCO.filter(q => !q.cs && (!d || q.d === d));
const delCaso = c => BANCO.filter(q => q.cs === c);
function casosOrden() { const v = vistas(), n = c => Math.max(0, ...delCaso(c).map(q => (v[q.id]?.n || 0) * 1e14 + (v[q.id]?.u || 0))); return mez(Object.keys(CASOS)).sort((a, b) => n(a) - n(b)) }
function delDia(n) { // reparto del examen: 33 % Personas, 41 % Procesos, 26 % Entorno. Con 20 o más, empieza por un caso e incluye 2 de cálculo
  const c = n >= 20 ? delCaso(casosOrden()[0]) : [], k = n >= 20 ? CALC.serie(2) : [], P = Math.round(n * .33), N = Math.round(n * .26), obj = { P, R: n - P - N, N };
  for (const q of [...c, ...k]) obj[q.d]--;
  return [...c, ...mez([...k, ...Object.keys(obj).flatMap(d => elige(sueltas(d), Math.max(0, obj[d])))])];
}
const tanda = () => Math.min(DIA, pendientes().quedan || DIA);
const MODOS = {
  dia: () => { const n = tanda(); return [n + ' del día', delDia(n)] },
  diez: () => ['Bloque de 10', delDia(10)],
  caso: () => { const c = casosOrden()[0]; return ['Caso: ' + CASOS[c].ti, delCaso(c)] },
  corto: () => ['Simulacro corto', [...casosOrden().slice(0, 4).flatMap(delCaso), ...mez([...elige(sueltas('P'), 12), ...elige(sueltas('R'), 17), ...elige(sueltas('N'), 11)])], { sim: 1, cortes: [20, 40] }],
  calculo: () => ['Cálculo', CALC.serie(10)],
  P: () => ['Personas', elige(sueltas('P'), 10)], R: () => ['Procesos', elige(sueltas('R'), 10)], N: () => ['Entorno de negocio', elige(sueltas('N'), 10)],
  repaso: () => ['Repaso de fallos', mez(fallos()).slice(0, 10).map(i => i.g ? CALC.make(i.q.slice(2)) : BQ[i.q])]
};
function empezar(m) {
  const [ti, qs, x = {}] = MODOS[m](); if (!qs.length) return;
  CUR = { id: 's' + Date.now().toString(36), modo: m, ti, ...x, fb: !x.sim && !alFinal, ini: Date.now(), i: 0, min: 0, used: 0, last: Date.now(), lim: qs.length * SEG * 1000,
    qs: qs.map(q => ({ q: q.id, ...(q.id.startsWith('G-') ? { g: q } : {}), ord: mez((q.o || q.m || []).map((_, i) => i)), r: null, duda: false, t: 0 })) };
  saveCur(1); go('test');
}

/* ---------- respuestas ---------- */
const cs = q => q.c || 1, L = i => 'ABCDE'[i];
const vacia = r => r == null || (Array.isArray(r) && !r.some(x => x != null && x !== ''));
function bien(q, r) {
  if (vacia(r)) return false;
  if (q.o) return r.length === cs(q) && r.every(i => i < cs(q));
  if (q.m) return q.m.every((p, i) => r[i] === p[1]);
  return JSON.stringify(r) === JSON.stringify([].concat(q.hot));
}
const letras = (q, it, r) => q.o ? r.map(x => L(it.ord.indexOf(x))).sort().join(', ') : q.m ? r.map((x, i) => (i + 1) + ': ' + (x || '—')).join('; ') : donde(q, r);
const donde = (q, r) => q.fig.k === 'matriz' ? `${q.fig.v[r[0]]} / ${q.fig.h[r[1]]}` : 'Día ' + q.fig.x[r[0]];
const mia = (q, it) => vacia(it.r) ? 'Sin responder' : letras(q, it, it.r);
const buena = (q, it) => letras(q, it, q.o ? [...Array(cs(q)).keys()] : q.m ? q.m.map(p => p[1]) : [].concat(q.hot));

/* ---------- figuras ---------- */
function fig(f, it, q, rev) {
  if (!f) return '';
  const hot = q?.hot != null, sel = JSON.stringify(it?.r), good = JSON.stringify([].concat(q?.hot));
  if (f.k === 'tabla') return `<div class="scroll"><table><thead><tr>${f.h.map(x => `<th>${esc(x)}</th>`).join('')}</tr></thead><tbody>${f.f.map(r => `<tr>${r.map(x => `<td>${esc(x)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  if (f.k === 'matriz') return `<div class="mx"><span></span>${f.h.map(x => `<span>${esc(x)}</span>`).join('')}${f.v.map((v, r) => `<span>${esc(v)}</span>` + f.h.map((h, c) => { const k = JSON.stringify([r, c]); return `<button data-a="hot" data-v="${k}" ${rev ? 'disabled' : ''} aria-label="Probabilidad ${esc(v)}, impacto ${esc(h)}" class="${k === sel ? 's' : ''} ${rev && k === good ? 'g' : ''}"></button>` }).join('')).join('')}</div>`;
  const W = 340, H = 210, l = 34, b = 178, n = f.x.length, mx = Math.max(...(f.v || f.s.flatMap(s => s[1]))), top = Math.ceil(mx / 10) * 10;
  const y = v => b - v / top * (b - 14), x = i => f.k === 'barras' ? l + (i + .5) * (W - l) / n : l + 8 + i * (W - l - 26) / (n - 1);
  let g = [0, .5, 1].map(k => `<line x1="${l}" x2="${W}" y1="${y(top * k)}" y2="${y(top * k)}" stroke="var(--rule)"/><text x="${l - 6}" y="${y(top * k) + 4}" text-anchor="end">${top * k}</text>`).join('') + f.x.map((t, i) => `<text x="${x(i)}" y="${b + 17}" text-anchor="middle">${esc(t)}</text>`).join('');
  if (f.k === 'barras') g += f.v.map((v, i) => `<rect x="${x(i) - 17}" width="34" y="${y(v)}" height="${b - y(v)}" fill="var(--teal)"/><text x="${x(i)}" y="${y(v) - 5}" text-anchor="middle" style="fill:var(--ink)">${v}</text>`).join('');
  else {
    f.s.forEach((s, j) => { g += `<polyline points="${s[1].map((v, i) => x(i) + ',' + y(v)).join(' ')}" fill="none" stroke="${j ? 'var(--link)' : 'var(--mut)'}" stroke-width="${j ? 3 : 1.5}" ${j ? '' : 'stroke-dasharray="5 4"'}/>`; });
    f.s[1][1].forEach((v, i) => { const k = JSON.stringify([i]), on = k === sel; g += `<g ${hot && !rev ? `class="pt" data-a="hot" data-v="${k}" role="button" tabindex="0" aria-label="Día ${esc(f.x[i])}, ${v} puntos"` : ''}>${hot ? `<circle cx="${x(i)}" cy="${y(v)}" r="18" fill="transparent"/>` : ''}<circle class="v" cx="${x(i)}" cy="${y(v)}" r="${hot ? 7 : 4}" fill="${on ? 'var(--gold)' : 'var(--link)'}" ${rev && k === good ? 'stroke="var(--ok)" stroke-width="4"' : ''}/></g>` });
    g += `<line x1="${W - 150}" x2="${W - 128}" y1="6" y2="6" stroke="var(--mut)" stroke-dasharray="5 4"/><text x="${W - 123}" y="10">${esc(f.s[0][0])}</text><line x1="${W - 76}" x2="${W - 54}" y1="6" y2="6" stroke="var(--link)" stroke-width="3"/><text x="${W - 49}" y="10">${esc(f.s[1][0])}</text>`;
  }
  return `<div class="sm mut">${esc(f.y)}</div><svg viewBox="0 0 ${W} ${H}" role="${hot && !rev ? 'group' : 'img'}" aria-label="${esc(f.y)}: ${esc((f.v || f.s[1][1]).join(', '))}">${g}</svg>`;
}
const caso = (q, open) => { const c = CASOS[q.cs]; return c ? `<details class="case" ${open ? 'open' : ''}><summary>Caso: ${esc(c.ti)}</summary>${c.x.map(p => `<p>${esc(p)}</p>`).join('')}${fig(c.fig)}</details>` : '' };

/* ---------- reloj ---------- */
function tick() {
  if (view !== 'test' || !CUR) return;
  const now = Date.now(), d = now - CUR.last; CUR.last = now;
  if (CUR.pausa) { // descanso de 10 minutos: después vuelve a correr el tiempo
    const ex = now - CUR.pausa - 6e5; if (ex > 0) CUR.used += Math.min(d, ex);
    const e = $('#desc'); if (e) e.textContent = mmss(Math.max(0, 6e5 - (now - CUR.pausa)));
  } else if (!CUR.qs[CUR.i].v && (CUR.sim || d < 5000)) { CUR.used += d; CUR.qs[CUR.i].t += d } // la práctica se pausa si sales; el simulacro no
  if (CUR.sim && CUR.used >= CUR.lim) return terminar();
  const e = $('#clk'), r = CUR.lim - CUR.used; if (e) { e.textContent = (r < 0 ? '−' : '') + mmss(Math.abs(r)); e.classList.toggle('bad', r < 60000) }
}
const mmss = ms => { const s = Math.floor(ms / 1000), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s % 60).padStart(2, '0') };
setInterval(tick, 1000); setInterval(() => view === 'test' && CUR && LS.set('pmp-cur', { ...CUR, mod: Date.now() }), 10000);

/* ---------- pantallas ---------- */
const nav = () => `<nav><div class="w">${[['inicio', 'Tests'], ['diario', 'Diario'], ['fallos', 'Fallos'], ['progreso', 'Progreso']].map(([k, t]) => `<button data-a="go" data-v="${k}" ${view === k ? 'aria-current="page"' : ''}>${t}</button>`).join('')}</div></nav>`;
const li = (v, t, s, e, a = 'modo') => `<button class="li" data-a="${a}" data-v="${v}"><b>${t}</b><span>${s}</span><em>${e}</em></button>`;
const V = {
  inicio() {
    const p = pendientes(), v = vistas(), nv = BANCO.filter(q => !v[q.id]).length, dd = EXAMEN ? Math.round((noon(EXAMEN) - noon(day(Date.now()))) / 864e5) : 0, f = fallos().length, h = p.quedan ? Math.floor(Math.max(0, DIA - p.quedan) / DIA * 10) : 10, t = tanda();
    return `<header class="hero"><div class="w"><div class="top"><h1>Tests PMP</h1><span class="sm">${EXAMEN && dd > 0 ? `Faltan ${dd} días` : ''}</span></div>
      <div class="big">${p.quedan}</div><div>${p.quedan === 1 ? 'pregunta' : 'preguntas'} para hoy${p.atras ? `, ${p.atras} acumuladas` : ''}</div>
      <div class="dots" aria-hidden="true">${Array.from({ length: 10 }, (_, i) => `<i class="${i < h ? 'on' : ''}"></i>`).join('')}</div>
      ${CUR ? `<button class="b" data-a="go" data-v="test">Continuar: ${esc(CUR.ti)}</button><button style="width:100%;color:#fff;margin-top:6px" data-a="descartar">Descartar este test</button>` : `<button class="b" data-a="modo" data-v="dia">${p.quedan ? p.hechas ? `Hacer las ${t} siguientes` : `Empezar las ${t} del día` : `Hacer otras ${t}`}</button><button style="width:100%;color:#fff;margin-top:6px" data-a="modo" data-v="diez">Hacer solo un bloque de 10</button>`}</div></header>
    <main class="w">${p.atras > AVISO ? `<p class="warn" style="margin-top:18px">Llevas más de ${AVISO} acumuladas y eso quita horas al plan. Puedes dar prioridad a tus dominios más débiles; tú decides.</p>` : ''}
      <h2>Como en el examen</h2>
      ${li('caso', 'Caso práctico', 'Un escenario y 5 preguntas encadenadas', '7 min')}
      ${li('corto', 'Simulacro corto', '60 preguntas en 3 secciones. Empieza por los casos y tiene 2 descansos', '80 min')}
      <h2>Refuerzo</h2>
      ${li('calculo', 'Cálculo', 'Valor ganado, PERT y riesgos, con números nuevos cada vez', '10 preg.')}
      ${li('P', 'Personas', '33 % del examen', '10 preg.')}${li('R', 'Procesos', '41 % del examen', '10 preg.')}${li('N', 'Entorno de negocio', '26 % del examen', '10 preg.')}
      ${f ? li('repaso', 'Repetir mis fallos', 'Hasta 10 preguntas falladas o dudosas', f) : ''}
      <h2>Corrección en la práctica</h2>
      <div class="sw"><button data-a="fin" data-v="1" aria-pressed="${alFinal}">Al final</button><button data-a="fin" data-v="" aria-pressed="${!alFinal}">En cada pregunta</button></div>
      <h2><label for="ex">Fecha del examen</label></h2><input type="date" id="ex" value="${esc(EXAMEN)}">
      <p class="sm mut" style="margin-top:18px">Te quedan ${nv} de ${BANCO.length} preguntas sin ver. Cuando se acaben, volverán las más antiguas.</p>
      <p class="note">Preguntas originales escritas por Claude según el esquema del examen (ECO) de julio de 2026. No son oficiales ni del PMI, y tu porcentaje aquí no predice el resultado del examen.${db ? '' : ' El progreso se guarda solo en este dispositivo.'}${sync === 'error' ? ' No se ha podido guardar en tu cuenta; se reintentará.' : ''}</p></main>${nav()}`;
  },
  test() {
    if (!CUR) { view = 'inicio'; return V.inicio() }
    const c = CUR, it = c.qs[c.i], q = qOf(it), n = c.qs.length, fin = c.sim ? [...c.cortes, n].find(x => x > c.i) : n;
    if (c.pausa) return `<main class="w"><h1 style="margin-top:60px">Descanso</h1><p style="margin-top:16px">Has cerrado la sección. Como en el examen, ya no puedes volver a esas preguntas.</p><div class="big" id="desc" style="font-size:80px;margin:30px 0">10:00</div><p class="mut">Pasados los 10 minutos, el tiempo del simulacro vuelve a correr.</p><button class="b" data-a="seguir">Empezar la siguiente sección</button></main>`;
    const prev = delCaso(q.cs || '-')[0]?.id === q.id || !c.i || qOf(c.qs[c.i - 1]).cs !== q.cs;
    return `<div class="bar"><div class="w"><button data-a="salir" aria-label="Salir del test" style="padding-left:0">Salir</button><span class="time" id="clk"></span><button data-a="duda" aria-pressed="${it.duda}" style="padding-right:0">${it.duda ? '★ Marcada' : '☆ Marcar'}</button></div></div>
      <div class="prog"><i style="width:${(c.i + 1) / n * 100}%"></i></div>
      <main class="w"><div class="sm mut" style="margin-top:14px">Pregunta ${c.i + 1} de ${n}${c.sim ? ` · Sección ${c.cortes.filter(x => x <= c.i).length + 1} de ${c.cortes.length + 1}` : ''}</div>
      ${caso(q, prev || arg === 'caso')}<div class="q">${esc(q.q)}</div>${it.v ? correccion(q, it) : fig(q.fig, it, q) + opciones(q, it)}
      <div class="row">${c.i > c.min ? '<button class="b2" data-a="ir" data-v="-1">Anterior</button>' : ''}
      ${c.fb && !it.v ? `<button class="b" data-a="comprobar" ${vacia(it.r) ? 'disabled style="opacity:.45"' : ''}>Comprobar</button>` : c.i + 1 < fin ? '<button class="b" data-a="ir" data-v="1">Siguiente</button>' : `<button class="b" data-a="cerrar">${fin < n ? 'Cerrar la sección' : 'Terminar'}</button>`}</div>
      <details style="margin-top:22px"><summary class="lk" style="min-height:44px;cursor:pointer">Ver todas las preguntas</summary><div class="map">${c.qs.map((x, i) => i >= c.min && i < fin ? `<button data-a="salta" data-v="${i}" class="${vacia(x.r) ? '' : 'a'} ${x.duda ? 'f' : ''} ${i === c.i ? 'n' : ''}" aria-label="Pregunta ${i + 1}${vacia(x.r) ? ', sin responder' : ''}${x.duda ? ', marcada' : ''}">${i + 1}</button>` : '').join('')}</div><p class="sm mut">Fondo: respondida. Línea dorada: marcada. Marca las que aciertes con dudas; se guardan para repasar.</p></details></main>`;
  },
  resultado() {
    const s = SES[arg]; if (!s) { view = 'inicio'; return V.inicio() }
    const ok = s.items.filter(i => i.ok).length, n = s.items.length, tm = s.items.reduce((a, i) => a + i.t, 0) / n, du = s.items.filter(i => i.ok && i.duda).length, bl = s.items.filter(i => i.r == null).length;
    return `<main class="w"><h1 style="margin-top:28px">${esc(s.ti)}</h1><p class="mut" style="margin:6px 0 0">${fmtD(s.dia)}</p>
      <div class="score"><div><div class="big">${ok}/${n}</div><div class="sm mut">aciertos${du ? `, ${du} con dudas` : ''}${bl ? `, ${bl} sin responder` : ''}</div></div><div><div class="big">${Math.round(tm)} s</div><div class="sm mut">por pregunta. El examen da ${SEG}</div></div></div>
      ${tm < 40 && n >= 10 && ok < n ? '<p class="warn">Vas muy por debajo de los 80 segundos. Úsalos para releer qué pide la pregunta: primero, siguiente, mejor.</p>' : ''}
      ${barras(s.items)}<h2>Corrección</h2>${s.items.map((i, k) => { const q = qOf(i); return q ? `<button class="li" data-a="ver" data-v="${s.id}.${k}"><b>${k + 1}. ${esc(q.t)}</b><span>${esc(q.q.length > 82 ? q.q.slice(0, 80) + '…' : q.q)}</span><em style="color:var(--${i.ok ? i.duda ? 'gold' : 'ok' : 'ko'})">${i.ok ? i.duda ? 'Con dudas' : 'Bien' : i.r == null ? 'En blanco' : 'Fallo'}</em></button>` : '' }).join('')}
      <button class="b" style="margin-top:18px" data-a="go" data-v="inicio">Volver a los tests</button></main>${nav()}`;
  },
  ver() {
    const [sid, k] = arg.split('.'), s = SES[sid], i = s.items[k], q = qOf(i), n = s.items.length;
    return `<main class="w"><button class="lk" style="margin-top:12px" data-a="res" data-v="${sid}">‹ Resultados</button><div class="sm mut">Pregunta ${+k + 1} de ${n}</div>${caso(q)}<div class="q">${esc(q.q)}</div>${correccion(q, i)}
      ${!i.ok || i.duda ? `<div class="reg"><label for="mot"><b>¿Por qué ${i.ok ? 'dudaste' : 'fallaste'}?</b></label><select id="mot" data-k="${arg}" style="margin:8px 0 14px"><option value="">Elige un motivo</option>${MOT.map(m => `<option ${m === i.motivo ? 'selected' : ''}>${m}</option>`).join('')}</select><label for="apr"><b>Qué aprendí</b></label><textarea id="apr" data-k="${arg}" rows="3" placeholder="La regla, con tus palabras" style="margin-top:8px">${esc(i.apr)}</textarea></div>` : ''}
      <div class="row">${+k ? `<button class="b2" data-a="ver" data-v="${sid}.${+k - 1}">Anterior</button>` : ''}${+k + 1 < n ? `<button class="b" data-a="ver" data-v="${sid}.${+k + 1}">Siguiente</button>` : `<button class="b" data-a="res" data-v="${sid}">Volver a resultados</button>`}</div></main>`;
  },
  fallos() {
    const f = fallos(), g = {}; for (const i of f) (g[qOf(i).t] ||= []).push(i);
    return `<main class="w"><h1 style="margin-top:28px">Fallos y dudas</h1>${f.length ? `<p class="mut" style="margin-top:10px">Una pregunta sale de aquí cuando la aciertas sin marcarla.</p><div class="row"><button class="b" data-a="modo" data-v="repaso">Repetir hasta 10</button><button class="b2" data-a="copia" data-v="fallos">Copiar para el Registro</button></div><p class="sm mut" role="status">${copied}</p>
      ${Object.entries(g).sort((a, b) => b[1].length - a[1].length).map(([t, l]) => `<h2>${esc(t)} (${l.length})</h2>` + l.map(i => `<button class="li" data-a="ver" data-v="${i.s.id}.${i.s.items.findIndex(x => x.q === i.q && x.t === i.t)}"><b>${esc(i.g ? CALC.T[i.q.slice(2)][0] : qOf(i).q.slice(0, 72) + '…')}</b><span>${fmtD(i.s.dia)}${i.motivo ? ' · ' + esc(i.motivo) : ' · falta el motivo'}</span><em style="color:var(--${i.ok ? 'gold' : 'ko'})">${i.ok ? 'Duda' : 'Fallo'}</em></button>`).join('')).join('')}` : `<p style="margin-top:16px">Todavía no hay ninguno. Aquí aparecerán las preguntas que falles y las que marques por acertar con dudas.</p><button class="b" data-a="modo" data-v="dia">Hacer las del día</button>`}</main>${nav()}`;
  },
  diario() {
    const H = dias(), hoy = day(Date.now()), pct = c => `${c.ok} de ${c.n}`;
    if (arg && H[arg]) {
      const x = H[arg], c = cuenta(x.it), ar = areas(x.it).slice(0, 5), mal = x.it.filter(i => !i.ok || i.duda), sm = x.it.filter(i => (!i.ok || i.duda) && !i.motivo).length;
      return `<main class="w"><button class="lk" style="margin-top:12px" data-a="go" data-v="diario">‹ Diario</button><h1>${arg === hoy ? 'Hoy, ' : ''}${fmtD(arg)}</h1>
        <div class="score tres"><div><div class="big" style="color:var(--ok)">${c.ok}</div><div class="sm mut">aciertos${c.du ? `, ${c.du} con dudas` : ''}</div></div><div><div class="big" style="color:var(--ko)">${c.n - c.ok}</div><div class="sm mut">fallos${c.bl ? `, ${c.bl} en blanco` : ''}</div></div><div><div class="big">${Math.round(x.seg / 60)}</div><div class="sm mut">minutos, ${Math.round(x.seg / c.n)} s por pregunta</div></div></div>
        ${barras(x.it)}<h2>Áreas a mejorar</h2>${ar.length ? listaAreas(ar) : '<p>Ningún fallo ni duda este día.</p>'}
        ${mal.length ? `<h2>Fallos y dudas del día</h2>${sm ? `<p class="sm mut">${sm === 1 ? 'Falta anotar 1 motivo' : `Falta anotar ${sm} motivos`}. Toca la pregunta para añadirlo.</p>` : ''}${mal.map(i => { const q = qOf(i); return q ? `<button class="li" data-a="ver" data-v="${i.s.id}.${i.k}"><b>${esc(q.t)}</b><span>${esc(q.q.length > 82 ? q.q.slice(0, 80) + '…' : q.q)}${i.motivo ? '<br>Motivo: ' + esc(i.motivo) : ''}${i.apr ? '<br>Aprendí: ' + esc(i.apr) : ''}</span><em style="color:var(--${i.ok ? 'gold' : 'ko'})">${i.ok ? 'Duda' : i.r == null ? 'En blanco' : 'Fallo'}</em></button>` : '' }).join('')}` : ''}</main>${nav()}`;
    }
    const ks = Object.keys(H).sort(); if (!ks.length) return `<main class="w"><h1 style="margin-top:28px">Diario</h1><p style="margin-top:16px">Cada día que practiques quedará aquí con tus aciertos, tus fallos y las áreas a mejorar. Se rellena solo al terminar un test.</p><button class="b" data-a="modo" data-v="dia">Hacer las del día</button></main>${nav()}`;
    const fs = []; for (let d = noon(ks[0]); day(d) <= hoy; d.setDate(d.getDate() + 1)) fs.unshift(day(d));
    const l7 = fs.slice(0, 7).flatMap(d => H[d]?.it || []), ar = areas(l7).slice(0, 4);
    return `<main class="w"><h1 style="margin-top:28px">Diario</h1><h2>Áreas a mejorar, últimos 7 días</h2>${ar.length ? listaAreas(ar) + (l7.length < 60 ? '<p class="sm mut">Aún hay pocas preguntas: tómalo como una pista, no como una conclusión.</p>' : '') : `<p>${l7.length ? 'Ningún fallo ni duda en estos días.' : 'No hay preguntas en estos días.'}</p>`}
      <h2>Día a día</h2>${fs.map(d => { const x = H[d]; if (!x) return `<div class="li"><b class="mut">${fmtD(d)}</b><span>${d === hoy ? 'Todavía sin preguntas' : 'Sin preguntas'}</span></div>`; const c = cuenta(x.it), a = areas(x.it).slice(0, 2).map(y => y.t).join(', '); return `<button class="li" data-a="dia" data-v="${d}"><b>${fmtD(d)}</b><span>${c.ok} aciertos, ${c.n - c.ok} fallos${c.du ? `, ${c.du} con dudas` : ''}${a ? `<br>A mejorar: ${esc(a)}` : ''}</span><em>${pct(c)}</em></button>` }).join('')}</main>${nav()}`;
  },
  progreso() {
    const it = items(), l = lista().reverse(), m = {}; for (const i of it) if (i.motivo) m[i.motivo] = (m[i.motivo] || 0) + 1;
    return `<main class="w"><h1 style="margin-top:28px">Progreso</h1>${it.length ? `<div class="score"><div><div class="big">${it.length}</div><div class="sm mut">preguntas hechas</div></div><div><div class="big">${Math.round(it.reduce((a, i) => a + i.t, 0) / it.length)} s</div><div class="sm mut">de media. El examen da ${SEG}</div></div></div>
      <h2>Aciertos por dominio</h2>${barras(it)}
      ${Object.keys(m).length ? `<h2>Motivos de error</h2>${Object.entries(m).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<div class="hb"><span>${esc(k)}</span><b>${v}</b></div>`).join('')}` : ''}
      <h2>Tests hechos</h2>${l.map(s => `<button class="li" data-a="res" data-v="${s.id}"><b>${esc(s.ti)}</b><span>${fmtD(s.dia)}, ${mmss(s.seg * 1000)} min</span><em>${s.items.filter(i => i.ok).length}/${s.items.length}</em></button>`).join('')}
      <button class="b2" style="width:100%;margin-top:18px" data-a="copia" data-v="sesiones">Copiar días para la hoja Sesiones</button><p class="sm mut" role="status">${copied}</p>` : '<p style="margin-top:16px">Cuando termines el primer test verás aquí tus aciertos por dominio, tu ritmo y los motivos de error.</p>'}
      ${WEB ? `<h2>Copia de seguridad</h2><p class="sm mut">Tus resultados están solo en este móvil. Guarda una copia de vez en cuando, por si lo cambias o borras los datos del navegador.</p><div class="row">${it.length ? '<button class="b" data-a="guardar">Guardar copia</button>' : ''}<button class="b2" data-a="restaurar">Restaurar copia</button></div><input type="file" id="cop" accept="application/json,.json" hidden><p class="sm mut" role="status">${aviso}</p>` : ''}</main>${nav()}`;
  }
};
const listaAreas = l => l.map(x => `<div class="ar"><b>${x.t === 'Otro' ? 'Otros temas' : esc(x.t)}</b><em>${x.mal ? `${x.mal} ${x.mal === 1 ? 'fallo' : 'fallos'} de ${x.n}` : `${x.du} con dudas de ${x.n}`}</em><span>${DOM[x.d]}${x.mal && x.du ? `, y ${x.du} con dudas` : ''}. Repasar: ${esc(REF[x.t])}</span></div>`).join('');
const barras = l => Object.entries(DOM).map(([d, t]) => { const x = l.filter(i => i.d === d), o = x.filter(i => i.ok).length; return x.length ? `<div class="hb"><span>${t}</span><b>${o} de ${x.length}</b><i><u style="width:${o / x.length * 100}%"></u></i></div>` : '' }).join('');
function opciones(q, it) {
  if (q.o) return it.ord.map((o, k) => `<button class="op ${cs(q) > 1 ? 'mu' : ''}" data-a="op" data-v="${o}" aria-pressed="${!!it.r?.includes(o)}"><i>${L(k)}</i><span>${esc(q.o[o][0])}</span></button>`).join('');
  if (q.m) { const R = [...new Set(q.m.map(p => p[1]))].sort(); return q.m.map((p, i) => `<div class="ma"><label for="m${i}">${esc(p[0])}</label><select id="m${i}" data-m="${i}"><option value="">Elige…</option>${R.map(r => `<option ${it.r?.[i] === r ? 'selected' : ''}>${esc(r)}</option>`).join('')}</select></div>`).join('') }
  return '';
}
function correccion(q, i) {
  const box = (g, t, h, p) => `<div class="r ${g}"><div class="tag">${t}</div><div>${h}</div>${p ? `<p>${esc(p)}</p>` : ''}</div>`;
  let h = fig(q.fig, i, q, true);
  if (q.o) h += i.ord.map((o, k) => { const c = o < cs(q), y = i.r?.includes(o); return box(c ? 'g' : y ? 'k' : '', c ? y ? 'Correcta, tu respuesta' : 'Correcta' : y ? 'Tu respuesta' : 'Incorrecta', `<b>${L(k)}.</b> ${esc(q.o[o][0])}`, q.o[o][1]) }).join('');
  else if (q.m) h += q.m.map((p, k) => { const y = i.r?.[k], c = y === p[1]; return box(c ? 'g' : 'k', c ? 'Bien' : 'Tu respuesta: ' + esc(y || 'sin responder'), `${esc(p[0])}: <b>${esc(p[1])}</b>`) }).join('');
  else h += box(bien(q, i.r) ? 'g' : 'k', bien(q, i.r) ? 'Bien' : 'Tu respuesta: ' + esc(mia(q, i)), `Correcta: <b>${esc(buena(q, i))}</b>`);
  return h + `<div style="margin:18px 0"><h3>La regla</h3><p style="margin-top:4px">${esc(q.r)}</p><p class="sm mut">${DOM[q.d]}, tarea ${q.k} del ECO. ${esc(q.t)}. ${ENF[q.e]}.<br>Repasar: ${esc(ref(q))}</p></div>`;
}

/* ---------- acciones ---------- */
function render(keep) { const y = scrollY; A.innerHTML = V[view](); tick(); scrollTo(0, keep ? y : 0) }
function go(v, a = null) { view = v; arg = a; copied = aviso = ''; if (v === 'test' && CUR) CUR.last = CUR.sim ? CUR.last : Date.now(); render() }
function preguntar(t, p, ok, fn) { dlg.innerHTML = `<h2 style="margin:0 0 10px">${t}</h2><p>${p}</p><div class="row"><button class="b2" data-x>Cancelar</button><button class="b" data-ok>${ok}</button></div>`; dlg.onclick = e => { if (e.target.closest('[data-ok]')) { dlg.close(); fn() } else if (e.target.closest('[data-x]')) dlg.close() }; dlg.showModal() }
function terminar() {
  const c = CUR, s = { id: c.id, modo: c.modo, ti: c.ti, dia: day(Date.now()), ini: c.ini, fin: Date.now(), seg: Math.round(c.used / 1000),
    items: c.qs.map(it => { const q = qOf(it); return { q: it.q, ...(it.g ? { g: it.g } : {}), ord: it.ord, r: vacia(it.r) ? null : it.r, ok: bien(q, it.r), duda: it.duda, t: Math.round(it.t / 1000), d: q.d, tema: q.t, e: q.e, motivo: '', apr: '' } }) };
  dlg.open && dlg.close(); CUR = null; saveCur(1); saveSes(s); go('resultado', s.id);
}
const fila = i => { const q = qOf(i); return [fmtD(i.s.dia), DOM[q.d], q.t, i.ok ? 'Acierto dudoso' : 'Fallo', i.motivo, 'Otra', 'App ' + i.q, `${DOM[q.d]} ${q.k}`, ENF[q.e], mia(q, i), buena(q, i), i.t, i.apr || q.r, ref(q), 'Pendiente'] };
const ACC = {
  go: v => go(v), res: v => go('resultado', v), ver: v => go('ver', v), dia: v => go('diario', v),
  modo(v) { const f = () => v === 'corto' ? preguntar('Simulacro corto', '60 preguntas en 80 minutos. El tiempo sigue corriendo aunque salgas de la app. Al cerrar una sección no podrás volver a ella.', 'Empezar', () => empezar(v)) : empezar(v); CUR ? preguntar('Tienes un test a medias', `Si empiezas otro, se pierde «${esc(CUR.ti)}».`, 'Empezar otro', () => { CUR = null; f() }) : f() },
  descartar: () => preguntar('¿Descartar el test?', 'Se perderán las respuestas de este test.', 'Descartar', () => { CUR = null; saveCur(1); render() }),
  fin(v) { alFinal = !!v; LS.set('pmp-final', alFinal); render(1) },
  op(v) { const it = CUR.qs[CUR.i], q = qOf(it), o = +v; it.r = cs(q) === 1 ? [o] : it.r?.includes(o) ? it.r.filter(x => x !== o) : [...(it.r || []), o].slice(-cs(q)); saveCur(); render(1) },
  hot(v) { CUR.qs[CUR.i].r = JSON.parse(v); saveCur(); render(1) },
  duda() { const it = CUR.qs[CUR.i]; it.duda = !it.duda; saveCur(); render(1) },
  comprobar() { tick(); CUR.qs[CUR.i].v = 1; saveCur(); render(1) },
  ir(v) { tick(); CUR.i += +v; saveCur(); render() }, salta(v) { tick(); CUR.i = +v; saveCur(); render() },
  salir() { CUR.sim ? preguntar('¿Salir del simulacro?', 'El tiempo seguirá corriendo, como en el examen.', 'Salir', () => { tick(); saveCur(1); go('inicio') }) : (tick(), saveCur(1), go('inicio')) },
  cerrar() {
    tick(); const c = CUR, n = c.qs.length, fin = c.sim ? [...c.cortes, n].find(x => x > c.i) : n, bl = c.qs.slice(c.min, fin).filter(x => vacia(x.r)).length, t = bl ? `Te ${bl > 1 ? `quedan ${bl} preguntas` : 'queda 1 pregunta'} sin responder. ` : '';
    if (fin < n) preguntar('Cerrar la sección', t + 'Después no podrás volver a estas preguntas.', 'Cerrar', () => { c.min = c.i = fin; c.pausa = c.last = Date.now(); saveCur(1); render() });
    else if (bl) preguntar('Terminar el test', t + 'Contarán como fallos.', 'Terminar', terminar); else terminar();
  },
  async guardar() {
    const f = new File([JSON.stringify({ app: 'tests-pmp', v: 1, sesiones: lista(), examen: EXAMEN })], `tests-pmp-${day(Date.now())}.json`, { type: 'application/json' });
    if (navigator.maxTouchPoints && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); aviso = 'Copia lista.' } catch (e) { aviso = e.name === 'AbortError' ? '' : 'No se ha podido guardar la copia.' } }
    else { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4); aviso = 'Copia descargada: ' + f.name }
    render(1);
  },
  restaurar: () => $('#cop').click(),
  seguir() { tick(); if (!CUR) return; delete CUR.pausa; CUR.last = Date.now(); saveCur(1); render() },
  async copia(v) {
    let r; if (v === 'fallos') r = fallos().map(fila); else { const H = {}; let p = 0; for (const s of lista()) { const x = H[s.dia] ||= [0, 0]; x[0] += s.items.filter(i => i.r != null).length; x[1] += s.seg }
      const ds = Object.keys(H).sort(); r = []; if (ds.length) for (let d = noon(ds[0]); day(d) <= day(Date.now()); d.setDate(d.getDate() + 1)) { const k = day(d), x = H[k]; p = Math.max(0, p + DIA - (x?.[0] || 0)); if (x) r.push([fmtD(k), x[0], p, (x[1] / 3600).toFixed(2).replace('.', ','), 'App Tests PMP (solo tiempo de test)']) } }
    try { await navigator.clipboard.writeText(r.map(f => f.map(x => String(x ?? '').replace(/[\t\n]/g, ' ')).join('\t')).join('\n')); copied = `${r.length} ${r.length === 1 ? 'fila copiada' : 'filas copiadas'}. Pégalas en la primera fila libre de la hoja ${v === 'fallos' ? 'Registro' : 'Sesiones'}.` } catch { copied = 'No se ha podido copiar en este dispositivo.' }
    render(1);
  }
};
const act = e => { const b = e.target.closest('[data-a]'); if (b && !b.disabled) ACC[b.dataset.a](b.dataset.v) };
A.addEventListener('click', act); A.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('.pt')) { e.preventDefault(); act(e) } });
async function leerCopia(f) { // añade lo que falte; si un test está en los dos sitios, queda la versión más reciente
  try {
    const c = JSON.parse(await f.text()); if (c.app !== 'tests-pmp' || !Array.isArray(c.sesiones) || !c.sesiones.every(s => /^s[a-z0-9]+$/.test(s?.id) && /^\d{4}-\d\d-\d\d$/.test(s.dia) && Array.isArray(s.items))) throw 0;
    let n = 0; for (const s of c.sesiones) if (!SES[s.id] || s.mod > SES[s.id].mod) { SES[s.id] = s; n++ }
    LS.set('pmp-ses', SES); if (!EXAMEN && /^\d{4}-\d\d-\d\d$/.test(c.examen)) LS.set('pmp-examen', EXAMEN = c.examen);
    aviso = n ? `Copia restaurada: ${n} ${n === 1 ? 'test añadido' : 'tests añadidos'}.` : 'Ya tenías todo lo que hay en esa copia.';
  } catch { aviso = 'Ese archivo no es una copia de Tests PMP.' }
  render(1);
}
let ta = 0; const nota = (el, k) => { const [s, i] = el.dataset.k.split('.'); SES[s].items[i][k] = el.value; clearTimeout(ta); ta = setTimeout(() => saveSes(SES[s]), 500) };
A.addEventListener('change', e => { const t = e.target; if (t.dataset.m) { const it = CUR.qs[CUR.i], q = qOf(it); it.r = q.m.map((_, i) => it.r?.[i] || null); it.r[t.dataset.m] = t.value || null; saveCur(); if (CUR.fb) render(1) } else if (t.id === 'mot') nota(t, 'motivo'); else if (t.id === 'ex') { LS.set('pmp-examen', EXAMEN = t.value); render(1) } else if (t.id === 'cop' && t.files[0]) leerCopia(t.files[0]) });
A.addEventListener('input', e => { if (e.target.id === 'apr') nota(e.target, 'apr') });
addEventListener('visibilitychange', () => { if (document.hidden && CUR && view === 'test') { tick(); saveCur(1) } });

/* ---------- arranque ---------- */
async function start(h) {
  try { const [b1, b2, b3, c1, c2, c3] = await Promise.all(['banco-1.json', 'banco-2.json', 'banco-3.json', 'casos.json', 'casos-2.json', 'casos-3.json'].map(f => fetch(f).then(r => { if (!r.ok) throw 0; return r.json() }))); const b = [...b1, ...b2, ...b3], c = [...c1, ...c2, ...c3]; BANCO = b; for (const q of b) BQ[q.id] = q; for (const x of c) CASOS[x.id] = x }
  catch { $('#ld').textContent = 'No se han podido cargar las preguntas. Comprueba la conexión y vuelve a abrir la app.'; return }
  SES = LS.get('pmp-ses', {}); const c = LS.get('pmp-cur', null); CUR = c && !c.vacio ? c : null;
  if (h?.view && V[h.view]) { view = h.view; arg = h.arg } if (view === 'test' && !CUR) view = 'inicio';
  render(); conectar();
  if (WEB) { navigator.storage?.persist?.(); navigator.serviceWorker?.register('sw.js').catch(() => {}) }
}
const hot = window.claude?.hot; hot?.snapshot?.(() => { if (CUR) LS.set('pmp-cur', CUR); return { view, arg } });
hot?.ready ? hot.ready(start) : start(hot?.data);
}
