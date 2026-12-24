// Dibuja la batalla en el lienzo: arena, torres, tropas, proyectiles, hechizos, efectos y barras de vida.

import { definicion } from './app.js';
import { W, H, RIO_A, RIO_B, BOLSILLO, PUENTES } from './config.js';
import { CARTAS, statsCarta } from './cartas.js';
import { EQUIPOS, dibujarSprite, setTinte, tinteActual, torreLateral, torreRey, escombros, ALTURA_SPRITE, VUELO, pintarChancleta } from './dibujo.js';
import { pintarArena, pintarOlas, PALETAS, rrPath } from './arena.js';
import { Efectos } from './efectos.js';
import { fraseDe } from './voces.js';
import { potenciadorN } from './caos.js';
import { Ambiente } from './ambiente.js';

const TAU = Math.PI * 2;
const COL_VIDA = ['#3f92ff', '#ff4b4b'];
const COL_VIDA_O = ['#1c56c4', '#b51d24'];
const lerp = (a, b, t) => a + (b - a) * t;
// qué tan alto vuela cada proyectil (los que van en curva)
const ARCO = { piedra: 1.2, bala: 0.6, petardo: 1.6, roca: 3.2, escupida: 0.8, boleadora: 0.7, hoja: 0.5, semilla: 0.4, chancleta: 1.1, brasa: 1.0, chatarra: 1.3 };
const K = 1.58; // tamaño de las tropas respecto de la casilla
const E = K / 1.2; // cuánto más grandes que el tamaño original (sombras, barras y disparos acompañan)

// cuánto dura la animación del golpe (segundos)
const DUR_GOLPE = { catapulta: 0.55, globo: 0.45, granadero: 0.32, yaguarete: 0.3 };

// qué tan alto se dibuja y a qué altura vuela esta tropa (hay cartas que crecen y, en Caos, otras a las que les salen alas)
const altoDe = (u) => (ALTURA_SPRITE[u.carta] || 1.3) * (u.tam || 1);
const vueloU = (u) => VUELO[u.carta] || (u.aereo ? 1.1 : 0);
const DE_NOCHE = new Set(['fisura', 'pombero']);
const SALE = new Set(['pombero']); // no cae del cielo: sale caminando de su casa

const CAJA_TORRE = { rey: { x0: -72, y0: -142, x1: 72, y1: 62 }, lateral: { x0: -54, y0: -136, x1: 54, y1: 50 } };

// Luz de costado sobre lo que ya está dibujado: más claro a la izquierda y arriba, más oscuro abajo a la derecha
export function volumen(c, caja, fuerza = 1) {
  c.save();
  c.globalCompositeOperation = 'source-atop';
  const w = caja.x1 - caja.x0, h = caja.y1 - caja.y0;
  const g = c.createLinearGradient(caja.x0, 0, caja.x1, 0);
  g.addColorStop(0, `rgba(255,250,235,${0.16 * fuerza})`); g.addColorStop(0.32, 'rgba(255,250,235,0)');
  g.addColorStop(0.62, 'rgba(30,15,50,0)'); g.addColorStop(1, `rgba(30,15,50,${0.2 * fuerza})`);
  c.fillStyle = g; c.fillRect(caja.x0, caja.y0, w, h);
  const g2 = c.createLinearGradient(0, caja.y0, 0, caja.y1);
  g2.addColorStop(0, `rgba(255,255,240,${0.1 * fuerza})`); g2.addColorStop(0.3, 'rgba(255,255,240,0)');
  g2.addColorStop(0.75, 'rgba(30,15,50,0)'); g2.addColorStop(1, `rgba(30,15,50,${0.16 * fuerza})`);
  c.fillStyle = g2; c.fillRect(caja.x0, caja.y0, w, h);
  c.restore();
}

export class Render {
  constructor(canvas) {
    this.cv = canvas;
    this.ctx = canvas.getContext('2d');
    this.fondo = document.createElement('canvas');
    this.fx = new Efectos();
    this.amb = new Ambiente();
    this.libres = []; // lienzos chicos para reusar
    this.conVolumen = true;
    this.vista = new Map();
    this.fantasmas = [];
    this.cache = {};
    this.paleta = PALETAS.pampa;
    this.paletaId = 'pampa';
    this.t = 0;
    this.L = null;
    this.numeros = true;
    this.vidas = new Map();
    this.cam = null;
  }

  medir(paletaId, arriba, abajo) {
    const dpr = definicion();
    const cw = window.innerWidth, ch = window.innerHeight;
    this.cv.width = Math.round(cw * dpr);
    this.cv.height = Math.round(ch * dpr);
    this.cv.style.width = cw + 'px';
    this.cv.style.height = ch + 'px';
    const alto = ch - arriba - abajo;
    const T = Math.min(cw / 18.3, alto / 33.6);
    const ox = (cw - W * T) / 2;
    const oy = ch - abajo - H * T - T * 0.35;
    this.L = { T, ox, oy, cw, ch, dpr };
    this.paletaId = paletaId;
    this.paleta = PALETAS[paletaId] || PALETAS.pampa;
    this.fondo.width = this.cv.width;
    this.fondo.height = this.cv.height;
    const f = this.fondo.getContext('2d');
    f.setTransform(dpr, 0, 0, dpr, 0, 0);
    pintarArena(f, this.L, this.paleta, 7 + paletaId.length);
    this.soltarTodos();
    this.amb.preparar(this.L, this.paleta, paletaId.length);
    this.cache = {};
  }

  X = (x) => this.L.ox + x * this.L.T;
  Y = (y) => this.L.oy + y * this.L.T;

  aArena(px, py) {
    return [(px - this.L.ox) / this.L.T, (py - this.L.oy) / this.L.T];
  }

  reiniciar() {
    this.soltarTodos(); this.fx.limpiar(); this.vista.clear(); this.fantasmas = []; this.nivelNoche = 0; this.globitos = [];
    this.vidas = new Map(); this.cam = null; this.frenoPedido = 0; this.ultimaTorre = null;
  }

  // ---------------------------------------------------------------- sensación de golpe

  // La cámara se acerca a un punto: z es el zoom, dur cuánto dura (segundos de juego dibujado)
  enfocar(x, y, z, dur, entra = 0.25) { this.cam = { x, y, z, dur, entra, t: 0 }; }

  zoomActual() {
    const c = this.cam;
    if (!c) return 1;
    if (c.t >= c.dur) { this.cam = null; return 1; }
    const sube = Math.min(1, c.t / c.entra), baja = Math.min(1, (c.dur - c.t) / 0.35);
    const k = Math.min(sube, baja);
    const suave = k * k * (3 - 2 * k);
    return 1 + (c.z - 1) * suave;
  }

  // Pide frenar la batalla un instante (lo decide main.js, que maneja el tiempo)
  frenar(ms) { this.frenoPedido = Math.max(this.frenoPedido || 0, ms); }
  tomarFreno() { const f = this.frenoPedido || 0; this.frenoPedido = 0; return f; }

  // Números de daño: se mira cuánta vida perdió cada cosa entre cuadro y cuadro (así anda igual en el
  // celular del invitado, que solo recibe fotos). Los golpes seguidos se juntan en un solo número.
  seguirVida(b) {
    if (!this.vidas) this.vidas = new Map();
    const ahora = this.t;
    const marca = (this.marcaVida = (this.marcaVida || 0) + 1);
    for (const e of b.ents) {
      if (e.id == null || !e.viva) continue;
      const hp = Math.max(0, e.hp);
      const s = this.vidas.get(e.id);
      if (!s) { this.vidas.set(e.id, { hp, acc: 0, t0: 0, ult: 0, m: marca }); continue; }
      s.m = marca;
      const d = s.hp - hp;
      s.hp = hp;
      if (d > 0.5) {
        if (!s.acc) s.t0 = ahora;
        s.acc += d; s.ult = ahora;
        if (d >= 380 && e.clase !== 'torre') this.frenar(d >= 600 ? 95 : 65);
      } else if (d < -60 && e.team === 0 && e.clase !== 'torre' && this.numeros) {
        this.fx.numero(e.x + (Math.random() - 0.5) * 0.5, e.y, this.alturaNumero(e), '+' + Math.round(-d), '#8dff8a', 0.6);
      }
      if (s.acc > 0 && (ahora - s.ult > 0.12 || ahora - s.t0 > 0.45)) this.soltarNumero(e, s);
    }
    if (marca % 90 === 0) for (const [id, s] of this.vidas) if (s.m !== marca) this.vidas.delete(id);
  }

  alturaNumero(e) {
    if (e.clase === 'torre') return e.tipoTorre === 'rey' ? 3.9 : 3.4;
    return (e.aereo ? 2.3 : 1.25) * E + (e.r || 0.5) * 0.6;
  }

  soltarNumero(e, s) {
    const n = Math.round(s.acc);
    s.acc = 0;
    if (!this.numeros || n < 1) return;
    const mio = e.team === 0;
    // de lo tuyo solo se muestran las torres (si no, la pantalla se llena de números)
    if (mio && e.clase !== 'torre') return;
    if (!mio && e.clase !== 'torre' && n < 30) return;
    const grande = n >= 300, enorme = n >= 600;
    // si caen muchos golpes juntos (un hechizo sobre un montón), se escalonan y no se muestran todos
    const ahora = this.t;
    this.recientes = (this.recientes || []).filter((t) => ahora - t < 0.3);
    const juntos = this.recientes.length;
    if (juntos >= 6 && e.clase !== 'torre' && !grande) return;
    this.recientes.push(ahora);
    const color = mio ? '#ff7b7b' : enorme ? '#ff9a3c' : grande ? '#ffd84a' : '#ffffff';
    const tam = enorme ? 0.95 : grande ? 0.8 : e.clase === 'torre' ? 0.62 : 0.56;
    this.fx.numero(e.x + (Math.random() - 0.5) * 0.7, e.y, this.alturaNumero(e) + (juntos % 3) * 0.45, String(n), color, tam, enorme);
    if (enorme) this.fx.sacudir(0.35);
  }

  // La tropa murió de un golpe: el resto de la vida que le quedaba también cuenta
  muerteNumero(e) {
    const s = this.vidas && this.vidas.get(e.id);
    if (!s) return;
    s.acc += s.hp; s.hp = 0;
    this.soltarNumero(e, s);
    this.vidas.delete(e.id);
  }

  // Las tropas que mueren se aplastan y se desvanecen en blanco en vez de desaparecer de golpe
  dibujarFantasmas() {
    const ctx = this.ctx, T = this.L.T;
    for (const f of this.fantasmas) {
      const k = f.t / 0.38;
      const vuelo = VUELO[f.carta] || 0;
      const sx = this.X(f.x), sy = this.Y(f.y) - vuelo * K * T * (1 - k * 0.7);
      const s = (T / 32) * K;
      const pinta = () => {
        ctx.save(); ctx.translate(sx, sy);
        if (f.clase === 'edificio') ctx.scale(s * (1 + k * 0.3), s * (1 - k * 0.65));
        else ctx.scale(s * f.flip * (1 + k * 0.35), s * (1 - k * 0.55));
        dibujarSprite(ctx, f.carta, { eq: EQUIPOS[f.team], anda: 0, mov: false, alza: 0, golpe: 0, espalda: f.esp, t: this.t, semilla: f.sem, ang: f.ang || 0 });
        ctx.restore();
      };
      ctx.globalAlpha = Math.max(0, 1 - k) * 0.85; pinta();
      setTinte('#ffffff'); ctx.globalAlpha = Math.max(0, 1 - k) * 0.75; pinta(); setTinte(null);
      ctx.globalAlpha = 1;
    }
  }

  // ------------------------------------------------------------------ caché de torres

  torreCache(tipo, team, parte, blanco = false) {
    const key = tipo + team + parte + (blanco ? 'b' : '');
    if (this.cache[key]) return this.cache[key];
    const { T, dpr } = this.L;
    const caja = CAJA_TORRE[tipo];
    const k = (T / 32) * dpr;
    const cv = document.createElement('canvas');
    cv.width = Math.ceil((caja.x1 - caja.x0) * k);
    cv.height = Math.ceil((caja.y1 - caja.y0) * k);
    const c = cv.getContext('2d');
    c.scale(k, k);
    c.translate(-caja.x0, -caja.y0);
    if (blanco) setTinte('#ffffff');
    const a = { eq: EQUIPOS[team], t: 0, golpe: 0, activa: true };
    if (tipo === 'rey') torreRey(c, a, parte); else torreLateral(c, a, parte);
    setTinte(null);
    if (!blanco) volumen(c, caja);
    this.cache[key] = { cv, caja };
    return this.cache[key];
  }

  ponerCache(o, sx, sy) {
    const s = this.L.T / 32;
    this.ctx.drawImage(o.cv, sx + o.caja.x0 * s, sy + o.caja.y0 * s, (o.caja.x1 - o.caja.x0) * s, (o.caja.y1 - o.caja.y0) * s);
  }

  // ------------------------------------------------------------------ cuadro

