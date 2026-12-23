// Cómo se mueven los personajes 3D: caminar, estar parado, preparar el golpe y pegar, según el cuerpo y el arma.
// Para adelante es +z. Un brazo colgando que gira -90° en x queda estirado hacia adelante.

const PI = Math.PI, H2 = PI / 2, TAU = PI * 2;
const mix = (a, b, k) => a + (b - a) * k;
const suave = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));

// qué hace cada uno cuando ataca
const ATAQUE = {
  escudero: 'tajo', ratas: 'tajo', gauchos: 'tajo', fogonero: 'tajo', blindado: 'tajo', carpincho: 'tajo', pampero: 'tajo', jinete: 'guadana', patrullero: 'nada',
  granadero: 'lanza', pomberitos: 'lanza', fisura: 'pistola', milico: 'fusil', honderos: 'honda', boleador: 'honda', tatu: 'tirar', motochorros: 'tirar', cerbatanera: 'cerbatana', mangrullo: 'arco',
  hechicera: 'baston', nigromante: 'baston', curandera: 'baston', payador: 'guitarra', mole: 'aplasta', gigante: 'aplasta', abominacion: 'aplasta', hinchado: 'aplasta',
  lobizon: 'garras', vizcachas: 'garras', vampiro: 'garras', caminantes: 'zombi', corredor: 'zombi', enterrados: 'zombi', escupidor: 'escupe', llorona: 'conjuro',
  hincha: 'tajo', abuela: 'tirar', parrillero: 'tirar', arquero: 'garras', chatarrero: 'tirar', pombero: 'garras',
};
const AVES = { buho: 9, condor: 5.5, tucan: 13, cuervosZ: 14, murcielagos: 17, abejas: 60, vampiro: 11 };
const PATAS4 = new Set(['carpincho', 'granadero', 'pampero', 'jinete', 'yaguarete', 'llama', 'mula', 'gliptodonte', 'perrosZ']);
const POLLERA = new Set(['hechicera', 'curandera', 'nigromante', 'llorona', 'abuela']); // las piernas van adentro
const ZOMBIS = new Set(['caminantes', 'corredor', 'enterrados', 'escupidor', 'hinchado', 'blindado', 'gigante', 'abominacion']);

/* s: t (reloj), sem (número propio, para que no se muevan todos iguales), anda (paso), mov (0 a 1), golpe (de 1 a 0 mientras pega),
      alza (0 a 1 mientras prepara), apunta (tiene a quién pegarle), combo, torreta (giro del cañón), corre, nada, quieto (congelado) */
export function animar(mu, s) {
  const P = mu.pose.cero(), m = mu.mod, id = m.carta, num = m.num;
  const t = s.quieto ? 0.4 : (s.t || 0) + (s.sem || 0), mov = s.mov || 0, a = s.anda || 0, golpe = s.golpe || 0, alza = golpe > 0 ? 1 : suave(s.alza || 0), q = 1 - golpe;
  // de descanso -> preparado -> golpe -> descanso
  const f = (r, u, h) => (golpe > 0 ? (q < 0.32 ? mix(u, h, suave(q / 0.32)) : mix(h, r, suave((q - 0.32) / 0.68))) : mix(r, u, alza));
  const S = Math.sin(a), Co = Math.cos(a), resp = Math.sin(t * 2.4);

  if (m.persona || num.pantI !== undefined || m.jinete) persona(P, m, id, s, t, mov, S, Co, f, golpe, alza, resp);
  if (id === 'pombero') {
    // se sacude solo; cuando aúlla tira la cabeza para atrás y abre la boca de más
    const g = s.grito || 0, tic = Math.sin(t * 23) * Math.max(0, Math.sin(t * 1.7)) * 0.12;
    P.g('mandibula', 0.1 + g * 0.95 + golpe * 0.5); P.mv('mandibula', 0, -g * 0.05, 0); P.g('cabeza', -g * 0.6 + tic * 0.4, tic, -0.28 + Math.sin(t * 1.3) * 0.12 + (g ? Math.sin(t * 60) * 0.05 * g : 0)); if (g > 0) P.g('torso', -0.25 * g); P.mv('cadera', 0, 0, 0);
  }
  if (id === 'arquero' && golpe <= 0 && alza < 0.05) { P.g('brazoI', -0.55, 0, 0.75).g('brazoD', -0.55, 0, -0.75).g('anteI', -1.1).g('anteD', -1.1); }
  if (PATAS4.has(id)) cuadrupedo(P, m, id, s, t, mov, a, f, golpe, alza);
  else if (AVES[id]) volador(P, id, t, mov, f, golpe);
  else if (OTROS[id]) OTROS[id](P, { m, s, t, mov, a, S, Co, f, golpe, alza, q, resp });
  if (num.bandera !== undefined) P.g('bandera', 0, Math.sin(t * 3) * 0.35, 0);
}

