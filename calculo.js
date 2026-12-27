// Ejercicios de cálculo con números nuevos cada vez. Cada opción falsa sale de un error típico.
const CALC = (() => {
  const R = n => Math.floor(Math.random() * n), P = a => a[R(a.length)];
  const eur = v => Math.round(v).toLocaleString('es-ES', { useGrouping: 'always' }) + ' €', n2 = v => v.toLocaleString('es-ES', { maximumFractionDigits: 2 });
  const sg = v => (v < 0 ? '−' : '+') + eur(Math.abs(v));
  const base = over => { // todos los importes son múltiplos de 1.000
    for (;;) {
      const ev = 36e3 * (2 + R(11)), re = 36e3 * (2 + R(11)), c = P(over ? [.8, .9, .75] : [.8, .9, .75, 1.2]), s = P([.8, .9, .75, 1.2]);
      const ac = ev / c, pv = ev / s, bac = ev + re, x = re / (c * s);
      if ([ac, pv, bac / c, x].every(v => Math.abs(v / 1e3 - Math.round(v / 1e3)) < 1e-6) && bac > pv && Math.abs(c * s - 1) > .01 && c !== s) return { ev, re, c, s, ac, pv, bac, x };
    }
  };
  const datos = (b, pv) => `BAC = ${eur(b.bac)}, ${pv ? `PV = ${eur(b.pv)}, ` : ''}EV = ${eur(b.ev)}, AC = ${eur(b.ac)}. `;
  const T = {
    eact: ['EAC si el CPI continúa', () => { const b = base(1); return {
      q: datos(b) + 'La causa del sobrecosto sigue presente y el rendimiento de costos se mantendrá. ¿Cuál es la EAC?',
      o: [[eur(b.bac / b.c), ''], [eur(b.ac + b.re), 'Es AC + (BAC − EV): solo vale si la desviación no se repite.'], [eur(b.bac / b.c - b.ac), 'Es la ETC, lo que falta por gastar.'], [eur(b.bac * b.c), 'Multiplica por el CPI en lugar de dividir.']],
      r: `CPI = EV / AC = ${n2(b.c)}. EAC = BAC / CPI = ${eur(b.bac / b.c)}.` } }],
    eaca: ['EAC con desviación excepcional', () => { const b = base(1); return {
      q: datos(b) + 'La desviación se debió a un hecho aislado y lo que queda se hará a la tasa planificada. ¿Cuál es la EAC?',
      o: [[eur(b.ac + b.re), ''], [eur(b.bac / b.c), 'Es BAC / CPI: supone que la ineficiencia continúa.'], [eur(b.re), 'Es BAC − EV: lo que falta (ETC), no el total.'], [eur(b.bac), 'Es el presupuesto inicial: olvida el sobrecosto ya producido.']],
      r: `EAC = AC + (BAC − EV) = ${eur(b.ac)} + ${eur(b.re)} = ${eur(b.ac + b.re)}.` } }],
    eacs: ['EAC con CPI × SPI', () => { const b = base(); return {
      q: datos(b, 1) + 'El rendimiento de costos continuará y, además, una fecha fija hace que el cronograma influya en el trabajo restante. ¿Cuál es la EAC?',
      o: [[eur(b.ac + b.x), ''], [eur(b.bac / b.c), 'Es BAC / CPI: deja fuera el efecto del cronograma.'], [eur(b.ac + b.re), 'Es AC + (BAC − EV): supone que el resto va según lo planificado.'], [eur(b.x), 'Es solo la ETC: falta sumar el AC.']],
      r: `CPI = ${n2(b.c)}; SPI = EV / PV = ${n2(b.s)}; producto ${n2(b.c * b.s)}. EAC = AC + (BAC − EV) / (CPI × SPI) = ${eur(b.ac)} + ${eur(b.x)} = ${eur(b.ac + b.x)}.` } }],
    etc: ['ETC si el CPI continúa', () => { const b = base(1); return {
      q: datos(b) + 'El rendimiento de costos continuará. ¿Cuánto falta por gastar?',
      o: [[eur(b.bac / b.c - b.ac), ''], [eur(b.bac / b.c), 'Es la EAC, el costo total. Hay que restar el AC.'], [eur(b.re), 'Es BAC − EV: solo vale si lo que queda va a la tasa planificada.'], [eur(Math.abs(b.bac - b.ac)), 'Es BAC − AC: el presupuesto que queda, no lo que costará.']],
      r: `EAC = BAC / CPI = ${eur(b.bac / b.c)}. ETC = EAC − AC = ${eur(b.bac / b.c - b.ac)}.` } }],
    vac: ['VAC y su signo', () => { const b = base(1), v = b.bac - b.bac / b.c; return {
      q: datos(b) + 'El rendimiento de costos continuará. ¿Cuál es la variación a la conclusión (VAC)?',
      o: [[sg(v), ''], [sg(-v), 'El importe es correcto, pero el signo no: gastar de más da una VAC negativa.'], [sg(b.ev - b.ac), 'Es la variación del costo hasta hoy (CV = EV − AC), no la del final.'], [sg(b.bac - b.ac), 'Es BAC − AC: el presupuesto sin gastar.']],
      r: `EAC = ${eur(b.bac / b.c)}. VAC = BAC − EAC = ${sg(v)}: negativo significa sobrecosto.` } }],
    tcpi: ['TCPI respecto a la EAC', () => { const b = base(1), e = Math.round((b.bac / b.c) / 1e4) * 1e4 - 2e4, t = b.re / (e - b.ac); return {
      q: datos(b) + `El patrocinador ha aprobado una nueva EAC de ${eur(e)}. ¿Qué TCPI hace falta para cumplirla?`,
      o: [[n2(t), ''], [n2(b.re / (b.bac - b.ac)), 'Usa el BAC como meta, pero la meta aprobada ahora es la EAC.'], [n2(b.c), 'Es el CPI actual: el rendimiento logrado, no el necesario.'], [n2((e - b.ac) / b.re), 'Tiene la fracción invertida.']],
      r: `TCPI = (BAC − EV) / (EAC − AC) = ${eur(b.re)} / ${eur(e - b.ac)} = ${n2(t)}.` } }],
    pert: ['PERT: duración esperada', () => { let o, m, p, e; do { o = 3 + R(9); m = o + 1 + R(8); p = m + 3 + R(18); e = (o + 4 * m + p) / 6; } while (e % 1 || p > 3 * m); return {
      q: `Optimista ${o} días, más probable ${m} y pesimista ${p}. ¿Cuál es la duración esperada con la distribución beta (PERT)?`,
      o: [[n2(e) + ' días', ''], [n2((o + m + p) / 3) + ' días', 'Es la media simple (distribución triangular).'], [n2(m) + ' días', 'Es solo el valor más probable.'], [n2((o + p) / 2) + ' días', 'Es el punto medio de los extremos.']],
      r: `(O + 4M + P) / 6 = (${o} + ${4 * m} + ${p}) / 6 = ${e} días.` } }],
    sig: ['PERT: desviación estándar', () => { const s = 1 + R(5), o = 4 + R(10), p = o + 6 * s, m = o + 1 + R(3 * s); return {
      q: `Optimista ${o} días, más probable ${m} y pesimista ${p}. ¿Cuál es la desviación estándar según PERT?`,
      o: [[n2(s) + (s > 1 ? ' días' : ' día'), ''], [n2(6 * s) + ' días', 'Es el rango (P − O), sin dividir entre 6.'], [n2((o + 4 * m + p) / 6) + ' días', 'Es la duración esperada.'], [n2(2 * s) + ' días', 'Divide entre 3 en lugar de entre 6.']],
      r: `(P − O) / 6 = (${p} − ${o}) / 6 = ${s}.` } }],
    emv: ['Valor monetario esperado', () => { const p = 10 * (1 + R(6)), a = 2e4 * (2 + R(9)), k = 10 * (1 + R(5)), g = 1e4 * (2 + R(8)), v = -p * a / 100 + k * g / 100; return {
      q: `Una amenaza tiene un ${p} % de probabilidad y costaría ${eur(a)}. Una oportunidad tiene un ${k} % y ahorraría ${eur(g)}. ¿Cuál es el valor monetario esperado del conjunto?`,
      o: [[sg(v), ''], [sg(-p * a / 100 - k * g / 100), 'Suma la oportunidad como si fuera otra amenaza.'], [sg(g - a), 'Olvida ponderar por la probabilidad.'], [sg(-v), 'Tiene el signo cambiado: las amenazas restan y las oportunidades suman.']],
      r: `−${eur(p * a / 100)} + ${eur(k * g / 100)} = ${sg(v)}.`, d: 'N', t: 'Riesgos', k: 5 } }],
    coq: ['Costo de no conformidad', () => { const v = [0, 0, 0, 0].map(() => 5e3 * (1 + R(12))); return {
      q: `Formación del equipo: ${eur(v[0])}. Inspecciones: ${eur(v[1])}. Retrabajo antes de entregar: ${eur(v[2])}. Garantías pagadas: ${eur(v[3])}. ¿Cuál es el costo de no conformidad?`,
      o: [[eur(v[2] + v[3]), ''], [eur(v[0] + v[1] + v[2] + v[3]), 'Es el costo total de la calidad.'], [eur(v[3]), 'Solo cuenta los fallos externos.'], [eur(v[0] + v[1]), 'Es el costo de conformidad: prevención y evaluación.']],
      r: `Fallos internos + externos = ${eur(v[2])} + ${eur(v[3])} = ${eur(v[2] + v[3])}.`, t: 'Calidad', k: 7 } }],
  };
  const make = id => {
    for (;;) {
      const x = T[id][1]();
      if (new Set(x.o.map(o => o[0])).size === 4 && !x.o.some(o => /NaN|Infinity|^-|^0 €|^[−+]0 €/.test(o[0]))) return { d: 'R', t: /^(pert|sig)$/.test(id) ? 'Cronograma' : 'Costes y EVM', e: 'P', k: /^(pert|sig)$/.test(id) ? 8 : 6, ...x, id: 'G-' + id };
    }
  };
  const serie = n => { const ids = ['eacs', 'eacs', 'eact', 'eaca', 'etc', 'vac', 'tcpi', 'pert', 'sig', P(['emv', 'coq'])]; return ids.sort(() => Math.random() - .5).slice(0, n).map(make); };
  return { T, make, serie };
})();
if (typeof module !== 'undefined') module.exports = CALC;
