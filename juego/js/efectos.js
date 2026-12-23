// Efectos visuales: partículas, anillos, marcas en el piso y sacudón de pantalla.
// Todo en coordenadas de la arena (casillas) para que acompañe el zoom.

const TAU = Math.PI * 2;
const MAX = 700;

export class Efectos {
  constructor() {
    this.p = [];
    this.marcas = [];
    this.sacudon = 0;
    this.pendientes = [];
    this.destelloPantalla = 0;
  }

  limpiar() { this.p.length = 0; this.marcas.length = 0; this.pendientes.length = 0; this.sacudon = 0; }

  agregar(o) {
    if (this.p.length >= MAX) this.p.shift();
    o.edad = 0;
    o.z = o.z || 0; o.vx = o.vx || 0; o.vy = o.vy || 0; o.vz = o.vz || 0;
    this.p.push(o);
  }

  despues(seg, fn) { this.pendientes.push({ t: seg, fn }); }

  sacudir(f) { this.sacudon = Math.max(this.sacudon, f); }

  actualizar(dt) {
    for (const q of this.pendientes) q.t -= dt;
    const listos = this.pendientes.filter((q) => q.t <= 0);
    if (listos.length) {
      this.pendientes = this.pendientes.filter((q) => q.t > 0);
      for (const q of listos) q.fn();
    }
    for (const o of this.p) {
      o.edad += dt;
      o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt;
      if (o.g) {
        o.vz -= o.g * dt;
        if (o.z < 0) { o.z = 0; o.vz = -o.vz * 0.35; o.vx *= 0.6; o.vy *= 0.6; }
      }
      if (o.roce) { const k = Math.pow(o.roce, dt); o.vx *= k; o.vy *= k; }
    }
    this.p = this.p.filter((o) => o.edad < o.vida);
    for (const m of this.marcas) m.edad += dt;
    this.marcas = this.marcas.filter((m) => m.edad < m.vida);
    this.sacudon = Math.max(0, this.sacudon - dt * 2.2);
    this.destelloPantalla = Math.max(0, this.destelloPantalla - dt);
  }

  // ---------------------------------------------------------------- recetas

  polvo(x, y, color = 'rgba(255,248,230,', n = 10, fuerza = 1.6, tam = 0.35) {
    for (let i = 0; i < n; i++) {
      const an = (i / n) * TAU + Math.random() * 0.5;
      const v = fuerza * (0.6 + Math.random() * 0.6);
      this.agregar({ tipo: 'nube', x, y, vx: Math.cos(an) * v, vy: Math.sin(an) * v * 0.6, vz: 0.4, roce: 0.04, vida: 0.55 + Math.random() * 0.3, tam: tam * (0.7 + Math.random() * 0.6), color });
    }
  }

  anillo(x, y, radio, color, vida = 0.45, ancho = 0.12) {
    this.agregar({ tipo: 'anillo', x, y, vida, radio, color, ancho });
  }

  destello(x, y, radio, color = 'rgba(255,250,220,', vida = 0.22) {
    this.agregar({ tipo: 'destello', x, y, vida, radio, color });
  }

  chispas(x, y, z, colores, n = 8, fuerza = 3, vida = 0.35) {
    for (let i = 0; i < n; i++) {
      const an = Math.random() * TAU;
      const v = fuerza * (0.4 + Math.random() * 0.8);
      this.agregar({ tipo: 'chispa', x, y, z, vx: Math.cos(an) * v, vy: Math.sin(an) * v * 0.7, vz: 1 + Math.random() * 2.5, g: 9, vida: vida * (0.6 + Math.random() * 0.7), color: colores[i % colores.length], tam: 0.07 + Math.random() * 0.05 });
    }
  }

  estrella(x, y, z, color = '#fff6b0', tam = 0.45) {
    this.agregar({ tipo: 'estrella', x, y, z, vida: 0.18, tam, color, rot: Math.random() * TAU });
  }

  humo(x, y, n = 6, tam = 0.4, oscuro = false) {
    for (let i = 0; i < n; i++) {
      this.agregar({ tipo: 'nube', x: x + (Math.random() - 0.5) * 0.5, y: y + (Math.random() - 0.5) * 0.3, z: Math.random() * 0.4, vx: (Math.random() - 0.5) * 0.8, vy: (Math.random() - 0.5) * 0.4, vz: 0.6 + Math.random() * 0.8, vida: 0.7 + Math.random() * 0.5, tam: tam * (0.7 + Math.random() * 0.7), color: oscuro ? 'rgba(70,64,80,' : 'rgba(235,235,240,', roce: 0.3 });
    }
  }