// ---------------------------------------------------------------- personas (también los jinetes)

function persona(P, m, id, s, t, mov, S, Co, f, golpe, alza, resp) {
  const monta = m.jinete, z = ZOMBIS.has(id), modo = ATAQUE[id] || 'golpes', num = m.num;
  if (monta) {
    for (const p of id === 'motochorros' ? ['', 'c_'] : ['']) { P.g(p + 'piernaI', -1.15, 0, 0.75); P.g(p + 'piernaD', -1.15, 0, -0.75); P.g(p + 'pantI', 1.0); P.g(p + 'pantD', 1.0); }
    const rebote = Math.abs(S) * 0.05 * mov; P.mv('cadera', 0, rebote, 0); P.g('torso', 0.06 * mov - resp * 0.015); P.g('cabeza', resp * 0.02, Math.sin(t * 0.7) * 0.15 * (1 - mov), 0);
    P.g('brazoI', -0.95, 0, -0.25).g('anteI', -0.5);
    if (id === 'motochorros') { P.g('c_brazoI', -1.05, 0, 0.05).g('c_brazoD', -1.05, 0, -0.05).g('c_anteI', -0.25).g('c_anteD', -0.25).g('c_torso', 0.18); P.g('brazoI', 0.75, 0, 0.1); }
  } else {
    const k = POLLERA.has(id) ? 0.2 : z ? 0.42 : s.corre ? 0.95 : 0.72;
    P.g('piernaI', S * k * mov).g('piernaD', -S * k * mov);
    P.g('pantI', Math.max(0, -Co) * k * 1.25 * mov + 0.02).g('pantD', Math.max(0, Co) * k * 1.25 * mov + 0.02);
    P.mv('cadera', 0, Math.abs(Co) * 0.045 * mov - 0.02 * mov + resp * 0.006 * (1 - mov), 0);
    P.g('cadera', (s.corre ? 0.22 : 0.07) * mov, S * 0.1 * mov, z ? Math.sin(t * 1.6) * 0.05 + S * 0.09 * mov : 0);
    P.g('torso', resp * 0.012, -S * 0.2 * mov, z ? Math.sin(t * 1.3) * 0.05 : 0);
    P.g('cabeza', resp * 0.02 + (z ? 0.05 : 0), Math.sin(t * 0.8) * 0.18 * (1 - mov) * (1 - alza), z ? 0.16 + Math.sin(t * 1.1) * 0.12 : 0);
    P.esc('torso', 1 + resp * 0.006, 1 + resp * 0.008, 1 + resp * 0.012);
    if (m.num.cola !== undefined) P.g('cola', 0, Math.sin(t * 3.2) * 0.35, 0);
  }
  const bal = monta ? 0 : S * 0.55 * mov; // los brazos van al revés que las piernas
  const der = (b, ante, arma, z = 0, y = 0) => { P.g('brazoD', b, y, z).g('anteD', ante); if (num.arma !== undefined) P.g('arma', arma - b - ante); };
  const izq = (b, ante, z = 0, y = 0) => { P.g('brazoI', b, y, z).g('anteI', ante); };
  const pasoI = () => { if (!monta) izq(-bal * 0.9 - 0.12, -0.3 - Math.abs(bal) * 0.4, 0.1); };
  switch (modo) {
    case 'tajo': { const inc = z ? -0.3 : 0; der(f(-0.35 + bal * 0.6 + inc, -2.65, -0.35), f(-0.75, -0.75, -0.1), f(0.45, -1.0, 2.15), f(0, -0.25, 0.35)); P.g('torso', f(0, -0.12, 0.26), f(0, -0.5, 0.62), 0); if (id === 'escudero') izq(-0.75 - alza * 0.35, -0.85, -0.05); else if (z) izq(-1.2 + S * 0.2, -0.3); else pasoI(); if (!monta) P.mv('cadera', 0, 0, f(0, -0.05, 0.14)); break; }
    case 'guadana': der(f(-0.6, -1.3, -1.2), f(-0.5, -0.4, -0.2), f(0.05, -0.3, 1.7), f(-0.1, -0.9, 0.7)); P.g('torso', f(0, 0, 0.15), f(0, -0.8, 0.9), 0); break;
    case 'lanza': { const lev = monta ? 1.45 : 1.5; der(f(-0.45 + bal * 0.4, 0.75, -1.35), f(-0.85, -1.35, -0.05), f(monta ? 0.35 : 0.25, lev, lev)); P.g('torso', f(0, 0, 0.2), f(0, -0.45, 0.55), 0); pasoI(); if (!monta) P.mv('cadera', 0, 0, f(0, -0.06, 0.18)); break; }
    case 'pistola': case 'fusil': {
      const k = s.ap || 0, r = golpe * golpe, largo = modo === 'fusil';
      der(mix(largo ? -0.55 : -0.15 + bal * 0.7, -H2 + 0.05, k) - r * (largo ? 0.12 : 0.5), mix(largo ? -0.9 : -0.35, largo ? -0.05 : 0, k) - r * 0.2, mix(largo ? 0.85 : 2.5, H2, k) - r * (largo ? 0.18 : 0.7), mix(largo ? 0.35 : 0, largo ? 0.28 : 0.3, k));
      if (largo || k > 0.3) izq(mix(-0.75, -1.35, k), mix(-1.0, -0.2, k), mix(-0.55, largo ? -0.75 : -0.9, k)); else pasoI();
      P.g('torso', -r * 0.12, largo ? 0.12 : -0.1 * k, 0); break;
    }
    case 'honda': { const g = t * 13; der(f(-0.4 + bal * 0.5, -2.75, -0.9), f(-0.5, -0.35, -0.05), f(1.9, 0.25, 1.9), f(0, -0.2, 0.3)); if (alza > 0.15 && golpe === 0) P.g('arma', Math.sin(g) * 0.75, 0, Math.cos(g) * 0.75); P.g('torso', f(0, -0.15, 0.3), f(0, -0.5, 0.6), 0); pasoI(); break; }
    case 'tirar': der(f(-0.35 + bal * 0.5, -2.95, -0.75), f(-0.8, -0.7, -0.05), f(0.3, -0.5, 1.6), f(0, -0.15, 0.25)); P.g('torso', f(0, -0.25, 0.4), f(0, -0.6, 0.65), 0); pasoI(); if (num.arma !== undefined && golpe > 0 && 1 - golpe > 0.25) P.esc('arma', 0.001); break;
    case 'cerbatana': { const k = Math.max(s.ap || 0, alza); der(mix(-0.5 + bal * 0.4, -1.75, k), mix(-0.5, -0.75, k), mix(0.25, H2 - 0.05, k), mix(0, 0.72, k)); izq(mix(-bal * 0.9 - 0.1, -1.6, k), mix(-0.3, -0.3, k), mix(0.1, -0.55, k)); P.g('cabeza', f(0, -0.12, 0.16)); break; }
    case 'arco': { const k = s.ap || 0; izq(mix(-0.4, -H2, k), -0.1, -0.15); if (num.armaI !== undefined) P.g('armaI', H2 + mix(0.4, H2, k) * 1 - 0.0); P.g('brazoD', mix(-0.3, -1.3, k), 0, 0.2).g('anteD', f(-0.4, -1.8, -0.3) * (0.4 + k * 0.6)); P.g('torso', 0, mix(0, -0.35, k), 0); break; }
    case 'baston': { der(f(-0.85 + bal * 0.15, -1.9, -1.5), f(-0.7, -0.6, -0.05), f(0.05, -0.25, 0.75), f(-0.12, -0.2, 0.05)); izq(f(-0.2 - bal * 0.6, -1.7, -1.4), f(-0.4, -0.5, 0), f(0.15, 0.35, -0.2)); P.g('torso', f(0, -0.15, 0.18), f(0, -0.25, 0.3), 0); P.mv('cadera', 0, f(0, 0.05, 0), 0); break; }
    case 'guitarra': { const r = golpe > 0 ? Math.sin(t * 26) * 0.4 : Math.sin(t * 6) * 0.22; if (num.armaI !== undefined) { P.g('armaI', 0.05, 0.15, 1.95).mv('armaI', -0.42, 0.13, 0.17); } izq(-0.75, -0.85, 0.25); P.g('brazoD', -0.62 + r * 0.4, 0, 0.5).g('anteD', -0.95 + r); P.g('torso', 0, 0, Math.sin(t * 3) * 0.05); P.g('cabeza', golpe * -0.15, 0, Math.sin(t * 3) * 0.08); break; }
    case 'aplasta': { const bz = id === 'mole' ? 0.16 : 0.12; const b = f(z ? -0.55 : -0.12, -2.75, -0.75), an = f(-0.3, -0.45, -0.05); P.g('brazoI', b - bal * 0.7, 0, bz + f(0, -0.2, -0.3)).g('anteI', an).g('brazoD', b + bal * 0.7, 0, -bz - f(0, -0.2, -0.3)).g('anteD', an); P.g('torso', f(0, -0.3, 0.5)); P.mv('cadera', 0, f(0, 0.05, -0.07), f(0, -0.05, 0.12)); if (num.extra !== undefined) P.g('extra', Math.sin(t * 2) * 0.2, 0, Math.sin(t * 2.7) * 0.25); break; }
    case 'garras': { const d = (s.combo || 0) % 2 === 0, B = f(-0.7, -2.2, -0.5), A = f(-0.95, -0.9, -0.15), o = -0.75 + S * 0.2 * mov; const pega = d ? 'D' : 'I', otra = d ? 'I' : 'D', L = d ? 1 : -1; P.g('brazo' + pega, B, 0, f(-0.1, -0.7, 0.6) * L).g('ante' + pega, A).g('brazo' + otra, o, 0, 0.12 * L).g('ante' + otra, -0.95); P.g('torso', f(0.12, -0.05, 0.4), f(0, -0.6, 0.75) * L, 0); P.g('cabeza', -0.12); if (num.boca !== undefined) P.g('boca', f(0.1, 0.5, 0.05)); P.mv('cadera', 0, 0, f(0, -0.08, 0.22)); break; }
    case 'zombi': { const v = Math.sin(t * 2.1) * 0.08; P.g('brazoI', f(-1.3 + v, -2.3, -1.0) - S * 0.1 * mov, 0, f(-0.05, -0.1, -0.35)).g('anteI', f(-0.2, -0.5, -0.1)).g('brazoD', f(-1.45 - v, -2.1, -1.1) + S * 0.1 * mov, 0, f(0.05, 0.1, 0.35)).g('anteD', f(-0.12, -0.5, -0.1)); P.g('torso', f(0.08, -0.2, 0.42)); P.mv('cadera', 0, 0, f(0, -0.05, 0.16)); break; }
    case 'escupe': P.g('brazoI', -0.5 - S * 0.3 * mov, 0, 0.2).g('brazoD', -0.5 + S * 0.3 * mov, 0, -0.2).g('anteI', -0.5).g('anteD', -0.5); P.g('torso', f(0.05, -0.35, 0.4)); P.g('cabeza', f(0, -0.45, 0.3)); break;
    case 'conjuro': P.g('brazoI', f(-0.35, -2.4, -1.5), 0, f(0.25, 0.5, 0)).g('brazoD', f(-0.35, -2.4, -1.5), 0, f(-0.25, -0.5, 0)).g('anteI', f(-0.3, -0.4, 0)).g('anteD', f(-0.3, -0.4, 0)); P.g('torso', f(0.05, -0.2, 0.2)); P.g('cabeza', f(0.1, -0.35, 0.1), 0, Math.sin(t) * 0.1); P.mv('cadera', 0, 0.06 + Math.sin(t * 1.8) * 0.05, 0); break;
    default: P.g('brazoI', -bal, 0, 0.08).g('brazoD', bal, 0, -0.08);
  }
}