  dibujar(b, alpha, extra = {}) {
    const ctx = this.ctx;
    const { T, dpr } = this.L;
    const X = this.X, Y = this.Y;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(this.fondo, 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    let sx = 0, sy = 0;
    if (this.fx.sacudon > 0) {
      const f = this.fx.sacudon * T * 0.35;
      sx = (Math.random() - 0.5) * f; sy = (Math.random() - 0.5) * f;
    }
    // cámara: acercamiento (cámara lenta del final y el "empujón" de los golpes fuertes)
    const z = this.zoomActual();
    if (z !== 1 || sx || sy) {
      const ox = (z !== 1 ? X(this.cam.x) * (1 - z) : 0) + sx, oy = (z !== 1 ? Y(this.cam.y) * (1 - z) : 0) + sy;
      ctx.setTransform(z, 0, 0, z, ox * dpr, oy * dpr);
      ctx.drawImage(this.fondo, 0, 0);
      ctx.setTransform(dpr * z, 0, 0, dpr * z, ox * dpr, oy * dpr);
    }
    pintarOlas(ctx, this.L, this.t, this.paleta);
    this.amb.dibujarSuelo(ctx, X, Y, T);
    this.fx.dibujarMarcas(ctx, X, Y, T);

    if (extra.preview) this.zonaProhibida(b, extra.preview);
    if (b.portales) this.portales(b);

    // sombras
    for (const e of b.ents) {
      if (!e.viva || e.clase === 'torre') continue;
      const x = lerp(e.px, e.x, alpha), y = lerp(e.py, e.y, alpha);
      const vuelo = vueloU(e);
      if (e.oculto && e.team === 1) continue;
      ctx.fillStyle = vuelo ? 'rgba(0,0,0,0.16)' : 'rgba(0,0,0,0.26)';
      const r = e.r * T * (vuelo ? 0.8 : 1.05) * (e.clase === 'tropa' ? E * 0.92 : 1);
      ctx.beginPath(); ctx.ellipse(X(x), Y(y) + T * 0.04, r, r * 0.5, 0, 0, TAU); ctx.fill();
      if (e.jefe) {
        // aura del jefe: anillo rojo y dorado que late
        const p = 0.5 + 0.5 * Math.sin(this.t * 5 + e.id);
        ctx.strokeStyle = `rgba(255,${120 + p * 90},60,${0.45 + p * 0.35})`;
        ctx.lineWidth = T * (0.08 + p * 0.05);
        ctx.beginPath(); ctx.ellipse(X(x), Y(y) + T * 0.04, r * (1.35 + p * 0.15), r * (0.68 + p * 0.08), 0, 0, TAU); ctx.stroke();
      }
      if (e.desplegando > 0) {
        const k = 1 - e.desplegando / e.despliegueTotal;
        ctx.strokeStyle = EQUIPOS[e.team].glow + (0.6 * (1 - k)) + ')';
        ctx.lineWidth = T * 0.08;
        ctx.beginPath(); ctx.ellipse(X(x), Y(y), r * 1.3, r * 0.65, 0, 0, TAU); ctx.stroke();
      }
    }

    if (extra.mando) this.marcasMando(b, extra.mando, alpha);

    this.muchas = b.ents.length > 26; // con multitud, los dibujos se renuevan un poco menos seguido
    // terrestres y torres, ordenados por profundidad
    const tierra = [], aire = [];
    for (const e of b.ents) {
      if (e.clase === 'torre') tierra.push([e.y + (e.viva ? e.medio * 0.55 : -e.medio), e]);
      else if (e.viva) (e.aereo ? aire : tierra).push([lerp(e.py, e.y, alpha), e]);
    }
    tierra.sort((a, c) => a[0] - c[0]);
    aire.sort((a, c) => a[0] - c[0]);
    const barras = [];
    for (const [, e] of tierra) {
      if (e.clase === 'torre') this.torre(b, e, barras);
      else this.unidad(b, e, alpha, barras);
    }
    this.dibujarFantasmas();
    this.proyectiles(b, false);
    for (const [, e] of aire) this.unidad(b, e, alpha, barras);
    this.proyectiles(b, true);
    this.hechizos(b);
    this.fx.dibujar(ctx, X, Y, T);
    this.amb.dibujarAire(ctx, X, Y, T);
    this.noche(b);
    for (const f of barras) f();
    this.dibujarGlobitos();
    if (extra.preview) this.vistaPrevia(b, extra.preview);
    // online: jugadas mandadas que todavía no confirma el otro celular
    if (extra.fantasmas && extra.fantasmas.length) {
      ctx.save();
      ctx.globalAlpha = 0.45 + 0.25 * Math.sin(performance.now() / 90);
      for (const f of extra.fantasmas) this.vistaPrevia(b, f);
      ctx.restore();
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // las que ya no están devuelven su lienzo
    if (this.t - (this.limpieza || 0) > 1 || this.t < this.limpieza) { this.limpieza = this.t; for (const v of this.vista.values()) if (v.dibujo && this.t - v.dibujo.visto > 0.6) this.soltarDibujo(v); }
    this.seguirVida(b);
    if (this.fx.destelloPantalla > 0) {
      ctx.fillStyle = `rgba(255,255,235,${this.fx.destelloPantalla * 2.2})`;
      ctx.fillRect(0, 0, this.L.cw || 9999, this.L.ch || 9999);
    }
  }

  // Lo que dice la carta al caer: un globito de historieta que la sigue un ratito
  globito(b, e, txt) {
    if (!txt) return;
    const G = this.globitos = (this.globitos || []).filter((g) => g.team !== e.team); // uno por jugador
    let u = null;
    for (const x of b.ents) if (e.id ? x.id === e.id : x.carta === e.carta && x.team === e.team && x.viva && Math.hypot(x.x - e.x, x.y - e.y) < 2.5) u = x;
    G.push({ x: e.x, y: e.y, u, z: ((ALTURA_SPRITE[e.carta] || 1) * (u?.tam || 1)) * K + (VUELO[e.carta] || 0) * K, txt, team: e.team, carta: e.carta, t0: this.t, dura: 1.5 + txt.length * 0.028 });
  }

  dibujarGlobitos() {
    if (!this.globitos || !this.globitos.length) return;
    const ctx = this.ctx, T = this.L.T, cw = this.L.cw || 400;
    this.globitos = this.globitos.filter((g) => this.t - g.t0 < g.dura);
    for (const g of this.globitos) {
      const t = this.t - g.t0;
      if (t < 0.16) continue;
      if (g.u && g.u.viva) { g.x = g.u.x; g.y = g.u.y; g.z = (ALTURA_SPRITE[g.carta] || 1) * (g.u.tam || 1) * K + vueloU(g.u) * K; }
      const k = Math.min(1, (t - 0.16) / 0.16), sale = Math.min(1, (g.dura - t) / 0.2), esc = (k < 1 ? k * (1.6 - 0.6 * k) : 1) * (0.6 + 0.4 * sale);
      const negra = CARTAS[g.carta]?.negra;
      const tam = Math.max(11, T * 0.62);
      ctx.font = `${tam}px Lilita, system-ui, sans-serif`;
      if (!g.lineas) {
        // en dos renglones si es larga
        const max = T * 7.2, pal = g.txt.split(' '); g.lineas = [''];
        for (const p of pal) { const c = g.lineas[g.lineas.length - 1]; if (c && ctx.measureText(c + ' ' + p).width > max) g.lineas.push(p); else g.lineas[g.lineas.length - 1] = c ? c + ' ' + p : p; }
      }
      const an = Math.max(...g.lineas.map((l) => ctx.measureText(l).width)) + tam * 1.1, al = g.lineas.length * tam * 1.08 + tam * 0.6;
      const px = this.X(g.x), py = Math.max(this.Y(0) + al + T * 0.6, this.Y(g.y) - (g.z + 0.55) * T);
      const cx = Math.max(an / 2 + 4, Math.min(cw - an / 2 - 4, px));
      ctx.save(); ctx.globalAlpha = Math.min(1, sale * 1.4);
      ctx.translate(px, py); ctx.scale(esc, esc); ctx.translate(-px, -py);
      ctx.fillStyle = negra ? '#0d0914' : '#fffdf4'; ctx.strokeStyle = g.team === 0 ? '#2f7be0' : '#d8303a'; ctx.lineWidth = Math.max(2, T * 0.1); ctx.lineJoin = 'round';
      const r = Math.min(al / 2, tam * 0.7), x0 = cx - an / 2, x1 = cx + an / 2, y0 = py - al, q = Math.max(x0 + r + 4, Math.min(x1 - r - 4, px));
      ctx.beginPath(); ctx.moveTo(x0 + r, y0); ctx.arcTo(x1, y0, x1, py, r); ctx.arcTo(x1, py, x0, py, r); ctx.lineTo(q + 5, py); ctx.lineTo(px, py + T * 0.42); ctx.lineTo(q - 5, py); ctx.arcTo(x0, py, x0, y0, r); ctx.arcTo(x0, y0, x1, y0, r); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = negra ? '#ff4a5a' : '#2a1c38'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      g.lineas.forEach((l, i) => ctx.fillText(l, cx, y0 + tam * 0.3 + tam * 1.08 * (i + 0.5) + 1));
      ctx.restore();
    }
  }

  // Modo Comandante: anillo en las tropas que obedecen (fuerte en las elegidas), la ruta hasta
  // adonde van con una banderita, y la flecha mientras arrastrás una orden.
  marcasMando(b, m, alpha) {
    const ctx = this.ctx, T = this.L.T, X = this.X, Y = this.Y;
    const p = 0.5 + 0.5 * Math.sin(this.t * 7);
    const elegida = (u) => m.sel && (m.sel === 'todas' || m.sel.has(u.grupo));
    const destinos = [], focos = [];
    ctx.save();
    for (const u of b.ents) {
      if (!u.viva || !u.mando || u.team !== 0) continue;
      const x = lerp(u.px, u.x, alpha), y = lerp(u.py, u.y, alpha);
      const r = u.r * T * E * 1.15 + T * 0.12;
      const sel = elegida(u);
      if (sel && u.foco && u.foco.viva) {
        ctx.strokeStyle = 'rgba(255,110,90,0.85)';
        ctx.lineWidth = T * 0.11;
        ctx.setLineDash([T * 0.22, T * 0.18]);
        ctx.lineDashOffset = -this.t * T * 1.2;
        ctx.beginPath(); ctx.moveTo(X(x), Y(y)); ctx.lineTo(X(u.foco.x), Y(u.foco.y)); ctx.stroke();
        ctx.setLineDash([]);
        if (!focos.includes(u.foco)) focos.push(u.foco);
      }
      if (sel && u.destino) {
        ctx.strokeStyle = 'rgba(150,255,120,0.8)';
        ctx.lineWidth = T * 0.11;
        ctx.setLineDash([T * 0.22, T * 0.18]);
        ctx.lineDashOffset = -this.t * T * 1.2;
        ctx.beginPath(); ctx.moveTo(X(x), Y(y)); ctx.lineTo(X(u.destino.x), Y(u.destino.y)); ctx.stroke();
        ctx.setLineDash([]);
        destinos.push(u.destino);
      }
      ctx.strokeStyle = sel ? `rgba(150,255,120,${0.8 + p * 0.2})` : 'rgba(255,255,255,0.45)';
      ctx.lineWidth = sel ? T * (0.15 + p * 0.05) : T * 0.06;
      ctx.beginPath(); ctx.ellipse(X(x), Y(y) + T * 0.04, r * (sel ? 1.12 + p * 0.08 : 1), r * 0.5 * (sel ? 1.12 + p * 0.08 : 1), 0, 0, TAU); ctx.stroke();
      if (sel) {
        ctx.fillStyle = 'rgba(150,255,120,0.22)';
        ctx.fill();
      }
    }
    // una banderita por destino (las de un mismo grupo caen juntas: se dibuja la del medio)
    if (destinos.length) {
      let cx = 0, cy = 0;
      for (const d of destinos) { cx += d.x; cy += d.y; }
      cx /= destinos.length; cy /= destinos.length;
      const bx = X(cx), by = Y(cy);
      ctx.strokeStyle = 'rgba(150,255,120,0.8)'; ctx.lineWidth = T * 0.07;
      ctx.beginPath(); ctx.ellipse(bx, by, T * (0.5 + p * 0.12), T * (0.25 + p * 0.06), 0, 0, TAU); ctx.stroke();
      ctx.strokeStyle = '#24182f'; ctx.lineWidth = T * 0.09;
      ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx, by - T * 1.1); ctx.stroke();
      ctx.fillStyle = '#7dff6a';
      ctx.beginPath(); ctx.moveTo(bx, by - T * 1.1); ctx.lineTo(bx + T * 0.62, by - T * 0.9); ctx.lineTo(bx, by - T * 0.68); ctx.closePath();
      ctx.fill(); ctx.lineWidth = T * 0.05; ctx.stroke();
    }
    // mira roja sobre los enemigos marcados
    for (const e of focos) {
      const r = (e.clase === 'torre' ? e.medio * 1.1 : e.r * E * 1.3 + 0.25) * T * (1 + p * 0.08);
      const cx = X(e.x), cy = Y(e.y) - (e.aereo ? 1.3 * T : 0);
      ctx.strokeStyle = `rgba(255,90,70,${0.75 + p * 0.25})`;
      ctx.lineWidth = T * 0.12;
      ctx.beginPath(); ctx.ellipse(cx, cy, r, r * 0.55, 0, 0, TAU); ctx.stroke();
      ctx.lineWidth = T * 0.09;
      for (let i = 0; i < 4; i++) {
        const an = (i * Math.PI) / 2;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(an) * r * 0.75, cy + Math.sin(an) * r * 0.41);
        ctx.lineTo(cx + Math.cos(an) * r * 1.25, cy + Math.sin(an) * r * 0.69);
        ctx.stroke();
      }
    }
    // la flecha mientras arrastrás desde una tropa
    if (m.linea) {
      const { x0, y0, x1, y1 } = m.linea;
      const ax = X(x0), ay = Y(y0), bx = X(x1), by = Y(y1);
      const ang = Math.atan2(by - ay, bx - ax);
      ctx.strokeStyle = 'rgba(150,255,120,0.9)';
      ctx.lineWidth = T * 0.14; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
      ctx.fillStyle = 'rgba(150,255,120,0.95)';
      ctx.beginPath();
      ctx.moveTo(bx + Math.cos(ang) * T * 0.5, by + Math.sin(ang) * T * 0.5);
      ctx.lineTo(bx + Math.cos(ang + 2.4) * T * 0.5, by + Math.sin(ang + 2.4) * T * 0.5);
      ctx.lineTo(bx + Math.cos(ang - 2.4) * T * 0.5, by + Math.sin(ang - 2.4) * T * 0.5);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(150,255,120,0.7)'; ctx.lineWidth = T * 0.06;
      ctx.beginPath(); ctx.ellipse(bx, by, T * 0.55, T * 0.28, 0, 0, TAU); ctx.stroke();
    }
    ctx.restore();
  }