  fuego(x, y, z, n = 8, tam = 0.3, fuerza = 1.5) {
    for (let i = 0; i < n; i++) {
      const an = Math.random() * TAU;
      const v = fuerza * Math.random();
      this.agregar({ tipo: 'fuego', x, y, z, vx: Math.cos(an) * v, vy: Math.sin(an) * v * 0.6, vz: 0.8 + Math.random() * 1.6, vida: 0.35 + Math.random() * 0.35, tam: tam * (0.6 + Math.random() * 0.8), roce: 0.2 });
    }
  }

  escombros(x, y, n, colores, fuerza = 3, tam = 0.16) {
    for (let i = 0; i < n; i++) {
      const an = Math.random() * TAU;
      const v = fuerza * (0.3 + Math.random() * 0.9);
      this.agregar({ tipo: 'roca', x, y, z: 0.3 + Math.random() * 0.8, vx: Math.cos(an) * v, vy: Math.sin(an) * v * 0.7, vz: 2 + Math.random() * 4, g: 14, vida: 1.1 + Math.random() * 0.6, tam: tam * (0.6 + Math.random()), color: colores[i % colores.length], rot: Math.random() * TAU, vr: (Math.random() - 0.5) * 12 });
    }
  }

  hielo(x, y, z, n = 10, fuerza = 2.4) {
    for (let i = 0; i < n; i++) {
      const an = Math.random() * TAU;
      const v = fuerza * (0.4 + Math.random() * 0.7);
      this.agregar({ tipo: 'cristal', x, y, z, vx: Math.cos(an) * v, vy: Math.sin(an) * v * 0.7, vz: 1 + Math.random() * 2, g: 8, vida: 0.45 + Math.random() * 0.3, tam: 0.09 + Math.random() * 0.08, rot: Math.random() * TAU, vr: (Math.random() - 0.5) * 10 });
    }
  }

  marca(x, y, radio, vida = 5, color = 'rgba(40,25,20,') {
    this.marcas.push({ x, y, radio, vida, color, edad: 0 });
  }

  texto(x, y, z, txt, color = '#fff', vida = 0.9, tam = 0.7) {
    this.agregar({ tipo: 'texto', x, y, z, vz: 1.6, vida, txt, color, tam, roce: 0.5 });
  }

  // número de daño: salta grande, se achica y sube flotando de costado
  numero(x, y, z, txt, color, tam = 0.56, enorme = false) {
    const lado = Math.random() < 0.5 ? -1 : 1;
    this.agregar({ tipo: 'num', x, y, z, vx: lado * (0.5 + Math.random() * 0.5), vz: enorme ? 2.4 : 1.9, vida: enorme ? 1.0 : 0.75, txt, color, tam, roce: 0.3, enorme });
  }

  // ---------------------------------------------------------------- dibujo