// ---------------------------------------------------------------- de cuatro patas

function cuadrupedo(P, m, id, s, t, mov, a, f, golpe, alza) {
  const galopa = s.corre || id === 'granadero' || id === 'pampero' || id === 'jinete' || id === 'perrosZ', K = id === 'gliptodonte' ? 0.38 : id === 'carpincho' ? 0.5 : 0.68;
  const pata = (n, fase) => { const x = Math.sin(a + fase), c = Math.cos(a + fase); P.g('pata' + n, x * K * mov); P.g('cana' + n, Math.max(0, -c) * K * 1.3 * mov * (n[0] === 'F' ? 1 : -0.8)); };
  if (galopa) { pata('FI', 0); pata('FD', 0.5); pata('TI', PI * 0.9); pata('TD', PI * 0.9 + 0.5); P.g('cuerpo', Math.sin(a + 0.6) * 0.07 * mov); P.mv('cuerpo', 0, (Math.sin(a * 1 + 1.4) * 0.5 + 0.5) * 0.09 * mov, 0); } else { pata('FI', 0); pata('TD', 0.35); pata('FD', PI); pata('TI', PI + 0.35); P.mv('cuerpo', 0, Math.abs(Math.cos(a)) * 0.03 * mov, 0); P.g('cuerpo', 0, 0, Math.sin(a) * 0.025 * mov); }
  P.esc('cuerpo', 1 + Math.sin(t * 2.2) * 0.006, 1 + Math.sin(t * 2.2) * 0.01, 1);
  P.g('cola', 0.1 + mov * 0.15, Math.sin(t * 2.6) * 0.35, 0);
  const testa = m.num.testa !== undefined ? 'testa' : 'cabeza';
  P.g('cuello', Math.sin(a * (galopa ? 1 : 2)) * 0.07 * mov + Math.sin(t * 1.3) * 0.03 * (1 - mov)); P.g(testa, Math.sin(t * 0.9) * 0.05, Math.sin(t * 0.6) * 0.16 * (1 - mov) * (1 - alza), 0);
  if (m.jinete) { if (alza > 0.1 || golpe > 0) P.g('cuerpo', f(0, -0.07, 0.05)); return; }
  switch (id) {
    case 'yaguarete': case 'perrosZ': { P.g('cuerpo', f(0, -0.34, 0.12)); P.mv('cuerpo', 0, f(0, 0.06, 0), f(0, -0.12, 0.34)); P.g('pataFI', f(0, -0.9, 0.3)).g('pataFD', f(0, -0.55, -0.2)); P.g('cuello', f(0, 0.2, 0.22)); P.g('boca', f(0.05, 0.55, 0.02)); break; }
    case 'llama': P.g('cuello', f(0, -0.28, 0.35)); P.g(testa, f(0, -0.2, 0.25)); break;
    case 'gliptodonte': P.g('cuerpo', f(0, -0.16, 0.1)); P.mv('cuerpo', 0, f(0, 0.08, 0), f(0, -0.05, 0.2)); P.g('cola', 0, f(0, -0.6, 0.7), 0); P.g('cuello', f(0, 0.1, -0.2)); break;
    default: P.g('cuerpo', f(0, -0.12, 0.08)); P.mv('cuerpo', 0, 0, f(0, -0.05, 0.15));
  }
}