  // Mientras haya un Fisura en la arena (ya bajado de la moto) se hace de noche: todo se oscurece
  // y quedan las antorchas de las torres, la luna y las estrellas.
  noche(b) {
    let hay = false;
    for (const e of b.ents) if (e.viva && DE_NOCHE.has(e.carta) && e.desplegando <= e.despliegueTotal * 0.2) { hay = true; break; }
    const dt = Math.max(0, Math.min(0.1, this.t - (this.tNoche ?? this.t)));
    this.tNoche = this.t;
    this.nivelNoche = Math.max(0, Math.min(1, (this.nivelNoche || 0) + (hay ? dt * 0.9 : -dt * 0.6)));
    const n = this.nivelNoche;
    if (n <= 0.001) return;
    const ctx = this.ctx, T = this.L.T, X = this.X, Y = this.Y;
    const w = this.L.cw || 9999, h = this.L.ch || 9999;
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = `rgb(${Math.round(255 - 172 * n)},${Math.round(255 - 158 * n)},${Math.round(255 - 88 * n)})`;
    ctx.fillRect(-20, -20, w + 40, h + 40);
    ctx.globalCompositeOperation = 'lighter';
    // antorchas de las torres
    for (const t of b.ents) {
      if (t.clase !== 'torre' || !t.viva) continue;
      const x = X(t.x), y = Y(t.y) - T * 1.6, r = T * (t.tipoTorre === 'rey' ? 3.6 : 3);
      const parpadeo = 0.9 + 0.1 * Math.sin(this.t * 9 + t.x);
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(255,170,80,${0.32 * n * parpadeo})`); g.addColorStop(1, 'rgba(255,170,80,0)');
      ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // los ojos del Pombero brillan en lo oscuro
    for (const u of b.ents) {
      if (u.carta !== 'pombero' || !u.viva || (u.oculto && u.team === 1)) continue;
      const x = X(u.x), y = Y(u.y) - (u.tam || 1) * T * 1.75, r = T * (0.35 + (u.tam || 1) * 0.6);
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(255,30,40,${0.3 * n})`); g.addColorStop(1, 'rgba(255,30,40,0)');
      ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    ctx.globalCompositeOperation = 'source-over';
    // luna y estrellas
    const lx = X(15.6), ly = Y(1.6);
    const gl = ctx.createRadialGradient(lx, ly, 0, lx, ly, T * 2.2);
    gl.addColorStop(0, `rgba(230,235,255,${0.35 * n})`); gl.addColorStop(1, 'rgba(230,235,255,0)');
    ctx.fillStyle = gl; ctx.fillRect(lx - T * 2.2, ly - T * 2.2, T * 4.4, T * 4.4);
    ctx.globalAlpha = n;
    ctx.fillStyle = '#f4f1dc';
    ctx.beginPath(); ctx.arc(lx, ly, T * 0.75, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(40,45,90,0.9)';
    ctx.beginPath(); ctx.arc(lx + T * 0.32, ly - T * 0.18, T * 0.62, 0, TAU); ctx.fill();
    for (let i = 0; i < 26; i++) {
      const sx = X(((i * 7.31) % 17.4) + 0.3), sy = Y(((i * 3.77) % 30.5) + 0.6);
      const br = 0.35 + 0.65 * Math.abs(Math.sin(this.t * (0.8 + (i % 5) * 0.3) + i));
      ctx.globalAlpha = n * br * 0.8;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(sx, sy, Math.max(1, T * 0.07), Math.max(1, T * 0.07));
    }
    ctx.restore();
  }

  // Modo Defensa: tres portales donde estarían las torres rivales, de donde salen las oleadas
  portales(b) {
    const ctx = this.ctx, T = this.L.T, t = this.t;
    const activo = b.faseOla === 'ataque' ? 1 : 0.5;
    if (!this.brilloPortal) this.brilloPortal = {};
    for (const lado of Object.keys(b.portales)) {
      const p = b.portales[lado];
      const big = lado === 'centro' ? 1.2 : 1;
      const br = this.brilloPortal[lado] || 0;
      const rx = T * 1.15 * big * (1 + br * 0.12), ry = rx * 0.6;
      const sx = this.X(p.x), sy = this.Y(p.y);
      ctx.save();
      ctx.translate(sx, sy);
      // resplandor
      const g = ctx.createRadialGradient(0, 0, rx * 0.2, 0, 0, rx * 1.9);
      g.addColorStop(0, `rgba(200,100,255,${0.3 * activo + br * 0.45})`);
      g.addColorStop(1, 'rgba(200,100,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.ellipse(0, 0, rx * 1.9, ry * 1.9, 0, 0, TAU); ctx.fill();
      // aro de piedra
      ctx.fillStyle = '#24182f';
      ctx.beginPath(); ctx.ellipse(0, 0, rx * 1.12, ry * 1.14, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#5b4a6e';
      ctx.beginPath(); ctx.ellipse(0, -ry * 0.04, rx * 1.05, ry * 1.04, 0, 0, TAU); ctx.fill();
      // remolino
      const g2 = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
      g2.addColorStop(0, `rgba(255,235,255,${0.75 + br * 0.25})`);
      g2.addColorStop(0.22, '#d266ff');
      g2.addColorStop(0.62, '#5a1c9c');
      g2.addColorStop(1, '#1c0933');
      ctx.fillStyle = g2;
      ctx.beginPath(); ctx.ellipse(0, 0, rx * 0.94, ry * 0.92, 0, 0, TAU); ctx.fill();
      ctx.save();
      ctx.beginPath(); ctx.ellipse(0, 0, rx * 0.94, ry * 0.92, 0, 0, TAU); ctx.clip();
      ctx.scale(1, 0.6);
      ctx.rotate(t * (1.2 + activo * 1.4) * (lado === 'der' ? -1 : 1));
      ctx.lineCap = 'round';
      for (let k = 0; k < 4; k++) {
        ctx.strokeStyle = k % 2 ? `rgba(255,190,255,${0.35 + 0.3 * activo})` : `rgba(140,60,220,${0.5 + 0.3 * activo})`;
        ctx.lineWidth = T * (k % 2 ? 0.07 : 0.13);
        ctx.beginPath();
        for (let i = 0; i <= 14; i++) {
          const f = i / 14, r = rx * (0.12 + f * 0.86), a = (k * TAU) / 4 + f * 2.6;
          if (i) ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); else ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.stroke();
      }
      ctx.restore();
      // runas que giran alrededor
      ctx.fillStyle = `rgba(255,200,255,${0.4 + 0.4 * activo})`;
      for (let i = 0; i < 6; i++) {
        const a = t * 0.6 + (i * TAU) / 6;
        ctx.beginPath(); ctx.arc(Math.cos(a) * rx * 1.08, Math.sin(a) * ry * 1.1, T * 0.06, 0, TAU); ctx.fill();
      }
      ctx.restore();
      if (Math.random() < 0.12 * activo + br * 0.3) {
        const an = Math.random() * TAU;
        this.fx.agregar({ tipo: 'chispa', x: p.x + Math.cos(an) * 0.8 * big, y: p.y + Math.sin(an) * 0.45 * big, z: 0.1, vz: 1.2 + Math.random() * 1.5, vida: 0.9, color: Math.random() < 0.5 ? '#e7a6ff' : '#ffffff', tam: 0.06 });
      }
    }
  }

  zonaProhibida(b, pv) {
    const c = CARTAS[pv.carta];
    if (c.tipo === 'hechizo') return;
    const ctx = this.ctx, X = this.X, Y = this.Y, T = this.L.T;
    ctx.save();
    ctx.fillStyle = 'rgba(255,40,50,0.22)';
    ctx.strokeStyle = 'rgba(255,90,90,0.55)';
    ctx.lineWidth = Math.max(1, T * 0.06);
    for (const lado of ['izq', 'der']) {
      const x0 = lado === 'izq' ? 0 : W / 2;
      const bolsillo = c.tipo !== 'edificio' && b.enBolsillo(0, x0 + 1, BOLSILLO + 0.5);
      const hasta = bolsillo ? BOLSILLO : RIO_B;
      ctx.fillRect(X(x0), Y(0), (W / 2) * T, hasta * T);
      ctx.beginPath(); ctx.moveTo(X(x0), Y(hasta)); ctx.lineTo(X(x0 + W / 2), Y(hasta)); ctx.stroke();
    }
    ctx.restore();
  }

  torre(b, e, barras) {
    const ctx = this.ctx, T = this.L.T;
    const sx = this.X(e.x), sy = this.Y(e.y);
    if (!e.viva) {
      ctx.save(); ctx.translate(sx, sy); ctx.scale(T / 32, T / 32);
      escombros(ctx, e.medio, e.id);
      ctx.restore();
      return;
    }
    let v = this.vista.get(e.id);
    if (!v) { v = { ang: e.mira }; this.vista.set(e.id, v); }
    let d = e.mira - v.ang;
    while (d > Math.PI) d -= TAU;
    while (d < -Math.PI) d += TAU;
    v.ang += d * 0.25;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(sx, sy + e.medio * T * 0.75, e.medio * T * 1.08, e.medio * T * 0.42, 0, 0, TAU); ctx.fill();
    const fondo = this.torreCache(e.tipoTorre, e.team, 'fondo');
    this.ponerCache(fondo, sx, sy);
    const dg = b.t - e.ultimoGolpe;
    const a = { eq: EQUIPOS[e.team], t: this.t, golpe: dg < 0.25 ? 1 - dg / 0.25 : 0, ang: v.ang, activa: e.activa };
    ctx.save(); ctx.translate(sx, sy); ctx.scale(T / 32, T / 32);
    if (e.tipoTorre === 'rey') torreRey(ctx, a, 'arma'); else torreLateral(ctx, a, 'arma');
    ctx.restore();
    this.ponerCache(this.torreCache(e.tipoTorre, e.team, 'frente'), sx, sy);
    a.fase = e.id * 1.3;
    ctx.save(); ctx.translate(sx, sy); ctx.scale(T / 32, T / 32);
    if (e.tipoTorre === 'rey') torreRey(ctx, a, 'banderas'); else torreLateral(ctx, a, 'banderas');
    ctx.restore();
    if (e.flash > 0) {
      ctx.globalAlpha = Math.min(1, e.flash / 0.12) * 0.45;
      this.ponerCache(this.torreCache(e.tipoTorre, e.team, 'fondo', true), sx, sy);
      ctx.globalAlpha = 1;
    }
    if (e.tipoTorre === 'rey' && !e.activa) this.zetas(sx + T * 1.9, sy - T * 2.6);
    if (e.lentoT > 0 && e.lentoF === 0) this.torreQuieta(e, sx, sy);
    barras.push(() => this.barraTorre(e, sx, sy));
  }

  // Torre congelada por la helada (bloque de hielo) o aturdida por el relámpago (estrellitas)
  torreQuieta(e, sx, sy) {
    const ctx = this.ctx, T = this.L.T;
    const alto = (e.altura + 0.9) * T, w = e.medio * 2.05 * T;
    ctx.save();
    if (e.efecto === 'aturde') {
      const cy = sy - alto;
      for (let i = 0; i < 4; i++) {
        const an = this.t * 5 + (i * TAU) / 4;
        const x = sx + Math.cos(an) * T * 0.8, y = cy + Math.sin(an) * T * 0.25;
        ctx.fillStyle = '#fff27a'; ctx.strokeStyle = '#24182f'; ctx.lineWidth = 1;
        ctx.beginPath();
        for (let k = 0; k < 10; k++) { const a2 = (k / 10) * TAU, r = (k % 2 ? 0.07 : 0.17) * T; ctx.lineTo(x + Math.cos(a2) * r, y + Math.sin(a2) * r); }
        ctx.closePath(); ctx.fill(); ctx.stroke();
      }
    } else {
      ctx.fillStyle = 'rgba(190,240,255,0.42)'; ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = Math.max(1.5, T * 0.08);
      rrPath(ctx, sx - w / 2, sy - alto, w, alto + e.medio * T * 0.55, T * 0.35); ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(sx - w * 0.3, sy - alto * 0.82); ctx.lineTo(sx - w * 0.12, sy - alto * 0.95);
      ctx.moveTo(sx + w * 0.22, sy - alto * 0.4); ctx.lineTo(sx + w * 0.34, sy - alto * 0.55);
      ctx.stroke();
    }
    ctx.restore();
  }

  zetas(x, y) {
    const ctx = this.ctx, T = this.L.T;
    ctx.save();
    ctx.font = `${Math.round(T * 0.6)}px Lilita, system-ui, sans-serif`;
    ctx.textAlign = 'center';
    for (let i = 0; i < 3; i++) {
      const k = (this.t * 0.6 + i / 3) % 1;
      ctx.globalAlpha = Math.sin(k * Math.PI);
      const s = 0.6 + k * 0.6;
      ctx.font = `${Math.round(T * 0.5 * s)}px Lilita, system-ui, sans-serif`;
      ctx.lineWidth = T * 0.1; ctx.strokeStyle = '#24182f';
      ctx.strokeText('z', x + k * T * 0.9, y - k * T * 1.2);
      ctx.fillStyle = '#fff'; ctx.fillText('z', x + k * T * 0.9, y - k * T * 1.2);
    }
    ctx.restore();
  }

  barraTorre(e, sx, sy) {
    const ctx = this.ctx, T = this.L.T;
    const w = (e.tipoTorre === 'rey' ? 3.0 : 2.4) * T, h = T * 0.36;
    const arriba = e.team === 0;
    const y = arriba ? sy - (e.tipoTorre === 'rey' ? 4.7 : 3.55) * T : sy + (e.tipoTorre === 'rey' ? 2.05 : 1.62) * T;
    const x = sx - w / 2;
    const k = Math.max(0, e.hp / e.hpMax);
    ctx.fillStyle = '#24182f';
    rrPath(ctx, x - 2, y - 2, w + 4, h + 4, h / 2 + 2); ctx.fill();
    ctx.fillStyle = '#4a3f5c';
    rrPath(ctx, x, y, w, h, h / 2); ctx.fill();
    if (k > 0) {
      ctx.fillStyle = COL_VIDA[e.team];
      rrPath(ctx, x, y, Math.max(h, w * k), h, h / 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.3)';
      rrPath(ctx, x + 2, y + 1.5, Math.max(h, w * k) - 4, h * 0.35, h * 0.2); ctx.fill();
    }
    ctx.font = `${Math.round(T * 0.42)}px Lilita, system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = Math.max(2, T * 0.12); ctx.strokeStyle = '#24182f';
    const txt = String(Math.ceil(e.hp));
    ctx.strokeText(txt, sx, y + h / 2 + 1); ctx.fillStyle = '#fff'; ctx.fillText(txt, sx, y + h / 2 + 1);
    if (e.tipoTorre === 'rey') {
      // coronita al costado
      const cx = x - T * 0.25, cy = y + h / 2;
      ctx.fillStyle = '#ffd34a'; ctx.strokeStyle = '#24182f'; ctx.lineWidth = Math.max(1.5, T * 0.07);
      ctx.beginPath();
      const s = T * 0.3;
      ctx.moveTo(cx - s, cy + s * 0.6); ctx.lineTo(cx - s, cy - s * 0.5); ctx.lineTo(cx - s * 0.5, cy); ctx.lineTo(cx, cy - s * 0.8); ctx.lineTo(cx + s * 0.5, cy); ctx.lineTo(cx + s, cy - s * 0.5); ctx.lineTo(cx + s, cy + s * 0.6); ctx.closePath();
      ctx.fill(); ctx.stroke();
    }
  }

  // El dibujo guardado de cada tropa. Moverla, inclinarla y aplastarla es gratis (lo hace la placa de video en cada cuadro);
  // el dibujo en sí se rehace unas 20 veces por segundo, 30 si está pegando.
  dibujoDe(u, v, a, s, flip, conLuz) {
    const dpr = this.L.dpr, k = s * dpr;
    const clave = `${u.carta}${u.team}${a.espalda}${flip}${conLuz}${a.nada}${k.toFixed(3)}`;
    let d = v.dibujo;
    const cada = (a.golpe > 0 || a.alza > 0 || a.grito ? 0.03 : 0.047) * (this.muchas ? 1.4 : 1);
    if (d && d.clave === clave && this.t >= d.t && this.t - d.t < cada && !(a.golpe > d.golpe)) { d.visto = this.t; return d; }
    if (!d) d = v.dibujo = { cv: this.libres.pop() || document.createElement('canvas'), n: 0 };
    const alto = (ALTURA_SPRITE[u.carta] || 1.3) * 32;
    const ax = Math.max(alto * 1.35, 42), ay = Math.max(alto * 1.6, 52), ab = Math.max(alto * 0.4, 16);
    const w = Math.ceil(ax * 2 * k), h = Math.ceil((ay + ab) * k);
    if (!d.c || d.w !== w || d.h !== h) { d.cv.width = w; d.cv.height = h; d.c = d.cv.getContext('2d'); }
    // las que caen juntas no se redibujan todas en el mismo cuadro
    d.visto = this.t;
    d.t = d.clave ? this.t : this.t - Math.random() * cada;
    d.clave = clave; d.golpe = a.golpe; d.n++;
    d.w = w; d.h = h; d.ax = ax * s; d.ay = ay * s; d.lw = w / dpr; d.lh = h / dpr;
    const c = d.c, tinte = tinteActual();
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    c.clearRect(0, 0, w, h);
    c.save();
    c.setTransform(k * flip, 0, 0, k, ax * k, ay * k);
    setTinte(null); dibujarSprite(c, u.carta, a); setTinte(tinte);
    c.restore();
    if (conLuz) {
      // luz y sombra encima, solo donde hay dibujo
      c.save();
      c.setTransform(k * alto, 0, 0, k * alto, ax * k, ay * k);
      c.globalCompositeOperation = 'source-atop';
      c.fillStyle = this.gradLuz(c);
      c.fillRect(-1.4, -1.7, 2.8, 2.2);
      c.restore();
    }
    return d;
  }

  // Luz arriba a la izquierda, sombra abajo a la derecha
  gradLuz(c) {
    if (this.grad) return this.grad;
    const g = c.createLinearGradient(-0.45, -0.95, 0.45, 0.05);
    g.addColorStop(0, 'rgba(255,248,225,0.24)'); g.addColorStop(0.38, 'rgba(255,248,225,0)');
    g.addColorStop(0.6, 'rgba(25,10,45,0)'); g.addColorStop(1, 'rgba(25,10,45,0.34)');
    return (this.grad = g);
  }

  // La silueta de un solo color (golpe, veneno, hielo…), sacada del dibujo guardado
  tenido(d, color) {
    if (!d.cvT) { d.cvT = this.libres.pop() || document.createElement('canvas'); d.cT = null; }
    if (d.colorT === color && d.nT === d.n) return d.cvT;
    if (!d.cT || d.cvT.width !== d.w || d.cvT.height !== d.h) { d.cvT.width = d.w; d.cvT.height = d.h; d.cT = d.cvT.getContext('2d'); }
    const c = d.cT;
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1;
    c.globalCompositeOperation = 'copy'; c.drawImage(d.cv, 0, 0);
    c.globalCompositeOperation = 'source-in'; c.fillStyle = color; c.fillRect(0, 0, d.w, d.h);
    d.colorT = color; d.nT = d.n;
    return d.cvT;
  }

  soltarTodos() { for (const v of this.vista.values()) this.soltarDibujo(v); }

  soltarDibujo(v) {
    const d = v.dibujo; if (!d) return;
    v.dibujo = null;
    for (const cv of [d.cv, d.cvT]) if (cv) { if (this.libres.length < 24) this.libres.push(cv); else cv.width = cv.height = 0; }
  }

  parametrosAnim(b, u) {
    let alza = 0;
    if (u.estado === 'ataque' && u.desplegando <= 0) {
      const p = u.tAtk / u.cadencia;
      const w = Math.min(0.85, u.carga / u.cadencia + 0.2);
      if (p > 1 - w) alza = (p - (1 - w)) / w;
    }
    const dg = b.t - u.ultimoGolpe;
    const dur = DUR_GOLPE[u.carta] || 0.22;
    return { alza, golpe: dg < dur ? 1 - dg / dur : 0 };
  }

  unidad(b, u, alpha, barras) {
    const ctx = this.ctx, T = this.L.T;
    let x = lerp(u.px, u.x, alpha), y = lerp(u.py, u.y, alpha);
    let v = this.vista.get(u.id);
    if (!v) { v = { flip: u.team === 0 ? 1 : -1, esp: u.team === 0, semilla: (u.id * 1.37) % 6 }; this.vista.set(u.id, v); }
    if (Math.abs(u.dirX) > 0.2) v.flip = u.dirX > 0 ? 1 : -1;
    if (u.clase === 'tropa') v.esp = u.dirY < -0.3;
    const vuelo = vueloU(u), tam = u.tam || 1;
    let caida = 0, escala = 1;
    const enMoto = (u.carta === 'fisura' || u.carta === 'patrullero') && u.desplegando > 0;
    const sale = u.desplegando > 0 && SALE.has(u.carta) ? 1 - u.desplegando / u.despliegueTotal : 1;
    if (sale < 1) {
      // sale del fondo de la cueva, primero quieto en lo oscuro y después caminando
      const k = Math.max(0, (sale - 0.25) / 0.75);
      y += (u.team === 0 ? 1 : -1) * 1.1 * (1 - k); escala = 0.55 + 0.45 * k;
    } else if (u.desplegando > 0 && !enMoto) {
      const edad = u.despliegueTotal - u.desplegando;
      if (edad < 0.28) { const k = edad / 0.28; caida = (1 - k) * (1 - k) * 2.5; escala = 0.7 + 0.3 * k; }
    }
    const sx = this.X(x), sy = this.Y(y) - (vuelo * K + caida) * T;
    const { alza, golpe } = this.parametrosAnim(b, u);
    const nada = u.cruzaRio && y > RIO_A + 0.1 && y < RIO_B - 0.1 && !PUENTES.some((p) => Math.abs(x - p.x) < p.w / 2);
    const a = {
      eq: EQUIPOS[u.team], anda: u.anda, mov: (u.estado === 'mover' && u.desplegando <= 0) || (sale < 1 && sale > 0.25),
      alza, golpe, espalda: v.esp, t: this.t, semilla: v.semilla, nada,
      ang: u.mira, cargando: !!u.cargando,
      furia: u.enFuria || (CARTAS[u.carta]?.stats.furia && u.hp < u.hpMax * CARTAS[u.carta].stats.furia.umbral),
    };
    if (sale < 1) { a.anda = this.t * 9; a.espalda = u.team === 0; }
    if (v.grito > 0) { v.grito = Math.max(0, v.grito - (this.dt || 0.016) / 1.3); a.grito = Math.min(1, v.grito * 2.5); }
    if (enMoto) a.moto = 1 - u.desplegando / u.despliegueTotal;
    const s = (T / 32) * escala * K * tam;
    // ---- animación general: pasos con rebote, respiración, inclinarse, cargar y tirarse al golpe
    const quieto = u.lentoT > 0 && u.lentoF === 0;
    let sqx = 1, sqy = 1, rot = 0, dx = 0, dy = 0;
    if (u.clase === 'tropa' && !quieto) {
      if (a.mov) {
        const paso = Math.cos(u.anda * 2);
        sqy = 1 + paso * 0.035; sqx = 1 - paso * 0.03;
        rot = (u.cargando ? 0.12 : 0.055) * (v.esp ? 0.35 : 1);
      } else {
        const resp = Math.sin(this.t * 2.4 + v.semilla);
        sqy = 1 + resp * 0.02; sqx = 1 - resp * 0.014;
      }
      rot += -0.1 * alza + 0.15 * golpe;
      dx = golpe * 3.5 - alza * 1.4;
      sqy *= 1 - alza * 0.05 + golpe * 0.04; sqx *= 1 + alza * 0.05 - golpe * 0.03;
      if (vuelo) dy = Math.sin(this.t * 2.2 + v.semilla) * 2.2;
    } else if (u.clase === 'edificio') {
      sqy = 1 - golpe * 0.05; sqx = 1 + golpe * 0.04;
    }
    if (u.flash > 0) { const k = Math.min(1, u.flash / 0.12); sqx *= 1 + 0.08 * k; sqy *= 1 - 0.08 * k; }
    if (u.desplegando > 0 && !enMoto && sale >= 1) {
      const edad = u.despliegueTotal - u.desplegando;
      if (edad >= 0.28 && edad < 0.52) { const k = Math.sin(((edad - 0.28) / 0.24) * Math.PI) * 0.2; sqx *= 1 + k; sqy *= 1 - k; }
    }
    const cuerpo = u.clase === 'tropa' && !u.proyectil && u.alcance < 1.5 && u.carta !== 'abejas' && u.carta !== 'globo' && u.carta !== 'patrullero' && u.carta !== 'bondi';
    const edif = u.clase === 'edificio', conLuz = this.conVolumen && !u.oculto && altoDe(u) >= 0.9 && tam <= 1.25;
    const pintar = (conTrazo = false) => {
      const flip = edif ? 1 : v.flip;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.scale(sqx, sqy);
      ctx.rotate(rot * flip);
      ctx.translate(dx * s * flip, dy * s);
      if (nada) { ctx.beginPath(); ctx.rect(-60 * s, -120 * s, 120 * s, 112 * s); ctx.clip(); }
      if (enMoto) { ctx.scale(s * flip, s); dibujarSprite(ctx, u.carta, a); } else {
        const d = this.dibujoDe(u, v, a, (T / 32) * K * tam, flip, conLuz), tinte = tinteActual();
        ctx.drawImage(tinte ? this.tenido(d, tinte) : d.cv, 0, 0, d.w, d.h, -d.ax * escala, -d.ay * escala, d.lw * escala, d.lh * escala);
        ctx.scale(s * flip, s);
      }
      // estela del golpe cuerpo a cuerpo
      if (conTrazo && cuerpo && golpe > 0.25) {
        const alto = (ALTURA_SPRITE[u.carta] || 1.3) * 32 * 0.55;
        ctx.strokeStyle = `rgba(255,255,255,${(golpe - 0.25) * 1.1})`;
        ctx.lineWidth = 3.2; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(4, -alto, alto * 0.95 + 4, -1.25, 0.75 - (1 - golpe) * 0.8); ctx.stroke();
      }
      ctx.restore();
    };
    if (u.clase === 'edificio') a.ang = u.mira;
    if (u.clon) ctx.globalAlpha = 0.72;
    if (u.carta === 'pombero') {
      // un borde de luz de luna, para que se lo distinga en la noche
      setTinte(u.team === 0 ? '#9fc4ff' : '#ff9a9a'); ctx.globalAlpha = 0.75;
      const q = Math.max(1, T * 0.055);
      for (const [ox, oy] of [[-q, 0], [q, 0], [0, -q], [0, q]]) { ctx.save(); ctx.translate(ox, oy); pintar(); ctx.restore(); }
      ctx.globalAlpha = 1; setTinte(null);
    }
    if (u.oculto) ctx.globalAlpha = u.team === 0 ? 0.42 : 0.07 + 0.05 * Math.sin(this.t * 5 + v.semilla);
    pintar(true);
    if (u.oculto) { ctx.globalAlpha = 1; if (u.team === 1) return; }
    if (u.inmune > 0) { setTinte('#ffe27a'); ctx.globalAlpha = 0.6 + 0.2 * Math.sin(this.t * 14); pintar(); ctx.globalAlpha = 1; setTinte(null); }
    if (u.clon) {
      // copia del espejismo: celeste y transparente, como aire caliente
      ctx.globalAlpha = 0.55 + 0.1 * Math.sin(this.t * 8 + v.semilla);
      setTinte('#a8ecff'); pintar(); setTinte(null);
      ctx.globalAlpha = 1;
    }
    if (u.venT > 0) {
      setTinte('#86ff5a'); ctx.globalAlpha = 0.28 + 0.08 * Math.sin(this.t * 7); pintar(); ctx.globalAlpha = 1; setTinte(null);
      if (Math.random() < 0.1) this.fx.agregar({ tipo: 'chispa', x: u.x + (Math.random() - 0.5) * u.r * 1.6, y: u.y, z: 0.3 + Math.random() * 0.6, vz: 0.9, vida: 0.6, color: Math.random() < 0.5 ? '#7cff5a' : '#c8ff9a', tam: 0.07 });
    }
    if (a.furia && Math.random() < 0.15) this.fx.agregar({ tipo: 'nube', x: u.x + (Math.random() - 0.5) * u.r, y: u.y, z: 0.9 + Math.random() * 0.5, vz: 0.8, vida: 0.4, tam: 0.12, color: 'rgba(255,80,60,' });
    if (u.escudo > 0) {
      const alto = altoDe(u) * K * T;
      const rx = Math.max(u.r * 1.5, 0.55) * T;
      ctx.save();
      ctx.strokeStyle = `rgba(255,214,110,${0.55 + 0.2 * Math.sin(this.t * 5 + v.semilla)})`; ctx.lineWidth = Math.max(1.5, T * 0.07);
      ctx.fillStyle = 'rgba(255,200,90,0.12)';
      ctx.beginPath(); ctx.ellipse(sx, sy - alto * 0.48, rx, alto * 0.62, 0, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    // polvito al caminar de los pesados
    if (a.mov && !vuelo && u.r >= 0.6 && Math.random() < 0.05) {
      this.fx.agregar({ tipo: 'nube', x: x - u.dirX * u.r, y: y - u.dirY * u.r * 0.5, z: 0.05, vz: 0.3, vida: 0.45, tam: 0.2 + u.r * 0.12, color: 'rgba(240,230,210,' });
    }
    if (u.flash > 0) {
      setTinte('#ffffff');
      ctx.globalAlpha = Math.min(1, u.flash / 0.12) * 0.85;
      pintar();
      ctx.globalAlpha = 1; setTinte(null);
    }
    if (u.lentoT > 0) this.efectoUnidad(u, pintar, sx, sy, s);
    if (nada) {
      ctx.strokeStyle = 'rgba(230,250,255,0.85)';
      ctx.lineWidth = Math.max(1.2, T * 0.07);
      const k = (this.t * 2) % 1;
      ctx.beginPath(); ctx.ellipse(sx, sy - 8 * s, T * (0.6 + k * 0.4), T * (0.22 + k * 0.12), 0, 0, TAU);
      ctx.globalAlpha = 1 - k; ctx.stroke(); ctx.globalAlpha = 1;
    }
    if (u.desplegando > 0 && u.despliegueTotal > 0.5 && !enMoto && sale >= 1) {
      // relojito de despliegue
      const k = 1 - u.desplegando / u.despliegueTotal;
      const cy = sy - (altoDe(u) * K + 0.35) * T;
      ctx.fillStyle = 'rgba(36,24,47,0.75)';
      ctx.beginPath(); ctx.arc(sx, cy, T * 0.26, 0, TAU); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.moveTo(sx, cy); ctx.arc(sx, cy, T * 0.2, -Math.PI / 2, -Math.PI / 2 + k * TAU); ctx.closePath(); ctx.fill();
    }
    if (u.modN && !(u.oculto && u.team === 1)) { const alto = altoDe(u) * escala * K, hay = u.hp < u.hpMax || u.clase === 'edificio' || u.escudo > 0; barras.push(() => this.iconoMod(u.modN, sx, sy - alto * T - T * (hay ? (u.escudo > 0 ? 0.78 : 0.56) : 0.3))); }
    if (u.hp < u.hpMax || u.clase === 'edificio' || u.escudo > 0) {
      const alto = altoDe(u) * escala * K;
      barras.push(() => this.barraUnidad(u, sx, sy - alto * T - T * 0.18));
    }
  }

  // Cómo se ve una tropa lenta, apurada por el mate, congelada o aturdida
  efectoUnidad(u, pintar, sx, sy, s) {
    const ctx = this.ctx, T = this.L.T;
    const ef = u.efecto || (u.lentoF > 1 ? 'mate' : 'lento');
    const alto = altoDe(u) * K * T;
    if (ef === 'helada') {
      setTinte('#a6ecff'); ctx.globalAlpha = 0.6; pintar(); ctx.globalAlpha = 1; setTinte(null);
      const w = Math.max(u.r * 2.4, 0.9) * T, h = alto * 0.95;
      ctx.save();
      ctx.fillStyle = 'rgba(200,245,255,0.35)'; ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = Math.max(1.2, T * 0.06);
      rrPath(ctx, sx - w / 2, sy - h, w, h, T * 0.18); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(sx - w * 0.3, sy - h * 0.8); ctx.lineTo(sx - w * 0.12, sy - h * 0.92); ctx.stroke();
      ctx.restore();
    } else if (ef === 'aturde') {
      const cy = sy - alto - T * 0.1;
      for (let i = 0; i < 3; i++) {
        const an = this.t * 6 + (i * TAU) / 3;
        const x = sx + Math.cos(an) * T * 0.35, y = cy + Math.sin(an) * T * 0.12;
        ctx.fillStyle = '#fff27a'; ctx.strokeStyle = '#24182f'; ctx.lineWidth = 1;
        ctx.beginPath();
        for (let k = 0; k < 10; k++) { const a2 = (k / 10) * TAU, r = (k % 2 ? 0.05 : 0.12) * T; ctx.lineTo(x + Math.cos(a2) * r, y + Math.sin(a2) * r); }
        ctx.closePath(); ctx.fill(); ctx.stroke();
      }
    } else if (ef === 'musica') {
      setTinte('#ffd34a'); ctx.globalAlpha = 0.16 + 0.08 * Math.sin(this.t * 9); pintar(); ctx.globalAlpha = 1; setTinte(null);
    } else if (ef === 'mate') {
      setTinte('#ffb347'); ctx.globalAlpha = 0.22 + 0.1 * Math.sin(this.t * 10); pintar(); ctx.globalAlpha = 1; setTinte(null);
      if (Math.random() < 0.12) this.fx.agregar({ tipo: 'chispa', x: u.x + (Math.random() - 0.5) * u.r * 2, y: u.y, z: 0.3 + Math.random() * 0.8, vz: 1.4, vida: 0.5, color: Math.random() < 0.5 ? '#8fdc4a' : '#d8ff9a', tam: 0.06 });
    } else {
      setTinte('#86dcff'); ctx.globalAlpha = 0.42; pintar(); ctx.globalAlpha = 1; setTinte(null);
    }
  }

  // El potenciador del Caos que lleva encima (el dibujito se guarda: escribir emojis en cada cuadro es caro)
  iconoMod(n, sx, y) {
    const T = this.L.T, t = Math.round(T * 0.62), dpr = this.L.dpr;
    const g = this.iconosMod = this.iconosMod || new Map(), clave = n + ':' + t;
    let c = g.get(clave);
    if (!c) {
      const p = potenciadorN(n); if (!p) return;
      c = document.createElement('canvas'); const px = Math.ceil(t * 1.5 * dpr); c.width = c.height = px;
      const x = c.getContext('2d'); x.scale(dpr, dpr); const m = px / dpr / 2;
      x.fillStyle = ['', 'rgba(90,120,170,0.92)', 'rgba(214,120,20,0.95)', 'rgba(140,50,200,0.95)'][p.r]; x.strokeStyle = '#24182f'; x.lineWidth = Math.max(1.2, t * 0.09);
      x.beginPath(); x.arc(m, m, t * 0.62, 0, TAU); x.fill(); x.stroke();
      x.font = `${Math.round(t * 0.78)}px system-ui, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.fillText(p.i, m, m + t * 0.05);
      g.set(clave, c);
    }
    const w = c.width / dpr;
    this.ctx.drawImage(c, sx - w / 2, y - w / 2, w, w);
  }

  barraUnidad(u, sx, y) {
    const ctx = this.ctx, T = this.L.T;
    const w = Math.min(1.9, Math.max(0.85, u.r * 2.5)) * T * (u.jefe ? 1.45 : 1), h = Math.max(3, T * (u.jefe ? 0.22 : 0.18));
    const x = sx - w / 2;
    if (u.jefe) {
      ctx.font = `${Math.round(h * 1.9)}px Lilita, system-ui, sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
      ctx.lineWidth = 3; ctx.strokeStyle = '#24182f'; ctx.strokeText('JEFE', sx, y - 2);
      ctx.fillStyle = '#ffcf3a'; ctx.fillText('JEFE', sx, y - 2);
    }
    const k = Math.max(0, u.hp / u.hpMax);
    if (u.escudo > 0) {
      const ke = Math.min(1, u.escudo / (u.escudoMax || u.escudo));
      const ye = y - h - 2;
      ctx.fillStyle = '#24182f';
      rrPath(ctx, x - 1.5, ye - 1.5, w + 3, h + 3, h / 2 + 1.5); ctx.fill();
      ctx.fillStyle = '#ffd36a';
      rrPath(ctx, x, ye, Math.max(h, w * ke), h, h / 2); ctx.fill();
    }
    ctx.fillStyle = '#24182f';
    rrPath(ctx, x - 1.5, y - 1.5, w + 3, h + 3, h / 2 + 1.5); ctx.fill();
    ctx.fillStyle = COL_VIDA_O[u.team];
    rrPath(ctx, x, y, w, h, h / 2); ctx.globalAlpha = 0.45; ctx.fill(); ctx.globalAlpha = 1;
    ctx.fillStyle = COL_VIDA[u.team];
    rrPath(ctx, x, y, Math.max(h, w * k), h, h / 2); ctx.fill();
    if (u.nivel > 1 || u.team === 1) {
      ctx.fillStyle = COL_VIDA_O[u.team];
      ctx.beginPath(); ctx.arc(x - h * 0.6, y + h / 2, h * 1.05, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#24182f'; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.font = `${Math.round(h * 1.5)}px Lilita, system-ui, sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff';
      ctx.fillText(String(u.nivel || 1), x - h * 0.6, y + h / 2 + 0.5);
    }
  }

  proyectiles(b, aereos) {
    const ctx = this.ctx, T = this.L.T, X = this.X, Y = this.Y;
    for (const p of b.proys) {
      if (!!p.aereoObj !== aereos) continue;
      const resto = Math.hypot(p.tx - p.x, p.ty - p.y);
      const k = Math.max(0, Math.min(1, 1 - resto / p.total));
      const zFin = (p.aereoObj ? 1.1 : 0.45) * E;
      let z = lerp(p.z0 < 1 ? p.z0 * E : p.z0, zFin, k);
      if (ARCO[p.visual]) z += Math.sin(k * Math.PI) * ARCO[p.visual] * Math.min(1.6, p.total / 5);
      const sx = X(p.x), sy = Y(p.y) - z * T;
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.beginPath(); ctx.ellipse(X(p.x), Y(p.y), T * 0.14, T * 0.07, 0, 0, TAU); ctx.fill();
      const dx = p.tx - p.x, dy = p.ty - p.y;
      const ang = Math.atan2(dy * T - (zFin - z) * T * 0.3, dx * T);
      ctx.save();
      ctx.translate(sx, sy);
      ctx.strokeStyle = '#24182f';
      ctx.lineWidth = Math.max(1, T * 0.06);
      switch (p.visual) {
        case 'chancleta': {
          ctx.rotate(this.t * 15); const q = (T / 32) * 1.5; ctx.scale(q, q); ctx.translate(-6, 0);
          pintarChancleta(ctx);
          break;
        }
        case 'brasa': {
          const g = ctx.createRadialGradient(0, 0, 0, 0, 0, T * 0.4);
          g.addColorStop(0, 'rgba(255,190,80,0.85)'); g.addColorStop(1, 'rgba(255,70,20,0)');
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, T * 0.4, 0, TAU); ctx.fill();
          ctx.rotate(this.t * 9);
          ctx.fillStyle = '#3a2426'; ctx.beginPath(); ctx.moveTo(-T * 0.17, -T * 0.08); ctx.lineTo(0, -T * 0.16); ctx.lineTo(T * 0.17, -T * 0.05); ctx.lineTo(T * 0.12, T * 0.13); ctx.lineTo(-T * 0.11, T * 0.13); ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#ff7a2e'; ctx.beginPath(); ctx.arc(T * 0.02, 0, T * 0.08, 0, TAU); ctx.fill();
          if (Math.random() < 0.6) this.fx.agregar({ tipo: 'chispa', x: p.x, y: p.y, z, vz: 0.6, vida: 0.35, color: Math.random() < 0.5 ? '#ffb03a' : '#ff5a2a', tam: 0.05 });
          break;
        }
        case 'chatarra': {
          ctx.rotate(this.t * 11);
          ctx.fillStyle = '#b9c0d2'; ctx.beginPath();
          for (let i = 0; i < 16; i++) { const an = (i / 16) * TAU, r = (i % 4 < 2 ? 0.24 : 0.17) * T; ctx.lineTo(Math.cos(an) * r, Math.sin(an) * r); }
          ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#6a4a3a'; ctx.beginPath(); ctx.arc(0, 0, T * 0.07, 0, TAU); ctx.fill(); ctx.stroke();
          break;
        }
        case 'piedra':
          ctx.fillStyle = '#9b96aa';
          ctx.beginPath(); ctx.arc(0, 0, T * 0.12, 0, TAU); ctx.fill(); ctx.stroke();
          break;
        case 'bala':
          ctx.fillStyle = '#2d3140';
          ctx.beginPath(); ctx.arc(0, 0, T * 0.17, 0, TAU); ctx.fill(); ctx.stroke();
          ctx.fillStyle = 'rgba(255,255,255,0.45)';
          ctx.beginPath(); ctx.arc(-T * 0.05, -T * 0.05, T * 0.05, 0, TAU); ctx.fill();
          if (Math.random() < 0.5) this.fx.agregar({ tipo: 'nube', x: p.x, y: p.y, z, vida: 0.3, tam: 0.12, color: 'rgba(220,220,230,' });
          break;
        case 'acido': {
          ctx.fillStyle = 'rgba(160,230,60,0.95)';
          ctx.beginPath(); ctx.arc(0, 0, T * 0.14, 0, TAU); ctx.fill(); ctx.stroke();
          ctx.fillStyle = 'rgba(220,255,140,0.9)'; ctx.beginPath(); ctx.arc(-T * 0.04, -T * 0.04, T * 0.05, 0, TAU); ctx.fill();
          if (Math.random() < 0.5) this.fx.agregar({ tipo: 'nube', x: p.x, y: p.y, z, vida: 0.3, tam: 0.08, color: 'rgba(160,230,60,' });
          break;
        }
        case 'calavera': {
          const g = ctx.createRadialGradient(0, 0, 0, 0, 0, T * 0.42);
          g.addColorStop(0, 'rgba(125,255,106,0.7)'); g.addColorStop(1, 'rgba(125,255,106,0)');
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, T * 0.42, 0, TAU); ctx.fill();
          ctx.fillStyle = '#e8ecd8';
          ctx.beginPath(); ctx.arc(0, -T * 0.03, T * 0.16, 0, TAU); ctx.fill(); ctx.stroke();
          ctx.fillRect(-T * 0.08, T * 0.08, T * 0.16, T * 0.08);
          ctx.fillStyle = '#2a1a1a'; ctx.beginPath(); ctx.arc(-T * 0.06, -T * 0.04, T * 0.04, 0, TAU); ctx.arc(T * 0.06, -T * 0.04, T * 0.04, 0, TAU); ctx.fill();
          if (Math.random() < 0.6) this.fx.agregar({ tipo: 'chispa', x: p.x, y: p.y, z, vz: 0.4, vida: 0.3, color: '#7dff6a', tam: 0.05 });
          break;
        }
        case 'lagrima': {
          ctx.rotate(ang + Math.PI / 2);
          ctx.fillStyle = 'rgba(170,225,255,0.95)';
          ctx.beginPath(); ctx.moveTo(0, -T * 0.18); ctx.quadraticCurveTo(T * 0.12, T * 0.02, 0, T * 0.1); ctx.quadraticCurveTo(-T * 0.12, T * 0.02, 0, -T * 0.18); ctx.fill(); ctx.stroke();
          break;
        }
        case 'metralla': {
          ctx.rotate(ang);
          ctx.strokeStyle = 'rgba(255,220,120,0.9)'; ctx.lineWidth = Math.max(1, T * 0.05);
          ctx.beginPath(); ctx.moveTo(-T * 0.3, 0); ctx.lineTo(T * 0.12, 0); ctx.stroke();
          ctx.fillStyle = '#fff6c0'; ctx.beginPath(); ctx.arc(T * 0.12, 0, T * 0.045, 0, TAU); ctx.fill();
          break;
        }
        case 'obus': {
          ctx.rotate(ang);
          ctx.fillStyle = '#4a5a3a';
          ctx.beginPath(); ctx.ellipse(0, 0, T * 0.24, T * 0.13, 0, 0, TAU); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#c9a23a'; ctx.fillRect(-T * 0.12, -T * 0.13, T * 0.06, T * 0.26);
          ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.beginPath(); ctx.ellipse(T * 0.04, -T * 0.05, T * 0.1, T * 0.035, 0, 0, TAU); ctx.fill();
          if (Math.random() < 0.7) this.fx.agregar({ tipo: 'nube', x: p.x, y: p.y, z, vida: 0.45, tam: 0.16, color: 'rgba(200,200,210,' });
          break;
        }
        case 'virote':
          ctx.rotate(ang);
          ctx.fillStyle = '#d6b37a';
          ctx.fillRect(-T * 0.45, -T * 0.045, T * 0.7, T * 0.09);
          ctx.strokeRect(-T * 0.45, -T * 0.045, T * 0.7, T * 0.09);
          ctx.fillStyle = '#e6edf7';
          ctx.beginPath(); ctx.moveTo(T * 0.25, -T * 0.1); ctx.lineTo(T * 0.45, 0); ctx.lineTo(T * 0.25, T * 0.1); ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.fillStyle = EQUIPOS[p.team].p;
          ctx.fillRect(-T * 0.45, -T * 0.09, T * 0.12, T * 0.18);
          break;
        case 'hielo': {
          ctx.rotate(this.t * 10);
          const g = ctx.createRadialGradient(0, 0, 0, 0, 0, T * 0.45);
          g.addColorStop(0, 'rgba(190,245,255,0.8)'); g.addColorStop(1, 'rgba(120,220,255,0)');
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, T * 0.45, 0, TAU); ctx.fill();
          ctx.fillStyle = '#c8f6ff';
          ctx.beginPath(); ctx.moveTo(0, -T * 0.22); ctx.lineTo(T * 0.12, 0); ctx.lineTo(0, T * 0.22); ctx.lineTo(-T * 0.12, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
          if (Math.random() < 0.6) this.fx.agregar({ tipo: 'cristal', x: p.x, y: p.y, z, vida: 0.3, tam: 0.06, rot: Math.random() * 6, vr: 3 });
          break;
        }
        case 'petardo': {
          ctx.rotate(this.t * 14);
          ctx.fillStyle = '#e2443a';
          ctx.fillRect(-T * 0.07, -T * 0.2, T * 0.14, T * 0.4); ctx.strokeRect(-T * 0.07, -T * 0.2, T * 0.14, T * 0.4);
          ctx.fillStyle = '#ffd34a'; ctx.fillRect(-T * 0.07, -T * 0.04, T * 0.14, T * 0.08);
          if (Math.random() < 0.7) this.fx.agregar({ tipo: 'chispa', x: p.x, y: p.y, z, vz: 0.5, vida: 0.25, color: Math.random() < 0.5 ? '#ffe36b' : '#ff9a3a', tam: 0.05 });
          break;
        }
        case 'roca': {
          ctx.rotate(this.t * 5);
          ctx.fillStyle = '#9a95ab';
          ctx.beginPath(); ctx.moveTo(-T * 0.3, -T * 0.1); ctx.lineTo(-T * 0.08, -T * 0.3); ctx.lineTo(T * 0.28, -T * 0.16); ctx.lineTo(T * 0.24, T * 0.22); ctx.lineTo(-T * 0.2, T * 0.26); ctx.closePath();
          ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#c9c5d6'; ctx.beginPath(); ctx.arc(-T * 0.06, -T * 0.08, T * 0.08, 0, TAU); ctx.fill();
          break;
        }
        case 'bomba': {
          ctx.fillStyle = '#2d3140';
          ctx.beginPath(); ctx.arc(0, 0, T * 0.2, 0, TAU); ctx.fill(); ctx.stroke();
          ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.beginPath(); ctx.arc(-T * 0.06, -T * 0.06, T * 0.06, 0, TAU); ctx.fill();
          ctx.fillStyle = '#ffd34a'; ctx.beginPath(); ctx.arc(T * 0.1, -T * 0.2, T * (0.05 + Math.random() * 0.03), 0, TAU); ctx.fill();
          break;
        }
        case 'dardo':
        case 'flecha': {
          ctx.rotate(ang);
          const L = p.visual === 'flecha' ? 0.6 : 0.42;
          ctx.strokeStyle = '#24182f'; ctx.lineWidth = Math.max(2, T * 0.09);
          ctx.beginPath(); ctx.moveTo(-T * L, 0); ctx.lineTo(T * L * 0.6, 0); ctx.stroke();
          ctx.strokeStyle = p.visual === 'flecha' ? '#d6b37a' : '#e9d38a'; ctx.lineWidth = Math.max(1, T * 0.045); ctx.stroke();
          ctx.fillStyle = '#e6edf7';
          ctx.beginPath(); ctx.moveTo(T * L * 0.55, -T * 0.07); ctx.lineTo(T * L * 0.85, 0); ctx.lineTo(T * L * 0.55, T * 0.07); ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.fillStyle = EQUIPOS[p.team].p;
          ctx.beginPath(); ctx.moveTo(-T * L, 0); ctx.lineTo(-T * L * 0.75, -T * 0.1); ctx.lineTo(-T * L * 0.6, 0); ctx.lineTo(-T * L * 0.75, T * 0.1); ctx.closePath(); ctx.fill();
          break;
        }
        case 'semilla':
          ctx.rotate(this.t * 12);
          ctx.fillStyle = '#8a5a34';
          ctx.beginPath(); ctx.ellipse(0, 0, T * 0.12, T * 0.08, 0, 0, TAU); ctx.fill(); ctx.stroke();
          break;
        case 'escupida': {
          ctx.fillStyle = 'rgba(225,255,235,0.9)';
          ctx.beginPath(); ctx.arc(0, 0, T * 0.15, 0, TAU); ctx.fill(); ctx.stroke();
          ctx.fillStyle = 'rgba(180,240,200,0.8)'; ctx.beginPath(); ctx.arc(-T * 0.17, T * 0.04, T * 0.07, 0, TAU); ctx.fill();
          break;
        }
        case 'boleadora': {
          ctx.rotate(this.t * 16);
          ctx.strokeStyle = '#5a3b22'; ctx.lineWidth = Math.max(1, T * 0.04);
          ctx.beginPath();
          for (let i = 0; i < 3; i++) { const an = (i * TAU) / 3; ctx.moveTo(0, 0); ctx.lineTo(Math.cos(an) * T * 0.3, Math.sin(an) * T * 0.3); }
          ctx.stroke();
          ctx.fillStyle = '#8b86a0'; ctx.strokeStyle = '#24182f'; ctx.lineWidth = Math.max(1, T * 0.04);
          for (let i = 0; i < 3; i++) { const an = (i * TAU) / 3; ctx.beginPath(); ctx.arc(Math.cos(an) * T * 0.3, Math.sin(an) * T * 0.3, T * 0.09, 0, TAU); ctx.fill(); ctx.stroke(); }
          break;
        }
        case 'hoja': {
          ctx.rotate(this.t * 7);
          ctx.fillStyle = '#6cbf4a';
          ctx.beginPath(); ctx.ellipse(0, 0, T * 0.18, T * 0.08, 0, 0, TAU); ctx.fill(); ctx.stroke();
          if (Math.random() < 0.3) this.fx.agregar({ tipo: 'chispa', x: p.x, y: p.y, z, vz: 0.3, vida: 0.3, color: '#b8ff8a', tam: 0.05 });
          break;
        }
        case 'fuego': {
          const g = ctx.createRadialGradient(0, 0, 0, 0, 0, T * 0.5);
          g.addColorStop(0, 'rgba(255,240,150,0.95)'); g.addColorStop(0.4, 'rgba(255,150,40,0.7)'); g.addColorStop(1, 'rgba(255,80,20,0)');
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, T * 0.5, 0, TAU); ctx.fill();
          ctx.fillStyle = '#fff3b0'; ctx.beginPath(); ctx.arc(0, 0, T * 0.14, 0, TAU); ctx.fill();
          this.fx.fuego(p.x, p.y, z, 1, 0.18, 0.4);
          break;
        }
      }
      ctx.restore();
    }
  }

  hechizos(b) {
    const ctx = this.ctx, T = this.L.T, X = this.X, Y = this.Y;
    for (const h of b.hechizos) {
      const eq = EQUIPOS[h.team];
      if (h.tipo === 'fardo') { this.fardo(h); continue; }
      // área objetivo
      ctx.save();
      ctx.strokeStyle = eq.glow + '0.8)';
      ctx.fillStyle = eq.glow + '0.12)';
      ctx.lineWidth = Math.max(1.5, T * 0.08);
      ctx.setLineDash([T * 0.3, T * 0.2]);
      ctx.lineDashOffset = -this.t * T * 2;
      ctx.beginPath(); ctx.ellipse(X(h.x), Y(h.y), h.s.area * T, h.s.area * T * 0.75, 0, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.restore();
      if (h.tipo === 'meteorito') {
        const k = Math.min(1, h.t / h.dur);
        const gx = lerp(h.x0, h.x, k), gy = lerp(h.y0, h.y, k);
        const z = (1 - k) * 6 + Math.sin(k * Math.PI) * 2.5;
        ctx.fillStyle = `rgba(0,0,0,${0.15 + k * 0.25})`;
        ctx.beginPath(); ctx.ellipse(X(h.x), Y(h.y), T * 0.6 * k + T * 0.2, (T * 0.6 * k + T * 0.2) * 0.55, 0, 0, TAU); ctx.fill();
        const sx = X(gx), sy = Y(gy) - z * T;
        const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, T * 1.1);
        g.addColorStop(0, 'rgba(255,230,140,0.9)'); g.addColorStop(0.5, 'rgba(255,120,40,0.45)'); g.addColorStop(1, 'rgba(255,60,20,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(sx, sy, T * 1.1, 0, TAU); ctx.fill();
        ctx.fillStyle = '#6b4a3a'; ctx.strokeStyle = '#24182f'; ctx.lineWidth = Math.max(1.5, T * 0.08);
        ctx.beginPath(); ctx.arc(sx, sy, T * 0.48, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#8d6a55'; ctx.beginPath(); ctx.arc(sx - T * 0.15, sy - T * 0.15, T * 0.18, 0, TAU); ctx.fill();
        ctx.fillStyle = '#ffb03a'; ctx.beginPath(); ctx.arc(sx + T * 0.18, sy + T * 0.1, T * 0.1, 0, TAU); ctx.fill();
        this.fx.fuego(gx, gy, z, 2, 0.35, 0.6);
      } else if (h.tipo === 'jejenes') {
        // nube de bichitos que zumba adentro del área
        const fin = h.s.demora + h.s.pulsos * h.s.intervalo;
        const vis = Math.min(1, h.t / 0.3, Math.max(0, (fin - h.t) / 0.4));
        ctx.fillStyle = 'rgba(30,24,40,0.85)';
        ctx.globalAlpha = vis;
        for (let i = 0; i < 46; i++) {
          const an = i * 2.39996 + this.t * (0.8 + (i % 5) * 0.25) * (i % 2 ? 1 : -1);
          const r = h.s.area * Math.sqrt(((i * 37) % 46) / 46) * (0.85 + 0.15 * Math.sin(this.t * 3 + i));
          const x = X(h.x + Math.cos(an) * r), y = Y(h.y + Math.sin(an) * r * 0.75) - (0.5 + 0.5 * Math.sin(this.t * 9 + i)) * T * 0.8;
          ctx.beginPath(); ctx.arc(x, y, Math.max(1, T * 0.05), 0, TAU); ctx.fill();
        }
        ctx.globalAlpha = 1;
      } else if (h.tipo === 'zonda') {
        // remolino de viento y polvo
        const vis = Math.min(1, h.t / 0.25, Math.max(0, (h.dur - h.t) / 0.4));
        ctx.save(); ctx.globalAlpha = vis; ctx.lineCap = 'round';
        for (let i = 0; i < 4; i++) {
          const r = h.s.area * (0.35 + i * 0.2) * T;
          ctx.strokeStyle = i % 2 ? 'rgba(242,216,168,0.85)' : 'rgba(255,245,225,0.7)'; ctx.lineWidth = Math.max(1.5, T * (0.12 - i * 0.02));
          const a0 = -this.t * (5 - i) + i * 1.3;
          ctx.beginPath(); ctx.ellipse(X(h.x), Y(h.y) - T * (0.3 + i * 0.25), r, r * 0.45, 0, a0, a0 + 2.4); ctx.stroke();
        }
        ctx.restore();
        if (Math.random() < 0.5) {
          const an = Math.random() * TAU, r = h.s.area * (0.5 + Math.random() * 0.5);
          this.fx.agregar({ tipo: 'nube', x: h.x + Math.cos(an) * r, y: h.y + Math.sin(an) * r * 0.75, z: 0.2, vx: -Math.cos(an) * 2, vy: -Math.sin(an) * 1.5, vz: 0.6, vida: 0.5, tam: 0.22, color: 'rgba(235,205,160,' });
        }
      } else if (h.tipo === 'salamanca') {
        // la cueva encantada: un remolino oscuro con ojitos
        const vis = Math.min(1, h.t / 0.3, Math.max(0, ((h.dur || 4) + h.s.demora - h.t) / 0.4));
        const sx = X(h.x), sy = Y(h.y), r = T * 1.1;
        ctx.save(); ctx.globalAlpha = vis;
        const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, r * 1.6);
        g.addColorStop(0, 'rgba(20,8,30,0.95)'); g.addColorStop(0.55, 'rgba(90,30,60,0.6)'); g.addColorStop(1, 'rgba(255,90,40,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(sx, sy, r * 1.6, r * 1.2, 0, 0, TAU); ctx.fill();
        ctx.strokeStyle = 'rgba(255,140,70,0.8)'; ctx.lineWidth = Math.max(1.5, T * 0.07);
        for (let i = 0; i < 3; i++) { const a0 = this.t * 3 + (i * TAU) / 3; ctx.beginPath(); ctx.ellipse(sx, sy, r * (0.5 + i * 0.25), r * (0.38 + i * 0.19), 0, a0, a0 + 1.8); ctx.stroke(); }
        ctx.fillStyle = '#ffe36b';
        for (let i = 0; i < 3; i++) { const an = this.t * 1.5 + i * 2.1, x = sx + Math.cos(an) * r * 0.45, y = sy + Math.sin(an) * r * 0.3; ctx.beginPath(); ctx.arc(x - T * 0.07, y, T * 0.04, 0, TAU); ctx.arc(x + T * 0.07, y, T * 0.04, 0, TAU); ctx.fill(); }
        ctx.restore();
      } else if (h.tipo === 'lluviaSapos' && h.t < h.s.demora) {
        // los sapos vienen cayendo del cielo
        const k = h.t / h.s.demora;
        const n = h.s.invoca.cant;
        for (let i = 0; i < n; i++) {
          const an = (i / n) * TAU + 0.6, r = h.s.area * 0.55;
          const x = h.x + Math.cos(an) * r, y = h.y + Math.sin(an) * r * 0.8;
          const z = (1 - k) * 7;
          ctx.fillStyle = `rgba(0,0,0,${0.1 + k * 0.2})`;
          ctx.beginPath(); ctx.ellipse(X(x), Y(y), T * 0.35 * (0.4 + k * 0.6), T * 0.18 * (0.4 + k * 0.6), 0, 0, TAU); ctx.fill();
          ctx.save(); ctx.translate(X(x), Y(y) - z * T); const sc = (T / 32) * K; ctx.scale(sc, sc); ctx.rotate(Math.sin(this.t * 10 + i) * 0.3);
          dibujarSprite(ctx, 'sapo', { eq: eq, anda: 0, mov: false, alza: 0.8, golpe: 0, espalda: false, t: this.t, semilla: i });
          ctx.restore();
        }
      } else if (h.tipo === 'chispas' || h.tipo === 'granizo') {
        // nube que se arma arriba
        const k = Math.min(1, h.t / h.s.demora);
        const sx = X(h.x), sy = Y(h.y) - T * 3.2;
        ctx.globalAlpha = k;
        ctx.fillStyle = h.tipo === 'granizo' ? '#8a9ab8' : '#5d5c7e'; ctx.strokeStyle = '#24182f'; ctx.lineWidth = Math.max(1.5, T * 0.07);
        for (const [dx, dy, r] of [[-1.3, 0.1, 0.8], [1.3, 0.1, 0.8], [-0.5, -0.3, 1], [0.6, -0.35, 0.95], [0, 0.2, 1]]) {
          ctx.beginPath(); ctx.arc(sx + dx * T * k, sy + dy * T, r * T * (0.5 + 0.5 * k), 0, TAU); ctx.fill(); ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
    }
  }

  fardo(h) {
    const ctx = this.ctx, T = this.L.T;
    const sx = this.X(h.x), sy = this.Y(h.y);
    const ancho = h.s.ancho * T;
    const r = T * 0.62;
    const giro = (h.y * 2.4) % TAU;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath(); ctx.ellipse(sx, sy + r * 0.2, ancho / 2 + T * 0.1, r * 0.45, 0, 0, TAU); ctx.fill();
    ctx.translate(sx, sy - r * 0.85);
    ctx.lineWidth = Math.max(1.5, T * 0.07); ctx.strokeStyle = '#24182f';
    // cuerpo del fardo visto de costado (rueda hacia arriba o abajo de la pantalla)
    rrPath(ctx, -ancho / 2, -r, ancho, r * 2, r * 0.5);
    ctx.fillStyle = '#e8c46a'; ctx.fill(); ctx.stroke();
    ctx.save(); rrPath(ctx, -ancho / 2, -r, ancho, r * 2, r * 0.5); ctx.clip();
    ctx.strokeStyle = '#c9a04a'; ctx.lineWidth = Math.max(1, T * 0.04);
    for (let i = 0; i < 6; i++) {
      const yy = Math.sin(giro + (i * TAU) / 6) * r;
      if (Math.cos(giro + (i * TAU) / 6) < 0) continue;
      ctx.beginPath(); ctx.moveTo(-ancho / 2, yy); ctx.lineTo(ancho / 2, yy); ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = '#c0392b'; ctx.strokeStyle = '#24182f'; ctx.lineWidth = Math.max(1, T * 0.04);
    for (const x of [-ancho * 0.28, ancho * 0.22]) { ctx.fillRect(x, -r, T * 0.12, r * 2); ctx.strokeRect(x, -r, T * 0.12, r * 2); }
    ctx.restore();
    if (Math.random() < 0.6) this.fx.agregar({ tipo: 'nube', x: h.x + (Math.random() - 0.5) * h.s.ancho, y: h.y, z: 0.1, vz: 0.3, vida: 0.45, tam: 0.25, color: 'rgba(240,220,160,' });
    if (Math.random() < 0.3) this.fx.agregar({ tipo: 'chispa', x: h.x + (Math.random() - 0.5) * h.s.ancho, y: h.y, z: 0.5, vz: 2.5, g: 8, vx: (Math.random() - 0.5) * 2, vida: 0.5, color: '#e8c46a', tam: 0.07 });
  }

  vistaPrevia(b, pv) {
    const ctx = this.ctx, T = this.L.T, X = this.X, Y = this.Y;
    const c = CARTAS[pv.carta];
    const sx = X(pv.x), sy = Y(pv.y);
    const col = pv.valida ? 'rgba(255,255,255,' : 'rgba(255,70,70,';
    ctx.save();
    if (c.tipo === 'hechizo') {
      ctx.fillStyle = col + '0.18)'; ctx.strokeStyle = col + '0.9)'; ctx.lineWidth = Math.max(2, T * 0.09);
      if (pv.carta === 'fardo') {
        // el camino que va a recorrer, hacia el lado rival
        const w = c.stats.ancho * T, largo = c.stats.recorrido * T;
        ctx.setLineDash([T * 0.3, T * 0.2]);
        ctx.fillRect(sx - w / 2, sy - largo, w, largo);
        ctx.strokeRect(sx - w / 2, sy - largo, w, largo);
        ctx.setLineDash([]);
        ctx.fillStyle = col + '0.5)';
        ctx.fillRect(sx - w / 2, sy - T * 0.4, w, T * 0.8);
      } else {
        if ((pv.carta === 'mate' || pv.carta === 'yuyos') && pv.valida) { ctx.fillStyle = 'rgba(140,230,90,0.22)'; ctx.strokeStyle = 'rgba(170,255,120,0.95)'; }
        if (pv.carta === 'poncho' && pv.valida) { ctx.fillStyle = 'rgba(255,210,110,0.22)'; ctx.strokeStyle = 'rgba(255,220,130,0.95)'; }
        if (pv.carta === 'espejismo' && pv.valida) { ctx.fillStyle = 'rgba(170,235,255,0.2)'; ctx.strokeStyle = 'rgba(210,248,255,0.95)'; }
        if (pv.carta === 'helada' && pv.valida) { ctx.fillStyle = 'rgba(170,235,255,0.25)'; ctx.strokeStyle = 'rgba(210,248,255,0.95)'; }
        const r = c.stats.area * T;
        ctx.beginPath(); ctx.ellipse(sx, sy, r, r * 0.75, 0, 0, TAU); ctx.fill(); ctx.stroke();
      }
      ctx.restore();
      return;
    }
    // casilla
    ctx.fillStyle = col + '0.25)';
    ctx.fillRect(X(pv.x - 0.5), Y(pv.y - 0.5), T, T);
    if ((c.tipo === 'edificio' && c.stats.alcance > 0) || (c.stats.alcance || 0) >= 3) {
      const r = (c.stats.alcance + c.stats.radio) * T;
      ctx.strokeStyle = col + '0.55)'; ctx.lineWidth = Math.max(1.5, T * 0.06);
      ctx.setLineDash([T * 0.25, T * 0.18]);
      ctx.beginPath(); ctx.ellipse(sx, sy, r, r * 0.75, 0, 0, TAU); ctx.stroke();
      if (c.stats.alcanceMin) {
        const r2 = (c.stats.alcanceMin + c.stats.radio) * T;
        ctx.strokeStyle = 'rgba(255,90,90,0.6)';
        ctx.beginPath(); ctx.ellipse(sx, sy, r2, r2 * 0.75, 0, 0, TAU); ctx.stroke();
      }
      ctx.setLineDash([]);
    }
    const offs = c.offsets || [[0, 0]];
    const s = (T / 32) * K;
    ctx.globalAlpha = 0.75;
    for (const [ox, oy] of offs) {
      const x = X(pv.x + ox), y = Y(pv.y + oy) - (VUELO[pv.carta] || 0) * K * T, tm = c.stats.crece ? c.stats.crece.tam0 : 1;
      ctx.save(); ctx.translate(x, y); ctx.scale(s * tm, s * tm);
      if (!pv.valida) setTinte('#ff5a5a');
      dibujarSprite(ctx, pv.carta, { eq: EQUIPOS[0], anda: 0, mov: false, alza: 0, golpe: 0, espalda: true, t: this.t, semilla: ox + oy, ang: -Math.PI / 2 });
      setTinte(null);
      ctx.restore();
    }
    ctx.restore();
  }

  // ------------------------------------------------------------------ eventos → efectos

  evento(e, b) {
    const fx = this.fx;
    switch (e.tipo) {
      case 'aullido': {
        // el Pombero aúlla: anillos negros, los ojos se prenden y tiembla todo (más cuanto más creció)
        const v = this.vista.get(e.id); if (v) v.grito = 1;
        const k = (e.k || 0) / 100, R = 1.6 + k * 2.6;
        for (let i = 0; i < 3; i++) fx.despues(i * 0.16, () => fx.anillo(e.x, e.y, R + i * 0.5, i % 2 ? 'rgba(170,20,40,' : 'rgba(10,4,18,', 0.7, 0.22));
        for (let i = 0; i < 8; i++) fx.agregar({ tipo: 'nube', x: e.x + (Math.random() - 0.5) * 1.2, y: e.y, z: 0.4 + Math.random(), vz: 0.6, vida: 0.8, tam: 0.25 + k * 0.3, color: 'rgba(16,8,26,' });
        if (!e.oculto) this.globito(b, { ...e, carta: 'pombero' }, e.n % 2 ? '¡UAAAAHHHH!' : fraseDe(e, 'pombero').toUpperCase());
        fx.sacudir(0.15 + k * 0.45);
        break;
      }
      case 'crece': {
        fx.anillo(e.x, e.y, 1 + e.k / 50, 'rgba(20,8,34,', 0.5, 0.2);
        for (let i = 0; i < 8; i++) fx.agregar({ tipo: 'nube', x: e.x + (Math.random() - 0.5) * 1.4, y: e.y, z: Math.random(), vz: 1.2, vida: 0.7, tam: 0.3, color: 'rgba(16,8,26,' });
        fx.texto(e.x, e.y, 2.4 + e.k / 40, e.k >= 100 ? '¡GIGANTE!' : '¡CRECE!', '#c78bff', 1, 0.7 + e.k / 250);
        if (e.k >= 100) fx.sacudir(0.5);
        break;
      }
      case 'caosFx': {
        const p = potenciadorN(e.mod); if (!p) break;
        const id = p.n, mio = e.team === 0, col = mio ? '#bfe3ff' : '#ffc2ba';
        const txt = { 'Mano larga': '+1 elixir', 'Seguro de vida': `+${String(e.cant).replace('.', ',')} elixir`, 'La AFIP': `${e.cant} elixir`, 'Segunda vida': '¡Se levantó!', Fantasma: '¡BU!', 'Mucha labia': '¡Se dio vuelta!', 'Te mezclo todo': '¡Mano nueva!', 'Corte de luz': 'Sin luz', Fotocopiadora: '¡Otra!', Timba: e.cant ? '¡x4!' : 'Nada', 'Huevo Kinder': '¡Sorpresa!', 'Está de parto': '¡Nació!', Eco: '¡Otra vez!' }[id] || '';
        fx.texto(e.x, e.y, 2.2, `${p.i}${txt ? ' ' + txt : ''}`, col, 1, txt ? 0.62 : 0.8);
        if (id === 'Pestañeo') for (const [x, y] of [[e.x, e.y], [e.tx, e.ty]]) { fx.anillo(x, y, 1.2, 'rgba(200,160,255,', 0.4, 0.14); fx.chispas(x, y, 0.7, ['#e2c4ff', '#ffffff', '#b06bff'], 9, 2.6, 0.4); }
        else if (id === 'Segunda vida' || id === 'Fotocopiadora' || id === 'Mucha labia' || id === 'Huevo Kinder' || id === 'Fantasma') { fx.anillo(e.x, e.y, 1.6, 'rgba(255,240,170,', 0.5, 0.16); fx.chispas(e.x, e.y, 0.8, ['#fff6b0', '#ffffff', '#ffb0e0'], 12, 3, 0.5); }
        else if (id === 'Corte de luz') { fx.chispas(e.x, e.y, 2, ['#fff27a', '#ffffff'], 14, 3.4, 0.5); fx.humo(e.x, e.y, 6, 0.5, true); }
        else if (id === 'Mordida zombi') fx.anillo(e.x, e.y, 1.1, 'rgba(140,230,90,', 0.5, 0.15);
        break;
      }
      case 'caosFuego': fx.fuego(e.x, e.y, 0.1, 5, 0.26, 0.9); break;
      case 'ataja': {
        fx.estrella(e.x, e.y, 0.9, '#ffffff', 0.9);
        fx.texto(e.x, e.y, 2.4, '¡ATAJÓ!', '#8dff8a', 0.8, 0.7);
        break;
      }
      case 'junta': {
        // el fierro que cae vuela hasta el carro
        for (let i = 0; i < 5; i++) { const k = i / 5; fx.despues(k * 0.22, () => fx.chispas(e.x + (e.tx - e.x) * k, e.y + (e.ty - e.y) * k, 0.5 + Math.sin(k * 3.1) * 0.8, ['#e9a6ff', '#c9d2e6', '#ffffff'], 3, 1.2, 0.35)); }
        if (e.p === 0 || e.team === 0) fx.texto(e.tx, e.ty, 2.4, `+${String(e.cant).replace('.', ',')}`, '#e9a6ff', 0.8, 0.6);
        break;
      }
      case 'baja1': {
        fx.polvo(e.x, e.y, 'rgba(210,200,190,', 5, 1.2, 0.26);
        break;
      }
      case 'portal': {
        if (!this.brilloPortal) this.brilloPortal = {};
        this.brilloPortal[e.lado] = 1;
        fx.destello(e.x, e.y, e.jefe ? 2.6 : 1.6, 'rgba(215,130,255,', 0.3);
        fx.anillo(e.x, e.y, e.jefe ? 2.4 : 1.4, 'rgba(230,160,255,', 0.45, 0.14);
        fx.chispas(e.x, e.y, 0.3, ['#f0c4ff', '#ffffff', '#b04dff'], e.jefe ? 18 : 8, 3, 0.45);
        if (e.jefe) { fx.sacudir(0.5); fx.texto(e.x, e.y, 2.6, '¡JEFE!', '#ffcf3a', 1.4, 1); }
        break;
      }
      case 'olaFin': {
        for (const t of b.ents) if (t.clase === 'torre' && t.viva) fx.chispas(t.x, t.y, 2, ['#fff6b0', '#ffffff', '#8dff8a'], 10, 3, 0.6);
        break;
      }
      case 'vuelve': {
        // la tropa entra al fuerte: un destellito azul
        const z = e.aereo ? 1.4 : 0.4;
        fx.destello(e.x, e.y, (e.r || 0.5) * 2 + 0.4, 'rgba(170,220,255,', 0.3);
        fx.chispas(e.x, e.y, z, ['#cfe6ff', '#ffffff', '#6fb4ff'], e.clase === 'edificio' ? 12 : 6, 2.2, 0.45);
        break;
      }
      case 'grito': {
        const llora = e.carta === 'llorona';
        fx.texto(e.x, e.y, 2.9, llora ? '¡AAAY, MIS HIJOS!' : '¡MUERTE A LA GORRA!', llora ? '#bfe6ff' : '#ff5a4a', 1.8, 0.95);
        fx.anillo(e.x, e.y, e.area, 'rgba(255,90,70,', 0.6, 0.16);
        fx.anillo(e.x, e.y, e.area * 0.6, 'rgba(255,255,255,', 0.45, 0.1);
        fx.sacudir(0.45);
        break;
      }
      case 'tormenta': {
        // la Tormenta: varios rayos sobre el área, destello grande y temblor
        const n = 7;
        for (let i = 0; i < n; i++) {
          const an = (i / n) * TAU + Math.random() * 0.6, r = i === 0 ? 0 : (0.35 + Math.random() * 0.65) * e.area;
          const x = e.x + Math.cos(an) * r, y = e.y + Math.sin(an) * r;
          fx.despues(i * 0.07, () => {
            fx.agregar({ tipo: 'rayo', x, y, vida: 0.4, semilla: Math.random() * 100 });
            fx.chispas(x, y, 0.2, ['#fff27a', '#ffffff', '#bfe9ff'], 8, 3.5, 0.35);
            fx.marca(x, y, 0.7, 3);
          });
        }
        fx.destello(e.x, e.y, e.area * 1.3, 'rgba(255,255,210,', 0.45);
        fx.anillo(e.x, e.y, e.area, 'rgba(255,250,160,', 0.6, 0.18);
        fx.anillo(e.x, e.y, e.area * 0.6, 'rgba(190,230,255,', 0.5, 0.12);
        fx.sacudir(0.7);
        fx.destelloPantalla = 0.25;
        break;
      }
      case 'jugar': {
        const c = CARTAS[e.carta];
        if (!e.muda) this.globito(b, e, fraseDe(e));
        if (c.tipo === 'hechizo' || e.carta === 'fisura') break;
        if (e.carta === 'pombero') {
          fx.polvo(e.x, e.y, 'rgba(60,50,80,', 14, 2.2, 0.45); fx.escombros(e.x, e.y, 9, ['#57506a', '#766d8e', '#3a3444'], 3, 0.15);
          fx.anillo(e.x, e.y, 2, 'rgba(20,8,34,', 0.6, 0.2); fx.sacudir(0.35);
          break;
        }
        const col = e.team === 0 ? 'rgba(150,200,255,' : 'rgba(255,170,160,';
        const pesado = e.carta === 'mole' || e.carta === 'granadero' || e.carta === 'bondi' || c.tipo === 'edificio';
        fx.despues(0.26, () => {
          fx.polvo(e.x, e.y, 'rgba(255,248,230,', 12, 2, pesado ? 0.5 : 0.32);
          fx.anillo(e.x, e.y, pesado ? 2.2 : 1.4, col, 0.5, 0.14);
          fx.destello(e.x, e.y, pesado ? 1.6 : 1.1, col, 0.22);
          fx.chispas(e.x, e.y, 0.2, e.team === 0 ? ['#cfe6ff', '#ffffff', '#6fb4ff'] : ['#ffd6d1', '#ffffff', '#ff7a72'], pesado ? 12 : 7, 2.6, 0.4);
          if (e.carta === 'mole') fx.sacudir(0.6);
          else if (pesado) fx.sacudir(0.25);
        });
        break;
      }
      case 'aparece': {
        if (e.visual === 'viento') {
          fx.anillo(e.x, e.y, e.area, 'rgba(220,240,255,', 0.5, 0.2);
          fx.anillo(e.x, e.y, e.area * 0.6, 'rgba(255,255,255,', 0.4, 0.12);
          fx.polvo(e.x, e.y, 'rgba(235,240,250,', 16, 4, 0.4);
          fx.texto(e.x, e.y, 2.4, '¡Pampero!', '#d8f0ff', 0.8, 0.6);
          fx.sacudir(0.4);
        } else if (e.visual === 'sapo') {
          fx.polvo(e.x, e.y, 'rgba(200,240,170,', 6, 1.8, 0.28);
          fx.anillo(e.x, e.y, e.area, 'rgba(160,240,120,', 0.35, 0.1);
          fx.chispas(e.x, e.y, 0.2, ['#8fdc4a', '#d8f0a0', '#ffffff'], 6, 2.4, 0.35);
        } else {
          fx.escombros(e.x, e.y, 8, ['#8a5a34', '#a87448', '#6d4426'], 3, 0.12);
          fx.polvo(e.x, e.y, 'rgba(200,160,110,', 8, 2, 0.32);
          fx.marca(e.x, e.y, 0.5, 4);
        }
        break;
      }
      case 'cadena': {
        const pts = e.pts.map(([x, y], i) => [x, y, i === 0 ? 1.2 : e.aereo && i === 1 ? 1.1 : 0.5]);
        fx.agregar({ tipo: 'arco', x: e.x, y: e.y, pts, vida: 0.3, semilla: Math.random() * 1000 });
        for (const [x, y] of e.pts.slice(1)) { fx.chispas(x, y, 0.5, ['#c8ffe9', '#ffffff', '#7affc8'], 5, 2.4, 0.3); fx.destello(x, y, 0.9, 'rgba(160,255,220,', 0.2); }
        break;
      }
      case 'cura': {
        fx.anillo(e.x, e.y, e.area, 'rgba(140,255,140,', 0.5, 0.08);
        for (const u of b.ents) {
          if (!u.viva || u.team !== e.team || u.clase === 'torre') continue;
          if (Math.hypot(u.x - e.x, u.y - e.y) > e.area + 0.5) continue;
          fx.agregar({ tipo: 'cruz', x: u.x + (Math.random() - 0.5) * 0.5, y: u.y, z: 1 + Math.random() * 0.4, vz: 1, vida: 0.7, tam: 0.14, color: '#8dff8a' });
        }
        break;
      }
      case 'musica': {
        if (Math.random() < 0.7) fx.agregar({ tipo: 'nota', x: e.x + (Math.random() - 0.5) * 1.6, y: e.y, z: 1.4, vz: 1.3, vida: 1, tam: 0.11, rot: Math.random() * 6, color: Math.random() < 0.5 ? '#ffd34a' : '#ffffff' });
        break;
      }
      case 'trampa': {
        fx.estrella(e.x, e.y, 0.3, '#ffffff', 1);
        fx.anillo(e.x, e.y, e.area, 'rgba(255,240,200,', 0.4, 0.14);
        fx.escombros(e.x, e.y, 8, ['#cfd8e8', '#8f9ab4', '#7a5a3c'], 3, 0.14);
        fx.polvo(e.x, e.y, 'rgba(220,200,170,', 10, 2.4, 0.35);
        fx.texto(e.x, e.y, 1.8, '¡Clac!', '#fff6c0', 0.7, 0.6);
        fx.sacudir(0.35);
        break;
      }
      case 'elixirGen': {
        fx.texto(e.x, e.y, 2.2, `+${e.cant}`, '#e9a6ff', 1.1, 0.75);
        fx.chispas(e.x, e.y, 1.4, ['#d86bff', '#f6d6ff', '#ffffff'], 10, 2.4, 0.5);
        break;
      }
      case 'furia': {
        fx.texto(e.x, e.y, 2.4, '¡Auuuu!', '#ff7a5a', 1, 0.65);
        fx.anillo(e.x, e.y, 1.3, 'rgba(255,90,70,', 0.45, 0.12);
        break;
      }
      case 'escudoRoto': {
        fx.chispas(e.x, e.y, 0.8, ['#ffd36a', '#ffffff', '#b5482f'], 10, 3, 0.4);
        break;
      }
      case 'brota': {
        fx.polvo(e.x, e.y, 'rgba(120,60,90,', 5, 1.4, 0.25);
        fx.chispas(e.x, e.y, 0.3, ['#ff8a4a', '#ffe36b'], 4, 2, 0.3);
        break;
      }
      case 'llamarada': {
        fx.anillo(e.x, e.y, e.area, 'rgba(255,170,80,', 0.4, 0.12);
        for (let i = 0; i < 10; i++) {
          const an = Math.random() * TAU, r = Math.sqrt(Math.random()) * e.area;
          fx.fuego(e.x + Math.cos(an) * r, e.y + Math.sin(an) * r * 0.75, 0.1, 1, 0.22, 1.2);
        }
        break;
      }
      case 'pulso': {
        if (e.sub === 'sismo') {
          fx.sacudir(0.55);
          fx.anillo(e.x, e.y, e.area, 'rgba(200,150,100,', 0.5, 0.2);
          fx.escombros(e.x, e.y, 10, ['#a87448', '#8a5a34', '#9a95ab'], 3.5, 0.15);
          fx.polvo(e.x, e.y, 'rgba(210,175,130,', 14, e.area * 1.2, 0.45);
          if (e.n === 0) fx.marca(e.x, e.y, e.area * 0.8, 6, 'rgba(60,35,20,');
        } else if (e.sub === 'granizo') {
          for (let i = 0; i < 14; i++) {
            const an = Math.random() * TAU, r = Math.sqrt(Math.random()) * e.area;
            const x = e.x + Math.cos(an) * r, y = e.y + Math.sin(an) * r * 0.75;
            fx.agregar({ tipo: 'bicho', x, y, z: 3 + Math.random(), vz: -12, g: 0, vida: 0.26, color: '#eafaff', tam: 0.1 });
            fx.despues(0.24, () => fx.hielo(x, y, 0.1, 3, 1.6));
          }
          fx.anillo(e.x, e.y, e.area, 'rgba(210,245,255,', 0.35, 0.1);
        } else if (e.sub === 'jejenes') {
          if (e.n % 2 === 0) fx.anillo(e.x, e.y, e.area, 'rgba(90,80,60,', 0.4, 0.06);
          for (let i = 0; i < 4; i++) fx.agregar({ tipo: 'bicho', x: e.x + (Math.random() - 0.5) * e.area * 1.6, y: e.y + (Math.random() - 0.5) * e.area, z: 0.4 + Math.random(), vz: 0.5, vida: 0.5, color: '#2b2235', tam: 0.05 });
        } else if (e.sub === 'zonda') {
          fx.anillo(e.x, e.y, e.area, 'rgba(242,216,168,', 0.4, 0.1);
        }
        break;
      }
      case 'yuyos': {
        fx.destello(e.x, e.y, e.area, 'rgba(170,255,140,', 0.4);
        fx.anillo(e.x, e.y, e.area, 'rgba(140,255,120,', 0.5, 0.16);
        for (let i = 0; i < 12; i++) {
          const an = Math.random() * TAU, r = Math.sqrt(Math.random()) * e.area;
          fx.agregar({ tipo: 'cruz', x: e.x + Math.cos(an) * r, y: e.y + Math.sin(an) * r * 0.75, z: 0.3, vz: 1.6, vida: 0.8, tam: 0.12, color: i % 3 ? '#8dff8a' : '#ffffff' });
        }
        break;
      }
      case 'poncho': {
        fx.destello(e.x, e.y, e.area, 'rgba(255,214,110,', 0.4);
        fx.anillo(e.x, e.y, e.area, 'rgba(255,200,90,', 0.55, 0.2);
        fx.chispas(e.x, e.y, 0.6, ['#b5482f', '#f2d27a', '#1a2a5a', '#ffffff'], 16, 3, 0.5);
        break;
      }
      case 'espejismo': {
        fx.destello(e.x, e.y, e.area * 1.1, 'rgba(255,240,190,', 0.45);
        fx.anillo(e.x, e.y, e.area, 'rgba(170,235,255,', 0.6, 0.12);
        fx.anillo(e.x, e.y, e.area * 0.7, 'rgba(255,255,255,', 0.5, 0.08);
        break;
      }
      case 'rayo': {
        fx.agregar({ tipo: 'rayo', x: e.x, y: e.y, vida: 0.35, semilla: Math.random() * 100 });
        fx.destello(e.x, e.y, e.area * 1.2, 'rgba(255,255,210,', 0.25);
        fx.anillo(e.x, e.y, e.area, 'rgba(255,250,160,', 0.4, 0.14);
        fx.chispas(e.x, e.y, 0.2, ['#fff27a', '#ffffff', '#bfe9ff'], 14, 4, 0.35);
        fx.marca(e.x, e.y, 0.9, 3);
        fx.sacudir(0.35);
        fx.destelloPantalla = 0.12;
        break;
      }
      case 'helada': {
        fx.destello(e.x, e.y, e.area * 1.2, 'rgba(200,245,255,', 0.4);
        fx.anillo(e.x, e.y, e.area, 'rgba(220,250,255,', 0.6, 0.2);
        fx.hielo(e.x, e.y, 0.4, 26, 4);
        for (let i = 0; i < 14; i++) {
          const an = Math.random() * TAU, r = Math.sqrt(Math.random()) * e.area;
          fx.agregar({ tipo: 'cristal', x: e.x + Math.cos(an) * r, y: e.y + Math.sin(an) * r * 0.75, z: 0.1, vz: 1.5, vida: 0.9, tam: 0.1, rot: Math.random() * 6, vr: 1 });
        }
        fx.marca(e.x, e.y, e.area * 0.9, 3.2, 'rgba(200,240,255,');
        break;
      }
      case 'mate': {
        fx.destello(e.x, e.y, e.area, 'rgba(170,255,120,', 0.35);
        fx.anillo(e.x, e.y, e.area, 'rgba(160,240,100,', 0.5, 0.16);
        for (let i = 0; i < 18; i++) {
          const an = Math.random() * TAU, r = Math.sqrt(Math.random()) * e.area;
          fx.agregar({ tipo: 'chispa', x: e.x + Math.cos(an) * r, y: e.y + Math.sin(an) * r * 0.75, z: 0.1, vz: 2 + Math.random() * 2, vida: 0.7, color: i % 3 ? '#8fdc4a' : '#f4ffd0', tam: 0.08 });
        }
        fx.texto(e.x, e.y, 1.6, '¡Mate!', '#bfff8a', 0.9, 0.7);
        break;
      }
      case 'aplasta': {
        fx.polvo(e.x, e.y, 'rgba(240,220,160,', 6, 1.6, 0.3);
        fx.estrella(e.x, e.y, 0.5, '#fff6c0', 0.5);
        break;
      }
      case 'bajan': {
        fx.texto(e.x, e.y, 2.6, '¡ALTO, POLICÍA!', '#6fb4ff', 1.2, 0.8);
        fx.polvo(e.x, e.y, 'rgba(210,200,190,', 6, 1.4, 0.3);
        break;
      }
      case 'genera': {
        fx.polvo(e.x, e.y + (e.team === 0 ? -1 : 1), 'rgba(200,160,110,', 6, 1.2, 0.3);
        break;
      }
      case 'carga': {
        fx.polvo(e.x, e.y, 'rgba(255,248,230,', 6, 1.4, 0.3);
        fx.texto(e.x, e.y, 2.4, '¡A la carga!', '#ffe36b', 0.8, 0.55);
        break;
      }
      case 'lanzazo': {
        fx.estrella(e.x, e.y, 0.6, '#ffffff', 1.0);
        fx.chispas(e.x, e.y, 0.6, ['#ffffff', '#ffe36b'], 10, 3.2, 0.35);
        fx.sacudir(0.3);
        break;
      }
      case 'golpe': {
        const z = (e.aereo ? 1.1 : 0.5) * E;
        const mx = (e.x * 2 + e.ox) / 3, my = (e.y * 2 + e.oy) / 3;
        const fuerte = e.carta === 'mole' || e.carta === 'carpincho' || e.carta === 'yaguarete' || e.carta === 'granadero';
        fx.estrella(mx, my, z, '#fff6c0', fuerte ? 0.75 : 0.5);
        if (e.carta === 'yaguarete') fx.agregar({ tipo: 'zarpazo', x: mx, y: my, z, vida: 0.22, rot: Math.random() * 0.6 - 0.3 });
        fx.chispas(mx, my, z, ['#fff6b0', '#ffd34a', '#ffffff'], 5, 2.2, 0.3);
        if (e.carta === 'mole') { fx.polvo(e.x, e.y, 'rgba(220,210,200,', 8, 2, 0.35); fx.sacudir(0.35); }
        if (e.area) { fx.anillo(e.x, e.y, e.area, 'rgba(255,240,210,', 0.35, 0.14); fx.polvo(e.x, e.y, 'rgba(220,200,170,', 10, 2.4, 0.4); fx.sacudir(0.3); }
        if (e.carta === 'yarara') fx.chispas(e.x, e.y, 0.4, ['#7cff5a', '#c8ff9a'], 5, 1.6, 0.35);
        break;
      }
      case 'disparo': {
        if (e.visual === 'bala') fx.humo(e.x, e.y + (e.clase === 'torre' ? -2.6 : -0.3), 3, 0.25);
        if (e.visual === 'obus') { fx.humo(e.x, e.y - 0.6, 5, 0.35); fx.sacudir(0.15); }
        if (e.visual === 'metralla') fx.estrella(e.x, e.y - 0.6, 0.6, '#ffe36b', 0.25);
        if (e.visual === 'roca') fx.polvo(e.x, e.y, 'rgba(230,220,200,', 5, 1, 0.3);
        break;
      }
      case 'impacto': {
        const z = (e.aereo ? 1.1 : 0.3) * E;
        if (e.visual === 'hielo') {
          fx.hielo(e.x, e.y, z, 12, 2.6);
          fx.anillo(e.x, e.y, e.area, 'rgba(170,235,255,', 0.45, 0.16);
          fx.destello(e.x, e.y - z, e.area * 0.8, 'rgba(200,245,255,', 0.25);
        } else if (e.visual === 'fuego') {
          fx.fuego(e.x, e.y, z, 12, 0.32, 2.2);
          fx.anillo(e.x, e.y, e.area, 'rgba(255,170,80,', 0.4, 0.14);
          fx.destello(e.x, e.y - z, e.area * 0.9, 'rgba(255,200,120,', 0.22);
          if (!e.aereo) fx.marca(e.x, e.y, e.area * 0.8, 2.5);
        } else if (e.visual === 'bala') {
          fx.estrella(e.x, e.y, z, '#ffe9a8', 0.55);
          fx.humo(e.x, e.y, 3, 0.25);
        } else if (e.visual === 'petardo') {
          fx.destello(e.x, e.y - z, e.area * 0.8, 'rgba(255,230,140,', 0.2);
          fx.chispas(e.x, e.y, z, ['#ff5a4a', '#ffd34a', '#5ad1ff', '#ffffff', '#8fdc4a'], 14, 3.5, 0.45);
          fx.humo(e.x, e.y, 4, 0.3);
          fx.anillo(e.x, e.y, e.area, 'rgba(255,210,120,', 0.35, 0.12);
        } else if (e.visual === 'roca') {
          fx.escombros(e.x, e.y, 10, ['#9a95ab', '#c9c5d6', '#6d6a7e'], 3.5, 0.18);
          fx.polvo(e.x, e.y, 'rgba(225,215,205,', 12, 2.6, 0.45);
          fx.anillo(e.x, e.y, e.area, 'rgba(255,255,255,', 0.45, 0.14);
          fx.marca(e.x, e.y, e.area * 0.7, 4);
          fx.sacudir(0.45);
        } else if (e.visual === 'bomba') {
          fx.destello(e.x, e.y - z, e.area * 1.3, 'rgba(255,210,130,', 0.28);
          fx.fuego(e.x, e.y, 0.3, 18, 0.45, 3);
          fx.humo(e.x, e.y, 8, 0.5, true);
          fx.anillo(e.x, e.y, e.area, 'rgba(255,190,110,', 0.45, 0.16);
          fx.marca(e.x, e.y, e.area * 0.8, 5);
          fx.sacudir(0.6);
        } else if (e.visual === 'obus') {
          fx.destello(e.x, e.y - z, e.area * 1.1, 'rgba(255,200,120,', 0.25);
          fx.fuego(e.x, e.y, 0.3, 12, 0.38, 2.6);
          fx.humo(e.x, e.y, 6, 0.45, true);
          fx.anillo(e.x, e.y, e.area, 'rgba(255,190,110,', 0.4, 0.14);
          fx.marca(e.x, e.y, e.area * 0.7, 4);
          fx.sacudir(0.4);
        } else if (e.visual === 'chancleta') {
          fx.estrella(e.x, e.y, z, '#ffffff', 0.75);
          fx.texto(e.x, e.y, 1.6, '¡PLAF!', '#ffb0d0', 0.5, 0.6);
        } else if (e.visual === 'brasa') {
          fx.fuego(e.x, e.y, z, 8, 0.26, 1.8);
          fx.anillo(e.x, e.y, e.area, 'rgba(255,150,70,', 0.35, 0.12);
          fx.chispas(e.x, e.y, z, ['#ffb03a', '#ff5a2a', '#ffe27a'], 8, 2.6, 0.4);
        } else if (e.visual === 'chatarra') {
          fx.chispas(e.x, e.y, z, ['#e6edf7', '#b9c0d2', '#ffd34a'], 7, 2.8, 0.35);
        } else if (e.visual === 'acido') {
          fx.chispas(e.x, e.y, z, ['#a8e63a', '#d8ff8a', '#6fae2a'], 6, 1.8, 0.35);
        } else if (e.visual === 'calavera') {
          fx.destello(e.x, e.y - z, e.area * 0.9, 'rgba(125,255,106,', 0.25);
          fx.anillo(e.x, e.y, e.area, 'rgba(125,255,106,', 0.4, 0.14);
          fx.chispas(e.x, e.y, z, ['#7dff6a', '#e8ecd8', '#3ac04a'], 10, 2.6, 0.4);
        } else if (e.visual === 'lagrima') {
          fx.chispas(e.x, e.y, z, ['#aee1ff', '#ffffff'], 4, 1.4, 0.25);
        } else if (e.visual === 'metralla') {
          fx.chispas(e.x, e.y, z, ['#fff6c0', '#ffd34a'], 2, 1.4, 0.18);
        } else if (e.visual === 'virote') {
          fx.chispas(e.x, e.y, z, ['#fff', '#ffe59a'], 3, 1.6, 0.25);
        } else {
          fx.polvo(e.x, e.y, 'rgba(230,225,215,', 4, 1, 0.16);
        }
        break;
      }
      case 'explosion': {
        if (e.sub === 'toxico') {
          fx.destello(e.x, e.y, e.area * 1.2, 'rgba(180,240,80,', 0.3);
          fx.anillo(e.x, e.y, e.area, 'rgba(160,230,60,', 0.5, 0.18);
          fx.chispas(e.x, e.y, 0.4, ['#a8e63a', '#d8ff8a', '#6fae2a', '#e8e35a'], 22, 4, 0.5);
          fx.humo(e.x, e.y, 8, 0.5, true);
          fx.marca(e.x, e.y, e.area * 0.7, 4);
          fx.sacudir(0.4);
          break;
        }
        if (e.sub === 'meteorito' || e.sub === 'polvora') this.frenar(80);
        if (e.sub === 'bomba' || e.sub === 'polvora') {
          fx.destello(e.x, e.y, e.area * 1.3, 'rgba(255,210,130,', 0.3);
          fx.fuego(e.x, e.y, 0.4, 24, 0.5, 3.5);
          fx.humo(e.x, e.y, 10, 0.55, true);
          fx.escombros(e.x, e.y, 10, ['#b07a40', '#8a5a34', '#ec3a3f', '#2f7cf6'], 4, 0.16);
          fx.anillo(e.x, e.y, e.area, 'rgba(255,200,120,', 0.5, 0.18);
          fx.marca(e.x, e.y, e.area * 0.8, 5);
          fx.sacudir(0.8);
        } else if (e.sub === 'meteorito') {
          fx.destello(e.x, e.y, e.area * 1.3, 'rgba(255,220,140,', 0.3);
          fx.fuego(e.x, e.y, 0.3, 26, 0.55, 4);
          fx.humo(e.x, e.y, 10, 0.6, true);
          fx.escombros(e.x, e.y, 10, ['#6b4a3a', '#8d6a55', '#4f3328'], 4.5, 0.18);
          fx.anillo(e.x, e.y, e.area * 1.1, 'rgba(255,200,120,', 0.5, 0.2);
          fx.marca(e.x, e.y, e.area * 0.9, 6);
          fx.sacudir(0.9);
        } else {
          fx.escombros(e.x, e.y, 16, ['#b7b3c6', '#8b86a0', '#d8d5e3'], 4, 0.22);
          fx.polvo(e.x, e.y, 'rgba(220,215,225,', 14, 3, 0.5);
          fx.anillo(e.x, e.y, e.area, 'rgba(255,255,255,', 0.5, 0.16);
          fx.sacudir(0.8);
        }
        break;
      }
      case 'chispazo': {
        for (let i = 0; i < 16; i++) {
          const an = Math.random() * TAU, r = Math.sqrt(Math.random()) * e.area;
          const x = e.x + Math.cos(an) * r, y = e.y + Math.sin(an) * r * 0.75;
          fx.agregar({ tipo: 'chispa', x, y, z: 2.6 + Math.random(), vz: -9 - Math.random() * 4, g: 0, vida: 0.3, color: i % 2 ? '#fff27a' : '#ffffff', tam: 0.1 });
          fx.despues(0.25, () => fx.estrella(x, y, 0.1, '#fff6b0', 0.35));
        }
        fx.destello(e.x, e.y, e.area, 'rgba(255,250,180,', 0.25);
        fx.anillo(e.x, e.y, e.area, 'rgba(255,245,170,', 0.35, 0.1);
        break;
      }
      case 'muerte': {
        this.muerteNumero(e);
        const v = this.vista.get(e.id);
        if (v) {
          if (this.fantasmas.length < 40) this.fantasmas.push({ carta: e.carta, team: e.team, x: e.x, y: e.y, flip: v.flip ?? 1, esp: v.esp, sem: v.semilla || 0, clase: e.clase, ang: e.mira, t: 0 });
          if (v) this.soltarDibujo(v);
          this.vista.delete(e.id);
        }
        const z = e.aereo ? 1 : 0.3;
        const grande = e.r >= 0.6;
        fx.humo(e.x, e.y - (e.aereo ? 1 : 0), grande ? 10 : 5, grande ? 0.55 : 0.32);
        fx.estrella(e.x, e.y, z, '#ffffff', grande ? 0.9 : 0.5);
        if (e.carta === 'mole') fx.escombros(e.x, e.y, 14, ['#b7b3c6', '#8b86a0'], 3.5, 0.24);
        if (e.clase === 'edificio') { fx.escombros(e.x, e.y, 10, e.carta === 'hormiguero' ? ['#a87448', '#7a5232', '#c89a68'] : ['#7a5a3c', '#a07c58', '#4a5068'], 3, 0.18); fx.sacudir(0.3); }
        break;
      }
      case 'torreCae': {
        const grande = e.torre === 'rey';
        fx.destello(e.x, e.y - 1, grande ? 5 : 4, 'rgba(255,230,170,', 0.4);
        fx.escombros(e.x, e.y, grande ? 40 : 28, ['#b7b3c6', '#8b86a0', '#d8d5e3', EQUIPOS[e.team].p], 6, 0.3);
        fx.humo(e.x, e.y, grande ? 24 : 16, 0.8, true);
        fx.fuego(e.x, e.y, 1, 20, 0.6, 3);
        fx.anillo(e.x, e.y, grande ? 5 : 4, 'rgba(255,255,255,', 0.6, 0.25);
        fx.sacudir(grande ? 1.6 : 1.2);
        this.ultimaTorre = e;
        this.frenar(grande ? 0 : 140);
        if (!grande) this.enfocar(e.x, e.y, 1.12, 0.7, 0.08);
        break;
      }
      case 'reyActivo': {
        fx.texto(e.x + 2.2, e.y + (e.team === 0 ? -1 : 1), 2.4, '¡!', '#ffd34a', 1.1, 1.1);
        break;
      }
    }
  }

  tick(dt) {
    this.t += dt;
    if (this.cam) this.cam.t += dt;
    if (this.brilloPortal) for (const k in this.brilloPortal) this.brilloPortal[k] = Math.max(0, this.brilloPortal[k] - dt * 1.6);
    for (const f of this.fantasmas) f.t += dt;
    this.fantasmas = this.fantasmas.filter((f) => f.t < 0.38);
    this.fx.actualizar(dt);
    this.amb.actualizar(dt);
  }
}