  dibujarMarcas(ctx, X, Y, T) {
    for (const m of this.marcas) {
      const a = 1 - m.edad / m.vida;
      const g = ctx.createRadialGradient(X(m.x), Y(m.y), 0, X(m.x), Y(m.y), m.radio * T);
      g.addColorStop(0, m.color + (0.45 * a) + ')');
      g.addColorStop(0.7, m.color + (0.25 * a) + ')');
      g.addColorStop(1, m.color + '0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.ellipse(X(m.x), Y(m.y), m.radio * T, m.radio * T * 0.7, 0, 0, TAU); ctx.fill();
    }
  }

  dibujar(ctx, X, Y, T) {
    for (const o of this.p) {
      const k = o.edad / o.vida;
      const sx = X(o.x), sy = Y(o.y) - o.z * T;
      switch (o.tipo) {
        case 'nube': {
          const r = o.tam * T * (0.6 + k * 0.9);
          ctx.fillStyle = o.color + (0.75 * (1 - k)) + ')';
          ctx.beginPath(); ctx.arc(sx, sy, r, 0, TAU); ctx.fill();
          break;
        }
        case 'anillo': {
          const r = o.radio * T * (0.25 + 0.75 * Math.sqrt(k));
          ctx.strokeStyle = o.color + (1 - k) + ')';
          ctx.lineWidth = Math.max(1, o.ancho * T * (1 - k * 0.6));
          ctx.beginPath(); ctx.ellipse(sx, sy, r, r * 0.72, 0, 0, TAU); ctx.stroke();
          break;
        }
        case 'destello': {
          const r = o.radio * T * (0.6 + k * 0.6);
          const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, r);
          g.addColorStop(0, o.color + (0.95 * (1 - k)) + ')');
          g.addColorStop(1, o.color + '0)');
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.arc(sx, sy, r, 0, TAU); ctx.fill();
          break;
        }
        case 'chispa': {
          ctx.fillStyle = o.color;
          ctx.globalAlpha = 1 - k * k;
          const r = o.tam * T;
          ctx.beginPath(); ctx.arc(sx, sy, r, 0, TAU); ctx.fill();
          ctx.globalAlpha = 1;
          break;
        }
        case 'estrella': {
          const r = o.tam * T * (0.5 + k);
          ctx.save(); ctx.translate(sx, sy); ctx.rotate(o.rot); ctx.globalAlpha = 1 - k;
          ctx.fillStyle = o.color;
          ctx.beginPath();
          for (let i = 0; i < 8; i++) { const an = (i / 8) * TAU; const rr = i % 2 ? r * 0.32 : r; ctx.lineTo(Math.cos(an) * rr, Math.sin(an) * rr); }
          ctx.closePath(); ctx.fill();
          ctx.restore(); ctx.globalAlpha = 1;
          break;
        }
        case 'fuego': {
          const r = o.tam * T * (1 - k * 0.7);
          ctx.fillStyle = k < 0.3 ? '#fff3a0' : k < 0.6 ? '#ffb23a' : `rgba(220,80,40,${1 - k})`;
          ctx.beginPath(); ctx.arc(sx, sy, r, 0, TAU); ctx.fill();
          break;
        }
        case 'roca': {
          const r = o.tam * T;
          ctx.save(); ctx.translate(sx, sy); ctx.rotate(o.rot + o.vr * o.edad);
          ctx.globalAlpha = k > 0.8 ? (1 - k) * 5 : 1;
          ctx.fillStyle = o.color; ctx.strokeStyle = '#24182f'; ctx.lineWidth = Math.max(1, r * 0.3);
          ctx.beginPath(); ctx.moveTo(-r, -r * 0.4); ctx.lineTo(-r * 0.2, -r); ctx.lineTo(r, -r * 0.3); ctx.lineTo(r * 0.6, r * 0.8); ctx.lineTo(-r * 0.6, r * 0.7); ctx.closePath();
          ctx.fill(); ctx.stroke();
          ctx.restore(); ctx.globalAlpha = 1;
          break;
        }
        case 'cristal': {
          const r = o.tam * T;
          ctx.save(); ctx.translate(sx, sy); ctx.rotate(o.rot + o.vr * o.edad); ctx.globalAlpha = 1 - k;
          ctx.fillStyle = '#c8f4ff'; ctx.strokeStyle = '#3aa8d8'; ctx.lineWidth = Math.max(1, r * 0.25);
          ctx.beginPath(); ctx.moveTo(0, -r * 1.4); ctx.lineTo(r * 0.6, 0); ctx.lineTo(0, r * 1.4); ctx.lineTo(-r * 0.6, 0); ctx.closePath();
          ctx.fill(); ctx.stroke();
          ctx.restore(); ctx.globalAlpha = 1;
          break;
        }
        case 'rayo': {
          // rayo zigzagueante del cielo al piso, con un brillo alrededor
          const alto = 9 * T;
          let r = o.semilla;
          const azar = () => { r = (r * 9301 + 49297) % 233280; return r / 233280; };
          const pts = [[sx + (azar() - 0.5) * T * 1.5, sy - alto]];
          for (let i = 1; i < 9; i++) pts.push([sx + (azar() - 0.5) * T * 1.1 * (1 - i / 10), sy - alto + (alto * i) / 9]);
          pts.push([sx, sy]);
          const vis = k < 0.15 || (k < 0.5 && Math.floor(o.edad * 40) % 2 === 0) || k < 0.6 ? 1 - k : 0;
          ctx.save();
          ctx.lineCap = 'round'; ctx.lineJoin = 'round';
          for (const [w, c] of [[T * 0.5, `rgba(255,250,170,${0.35 * vis})`], [T * 0.2, `rgba(255,250,200,${0.9 * vis})`], [T * 0.08, `rgba(255,255,255,${vis})`]]) {
            ctx.strokeStyle = c; ctx.lineWidth = w;
            ctx.beginPath(); for (const [x, y] of pts) ctx.lineTo(x, y); ctx.stroke();
          }
          ctx.restore();
          break;
        }
        case 'arco': {
          // rayo de la luz mala que salta entre enemigos
          const vis = 1 - k;
          let r = o.semilla;
          const azar = () => { r = (r * 9301 + 49297) % 233280; return r / 233280 - 0.5; };
          ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
          const camino = [];
          for (let i = 0; i < o.pts.length - 1; i++) {
            const [x0, y0, z0] = o.pts[i], [x1, y1, z1] = o.pts[i + 1];
            for (let j = 0; j < 5; j++) {
              const t = j / 5;
              camino.push([X(x0 + (x1 - x0) * t) + (j ? azar() * T * 0.35 : 0), Y(y0 + (y1 - y0) * t) - (z0 + (z1 - z0) * t) * T + (j ? azar() * T * 0.35 : 0)]);
            }
          }
          const u = o.pts[o.pts.length - 1];
          camino.push([X(u[0]), Y(u[1]) - u[2] * T]);
          for (const [w, c] of [[T * 0.36, `rgba(120,255,200,${0.35 * vis})`], [T * 0.14, `rgba(200,255,235,${0.9 * vis})`], [T * 0.05, `rgba(255,255,255,${vis})`]]) {
            ctx.strokeStyle = c; ctx.lineWidth = w;
            ctx.beginPath(); for (const [x, y] of camino) ctx.lineTo(x, y); ctx.stroke();
          }
          ctx.restore();
          break;
        }
        case 'nota': {
          const r = o.tam * T;
          ctx.save(); ctx.translate(sx + Math.sin(o.edad * 6 + o.rot) * T * 0.15, sy); ctx.globalAlpha = 1 - k;
          ctx.fillStyle = o.color; ctx.strokeStyle = '#24182f'; ctx.lineWidth = Math.max(1, r * 0.3);
          ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.75, -0.4, 0, TAU); ctx.fill(); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(r * 0.85, -r * 0.2); ctx.lineTo(r * 0.85, -r * 3); ctx.lineTo(r * 2, -r * 2.4); ctx.stroke();
          ctx.strokeStyle = o.color; ctx.lineWidth = Math.max(1, r * 0.25); ctx.stroke();
          ctx.restore(); ctx.globalAlpha = 1;
          break;
        }
        case 'cruz': {
          const r = o.tam * T * (0.7 + k * 0.5);
          ctx.save(); ctx.translate(sx, sy); ctx.globalAlpha = 1 - k;
          ctx.fillStyle = o.color || '#8dff8a'; ctx.strokeStyle = '#24182f'; ctx.lineWidth = Math.max(1, r * 0.25);
          ctx.beginPath(); ctx.rect(-r, -r * 0.33, r * 2, r * 0.66); ctx.rect(-r * 0.33, -r, r * 0.66, r * 2); ctx.fill();
          ctx.restore(); ctx.globalAlpha = 1;
          break;
        }
        case 'bicho': {
          // jejenes o granizo cayendo
          ctx.fillStyle = o.color;
          ctx.globalAlpha = 1 - k * k;
          ctx.beginPath(); ctx.arc(sx, sy, o.tam * T, 0, TAU); ctx.fill();
          ctx.globalAlpha = 1;
          break;
        }
        case 'zarpazo': {
          ctx.save(); ctx.translate(sx, sy); ctx.rotate(o.rot);
          ctx.strokeStyle = `rgba(255,255,255,${1 - k})`; ctx.lineWidth = Math.max(1.5, T * 0.07); ctx.lineCap = 'round';
          for (let i = -1; i <= 1; i++) {
            ctx.beginPath(); ctx.arc(i * T * 0.14, 0, T * (0.32 + k * 0.1), -2.2, -0.9); ctx.stroke();
          }
          ctx.restore();
          break;
        }
        case 'num': {
          const e = o.edad;
          const pop = e < 0.09 ? 1.75 - (e / 0.09) * 0.75 : 1;
          ctx.globalAlpha = k > 0.65 ? Math.max(0, (1 - k) / 0.35) : 1;
          const px = Math.round(o.tam * T * pop);
          ctx.font = `${px}px Lilita, system-ui, sans-serif`;
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.lineJoin = 'round';
          ctx.lineWidth = Math.max(2.5, px * 0.2); ctx.strokeStyle = o.enorme ? '#4a1206' : '#1d1226';
          ctx.strokeText(o.txt, sx, sy);
          ctx.fillStyle = o.color; ctx.fillText(o.txt, sx, sy);
          ctx.globalAlpha = 1;
          break;
        }
        case 'texto': {
          ctx.globalAlpha = k > 0.7 ? (1 - k) / 0.3 : 1;
          ctx.font = `${Math.round(o.tam * T)}px Lilita, system-ui, sans-serif`;
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.lineWidth = Math.max(2, T * 0.14); ctx.strokeStyle = '#24182f';
          ctx.strokeText(o.txt, sx, sy); ctx.fillStyle = o.color; ctx.fillText(o.txt, sx, sy);
          ctx.globalAlpha = 1;
          break;
        }
      }
    }
  }
}