// ---------------------------------------------------------------- los que vuelan

function volador(P, id, t, mov, f, golpe) {
  const v = AVES[id], w = Math.sin(t * v), w2 = Math.sin(t * v - 0.9), amp = id === 'condor' ? 0.34 : id === 'abejas' ? 0.75 : 0.62, sube = id === 'vampiro' ? 0.1 : 0.12;
  if (id === 'condor') { const plan = Math.max(0, Math.sin(t * 0.7)); P.g('alaI', 0, 0, sube + w * amp * (1 - plan * 0.8)).g('alaD', 0, 0, -sube - w * amp * (1 - plan * 0.8)).g('puntaI', 0, 0, w2 * 0.3 * (1 - plan)).g('puntaD', 0, 0, -w2 * 0.3 * (1 - plan)); } else P.g('alaI', 0, id === 'vampiro' ? w * 0.4 : 0, sube + w * amp * (id === 'vampiro' ? 0.4 : 1)).g('alaD', 0, id === 'vampiro' ? -w * 0.4 : 0, -sube - w * amp * (id === 'vampiro' ? 0.4 : 1)).g('puntaI', 0, id === 'vampiro' ? w2 * 0.4 : 0, w2 * amp * 0.7).g('puntaD', 0, id === 'vampiro' ? -w2 * 0.4 : 0, -w2 * amp * 0.7);
  if (id === 'vampiro') return;
  P.mv('cuerpo', 0, -w * 0.03, f(0, -0.1, id === 'buho' || id === 'tucan' ? -0.05 : 0.32));
  P.g('cuerpo', 0.16 * mov + f(0, -0.35, id === 'buho' || id === 'tucan' ? 0.1 : 0.45)); P.g('cabeza', -0.16 * mov + f(0, -0.15, 0.3)); P.g('cola', Math.sin(t * 3) * 0.08);
}

// ---------------------------------------------------------------- los demás

const rueda = (P, n, a, r) => { P.g(n, (a * r) % TAU); };
const OTROS = {
  motochorros(P, { a, mov, t, golpe }) { rueda(P, 'ruedaF', a, 1.5); rueda(P, 'ruedaT', a, 1.5); P.g('cuerpo', Math.sin(t * 30) * 0.004 - golpe * 0.03, 0, Math.sin(t * 2) * 0.03); P.g('manubrio', 0, Math.sin(t * 1.7) * 0.08 * mov, 0); },
  yacare(P, { a, mov, t, f, S }) { for (const [n, k] of [['FI', 1], ['TD', 1], ['FD', -1], ['TI', -1]]) { P.g('pata' + n, 0, Math.sin(a) * k * 0.5 * mov * (n[1] === 'I' ? -1 : 1) * (n[1] === 'I' ? 1 : -1) * -1, 0); P.g('cana' + n, Math.sin(a) * k * 0.3 * mov); } P.g('cuerpo', f(0, -0.1, 0.05), S * 0.1 * mov, 0); P.g('cola', 0, -S * 0.3 * mov + Math.sin(t * 1.4) * 0.18, 0).g('cola2', 0, -S * 0.35 * mov + Math.sin(t * 1.4 - 0.8) * 0.28, 0); P.g('cabeza', f(0, -0.38, 0), -S * 0.12 * mov, 0); P.g('boca', f(0.05, 0.72, 0.02)); P.mv('cuerpo', 0, 0, f(0, -0.12, 0.32)); },
  yarara(P, { t, mov, f, a }) { for (let i = 0; i < 7; i++) P.g('a' + i, 0, Math.sin((mov > 0.2 ? a * 1.6 : t * 1.4) - i * 0.95) * (0.16 + 0.24 * mov), 0); P.g('cabeza', f(0, -0.35, 0.15)); P.mv('cabeza', 0, f(0, 0.05, -0.1), f(0, -0.12, 0.42)); P.g('boca', f(0.08, 0.8, 0.1)); },
  sapo(P, { a, mov, t, f, resp }) { const h = Math.max(0, Math.sin(a)); P.mv('cuerpo', 0, h * 0.28 * mov, 0); P.g('cuerpo', (Math.cos(a) * -0.3) * mov); for (const l of ['I', 'D']) { P.g('pata' + l, h * 1.1 * mov); P.g('mano' + l, -h * 0.9 * mov); } P.g('cabeza', f(0, -0.2, 0.05)); P.g('boca', f(0, 0.5, 0.35)); P.esc('cuerpo', 1 + resp * 0.02, 1 + resp * 0.025, 1 + resp * 0.02); void t; },
  hormiga(P, { a, mov, t, f }) { for (let i = 0; i < 3; i++) for (const l of ['I', 'D']) { const k = (i + (l === 'I' ? 0 : 1)) % 2 ? 0 : PI, x = Math.sin(a * 1.6 + k), c = Math.max(0, Math.cos(a * 1.6 + k)), L = l === 'I' ? 1 : -1; P.g(`p${i}${l}`, 0, -x * 0.45 * mov * L, c * 0.3 * mov * L); } P.g('cuerpo', f(0, -0.25, 0.15)); P.mv('cuerpo', 0, 0, f(0, -0.06, 0.18)); P.g('cabeza', Math.sin(t * 3) * 0.06); P.g('boca', f(0, -0.4, 0.2), 0, 0); },
  luzMala(P, { t, f }) { P.mv('cuerpo', 0, Math.sin(t * 2.3) * 0.07, f(0, -0.12, 0.25)); P.esc('cuerpo', 1 + Math.sin(t * 7) * 0.025, 1 + Math.sin(t * 9) * 0.03); P.g('cola', 0.25, 0, Math.sin(t * 4) * 0.35).g('cola2', 0.3, 0, Math.sin(t * 4 - 1) * 0.5); },
  globo(P, { t, golpe, q }) { P.g('cuerpo', Math.sin(t * 1.1) * 0.04, Math.sin(t * 0.4) * 0.3, Math.sin(t * 1.4) * 0.05); P.g('canasta', Math.sin(t * 1.6) * 0.09, 0, Math.sin(t * 1.9) * 0.08); if (golpe > 0) { P.mv('manoD', 0, -q * q * 3, 0); if (q > 0.5) P.esc('manoD', 0.001); } },
  nandu(P, { S, Co, mov, t, f }) { P.g('piernaI', S * 0.8 * mov).g('piernaD', -S * 0.8 * mov).g('pantI', Math.max(0, -Co) * 1.2 * mov).g('pantD', Math.max(0, Co) * 1.2 * mov); P.mv('cuerpo', 0, Math.abs(Co) * 0.06 * mov, 0); P.g('cuerpo', f(0, -0.12, 0.2)); P.g('cuello', Math.sin(t * 1.4) * 0.05 + S * 0.1 * mov + f(0, -0.4, 0.95)); P.g('cabeza', f(0, 0.25, -0.35), Math.sin(t * 1.1) * 0.3 * (1 - mov), 0); P.g('cola', Math.sin(t * 2) * 0.1); },
  trochita(P, { a, t, mov, f }) { for (let i = 0; i < 3; i++) rueda(P, 'rueda' + i, a, 1.6); P.mv('cuerpo', 0, Math.abs(Math.sin(t * 9)) * 0.02 * (0.4 + mov), f(0, -0.12, 0.25)); P.g('cuerpo', 0, 0, Math.sin(t * 5) * 0.012); },
  tanque(P, { a, t, s, golpe }) { for (let i = 0; i < 5; i++) rueda(P, 'rueda' + i, a, 1.4); P.g('cuerpo', Math.sin(t * 24) * 0.0025 - golpe * golpe * 0.06); P.g('torreta', 0, s.torreta || 0, 0); P.mv('canon', 0, 0, -golpe * golpe * 0.28); },
  helicoptero(P, { t, mov, golpe }) { P.g('rotor', 0, (t * 26) % TAU, 0).g('rotor2', (t * 34) % TAU, 0, 0); P.g('cuerpo', 0.16 * mov, 0, Math.sin(t * 1.5) * 0.05); P.mv('cuerpo', 0, Math.sin(t * 1.9) * 0.05, 0); P.mv('canon', 0, 0, -golpe * 0.06); },
  patrullero(P, { a, t, mov, f }) { rueda(P, 'ruedaF', a, 1.6); rueda(P, 'ruedaT', a, 1.6); P.mv('cuerpo', 0, Math.abs(Math.sin(t * 8)) * 0.012 * mov, f(0, -0.1, 0.3)); P.g('cuerpo', f(0, 0.03, -0.05)); },
  bondi(P, { a, t, mov, f }) { rueda(P, 'ruedaF', a, 1.5); rueda(P, 'ruedaT', a, 1.5); P.mv('cuerpo', 0, Math.abs(Math.sin(t * 7)) * 0.02, f(0, -0.12, 0.32)); P.g('cuerpo', f(0, 0.03, -0.05), 0, Math.sin(t * 7) * 0.02 * (0.4 + mov)); P.g('bandera', 0, Math.sin(t * 5) * 0.5, 0); },
  chatarrero(P, { m, a, t, mov, S }) {
    rueda(P, 'ruedaF', a, 1.3); rueda(P, 'ruedaT', a, 1.3); P.g('carro', S * 0.015 * mov, 0, Math.sin(t * 6) * 0.012 * mov);
    const pata = (n, fase) => { P.g('pata' + n, Math.sin(a + fase) * 0.6 * mov); P.g('cana' + n, Math.max(0, -Math.cos(a + fase)) * 0.75 * mov * (n[0] === 'F' ? 1 : -0.8)); };
    pata('FI', 0); pata('TD', 0.35); pata('FD', PI); pata('TI', PI + 0.35); P.g('cola', 0.1, Math.sin(t * 2.6) * 0.35, 0); P.g('cuello', Math.sin(a * 2) * 0.07 * mov + Math.sin(t * 1.3) * 0.03);
    // va sentado en el pescante
    P.g('piernaI', -1.4, 0, 0.12).g('piernaD', -1.4, 0, -0.12).g('pantI', 1.2).g('pantD', 1.2); void m;
  },
  cuevaPombero(P, { t }) { const b = Math.sin(t * 1.4) > -0.7 ? 1 : 0.1; P.esc('extra', 1, b, 1); P.mv('extra', Math.sin(t * 0.6) * 0.08, 0, 0); },
  torreta(P, { s, golpe, t }) { P.g('torreta', 0, s.torreta || 0, 0); P.mv('canon', 0, 0, -golpe * golpe * 0.22); P.g('canon', -golpe * 0.12); void t; },
  catapulta(P, { s, f }) { P.g('torreta', 0, s.torreta || 0, 0); P.g('canon', f(0.15, -0.12, 1.35)); },
  mangrullo(P, { s }) { P.g('torreta', 0, s.torreta || 0, 0); },
  cepo(P, { golpe }) { P.g('quijadaI', -golpe * 0.9).g('quijadaD', golpe * 0.9); },
  fogon(P, { t, golpe }) { P.esc('fuego', 1 + Math.sin(t * 11) * 0.06, 1 + Math.sin(t * 8) * 0.13 + golpe * 0.4, 1 + Math.cos(t * 13) * 0.06); P.g('fuego', 0, t * 1.2, 0); P.g('olla', Math.sin(t * 2) * 0.05, 0, Math.sin(t * 1.6) * 0.05); },
  yerbatal(P, { t, golpe }) { P.esc('mate', 1 + golpe * 0.08, 1 + Math.sin(t * 2.4) * 0.015 + golpe * 0.12, 1 + golpe * 0.08); },
  lapida(P, { t }) { P.g('extra', Math.sin(t * 2.4) * 0.15, 0, Math.sin(t * 1.7) * 0.2); P.mv('extra', 0, Math.sin(t * 1.1) * 0.04, 0); },
};
// en estos el cañón (o el que tira) apunta solo; el resto gira entero
export const TORRETAS = new Set(['torreta', 'catapulta', 'mangrullo', 'tanque']);
