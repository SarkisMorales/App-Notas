/* Escala · un dibujo para cada objeto de la pestaña Escala.
   Cada dibujo recibe c = { cx, cy, r, t, a }: el centro, el radio en pantalla,
   el tiempo en segundos y la opacidad. En los objetos que se miden de punta a punta,
   r es la mitad del tamaño. En las distancias que salen del Sol, r es la distancia entera,
   así el Sol queda en el centro y un dibujo continúa en el siguiente al hacer zoom.
   Todo se dibuja con trazos: no hay imágenes que descargar. */
window.ESCALA_DIBUJOS = (() => {
  'use strict';
  const TAU = Math.PI * 2, RAD = Math.PI / 180;
  const ss = (e0, e1, v) => { const k = Math.max(0, Math.min(1, (v - e0) / (e1 - e0))); return k * k * (3 - 2 * k); };
  const azar = (semilla) => {
    let s = semilla >>> 0;
    return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  };
  const RGB = {};
  const rgba = (h, a) => {
    let c = RGB[h];
    if (!c) { const n = parseInt(h.slice(1), 16); c = RGB[h] = `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},`; }
    return c + Math.max(0, Math.min(1, a)).toFixed(3) + ')';
  };
  const cache = (fn) => { let v = null; return () => v || (v = fn()); };
  const fuente = (px, peso = 500) => `${peso} ${px}px "IBM Plex Mono", ui-monospace, monospace`;

  const franja = (c, py) => (c.top == null ? 1 : ss(c.top - 10, c.top + 45, py) * (1 - ss(c.bot - 45, c.bot + 10, py)));
  function circulo(x, cx, cy, rad) { x.beginPath(); x.arc(cx, cy, Math.max(0, rad), 0, TAU); }
  function brillo(x, cx, cy, rad, col, a) {
    if (rad <= 0.5 || a <= 0.005) return;
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, rad);
    g.addColorStop(0, rgba(col, a)); g.addColorStop(0.35, rgba(col, a * 0.38)); g.addColorStop(1, rgba(col, 0));
    x.fillStyle = g; circulo(x, cx, cy, rad); x.fill();
  }
  function etiqueta(x, txt, px, py, a, col = '#d6ddf5', alinear = 'center', px2 = 10) {
    if (a < 0.03) return;
    x.font = fuente(px2); x.textAlign = alinear; x.textBaseline = 'middle';
    x.lineJoin = 'round'; x.lineWidth = 3; x.strokeStyle = `rgba(5,7,16,${(0.75 * a).toFixed(3)})`; x.strokeText(txt, px, py);
    x.fillStyle = rgba(col, 0.85 * a); x.fillText(txt, px, py);
    x.textBaseline = 'alphabetic';
  }
  // Un planeta iluminado desde arriba a la izquierda
  function planeta(x, px, py, rad, col, a, luzCol = '#ffffff') {
    const rr = Math.max(0.8, rad);
    brillo(x, px, py, rr * 2.6 + 2, col, 0.28 * a);
    const g = x.createRadialGradient(px - rr * 0.4, py - rr * 0.4, rr * 0.05, px, py, rr);
    g.addColorStop(0, rgba(luzCol, 0.95 * a)); g.addColorStop(0.35, rgba(col, a)); g.addColorStop(1, rgba(col, 0.55 * a));
    x.fillStyle = g; circulo(x, px, py, rr); x.fill();
  }
  // Una estrella con destellos en cruz
  function estrella(x, px, py, rad, col, a, rayos = 0) {
    brillo(x, px, py, rad * 5, col, 0.45 * a);
    brillo(x, px, py, rad * 2, '#ffffff', 0.6 * a);
    x.fillStyle = rgba('#ffffff', a); circulo(x, px, py, rad * 0.7); x.fill();
    if (rayos > 0) {
      x.lineWidth = 1;
      for (const [dx, dy] of [[1, 0], [0, 1]]) {
        const g = x.createLinearGradient(px - dx * rayos, py - dy * rayos, px + dx * rayos, py + dy * rayos);
        g.addColorStop(0, rgba(col, 0)); g.addColorStop(0.5, rgba('#ffffff', 0.7 * a)); g.addColorStop(1, rgba(col, 0));
        x.strokeStyle = g; x.beginPath(); x.moveTo(px - dx * rayos, py - dy * rayos); x.lineTo(px + dx * rayos, py + dy * rayos); x.stroke();
      }
    }
  }
  function camino(x, pts, ox, oy, s, cerrar = true) {
    x.beginPath();
    for (let i = 0; i < pts.length; i++) { const p = pts[i]; if (i) x.lineTo(ox + p[0] * s, oy + p[1] * s); else x.moveTo(ox + p[0] * s, oy + p[1] * s); }
    if (cerrar) x.closePath();
  }
  // Suaviza un contorno cerrado (cada vértice se parte en dos)
  function suavizar(p, veces = 1) {
    let o = p;
    for (let v = 0; v < veces; v++) {
      const n = [];
      for (let i = 0; i < o.length; i++) {
        const a = o[i], b = o[(i + 1) % o.length];
        n.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
      }
      o = n;
    }
    return o;
  }

  /* =================== LO INVISIBLE =================== */

  // Longitud de Planck: la «espuma» del espacio-tiempo
  const PLANCK = cache(() => {
    const rn = azar(11);
    return Array.from({ length: 64 }, () => {
      const ang = rn() * TAU, d = Math.sqrt(rn()) * 1.25;
      return { x: Math.cos(ang) * d, y: Math.sin(ang) * d, s: 0.04 + rn() * 0.14, f: rn(), v: 0.22 + rn() * 0.45, c: rn() < 0.5 };
    });
  });
  function planck(x, c) {
    const { cx, cy, r, t, a } = c;
    brillo(x, cx, cy, r * 1.45, '#6fb8ff', 0.16 * a);
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, r * 1.35);
    g.addColorStop(0, rgba('#a8dcff', 0.45 * a)); g.addColorStop(0.7, rgba('#a3a8ff', 0.18 * a)); g.addColorStop(1, rgba('#a3a8ff', 0));
    x.strokeStyle = g; x.lineWidth = Math.max(0.6, r * 0.007);
    for (let eje = 0; eje < 2; eje++) {
      for (let k = -5; k <= 5; k++) {
        x.beginPath();
        for (let i = 0; i <= 36; i++) {
          const u = -1.35 + (2.7 * i) / 36;
          const w = k * 0.25 + 0.05 * Math.sin(u * 6 + t * 1.6 + k * 1.7 + eje) + 0.03 * Math.sin(u * 11 - t * 2.4 + k);
          const px = cx + (eje ? w : u) * r, py = cy + (eje ? u : w) * r;
          if (i) x.lineTo(px, py); else x.moveTo(px, py);
        }
        x.stroke();
      }
    }
    x.lineWidth = Math.max(0.7, r * 0.008);
    for (const b of PLANCK()) {
      const vida = (t * b.v + b.f) % 1, k = Math.sin(Math.PI * vida);
      const fuera = 1 - ss(0.9, 1.3, Math.hypot(b.x, b.y));
      if (k * fuera < 0.02) continue;
      const bx = cx + b.x * r, by = cy + b.y * r, rad = b.s * r * (0.3 + 0.7 * k);
      x.fillStyle = rgba(b.c ? '#5cc4ff' : '#a790ff', 0.12 * k * a * fuera);
      x.strokeStyle = rgba(b.c ? '#c4e9ff' : '#d9ceff', 0.65 * k * a * fuera);
      circulo(x, bx, by, rad); x.fill(); x.stroke();
    }
  }

  // Protón: tres quarks unidos por gluones
  const PROTON = cache(() => {
    const rn = azar(23);
    return Array.from({ length: 50 }, () => { const ang = rn() * TAU, d = Math.sqrt(rn()) * 0.92; return { x: Math.cos(ang) * d, y: Math.sin(ang) * d, f: rn(), v: 0.5 + rn() }; });
  });
  function proton(x, c) {
    const { cx, cy, r, t, a } = c;
    brillo(x, cx, cy, r * 1.4, '#7a8cff', 0.22 * a);
    const g = x.createRadialGradient(cx - r * 0.3, cy - r * 0.35, r * 0.05, cx, cy, r);
    g.addColorStop(0, rgba('#d2e2ff', 0.22 * a)); g.addColorStop(0.7, rgba('#6f7dff', 0.12 * a)); g.addColorStop(1, rgba('#6f7dff', 0.04 * a));
    x.fillStyle = g; circulo(x, cx, cy, r); x.fill();
    x.strokeStyle = rgba('#b3c0ff', 0.32 * a); x.lineWidth = Math.max(0.8, r * 0.008); circulo(x, cx, cy, r); x.stroke();
    for (const p of PROTON()) {
      const k = Math.sin(TAU * (t * p.v * 0.5 + p.f));
      if (k < 0.1) continue;
      x.fillStyle = rgba('#eef1ff', 0.55 * k * a); circulo(x, cx + p.x * r, cy + p.y * r, Math.max(0.6, r * 0.012)); x.fill();
    }
    const Q = [['u', '#ff5d73'], ['u', '#4fe39a'], ['d', '#5aa9ff']];
    const pos = Q.map((q, k) => {
      const ang = t * 0.35 + (k * TAU) / 3 + 0.2 * Math.sin(t * 0.9 + k * 2) - Math.PI / 2;
      const d = r * 0.42 * (1 + 0.08 * Math.sin(t * 1.4 + k * 2.1));
      return [cx + Math.cos(ang) * d, cy + Math.sin(ang) * d];
    });
    x.strokeStyle = rgba('#ffe6a8', 0.8 * a); x.lineWidth = Math.max(0.8, r * 0.011);
    for (let k = 0; k < 3; k++) {
      const [x1, y1] = pos[k], [x2, y2] = pos[(k + 1) % 3];
      const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
      x.beginPath();
      for (let i = 0; i <= 56; i++) {
        const s = i / 56, o = Math.sin(s * Math.PI * 16 - t * 7) * r * 0.035 * Math.sin(Math.PI * s);
        const px = x1 + dx * s + nx * o, py = y1 + dy * s + ny * o;
        if (i) x.lineTo(px, py); else x.moveTo(px, py);
      }
      x.stroke();
    }
    const rq = r * 0.15;
    Q.forEach(([letra, col], k) => {
      const [qx, qy] = pos[k];
      brillo(x, qx, qy, rq * 2.6, col, 0.4 * a);
      const gq = x.createRadialGradient(qx - rq * 0.35, qy - rq * 0.4, rq * 0.1, qx, qy, rq);
      gq.addColorStop(0, rgba('#ffffff', 0.95 * a)); gq.addColorStop(0.4, rgba(col, a)); gq.addColorStop(1, rgba(col, 0.8 * a));
      x.fillStyle = gq; circulo(x, qx, qy, rq); x.fill();
      if (rq > 9) {
        x.font = fuente(Math.round(rq * 0.95), 600); x.textAlign = 'center'; x.textBaseline = 'middle';
        x.fillStyle = `rgba(8,10,22,${(0.72 * a).toFixed(3)})`; x.fillText(letra, qx, qy + rq * 0.04);
        x.textBaseline = 'alphabetic';
      }
    });
  }

  // Átomo de hidrógeno: una nube de probabilidad y un núcleo casi invisible
  const ATOMO = cache(() => {
    const rn = azar(37);
    return Array.from({ length: 760 }, () => {
      const rho = Math.min(3.2, -(Math.log(rn() + 1e-9) + Math.log(rn() + 1e-9) + Math.log(rn() + 1e-9)) / 2);
      const u = rn() * 2 - 1, ph = rn() * TAU, s = Math.sqrt(1 - u * u);
      return { x: rho * s * Math.cos(ph), y: rho * s * Math.sin(ph), f: rn() * TAU, v: 1 + rn() * 3 };
    });
  });
  function atomo(x, c) {
    const { cx, cy, r, t, a } = c;
    brillo(x, cx, cy, r * 1.9, '#5cc4ff', 0.3 * a);
    const nube = x.createRadialGradient(cx, cy, 0, cx, cy, r * 1.6);
    nube.addColorStop(0, rgba('#8fd8ff', 0.3 * a)); nube.addColorStop(0.45, rgba('#5cc4ff', 0.16 * a)); nube.addColorStop(1, rgba('#5cc4ff', 0));
    x.fillStyle = nube; circulo(x, cx, cy, r * 1.6); x.fill();
    const tam = Math.max(1.3, r * 0.016);
    x.fillStyle = '#c6ebff';
    for (const p of ATOMO()) {
      const d = Math.hypot(p.x, p.y);
      const k = (0.3 + 0.7 * (0.5 + 0.5 * Math.sin(t * p.v + p.f))) * (1 - ss(1.5, 2.8, d));
      if (k < 0.04) continue;
      x.globalAlpha = Math.min(1, 0.95 * k * a);
      x.fillRect(cx + p.x * r - tam / 2, cy + p.y * r - tam / 2, tam, tam);
    }
    x.globalAlpha = 1;
    brillo(x, cx, cy, Math.max(7, r * 0.09), '#ffd28a', 0.95 * a);
    x.fillStyle = rgba('#ffffff', a); circulo(x, cx, cy, Math.max(1.3, r * 0.012)); x.fill();
  }

  // ADN: la doble hélice girando
  const ADN = cache(() => { const rn = azar(51); return Array.from({ length: 48 }, () => Math.floor(rn() * 4)); });
  const BASES = [['#ff6b6b', '#ffd166'], ['#ffd166', '#ff6b6b'], ['#5cc4ff', '#7cefa6'], ['#7cefa6', '#5cc4ff']];
  function adn(x, c) {
    const { cx, cy, r, t, a } = c;
    const P = 3.4 * r, paso = 0.34 * r, Y = 2.6 * r, desfase = 2.3, giro = t * 0.6;
    const fy = (y) => (1 - ss(1.1 * r, 2.5 * r, Math.abs(y))) * franja(c, cy + y);
    const fase = (y) => (y / P) * TAU + giro;
    brillo(x, cx, cy, r * 1.9, '#5cc4ff', 0.12 * a);
    x.lineCap = 'round';
    const hebras = (delante) => {
      const dy = r * 0.06;
      for (const off of [0, desfase]) {
        for (let y = -Y; y < Y; y += dy) {
          const f1 = fase(y) + off, f2 = fase(y + dy) + off;
          if ((Math.cos((f1 + f2) / 2) >= 0) !== delante) continue;
          const al = fy(y) * a * (delante ? 0.95 : 0.42);
          if (al < 0.01) continue;
          x.strokeStyle = delante ? rgba('#c4ecff', al) : rgba('#4f86b8', al);
          x.lineWidth = Math.max(1, r * (delante ? 0.08 : 0.065));
          x.beginPath(); x.moveTo(cx + Math.sin(f1) * r, cy + y); x.lineTo(cx + Math.sin(f2) * r, cy + y + dy); x.stroke();
        }
      }
    };
    hebras(false);
    const sec = ADN();
    let k = 0;
    x.lineWidth = Math.max(1, r * 0.05);
    for (let y = -Y + paso / 2; y < Y; y += paso, k++) {
      const f = fase(y);
      const xa = cx + Math.sin(f) * r, xb = cx + Math.sin(f + desfase) * r, xm = (xa + xb) / 2;
      const z = (Math.cos(f) + Math.cos(f + desfase)) / 2;
      const al = fy(y) * a * (0.6 + 0.3 * z);
      if (al < 0.01) continue;
      const [ca, cb] = BASES[sec[k % sec.length]];
      x.strokeStyle = rgba(ca, al); x.beginPath(); x.moveTo(xa, cy + y); x.lineTo(xm, cy + y); x.stroke();
      x.strokeStyle = rgba(cb, al); x.beginPath(); x.moveTo(xm, cy + y); x.lineTo(xb, cy + y); x.stroke();
    }
    hebras(true);
    x.lineCap = 'butt';
  }

  // Virus de la gripe: envoltura, espigas y sus 8 segmentos de ARN
  const VIRUS = cache(() => {
    const rn = azar(67);
    const picos = Array.from({ length: 40 }, (_, i) => ({ a: (i / 40) * TAU + (rn() - 0.5) * 0.06, na: rn() < 0.2, l: 0.93 + rn() * 0.06 }));
    const arn = Array.from({ length: 8 }, (_, i) => ({ a: (i / 8) * TAU + rn() * 0.5, d: 0.16 + rn() * 0.32, rot: rn() * TAU, l: 0.26 + rn() * 0.16 }));
    return { picos, arn };
  });
  function virus(x, c) {
    const { cx, cy, r, t, a } = c;
    const { picos, arn } = VIRUS();
    const giro = t * 0.07;
    brillo(x, cx, cy, r * 1.55, '#c77dff', 0.2 * a);
    x.lineCap = 'round';
    for (const p of picos) {
      const ang = p.a + giro, co = Math.cos(ang), si = Math.sin(ang);
      const r0 = r * 0.72, r1 = r * p.l * 0.96, col = p.na ? '#ffb86b' : '#6ee7d8';
      x.strokeStyle = rgba(col, 0.85 * a); x.lineWidth = Math.max(0.8, r * 0.022);
      x.beginPath(); x.moveTo(cx + co * r0, cy + si * r0); x.lineTo(cx + co * r1, cy + si * r1); x.stroke();
      x.fillStyle = rgba(col, 0.95 * a);
      const hx = cx + co * r1, hy = cy + si * r1, s = r * 0.05;
      if (p.na) { circulo(x, hx + co * s * 0.6, hy + si * s * 0.6, s * 0.75); x.fill(); }
      else { x.beginPath(); x.moveTo(hx + co * s * 1.4, hy + si * s * 1.4); x.lineTo(hx - si * s, hy + co * s); x.lineTo(hx + si * s, hy - co * s); x.closePath(); x.fill(); }
    }
    const g = x.createRadialGradient(cx - r * 0.28, cy - r * 0.3, r * 0.05, cx, cy, r * 0.75);
    g.addColorStop(0, rgba('#f3cfff', 0.95 * a)); g.addColorStop(0.45, rgba('#b46fd8', 0.93 * a)); g.addColorStop(1, rgba('#4a2370', 0.96 * a));
    x.fillStyle = g; circulo(x, cx, cy, r * 0.75); x.fill();
    x.strokeStyle = rgba('#f4d6ff', 0.6 * a); x.lineWidth = Math.max(0.8, r * 0.022); circulo(x, cx, cy, r * 0.75); x.stroke();
    x.strokeStyle = rgba('#f4d6ff', 0.22 * a); x.lineWidth = Math.max(0.6, r * 0.012); circulo(x, cx, cy, r * 0.68); x.stroke();
    x.strokeStyle = rgba('#ffe08a', 0.85 * a); x.lineWidth = Math.max(0.7, r * 0.02);
    for (const s of arn) {
      const ang = s.a + giro, mx = cx + Math.cos(ang) * s.d * r, my = cy + Math.sin(ang) * s.d * r;
      const ro = s.rot + giro * 1.6, dx = Math.cos(ro), dy = Math.sin(ro);
      x.beginPath();
      for (let i = 0; i <= 24; i++) {
        const u = (i / 24 - 0.5) * s.l * r, o = Math.sin(i * 1.5 + t * 1.4) * r * 0.035;
        const px = mx + dx * u - dy * o, py = my + dy * u + dx * o;
        if (i) x.lineTo(px, py); else x.moveTo(px, py);
      }
      x.stroke();
    }
    x.lineCap = 'butt';
  }

  // Bacteria (E. coli): una cápsula con flagelos que ondulan
  const BACT = cache(() => {
    const rn = azar(79);
    const flag = Array.from({ length: 6 }, (_, i) => ({ x: -0.55 + rn() * 1.3, lado: i % 2 ? 1 : -1, l: 1.1 + rn() * 0.8, f: rn() * TAU, ang: 0.25 + rn() * 0.5 }));
    const pili = Array.from({ length: 40 }, () => ({ u: rn() * 2 - 1, lado: rn() < 0.5 ? -1 : 1, l: 0.05 + rn() * 0.06, ang: (rn() - 0.5) * 0.9 }));
    const nuc = []; let px = -0.3, py = 0;
    for (let i = 0; i < 110; i++) { px = Math.max(-0.55, Math.min(0.55, px + (rn() - 0.5) * 0.14)); py = Math.max(-0.12, Math.min(0.12, py + (rn() - 0.5) * 0.07)); nuc.push([px, py]); }
    const ribo = Array.from({ length: 70 }, () => [(rn() * 2 - 1) * 0.8, (rn() * 2 - 1) * 0.17]);
    return { flag, pili, nuc, ribo };
  });
  function capsula(x, cx, cy, h, w) {
    x.beginPath();
    x.moveTo(cx - h + w, cy - w); x.lineTo(cx + h - w, cy - w);
    x.arc(cx + h - w, cy, w, -Math.PI / 2, Math.PI / 2); x.lineTo(cx - h + w, cy + w);
    x.arc(cx - h + w, cy, w, Math.PI / 2, Math.PI * 1.5); x.closePath();
  }
  function bacteria(x, c) {
    const { cx, r, t, a } = c;
    const cy = c.cy + Math.sin(t * 0.8) * r * 0.03;
    const B = BACT(), w = r * 0.26;
    brillo(x, cx, cy, r * 1.3, '#7cefa6', 0.12 * a);
    x.lineCap = 'round';
    x.strokeStyle = rgba('#c9ffd6', 0.5 * a); x.lineWidth = Math.max(0.8, r * 0.009);
    for (const f of B.flag) {
      const bx = cx + f.x * r, by = cy + f.lado * w * 0.9;
      const dx = Math.cos(f.lado * f.ang * 0.6), dy = Math.sin(f.lado * f.ang * 0.6) + f.lado * 0.25;
      const n = Math.hypot(dx, dy), ux = dx / n, uy = dy / n;
      x.beginPath();
      for (let i = 0; i <= 50; i++) {
        const s = (i / 50) * f.l * r, amp = r * 0.07 * Math.min(1, s / (r * 0.3));
        const o = Math.sin(s / (r * 0.32) * TAU - t * 5 + f.f) * amp;
        const px = bx + ux * s - uy * o, py = by + uy * s + ux * o;
        if (i) x.lineTo(px, py); else x.moveTo(px, py);
      }
      x.stroke();
    }
    x.strokeStyle = rgba('#d9ffe1', 0.45 * a); x.lineWidth = Math.max(0.6, r * 0.006);
    x.beginPath();
    for (const p of B.pili) {
      const px = cx + p.u * (r - w), py = cy + p.lado * w;
      x.moveTo(px, py); x.lineTo(px + Math.sin(p.ang) * p.l * r, py + p.lado * Math.cos(p.ang) * p.l * r);
    }
    x.stroke();
    const g = x.createLinearGradient(0, cy - w, 0, cy + w);
    g.addColorStop(0, rgba('#c2f7cc', 0.96 * a)); g.addColorStop(0.35, rgba('#62c780', 0.94 * a)); g.addColorStop(1, rgba('#1d5634', 0.96 * a));
    x.fillStyle = g; capsula(x, cx, cy, r, w); x.fill();
    x.strokeStyle = rgba('#e0ffe6', 0.7 * a); x.lineWidth = Math.max(0.8, r * 0.018); x.stroke();
    x.strokeStyle = rgba('#e0ffe6', 0.28 * a); x.lineWidth = Math.max(0.6, r * 0.008); capsula(x, cx, cy, r - r * 0.04, w - r * 0.04); x.stroke();
    x.strokeStyle = rgba('#fff2a8', 0.6 * a); x.lineWidth = Math.max(0.6, r * 0.01);
    camino(x, B.nuc, cx, cy, r, false); x.stroke();
    x.fillStyle = rgba('#0e3a22', 0.55 * a);
    const rb = Math.max(0.7, r * 0.012);
    for (const [px, py] of B.ribo) { circulo(x, cx + px * r, cy + py * r, rb); x.fill(); }
    x.lineCap = 'butt';
  }

  // Glóbulo rojo: el disco bicóncavo, con vecinos que pasan
  function globulo(x, c) {
    const { cx, cy, r, t, a } = c;
    const VEC = [[-1.62, -0.8, 0.38, 0.55, 0.82], [1.5, 0.98, 0.42, -0.5, 0.88], [1.3, -1.15, 0.92, 0.2, 0.7], [-1.4, 1.1, 0.7, -0.9, 0.75]];
    VEC.forEach(([dx, dy, tilt, rot, s], k) => {
      const px = cx + (dx + 0.07 * Math.sin(t * 0.25 + k)) * r, py = cy + (dy + 0.05 * Math.cos(t * 0.2 + k * 2)) * r;
      x.save(); x.translate(px, py); x.rotate(rot + 0.06 * Math.sin(t * 0.3 + k)); x.scale(1, tilt);
      const g = x.createRadialGradient(0, 0, 0, 0, 0, r * s);
      g.addColorStop(0, rgba('#5e0d16', 0.5 * a)); g.addColorStop(0.55, rgba('#8f1a26', 0.5 * a)); g.addColorStop(0.85, rgba('#c23542', 0.58 * a)); g.addColorStop(1, rgba('#6a0f19', 0.42 * a));
      x.fillStyle = g; circulo(x, 0, 0, r * s); x.fill();
      x.restore();
    });
    brillo(x, cx, cy, r * 1.45, '#ff4d5e', 0.16 * a);
    const s = 1 + 0.01 * Math.sin(t * 1.2), R = r * s;
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, R);
    g.addColorStop(0, rgba('#7c111d', a)); g.addColorStop(0.36, rgba('#9a1a28', a)); g.addColorStop(0.66, rgba('#e2525d', a)); g.addColorStop(0.86, rgba('#c62f3d', a)); g.addColorStop(1, rgba('#7a1320', a));
    x.fillStyle = g; circulo(x, cx, cy, R); x.fill();
    const h = x.createRadialGradient(cx - R * 0.42, cy - R * 0.48, 0, cx - R * 0.42, cy - R * 0.48, R * 0.62);
    h.addColorStop(0, rgba('#ffd6da', 0.3 * a)); h.addColorStop(1, rgba('#ffd6da', 0));
    x.fillStyle = h; circulo(x, cx, cy, R); x.fill();
    const s2 = x.createRadialGradient(cx + R * 0.08, cy + R * 0.1, 0, cx, cy, R * 0.45);
    s2.addColorStop(0, rgba('#3a0509', 0.38 * a)); s2.addColorStop(1, rgba('#3a0509', 0));
    x.fillStyle = s2; circulo(x, cx, cy, R * 0.5); x.fill();
  }

  /* =================== ESCALA HUMANA =================== */

  // Un pelo visto al microscopio: un cilindro cubierto de escamas
  const PELO = cache(() => {
    const rn = azar(97);
    return Array.from({ length: 16 }, (_, i) => ({ y: -3 + i * 0.4 + (rn() - 0.5) * 0.08, j: Array.from({ length: 9 }, () => (rn() - 0.5) * 0.05), b: 0.1 + rn() * 0.06 }));
  });
  function pelo(x, c) {
    const { cx, cy, r, a } = c;
    const L = 2.7;
    brillo(x, cx, cy, r * 1.5, '#ffb44d', 0.1 * a);
    x.save(); x.translate(cx, cy); x.rotate(0.14);
    const hg = x.createLinearGradient(-r, 0, r, 0);
    hg.addColorStop(0, '#2c190d'); hg.addColorStop(0.22, '#6e4425'); hg.addColorStop(0.48, '#b07a48'); hg.addColorStop(0.6, '#cf9c66'); hg.addColorStop(0.82, '#6e4425'); hg.addColorStop(1, '#24140a');
    x.fillStyle = hg;
    const N = 36, dy = (2 * L * r) / N;
    for (let i = 0; i < N; i++) {
      const y0 = -L * r + i * dy;
      x.globalAlpha = a * (1 - ss(1.2, L, Math.abs((y0 + dy / 2) / r))) * franja(c, cy + y0 + dy / 2);
      x.fillRect(-r, y0, 2 * r, dy + 0.7);
    }
    x.lineWidth = Math.max(0.7, r * 0.012);
    const borde = (e, off) => {
      x.beginPath();
      for (let i = 0; i <= 8; i++) { const u = -1 + i / 4, py = (e.y + e.b * (1 - u * u) + e.j[i]) * r + off; if (i) x.lineTo(u * r, py); else x.moveTo(u * r, py); }
    };
    for (const e of PELO()) {
      if (Math.abs(e.y) > L) continue;
      x.globalAlpha = a * (1 - ss(1.2, L, Math.abs(e.y))) * franja(c, cy + e.y * r);
      borde(e, r * 0.028); x.strokeStyle = 'rgba(30,14,6,0.5)'; x.stroke();
      borde(e, 0); x.strokeStyle = 'rgba(255,228,190,0.5)'; x.stroke();
    }
    x.globalAlpha = 1;
    x.restore();
  }

  // Grano de arena: un cristal de cuarzo con facetas
  const ARENA = cache(() => {
    const rn = azar(113);
    const grano = (n, rmin) => Array.from({ length: n }, (_, i) => { const ang = (i / n) * TAU + (rn() - 0.5) * 0.35; const d = rmin + rn() * (1 - rmin); return [Math.cos(ang) * d, Math.sin(ang) * d]; });
    const chicos = Array.from({ length: 11 }, () => { const ang = rn() * TAU, d = 1.5 + rn() * 1.1; return { x: Math.cos(ang) * d, y: Math.sin(ang) * d * 0.8, s: 0.1 + rn() * 0.22, p: grano(7, 0.68), rot: rn() * TAU, tono: rn() < 0.5 }; });
    return { p: grano(12, 0.76), chicos };
  });
  function cristal(x, cx, cy, s, pts, rot, a, tono) {
    const co = Math.cos(rot), si = Math.sin(rot);
    const P = pts.map(([px, py]) => [cx + (px * co - py * si) * s, cy + (px * si + py * co) * s]);
    const g = x.createLinearGradient(cx - s, cy - s, cx + s, cy + s);
    g.addColorStop(0, rgba('#f8e4bd', 0.96 * a)); g.addColorStop(0.5, rgba(tono ? '#dcae72' : '#cf9a5c', 0.94 * a)); g.addColorStop(1, rgba('#7d5230', 0.96 * a));
    x.fillStyle = g; camino(x, P, 0, 0, 1); x.fill();
    const ox = cx - s * 0.12, oy = cy - s * 0.16;
    for (let i = 0; i < P.length; i++) {
      const [x1, y1] = P[i], [x2, y2] = P[(i + 1) % P.length];
      const mx = (x1 + x2) / 2 - ox, my = (y1 + y2) / 2 - oy;
      const luz = (-mx - my) / (Math.hypot(mx, my) || 1) * 0.707;
      x.fillStyle = luz > 0 ? rgba('#fff6e2', 0.2 * luz * a) : rgba('#2a1606', -0.32 * luz * a);
      x.beginPath(); x.moveTo(ox, oy); x.lineTo(x1, y1); x.lineTo(x2, y2); x.closePath(); x.fill();
    }
    x.lineJoin = 'round';
    x.strokeStyle = rgba('#fff3dc', 0.22 * a); x.lineWidth = Math.max(0.5, s * 0.012);
    x.beginPath(); P.forEach(([px, py], i) => { if (i % 2 === 0) { x.moveTo(ox, oy); x.lineTo(px, py); } }); x.stroke();
    x.strokeStyle = rgba('#ffe9c4', 0.6 * a); x.lineWidth = Math.max(0.6, s * 0.016);
    camino(x, P, 0, 0, 1); x.stroke();
  }
  function arena(x, c) {
    const { cx, cy, r, t, a } = c;
    const A = ARENA();
    for (const g of A.chicos) cristal(x, cx + g.x * r, cy + g.y * r, g.s * r, g.p, g.rot, a * 0.5 * (1 - ss(1.7, 2.7, Math.hypot(g.x, g.y))), g.tono);
    brillo(x, cx, cy, r * 1.45, '#ffb44d', 0.14 * a);
    cristal(x, cx, cy, r, A.p, t * 0.05, a, false);
    const k = 0.5 + 0.5 * Math.sin(t * 1.3), gx = cx - r * 0.36, gy = cy - r * 0.4, gs = r * (0.07 + 0.06 * k);
    brillo(x, gx, gy, gs * 1.4, '#ffffff', 0.55 * a * k);
    x.strokeStyle = rgba('#ffffff', (0.45 + 0.45 * k) * a); x.lineWidth = Math.max(0.8, r * 0.012);
    x.beginPath(); x.moveTo(gx - gs, gy); x.lineTo(gx + gs, gy); x.moveTo(gx, gy - gs); x.lineTo(gx, gy + gs); x.stroke();
  }

  // Hormiga vista desde arriba, caminando
  function hormiga(x, c) {
    const { cx, cy, r, t, a } = c;
    brillo(x, cx, cy, r * 1.3, '#ffb44d', 0.1 * a);
    x.save(); x.translate(cx, cy); x.scale(r, r);
    const px = (p) => p / r;
    x.lineCap = 'round'; x.lineJoin = 'round';
    const PATAS = [[-0.46, -0.58, 0.3, -0.8, 0.52], [-0.36, -0.36, 0.37, -0.3, 0.64], [-0.26, -0.1, 0.34, 0.2, 0.6]];
    for (let lado = -1; lado <= 1; lado += 2) {
      PATAS.forEach(([ax, kx, ky, fx, fy], i) => {
        const grupo = (i + (lado > 0 ? 1 : 0)) % 2;
        const m = 0.055 * Math.sin(t * 5.5 + grupo * Math.PI);
        x.strokeStyle = rgba('#d38a4a', 0.95 * a); x.lineWidth = Math.max(px(1), 0.032);
        x.beginPath(); x.moveTo(ax, lado * 0.05); x.lineTo(kx + m * 0.5, lado * ky); x.lineTo(fx + m, lado * fy); x.stroke();
      });
      const w = 0.03 * Math.sin(t * 2 + lado);
      x.strokeStyle = rgba('#d38a4a', 0.95 * a); x.lineWidth = Math.max(px(0.8), 0.022);
      x.beginPath(); x.moveTo(-0.84, lado * 0.06); x.lineTo(-0.93, lado * (0.28 + w)); x.lineTo(-1.08, lado * (0.37 + w)); x.stroke();
      x.lineWidth = Math.max(px(0.8), 0.028);
      x.beginPath(); x.moveTo(-0.86, lado * 0.035); x.quadraticCurveTo(-0.98, lado * 0.06, -0.97, lado * 0.0); x.stroke();
    }
    const cuerpo = (ex, ey, rx, ry) => {
      const g = x.createRadialGradient(ex - rx * 0.35, ey - ry * 0.45, 0, ex, ey, Math.max(rx, ry));
      g.addColorStop(0, rgba('#c26a33', a)); g.addColorStop(0.45, rgba('#6b3318', a)); g.addColorStop(1, rgba('#2f150a', a));
      x.fillStyle = g; x.beginPath(); x.ellipse(ex, ey, rx, ry, 0, 0, TAU); x.fill();
      x.strokeStyle = rgba('#ffb44d', 0.55 * a); x.lineWidth = Math.max(px(0.8), 0.012); x.stroke();
    };
    cuerpo(0.44, 0, 0.48, 0.29);
    x.strokeStyle = rgba('#1c0b04', 0.6 * a); x.lineWidth = Math.max(px(0.8), 0.014);
    for (const sx of [0.2, 0.42, 0.64]) { x.beginPath(); x.ellipse(sx, 0, 0.06, 0.25 * (1 - Math.abs(sx - 0.44) * 0.9), 0, -1.2, 1.2); x.stroke(); }
    cuerpo(-0.08, 0, 0.06, 0.05);
    cuerpo(-0.36, 0, 0.22, 0.085);
    cuerpo(-0.73, 0, 0.16, 0.14);
    x.fillStyle = rgba('#120602', 0.9 * a);
    for (const s of [-1, 1]) { x.beginPath(); x.ellipse(-0.77, s * 0.105, 0.035, 0.025, 0, 0, TAU); x.fill(); }
    x.fillStyle = rgba('#ffe2c0', 0.3 * a); x.beginPath(); x.ellipse(0.32, -0.12, 0.16, 0.05, -0.2, 0, TAU); x.fill();
    x.restore();
  }

  // Vos: una figura humana de 1,7 m
  function vos(x, c) {
    const { cx, cy, r, t, a } = c;
    brillo(x, cx, cy - r * 0.1, r * 1.3, '#ffb44d', 0.17 * a);
    x.save(); x.translate(cx, cy + r); x.scale(1, 0.16);
    brillo(x, 0, 0, r * 0.55, '#ffb44d', 0.3 * a);
    x.restore();
    x.save(); x.translate(cx, cy); x.scale(r, r);
    const res = Math.sin(t * 1.1) * 0.006, br = Math.sin(t * 0.8) * 0.012;
    const g = x.createLinearGradient(0, -1, 0, 1);
    g.addColorStop(0, rgba('#ffe7bd', a)); g.addColorStop(0.45, rgba('#ffb44d', a)); g.addColorStop(1, rgba('#e8862a', a));
    x.shadowColor = rgba('#ffb44d', 0.55 * a); x.shadowBlur = Math.min(26, r * 0.14);
    x.fillStyle = g; x.strokeStyle = g; x.lineCap = 'round'; x.lineJoin = 'round';
    x.beginPath(); x.ellipse(0, -0.87 + res, 0.1, 0.12, 0, 0, TAU); x.fill();
    x.beginPath();
    x.moveTo(-0.215, -0.59 + res); x.quadraticCurveTo(-0.215, -0.69 + res, -0.125, -0.69 + res);
    x.lineTo(0.125, -0.69 + res); x.quadraticCurveTo(0.215, -0.69 + res, 0.215, -0.59 + res);
    x.lineTo(0.17, -0.03); x.lineTo(-0.17, -0.03); x.closePath(); x.fill();
    x.lineWidth = 0.085;
    for (const s of [-1, 1]) {
      x.beginPath(); x.moveTo(s * 0.268, -0.6 + res); x.lineTo(s * (0.31 + br * 0.3), -0.27); x.lineTo(s * (0.315 + br), 0.05); x.stroke();
    }
    x.lineWidth = 0.112;
    for (const s of [-1, 1]) { x.beginPath(); x.moveTo(s * 0.088, 0.06); x.lineTo(s * 0.096, 0.5); x.lineTo(s * 0.1, 0.93); x.stroke(); }
    x.restore();
  }

  // Ballena azul de perfil
  const BALLENA = cache(() => { const rn = azar(131); return Array.from({ length: 12 }, () => ({ x: -0.9 + rn() * 0.4, f: rn(), v: 0.15 + rn() * 0.2, s: 0.01 + rn() * 0.025 })); });
  function ballena(x, c) {
    const { cx, cy, r, t, a } = c;
    brillo(x, cx, cy, r * 1.2, '#5cb8ff', 0.12 * a);
    for (const b of BALLENA()) {
      const k = (t * b.v + b.f) % 1;
      const bx = cx + (b.x + Math.sin(k * 9 + b.f * 7) * 0.02) * r, by = cy + (-0.12 - k * 0.9) * r;
      x.strokeStyle = rgba('#cfeaff', 0.45 * a * Math.sin(Math.PI * k)); x.lineWidth = 1;
      circulo(x, bx, by, Math.max(1, b.s * r)); x.stroke();
    }
    x.save(); x.translate(cx, cy + Math.sin(t * 0.7) * r * 0.02); x.scale(r, r);
    const c1 = 0.05 * Math.sin(t * 1.2);
    const cuerpo = () => {
      x.beginPath();
      x.moveTo(-1, 0.03);
      x.quadraticCurveTo(-0.99, -0.1, -0.8, -0.13);
      x.bezierCurveTo(-0.5, -0.19, -0.1, -0.18, 0.3, -0.1);
      x.lineTo(0.43, -0.085); x.quadraticCurveTo(0.49, -0.13, 0.53, -0.14); x.quadraticCurveTo(0.52, -0.1, 0.54, -0.07);
      x.bezierCurveTo(0.66, -0.05, 0.76, -0.035, 0.85, -0.022 + c1 * 0.3);
      x.quadraticCurveTo(0.92, -0.1 + c1, 1.0, -0.2 + c1 * 1.4);
      x.quadraticCurveTo(0.96, -0.06 + c1, 0.92, 0.0 + c1);
      x.quadraticCurveTo(0.96, 0.06 + c1, 1.0, 0.18 + c1 * 1.4);
      x.quadraticCurveTo(0.92, 0.1 + c1, 0.85, 0.025 + c1 * 0.3);
      x.bezierCurveTo(0.6, 0.065, 0.2, 0.16, -0.3, 0.165);
      x.bezierCurveTo(-0.62, 0.17, -0.9, 0.13, -1, 0.03);
      x.closePath();
    };
    const g = x.createLinearGradient(0, -0.2, 0, 0.18);
    g.addColorStop(0, rgba('#a9cdee', a)); g.addColorStop(0.45, rgba('#5c87b3', a)); g.addColorStop(1, rgba('#2a4566', a));
    cuerpo(); x.fillStyle = g; x.fill();
    x.lineWidth = Math.max(1 / r, 0.008); x.strokeStyle = rgba('#d8ecff', 0.55 * a); x.stroke();
    x.save(); cuerpo(); x.clip();
    x.strokeStyle = rgba('#e4f2ff', 0.28 * a); x.lineWidth = Math.max(0.7 / r, 0.005);
    for (let i = 0; i < 7; i++) { const y = 0.06 + i * 0.016; x.beginPath(); x.moveTo(-0.9 + i * 0.01, y); x.quadraticCurveTo(-0.6, y + 0.02, -0.3, y + 0.02); x.stroke(); }
    x.fillStyle = rgba('#e4f2ff', 0.13 * a);
    for (let i = 0; i < 14; i++) { x.beginPath(); x.ellipse(-0.6 + i * 0.09, -0.08 + ((i * 37) % 7) * 0.012, 0.018, 0.008, 0, 0, TAU); x.fill(); }
    x.restore();
    x.strokeStyle = rgba('#14263d', 0.7 * a); x.lineWidth = Math.max(0.8 / r, 0.007);
    x.beginPath(); x.moveTo(-0.99, 0.035); x.quadraticCurveTo(-0.85, 0.05, -0.7, 0.02); x.stroke();
    x.fillStyle = rgba('#0c1a2b', 0.9 * a); x.beginPath(); x.ellipse(-0.68, -0.005, 0.012, 0.009, 0, 0, TAU); x.fill();
    const fin = 0.03 * Math.sin(t * 1.2 + 1);
    x.beginPath(); x.moveTo(-0.5, 0.1); x.quadraticCurveTo(-0.38, 0.22 + fin, -0.27, 0.3 + fin); x.quadraticCurveTo(-0.33, 0.18, -0.38, 0.12); x.closePath();
    x.fillStyle = rgba('#3d6189', a); x.fill(); x.strokeStyle = rgba('#d8ecff', 0.45 * a); x.lineWidth = Math.max(1 / r, 0.007); x.stroke();
    x.restore();
  }

  // Cancha de fútbol de 105 × 68 m, vista desde arriba, con un partido
  const EQUIPO = [[-0.95, 0], [-0.62, -0.62], [-0.66, -0.2], [-0.66, 0.2], [-0.62, 0.62], [-0.3, -0.7], [-0.34, -0.24], [-0.34, 0.24], [-0.3, 0.7], [-0.08, -0.22], [-0.1, 0.24]];
  function cancha(x, c) {
    const { cx, cy, r, t, a } = c;
    const L = r, A = r * (68 / 105), m = r / 52.5;
    brillo(x, cx, cy, r * 1.35, '#7cefa6', 0.1 * a);
    x.fillStyle = rgba('#1f5f35', a); x.fillRect(cx - L - 4 * m, cy - A - 4 * m, 2 * L + 8 * m, 2 * A + 8 * m);
    const N = 14, w = (2 * L) / N;
    for (let i = 0; i < N; i++) { x.fillStyle = rgba(i % 2 ? '#2c8549' : '#33945a', a); x.fillRect(cx - L + i * w, cy - A, w + 0.5, 2 * A); }
    x.strokeStyle = rgba('#ffffff', 0.85 * a); x.lineWidth = Math.max(1, r * 0.009);
    x.strokeRect(cx - L, cy - A, 2 * L, 2 * A);
    x.beginPath(); x.moveTo(cx, cy - A); x.lineTo(cx, cy + A); x.stroke();
    circulo(x, cx, cy, 9.15 * m); x.stroke();
    x.fillStyle = rgba('#ffffff', 0.9 * a); circulo(x, cx, cy, Math.max(1, 0.4 * m)); x.fill();
    for (const s of [-1, 1]) {
      const gx = cx + s * L;
      x.strokeRect(gx - (s > 0 ? 16.5 * m : 0), cy - 20.16 * m, 16.5 * m, 40.32 * m);
      x.strokeRect(gx - (s > 0 ? 5.5 * m : 0), cy - 9.16 * m, 5.5 * m, 18.32 * m);
      const px = gx - s * 11 * m;
      circulo(x, px, cy, Math.max(0.8, 0.3 * m)); x.fill();
      const ang = Math.acos(5.5 / 9.15);
      x.beginPath(); if (s < 0) x.arc(px, cy, 9.15 * m, -ang, ang); else x.arc(px, cy, 9.15 * m, Math.PI - ang, Math.PI + ang); x.stroke();
      x.strokeRect(gx + (s > 0 ? 0 : -2 * m), cy - 3.66 * m, 2 * m, 7.32 * m);
    }
    const bx = cx + Math.sin(t * 0.31) * L * 0.55 + Math.sin(t * 0.83) * L * 0.12, by = cy + Math.sin(t * 0.47 + 1) * A * 0.6;
    const rp = Math.max(1.6, r * 0.016);
    for (const [eq, col] of [[1, '#9fd0f5'], [-1, '#ffb44d']]) {
      x.fillStyle = rgba(col, a);
      EQUIPO.forEach(([ex, ey], i) => {
        const tx = eq * ex * L + (bx - cx) * 0.25 + Math.sin(t * 0.6 + i * 1.7) * 3 * m;
        const ty = ey * A + (by - cy) * 0.2 + Math.cos(t * 0.5 + i * 2.3) * 3 * m;
        circulo(x, cx + tx, cy + ty, rp); x.fill();
      });
    }
    brillo(x, bx, by, rp * 3, '#ffffff', 0.5 * a);
    x.fillStyle = rgba('#ffffff', a); circulo(x, bx, by, rp * 0.75); x.fill();
  }

  /* =================== ESCALA PLANETARIA =================== */

  // Monte Everest: 8.849 m sobre el nivel del mar
  const CORDILLERA = [[-2.6, 1], [-2.3, 0.4], [-2.0, 0.15], [-1.75, 0.3], [-1.45, -0.02], [-1.2, 0.18], [-0.95, 0.02], [-0.72, -0.28], [-0.52, -0.44], [-0.36, -0.52], [-0.2, -0.74], [-0.07, -0.9], [0, -1], [0.1, -0.9], [0.2, -0.8], [0.32, -0.86], [0.46, -0.93], [0.6, -0.72], [0.8, -0.52], [1.02, -0.3], [1.25, -0.08], [1.5, 0.12], [1.8, -0.02], [2.1, 0.3], [2.6, 1]];
  const FONDO = [[-2.6, 1], [-2.4, 0.2], [-2.05, -0.05], [-1.7, 0.12], [-1.3, -0.22], [-0.9, 0.05], [-0.6, -0.15], [0.7, -0.1], [1.1, -0.38], [1.45, -0.18], [1.85, -0.42], [2.2, -0.1], [2.6, 1]];
  const CRESTA = [[0, -1], [-0.1, -0.78], [-0.2, -0.55], [-0.28, -0.3], [-0.4, -0.05], [-0.48, 0.25], [-0.62, 0.6], [-0.7, 1]];
  const NIEVE = cache(() => { const rn = azar(151); return Array.from({ length: 30 }, (_, i) => [-2.6 + i * 0.18, -0.36 + (rn() - 0.5) * 0.16 + (i % 3 === 0 ? 0.08 : 0)]); });
  function everest(x, c) {
    const { cx, cy, r, t, a } = c;
    const montania = () => { camino(x, CORDILLERA, cx, cy, r, false); x.lineTo(cx + 2.6 * r, cy + r); x.closePath(); };
    camino(x, FONDO, cx, cy, r);
    const gf = x.createLinearGradient(0, cy - 0.5 * r, 0, cy + r);
    gf.addColorStop(0, rgba('#5d6a92', 0.6 * a)); gf.addColorStop(1, rgba('#1c2238', 0.2 * a));
    x.fillStyle = gf; x.fill();
    const g = x.createLinearGradient(0, cy - r, 0, cy + r);
    g.addColorStop(0, rgba('#8f9bc2', a)); g.addColorStop(0.45, rgba('#4f5a80', a)); g.addColorStop(1, rgba('#1d2236', 0.55 * a));
    montania(); x.fillStyle = g; x.fill();
    x.save(); montania(); x.clip();
    camino(x, CRESTA, cx, cy, r, false); x.lineTo(cx - 2.6 * r, cy + r); x.lineTo(cx - 2.6 * r, cy - 1.2 * r); x.closePath();
    x.fillStyle = rgba('#d9e3ff', 0.13 * a); x.fill();
    const N = NIEVE();
    x.beginPath(); x.moveTo(cx - 2.6 * r, cy - 1.2 * r); x.lineTo(cx + 2.6 * r, cy - 1.2 * r);
    for (let i = N.length - 1; i >= 0; i--) x.lineTo(cx + N[i][0] * r, cy + N[i][1] * r);
    x.closePath();
    const gn = x.createLinearGradient(0, cy - r, 0, cy - 0.3 * r);
    gn.addColorStop(0, rgba('#ffffff', 0.95 * a)); gn.addColorStop(1, rgba('#dfe8ff', 0.55 * a));
    x.fillStyle = gn; x.fill();
    camino(x, CRESTA, cx, cy, r, false); x.lineTo(cx + 2.6 * r, cy + r); x.lineTo(cx + 2.6 * r, cy - 1.2 * r); x.closePath();
    x.fillStyle = rgba('#141a2e', 0.28 * a); x.fill();
    x.restore();
    montania(); x.strokeStyle = rgba('#e8eeff', 0.5 * a); x.lineWidth = Math.max(0.8, r * 0.008); x.stroke();
    for (let i = 0; i < 4; i++) {
      const px = cx + ((((t * 0.025 + i * 0.27) % 1) * 5.2) - 2.6) * r, py = cy + (0.3 + (i % 2) * 0.18) * r;
      x.save(); x.translate(px, py); x.scale(1, 0.22); brillo(x, 0, 0, r * (0.45 + (i % 3) * 0.12), '#ffffff', 0.14 * a); x.restore();
    }
    const k = 0.5 + 0.5 * Math.sin(t * 2);
    brillo(x, cx, cy - r, Math.max(5, r * 0.07), '#ffffff', (0.4 + 0.4 * k) * a);
    x.setLineDash([3, 5]); x.strokeStyle = rgba('#8fd3ff', 0.45 * a); x.lineWidth = 1;
    x.beginPath(); x.moveTo(cx - 2.6 * r, cy + r); x.lineTo(cx + 2.6 * r, cy + r); x.stroke(); x.setLineDash([]);
    etiqueta(x, 'nivel del mar', cx - r * 0.98, cy + r + 10, a, '#8fd3ff', 'left');
  }

  // La Estación Espacial Internacional a 400 km de la superficie
  function estacion(x, px, py, S, a, t) {
    x.save(); x.translate(px, py); x.rotate(-0.12 + Math.sin(t * 0.4) * 0.03); x.scale(S, S);
    brillo(x, 0, 0, 1.6, '#ffffff', 0.12 * a);
    x.fillStyle = rgba('#dfe6f2', a); x.fillRect(-1, -0.035, 2, 0.07);
    for (const sx of [-0.88, -0.6, 0.6, 0.88]) {
      for (const sy of [-1, 1]) {
        const y0 = sy < 0 ? -0.82 : 0.1;
        const g = x.createLinearGradient(sx - 0.09, 0, sx + 0.09, 0);
        g.addColorStop(0, rgba('#9a6a1f', a)); g.addColorStop(0.5, rgba('#e2b14e', a)); g.addColorStop(1, rgba('#8a5a17', a));
        x.fillStyle = g; x.fillRect(sx - 0.085, y0, 0.17, 0.72);
        x.strokeStyle = rgba('#4a300c', 0.6 * a); x.lineWidth = 0.012;
        x.beginPath(); for (let k = 1; k < 6; k++) { x.moveTo(sx - 0.085, y0 + k * 0.12); x.lineTo(sx + 0.085, y0 + k * 0.12); } x.stroke();
      }
    }
    x.fillStyle = rgba('#f4f7fb', a);
    for (const sx of [-0.28, 0.28]) x.fillRect(sx - 0.05, 0.06, 0.1, 0.34);
    x.fillStyle = rgba('#eef2f8', a); x.fillRect(-0.065, -0.42, 0.13, 0.9);
    x.fillStyle = rgba('#c9d2e0', a); x.fillRect(-0.18, -0.2, 0.36, 0.1); x.fillRect(-0.14, 0.18, 0.28, 0.08);
    x.restore();
  }
  function iss(x, c) {
    const { cx, cy, r, t, a } = c;
    const Re = r * 31.1, ey = cy + r + Re;
    const atm = x.createRadialGradient(cx, ey, Re, cx, ey, Re + r * 0.62);
    atm.addColorStop(0, rgba('#8ad6ff', 0.6 * a)); atm.addColorStop(0.16, rgba('#4f9dff', 0.32 * a)); atm.addColorStop(1, rgba('#4f9dff', 0));
    x.fillStyle = atm; x.beginPath(); x.arc(cx, ey, Re + r * 0.62, 0, TAU); x.arc(cx, ey, Re, TAU, 0, true); x.fill();
    const fondoT = Math.max(cy + r + 24, c.bot == null ? cy + r * 1.6 : c.bot + 10);
    const tg = x.createLinearGradient(0, cy + r, 0, fondoT);
    tg.addColorStop(0, rgba('#4aa0e6', a)); tg.addColorStop(0.3, rgba('#1d5596', 0.9 * a)); tg.addColorStop(1, rgba('#0b1d3a', 0));
    x.fillStyle = tg; circulo(x, cx, ey, Re); x.fill();
    for (let i = 0; i < 7; i++) {
      const px = cx + ((((i * 0.19 + t * 0.012) % 1) * 6) - 3) * r, py = cy + r * (1.08 + (i % 3) * 0.1);
      x.save(); x.translate(px, py); x.scale(1, 0.18); brillo(x, 0, 0, r * (0.35 + (i % 2) * 0.2), '#ffffff', 0.32 * a); x.restore();
    }
    x.strokeStyle = rgba('#8dffb0', 0.38 * a); x.lineWidth = Math.max(0.7, r * 0.012);
    circulo(x, cx, ey, Re + r * 0.46); x.stroke();
    x.setLineDash([3, 6]); x.strokeStyle = rgba('#cfe0ff', 0.32 * a); x.lineWidth = 1;
    circulo(x, cx, ey, Re + 2 * r); x.stroke();
    x.beginPath(); x.moveTo(cx, cy - r * 0.82); x.lineTo(cx, cy + r); x.stroke();
    x.setLineDash([]);
    estacion(x, cx, cy - r, r * 0.26, a, t);
    etiqueta(x, 'Estación Espacial', cx, cy - r - r * 0.36, a);
  }

  // Mapa de la Tierra en proyección ortográfica, centrado en la Argentina.
  // Así el globo y el mapa de la Argentina coinciden al hacer zoom.
  const LON0 = -63.6 * RAD, LAT0 = -38.4 * RAD, sF0 = Math.sin(LAT0), cF0 = Math.cos(LAT0);
  function orto(lon, lat) {
    const l = lon * RAD - LON0, f = lat * RAD, cf = Math.cos(f), sf = Math.sin(f), cl = Math.cos(l);
    let px = cf * Math.sin(l), py = -(cF0 * sf - sF0 * cf * cl);
    const cosc = sF0 * sf + cF0 * cf * cl;
    if (cosc < 0) { const n = Math.hypot(px, py) || 1; px /= n; py /= n; }
    return [px, py, cosc];
  }
  const COSTA_AR = [[-58.4, -34.6], [-57.3, -35.5], [-56.7, -36.3], [-57.5, -38.0], [-58.7, -38.6], [-61.0, -39.0], [-62.2, -38.9], [-62.3, -40.6], [-63.8, -41.2], [-65.1, -40.8], [-65.0, -42.0], [-63.6, -42.7], [-64.4, -43.0], [-65.1, -43.6], [-65.6, -45.0], [-67.5, -46.0], [-66.0, -47.0], [-65.9, -47.8], [-67.6, -49.2], [-68.4, -50.2], [-69.2, -51.6], [-68.4, -52.4]];
  const TIERRA_DATOS = cache(() => {
    const SA = [[-77.3, 8.6], [-76.0, 9.4], [-75.5, 10.6], [-74.2, 11.3], [-72.3, 11.9], [-71.7, 12.4], [-70.0, 11.6], [-68.4, 10.6], [-66.2, 10.6], [-64.3, 10.6], [-62.0, 10.7], [-61.0, 9.9], [-60.0, 8.5], [-58.3, 6.9], [-56.5, 5.9], [-54.0, 5.7], [-52.0, 4.9], [-51.2, 4.2], [-50.0, 1.8], [-50.0, -0.3], [-48.5, -1.2], [-44.5, -2.5], [-41.5, -2.9], [-38.5, -3.7], [-35.3, -5.3], [-34.9, -7.5], [-35.2, -9.0], [-37.0, -11.0], [-38.5, -13.0], [-39.0, -16.0], [-39.7, -19.0], [-40.9, -21.9], [-42.0, -22.9], [-44.5, -23.3], [-46.5, -24.0], [-48.5, -26.0], [-48.6, -28.3], [-50.0, -30.5], [-52.1, -32.2], [-53.4, -33.7], [-54.9, -34.9], [-56.3, -34.9], [-57.8, -34.4], [-58.4, -33.9]]
      .concat(COSTA_AR, [[-69.6, -52.5], [-70.9, -53.2], [-71.3, -53.9], [-72.5, -53.4], [-74.5, -52.5], [-75.3, -50.0], [-75.6, -47.5], [-74.0, -45.5], [-73.8, -43.5], [-73.6, -41.5], [-73.5, -39.5], [-73.4, -37.2], [-72.0, -34.0], [-71.6, -32.5], [-71.5, -30.0], [-71.0, -27.0], [-70.5, -24.0], [-70.2, -20.5], [-70.3, -18.4], [-71.4, -17.5], [-74.0, -15.6], [-76.2, -13.8], [-77.2, -12.0], [-79.0, -8.5], [-80.9, -6.0], [-81.3, -4.5], [-80.4, -2.5], [-80.9, -1.0], [-80.0, 1.0], [-78.9, 1.8], [-77.7, 3.5], [-77.4, 6.5], [-77.9, 7.2]]);
    const AR = [[-65.6, -22.1], [-64.6, -22.2], [-64.3, -22.8], [-63.9, -22.0], [-62.8, -22.0], [-62.3, -22.4], [-61.0, -23.4], [-59.9, -24.1], [-58.6, -24.9], [-57.6, -25.4], [-58.2, -26.7], [-58.6, -27.3], [-56.9, -27.5], [-55.8, -27.4], [-54.6, -25.6], [-53.8, -25.9], [-53.65, -26.25], [-53.9, -27.1], [-55.0, -27.8], [-56.0, -28.5], [-57.0, -29.6], [-57.6, -30.2], [-57.9, -31.5], [-58.2, -32.6], [-58.4, -33.9]]
      .concat(COSTA_AR, [[-70.0, -52.1], [-71.9, -52.0], [-72.3, -51.0], [-73.3, -49.5], [-72.5, -48.0], [-71.9, -46.9], [-71.7, -45.0], [-71.4, -43.9], [-71.8, -42.0], [-71.7, -41.0], [-71.6, -39.5], [-70.9, -38.0], [-71.1, -37.0], [-70.4, -36.0], [-70.0, -34.5], [-70.1, -33.0], [-70.5, -31.0], [-69.7, -29.0], [-68.9, -27.5], [-68.4, -26.0], [-68.4, -24.5], [-67.3, -23.0], [-67.0, -22.8], [-66.8, -22.4], [-66.2, -21.8]]);
    const TDF = [[-68.6, -52.65], [-67.6, -53.4], [-67.7, -53.9], [-66.2, -54.5], [-65.1, -54.7], [-66.5, -55.0], [-68.3, -54.9], [-69.5, -55.1], [-71.0, -55.0], [-72.0, -54.4], [-70.6, -53.6], [-70.4, -52.9], [-69.4, -52.5]];
    const TDF_AR = [[-68.6, -52.65], [-67.6, -53.4], [-67.7, -53.9], [-66.2, -54.5], [-65.1, -54.7], [-66.5, -55.0], [-68.3, -54.9], [-68.6, -54.9]];
    const MALV = [[[-61.3, -51.3], [-60.2, -51.4], [-59.7, -51.7], [-60.4, -52.2], [-61.2, -51.9]], [[-59.2, -51.45], [-58.4, -51.3], [-57.7, -51.6], [-58.3, -51.95], [-58.6, -52.3], [-59.6, -52.0]]];
    const NA = [[-77.4, 8.6], [-79.5, 9.6], [-81.4, 8.9], [-83.0, 10.0], [-83.7, 11.5], [-83.4, 14.9], [-85.0, 16.0], [-88.3, 15.8], [-88.2, 17.5], [-87.6, 18.6], [-87.1, 21.5], [-90.4, 21.0], [-90.6, 19.5], [-91.5, 18.5], [-94.5, 18.2], [-96.1, 19.1], [-97.4, 21.5], [-97.6, 24.5], [-97.3, 27.6], [-94.5, 29.5], [-91.5, 29.5], [-89.4, 29.0], [-87.5, 30.4], [-84.3, 30.0], [-82.8, 28.5], [-81.8, 26.5], [-80.4, 25.2], [-80.2, 27.0], [-81.0, 31.7], [-78.5, 33.8], [-75.5, 35.2], [-76.0, 36.9], [-75.5, 38.5], [-74.0, 40.5], [-70.0, 41.6], [-70.2, 43.6], [-65.7, 44.0], [-61.0, 45.5], [-64.2, 48.8], [-60.0, 50.2], [-55.7, 52.4], [-61.0, 56.0], [-64.5, 60.3], [-70.0, 60.0], [-77.5, 62.5], [-78.5, 58.5], [-79.0, 55.0], [-82.0, 52.5], [-85.0, 55.3], [-92.5, 57.0], [-94.5, 59.0], [-94.0, 61.0], [-91.0, 63.0], [-86.0, 66.0], [-95.0, 68.5], [-110.0, 68.5], [-128.0, 70.2], [-141.0, 69.6], [-156.8, 71.3], [-162.0, 67.0], [-168.0, 65.6], [-165.0, 61.5], [-162.0, 58.6], [-157.0, 58.6], [-163.0, 55.0], [-156.0, 57.0], [-152.0, 59.5], [-146.0, 60.8], [-140.0, 59.8], [-135.5, 57.8], [-130.5, 54.3], [-127.9, 50.9], [-124.7, 48.4], [-124.1, 46.2], [-124.2, 40.4], [-122.5, 37.8], [-120.6, 34.6], [-117.1, 32.5], [-115.8, 30.4], [-114.2, 27.9], [-112.1, 24.8], [-109.4, 23.2], [-110.3, 24.2], [-112.2, 27.5], [-114.7, 31.6], [-112.5, 29.0], [-110.5, 27.5], [-108.5, 25.5], [-105.6, 22.5], [-105.5, 20.4], [-102.0, 17.9], [-98.0, 16.1], [-94.5, 16.1], [-91.4, 13.9], [-87.6, 13.2], [-85.7, 9.9], [-82.9, 8.1], [-80.5, 7.3], [-77.9, 7.2]];
    const AF = [[-5.9, 35.8], [-9.8, 31.0], [-13.2, 27.7], [-16.1, 23.7], [-17.0, 21.0], [-16.5, 16.0], [-17.4, 14.7], [-16.7, 12.4], [-15.0, 11.0], [-13.3, 9.4], [-11.4, 6.9], [-7.5, 4.4], [-4.0, 5.2], [0.0, 5.6], [2.5, 6.3], [6.0, 4.3], [8.7, 4.5], [9.6, 2.4], [9.3, -0.6], [11.8, -4.6], [12.3, -6.1], [13.4, -9.0], [13.8, -11.8], [11.9, -16.6], [14.5, -22.9], [15.3, -27.0], [16.5, -28.6], [18.4, -33.9], [20.0, -34.8], [25.6, -34.0], [31.0, -29.8], [32.9, -26.0], [35.5, -24.0], [35.0, -20.0], [39.0, -16.5], [40.5, -10.5], [39.3, -6.0], [41.3, -1.9], [45.0, 1.7], [51.2, 11.8], [43.3, 11.7], [39.0, 16.0], [37.0, 21.0], [34.5, 27.5], [32.5, 30.0], [29.9, 31.2], [25.0, 31.6], [20.0, 32.0], [15.5, 32.3], [11.0, 33.5], [10.2, 37.0], [3.0, 36.8], [-2.0, 35.2]];
    const CUBA = [[-84.9, 21.9], [-82.0, 23.1], [-77.0, 22.3], [-74.1, 20.2], [-77.7, 19.9], [-80.0, 21.8]];
    const LA_ESP = [[-74.5, 18.4], [-72.8, 19.9], [-69.9, 19.6], [-68.3, 18.6], [-71.4, 17.6]];
    const ANT = [[-180, -78], [-160, -77.5], [-150, -76], [-140, -75], [-130, -74], [-120, -73.5], [-110, -74], [-100, -73], [-90, -72.5], [-80, -73], [-75, -71], [-70, -69], [-67, -66.5], [-64, -64.5], [-60, -63.3], [-57, -63.5], [-58, -65.5], [-61, -67.5], [-62, -70], [-60, -73], [-55, -75.5], [-45, -78], [-35, -77.8], [-30, -76], [-25, -74.5], [-15, -72.5], [0, -70.5], [15, -70], [30, -69.5], [45, -67.8], [60, -67.3], [75, -69.5], [90, -66.5], [105, -66], [120, -66.5], [135, -66.3], [150, -68.5], [165, -71], [170, -72], [180, -78], [180, -90], [-180, -90]];
    const P = (pts, n = 1) => suavizar(pts, n).map(([lo, la]) => orto(lo, la));
    const rn = azar(171);
    const nubes = Array.from({ length: 30 }, () => ({ lon: rn() * 360 - 180, lat: (rn() < 0.45 ? -(42 + rn() * 22) : (rn() * 2 - 1) * 60), s: 4 + rn() * 10, v: 0.6 + rn() * 0.9, e: 1.6 + rn() * 1.6 }));
    const grat = [];
    for (let la = -10; la >= -70; la -= 10) { const l = []; for (let lo = -110; lo <= -20; lo += 3) l.push(orto(lo, la)); grat.push(l); }
    for (let lo = -90; lo <= -40; lo += 10) { const l = []; for (let la = -5; la >= -75; la -= 3) l.push(orto(lo, la)); grat.push(l); }
    return {
      tierras: [P(SA), P(NA), P(AF), P(CUBA, 0), P(LA_ESP, 0), P(TDF)], antartida: P(ANT),
      sa: P(SA), tdf: P(TDF), ar: P(AR), tdfAr: P(TDF_AR, 0), malvinas: MALV.map((m) => P(m)), ba: orto(-58.38, -34.6),
      nubes, grat
    };
  });
  function tierra(x, c) {
    const { cx, cy, r, t, a } = c;
    const D = TIERRA_DATOS();
    const halo = x.createRadialGradient(cx, cy, r * 0.96, cx, cy, r * 1.2);
    halo.addColorStop(0, rgba('#8ccfff', 0.55 * a)); halo.addColorStop(0.3, rgba('#4f9dff', 0.2 * a)); halo.addColorStop(1, rgba('#4f9dff', 0));
    x.fillStyle = halo; circulo(x, cx, cy, r * 1.2); x.fill();
    const mar = x.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.05, cx, cy, r);
    mar.addColorStop(0, rgba('#3f95e0', a)); mar.addColorStop(0.55, rgba('#1b5aa6', a)); mar.addColorStop(1, rgba('#0a2a5c', a));
    x.fillStyle = mar; circulo(x, cx, cy, r); x.fill();
    x.save(); circulo(x, cx, cy, r); x.clip();
    const suelo = x.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
    suelo.addColorStop(0, rgba('#8ccf7e', a)); suelo.addColorStop(0.5, rgba('#5e9e58', a)); suelo.addColorStop(1, rgba('#8a7d4c', a));
    x.fillStyle = suelo;
    for (const p of D.tierras) { camino(x, p, cx, cy, r); x.fill(); }
    x.fillStyle = rgba('#a88d5c', 0.35 * a); camino(x, D.ar, cx, cy, r); x.fill();
    x.fillStyle = rgba('#eef5fb', a); camino(x, D.antartida, cx, cy, r); x.fill();
    for (const n of D.nubes) {
      const [px, py, cosc] = orto(((n.lon + t * n.v + 540) % 360) - 180, n.lat);
      if (cosc < 0.05) continue;
      const rad = n.s * RAD * r;
      x.save(); x.translate(cx + px * r, cy + py * r); x.scale(n.e, Math.max(0.3, cosc));
      brillo(x, 0, 0, rad, '#ffffff', 0.5 * a * Math.min(1, cosc * 2));
      x.restore();
    }
    const noche = x.createLinearGradient(cx - r * 0.1, cy - r * 0.3, cx + r, cy + r * 0.3);
    noche.addColorStop(0, 'rgba(2,6,20,0)'); noche.addColorStop(1, `rgba(2,6,20,${(0.62 * a).toFixed(3)})`);
    x.fillStyle = noche; x.fillRect(cx - r, cy - r, 2 * r, 2 * r);
    const borde = x.createRadialGradient(cx, cy, r * 0.7, cx, cy, r);
    borde.addColorStop(0, 'rgba(10,40,90,0)'); borde.addColorStop(1, `rgba(110,180,255,${(0.35 * a).toFixed(3)})`);
    x.fillStyle = borde; x.fillRect(cx - r, cy - r, 2 * r, 2 * r);
    x.restore();
    brillo(x, cx - r * 0.4, cy - r * 0.42, r * 0.35, '#ffffff', 0.12 * a);
  }
  function argentina(x, c) {
    const { cx, cy, r, t, a } = c;
    const D = TIERRA_DATOS(), G = r * 3.449;
    x.strokeStyle = rgba('#7cefa6', 0.1 * a); x.lineWidth = 1;
    for (const l of D.grat) { camino(x, l, cx, cy, G, false); x.stroke(); }
    x.lineJoin = 'round';
    for (const p of [D.sa, D.tdf]) {
      camino(x, p, cx, cy, G);
      x.fillStyle = rgba('#7cefa6', 0.08 * a); x.fill();
      x.strokeStyle = rgba('#7cefa6', 0.3 * a); x.lineWidth = 1; x.stroke();
    }
    const g = x.createLinearGradient(0, cy - r, 0, cy + r);
    g.addColorStop(0, rgba('#9fd0f5', 0.9 * a)); g.addColorStop(0.5, rgba('#74acdf', 0.85 * a)); g.addColorStop(1, rgba('#d9ecff', 0.9 * a));
    x.save();
    x.shadowColor = rgba('#74acdf', 0.7 * a); x.shadowBlur = 16;
    for (const p of [D.ar, D.tdfAr, ...D.malvinas]) { camino(x, p, cx, cy, G); x.fillStyle = g; x.fill(); }
    x.restore();
    x.strokeStyle = rgba('#e6f4ff', 0.75 * a); x.lineWidth = Math.max(1, r * 0.008);
    for (const p of [D.ar, D.tdfAr, ...D.malvinas]) { camino(x, p, cx, cy, G); x.stroke(); }
    const [bx, by] = D.ba, px = cx + bx * G, py = cy + by * G;
    const k = (t * 0.5) % 1;
    x.strokeStyle = rgba('#ffffff', 0.6 * (1 - k) * a); x.lineWidth = 1.2; circulo(x, px, py, 3 + k * 14); x.stroke();
    x.fillStyle = rgba('#ffffff', a); circulo(x, px, py, 2.6); x.fill();
    if (r > 60) etiqueta(x, 'Buenos Aires', px + 8, py, a, '#ffffff', 'left');
  }

  // Júpiter: bandas de nubes, la Gran Mancha Roja y vientos que corren
  const BANDAS = [[90, 56, '#8f919b'], [56, 40, '#cbbb9c'], [40, 31, '#a98563'], [31, 22, '#efe2c6'], [22, 15, '#b27b52'], [15, 7, '#dcc39d'], [7, -7, '#f2e7d0'], [-7, -12, '#c99766'], [-12, -20, '#a5643c'], [-20, -26, '#ead8b8'], [-26, -33, '#b88a63'], [-33, -45, '#dcc8a6'], [-45, -60, '#a99683'], [-60, -90, '#8b8b94']];
  function jupiter(x, c) {
    const { cx, cy, r, t, a } = c;
    brillo(x, cx, cy, r * 1.35, '#e8c89a', 0.16 * a);
    x.save(); circulo(x, cx, cy, r); x.clip();
    BANDAS.forEach(([n, s, col], k) => {
      const y1 = cy - Math.sin(n * RAD) * r, y2 = cy - Math.sin(s * RAD) * r;
      x.fillStyle = rgba(col, a);
      x.beginPath(); x.moveTo(cx - r, y1);
      for (let i = 0; i <= 20; i++) { const u = -1 + i / 10; x.lineTo(cx + u * r, y1 + Math.sin(u * 7 + t * 0.25 + k) * r * 0.008); }
      x.lineTo(cx + r, y2 + 1); x.lineTo(cx - r, y2 + 1); x.closePath(); x.fill();
      const m = (y1 + y2) / 2, h = (y2 - y1) * 0.25, vel = (k % 2 ? 0.05 : -0.035);
      x.strokeStyle = rgba(k % 2 ? '#fff5e2' : '#6e3f20', 0.22 * a); x.lineWidth = Math.max(0.6, r * 0.008);
      x.beginPath();
      for (let i = 0; i <= 30; i++) { const u = -1 + i / 15, px = cx + u * r, py = m + Math.sin(u * 9 + t * vel * 20 + k * 3) * h; if (i) x.lineTo(px, py); else x.moveTo(px, py); }
      x.stroke();
    });
    const lon = ((t * 0.05 + 0.4) % (TAU)) - Math.PI;
    const co = Math.cos(lon), sx = cx + Math.sin(lon) * Math.cos(22 * RAD) * r, sy = cy + Math.sin(22 * RAD) * r;
    if (co > 0) {
      x.save(); x.translate(sx, sy); x.scale(Math.max(0.05, co), 1);
      const g = x.createRadialGradient(0, 0, 0, 0, 0, r * 0.14);
      g.addColorStop(0, rgba('#b4442e', a)); g.addColorStop(0.6, rgba('#d0623f', a)); g.addColorStop(1, rgba('#e9b08a', 0.9 * a));
      x.fillStyle = g; x.beginPath(); x.ellipse(0, 0, r * 0.14, r * 0.08, 0, 0, TAU); x.fill();
      x.restore();
    }
    const sombra = x.createRadialGradient(cx - r * 0.2, cy - r * 0.2, r * 0.45, cx, cy, r * 1.02);
    sombra.addColorStop(0, 'rgba(20,10,5,0)'); sombra.addColorStop(1, `rgba(20,10,5,${(0.6 * a).toFixed(3)})`);
    x.fillStyle = sombra; x.fillRect(cx - r, cy - r, 2 * r, 2 * r);
    x.restore();
  }

  // Tierra y Luna con todos los demás planetas en fila, a escala
  const FILA = [[4879, '#b5b0a8'], [12104, '#e8cf9a'], [6779, '#d0643c'], [139820, '#d9b98f'], [116460, '#e6d29a', 1], [50724, '#9fe3e8'], [49244, '#4f7fe8']];
  function luna(x, c) {
    const { cx, cy, r, t, a } = c;
    const k = 2 / 384400;
    const ex = cx - r, mx = cx + r;
    x.setLineDash([2, 5]); x.strokeStyle = rgba('#cfd8ff', 0.3 * a); x.lineWidth = 1;
    x.beginPath(); x.arc(ex, cy, 2 * r, -0.22, 0.22); x.stroke(); x.setLineDash([]);
    let pos = ex + 6371 * k * r;
    for (const [d, col, anillo] of FILA) {
      const rad = (d / 2) * k * r, px = pos + rad;
      if (anillo) {
        x.strokeStyle = rgba('#e0cf9e', 0.75 * a); x.lineWidth = Math.max(0.8, rad * 0.12);
        x.beginPath(); x.ellipse(px, cy, rad * 2.1, rad * 0.42, -0.35, Math.PI, TAU); x.stroke();
        planeta(x, px, cy, rad, col, a, '#fff6df');
        x.beginPath(); x.ellipse(px, cy, rad * 2.1, rad * 0.42, -0.35, 0, Math.PI); x.stroke();
      } else if (d > 100000) {
        planeta(x, px, cy, rad, col, a, '#fff6df');
        x.save(); circulo(x, px, cy, rad); x.clip();
        x.strokeStyle = rgba('#8a5a38', 0.45 * a); x.lineWidth = Math.max(0.8, rad * 0.09);
        for (const f of [-0.45, -0.15, 0.25, 0.5]) { x.beginPath(); x.moveTo(px - rad, cy + f * rad); x.lineTo(px + rad, cy + f * rad); x.stroke(); }
        x.restore();
      } else planeta(x, px, cy, rad, col, a);
      pos += d * k * r;
    }
    planeta(x, ex, cy, 6371 * k * r, '#4f9de8', a, '#c7f0ff');
    planeta(x, mx, cy, 1737 * k * r, '#d8d8d8', a);
    brillo(x, mx, cy, 6, '#ffffff', 0.4 * a);
    etiqueta(x, 'Tierra', ex, cy + r * 0.26, a);
    etiqueta(x, 'Luna', mx, cy + r * 0.26, a);
  }

  // El Sol, con la Tierra al lado para comparar
  const SOL = cache(() => {
    const rn = azar(191);
    const gran = Array.from({ length: 280 }, () => { const ang = rn() * TAU, d = Math.sqrt(rn()) * 0.97; return [Math.cos(ang) * d, Math.sin(ang) * d, rn() * TAU, rn() < 0.5]; });
    const prot = [[-2.3, 0.16], [0.75, 0.1], [2.55, 0.13]];
    return { gran, prot };
  });
  function sol(x, c) {
    const { cx, cy, r, t, a } = c;
    const S = SOL();
    brillo(x, cx, cy, r * 2.0, '#ff9a3c', 0.32 * a);
    brillo(x, cx, cy, r * 1.35, '#ffd28a', 0.4 * a);
    x.lineCap = 'round';
    for (const [ang, h] of S.prot) {
      const k = 1 + 0.12 * Math.sin(t * 0.7 + ang * 3);
      const a1 = ang - 0.1, a2 = ang + 0.1;
      x.strokeStyle = rgba('#ff7a45', 0.5 * a); x.lineWidth = Math.max(1, r * 0.022);
      x.beginPath(); x.moveTo(cx + Math.cos(a1) * r, cy + Math.sin(a1) * r);
      x.quadraticCurveTo(cx + Math.cos(ang) * r * (1 + h * k), cy + Math.sin(ang) * r * (1 + h * k), cx + Math.cos(a2) * r, cy + Math.sin(a2) * r); x.stroke();
    }
    const g = x.createRadialGradient(cx - r * 0.1, cy - r * 0.1, 0, cx, cy, r);
    g.addColorStop(0, rgba('#fffbe8', a)); g.addColorStop(0.5, rgba('#ffe08a', a)); g.addColorStop(0.85, rgba('#ffab3d', a)); g.addColorStop(1, rgba('#f06a1c', a));
    x.fillStyle = g; circulo(x, cx, cy, r); x.fill();
    const tg = Math.max(0.8, r * 0.022);
    for (const [px, py, f, claro] of S.gran) {
      const k = 0.5 + 0.5 * Math.sin(t * 1.5 + f);
      x.fillStyle = claro ? rgba('#fff8d8', 0.22 * k * a) : rgba('#c4520f', 0.18 * k * a);
      circulo(x, cx + px * r, cy + py * r, tg); x.fill();
    }
    for (const [lat, l0] of [[0.28, 0.4], [-0.22, 1.9], [0.18, 2.3]]) {
      const lon = ((l0 + t * 0.02) % TAU) - Math.PI, co = Math.cos(lon);
      if (co < 0.1) continue;
      const px = cx + Math.sin(lon) * Math.cos(lat) * r, py = cy + Math.sin(lat) * r;
      x.save(); x.translate(px, py); x.scale(co, 1);
      x.fillStyle = rgba('#a5461a', 0.6 * a); circulo(x, 0, 0, r * 0.045); x.fill();
      x.fillStyle = rgba('#4a1606', 0.85 * a); circulo(x, 0, 0, r * 0.024); x.fill();
      x.restore();
    }
    const tx = cx + r * 1.34, rt = Math.max(1, r / 109);
    brillo(x, tx, cy, 7, '#5cb8ff', 0.5 * a);
    x.fillStyle = rgba('#7cc8ff', a); circulo(x, tx, cy, rt); x.fill();
    if (r > 40) etiqueta(x, 'la Tierra', tx, cy + 15, a, '#bfe6ff');
  }

  // Del Sol a la Tierra: la luz tarda 8 min 20 s
  function distSol(x, c) {
    const { cx, cy, r, t, a } = c;
    const orbs = [[0.387, '#b5b0a8', 1.2], [0.723, '#e8cf9a', 0.48]];
    x.strokeStyle = rgba('#cfd8ff', 0.2 * a); x.lineWidth = 1;
    for (const [d] of orbs) { circulo(x, cx, cy, d * r); x.stroke(); }
    x.strokeStyle = rgba('#7cc8ff', 0.45 * a); circulo(x, cx, cy, r); x.stroke();
    orbs.forEach(([d, col, v], i) => { const ang = t * v * 0.25 + i * 2.1; planeta(x, cx + Math.cos(ang) * d * r, cy + Math.sin(ang) * d * r, 1.6, col, a); });
    estrella(x, cx, cy, Math.max(2.5, r * 0.0093), '#ffcf6b', a, 18);
    const ex = cx + r;
    planeta(x, ex, cy, 2.4, '#4f9de8', a, '#c7f0ff');
    const k = (t / 4) % 1, px = cx + r * k;
    const g = x.createLinearGradient(px - r * 0.25, 0, px, 0);
    g.addColorStop(0, rgba('#fff2c4', 0)); g.addColorStop(1, rgba('#fff2c4', 0.85 * a));
    x.strokeStyle = g; x.lineWidth = 2; x.beginPath(); x.moveTo(Math.max(cx, px - r * 0.25), cy); x.lineTo(px, cy); x.stroke();
    brillo(x, px, cy, 7, '#fff2c4', 0.9 * a);
    etiqueta(x, 'luz: 8 min 20 s', cx + r * 0.5, cy - 13, a, '#fff2c4');
    etiqueta(x, 'Sol', cx, cy + 15, a);
    etiqueta(x, 'Tierra', ex, cy + 15, a, '#bfe6ff');
  }

  // El sistema solar hasta Neptuno, con el Sol en el centro
  const PLANETAS = [[0.387, '#b5b0a8', 1], [0.723, '#e8cf9a', 1.2], [1, '#4f9de8', 1.3], [1.524, '#d0643c', 1.1], [5.2, '#d9b98f', 2.8], [9.58, '#e6d29a', 2.4, 1], [19.2, '#9fe3e8', 1.9], [30.07, '#4f7fe8', 1.9]];
  const CINTURONES = cache(() => {
    const rn = azar(211);
    const aster = Array.from({ length: 140 }, () => [(2.2 + rn() * 1.1) / 30.07, rn() * TAU]);
    const kuiper = Array.from({ length: 220 }, () => [(30 + Math.pow(rn(), 1.4) * 22) / 30.07, rn() * TAU, rn()]);
    return { aster, kuiper };
  });
  function neptuno(x, c) {
    const { cx, cy, r, t, a } = c;
    const B = CINTURONES();
    x.fillStyle = rgba('#cfc6b0', 0.5 * a);
    for (const [d, ang] of B.aster) x.fillRect(cx + Math.cos(ang + t * 0.06) * d * r, cy + Math.sin(ang + t * 0.06) * d * r, 1, 1);
    for (const [d, ang, f] of B.kuiper) { x.fillStyle = rgba('#b9c6ff', (0.2 + 0.3 * f) * a * (1 - ss(1.3, 1.75, d))); x.fillRect(cx + Math.cos(ang + t * 0.003) * d * r, cy + Math.sin(ang + t * 0.003) * d * r, 1.1, 1.1); }
    x.lineWidth = 1;
    for (const [au] of PLANETAS) { x.strokeStyle = rgba('#cfd8ff', (au === 30.07 ? 0.42 : 0.18) * a); circulo(x, cx, cy, (au / 30.07) * r); x.stroke(); }
    estrella(x, cx, cy, 2.4, '#ffcf6b', a, 10);
    let np = null;
    PLANETAS.forEach(([au, col, rad, anillo], i) => {
      const ang = i * 1.9 + t * 0.6 * Math.pow(au, -1.5);
      const px = cx + Math.cos(ang) * (au / 30.07) * r, py = cy + Math.sin(ang) * (au / 30.07) * r;
      if (anillo) { x.strokeStyle = rgba('#e0cf9e', 0.7 * a); x.lineWidth = 0.8; x.beginPath(); x.ellipse(px, py, rad * 2.2, rad * 0.8, -0.4, 0, TAU); x.stroke(); }
      planeta(x, px, py, rad, col, a);
      if (au === 30.07) np = [px, py];
    });
    if (np) etiqueta(x, 'Neptuno', np[0], np[1] - 12, a, '#a9c3ff');
  }

  // Un día luz: hasta acá llegó la Voyager 1
  function sonda(x, px, py, s, ang, a) {
    x.save(); x.translate(px, py); x.rotate(ang);
    brillo(x, 0, 0, s * 2.6, '#cfe0ff', 0.35 * a);
    x.strokeStyle = rgba('#dfe6f2', 0.9 * a); x.lineWidth = Math.max(0.8, s * 0.1);
    x.beginPath(); x.moveTo(-s * 0.2, 0); x.lineTo(-s * 1.4, s * 0.5); x.moveTo(-s * 0.1, 0); x.lineTo(s * 0.4, -s * 1.3); x.stroke();
    x.fillStyle = rgba('#f4f7fb', a); x.beginPath(); x.ellipse(s * 0.25, 0, s * 0.28, s * 0.85, 0, 0, TAU); x.fill();
    x.fillStyle = rgba('#9aa6bb', a); x.fillRect(-s * 0.45, -s * 0.22, s * 0.5, s * 0.44);
    x.restore();
  }
  function diaLuz(x, c) {
    const { cx, cy, r, t, a } = c;
    const hp = x.createRadialGradient(cx - r * 0.06, cy, r * 0.5, cx - r * 0.06, cy, r * 0.74);
    hp.addColorStop(0, rgba('#a790ff', 0)); hp.addColorStop(0.75, rgba('#a790ff', 0.16 * a)); hp.addColorStop(1, rgba('#a790ff', 0));
    x.fillStyle = hp; circulo(x, cx - r * 0.06, cy, r * 0.74); x.fill();
    x.lineWidth = 1;
    for (const [au] of PLANETAS) { if (au < 5) continue; x.strokeStyle = rgba('#cfd8ff', 0.25 * a); circulo(x, cx, cy, (au / 173) * r); x.stroke(); }
    estrella(x, cx, cy, 2.2, '#ffcf6b', a, 9);
    const k = (t / 5) % 1;
    x.strokeStyle = rgba('#fff2c4', 0.55 * (1 - k * 0.7) * a); x.lineWidth = 1.5; circulo(x, cx, cy, r * k); x.stroke();
    x.setLineDash([2, 5]); x.strokeStyle = rgba('#cfe0ff', 0.4 * a); x.lineWidth = 1;
    x.beginPath(); x.moveTo(cx, cy); x.quadraticCurveTo(cx + r * 0.35, cy - r * 0.18, cx + r, cy); x.stroke();
    const v2 = 0.82, a2 = 2.35;
    x.beginPath(); x.moveTo(cx, cy); x.quadraticCurveTo(cx - r * 0.2, cy + r * 0.3, cx + Math.cos(a2) * v2 * r, cy + Math.sin(a2) * v2 * r); x.stroke();
    x.setLineDash([]);
    const s = Math.max(5, r * 0.045);
    sonda(x, cx + r, cy, s, 0.4, a);
    sonda(x, cx + Math.cos(a2) * v2 * r, cy + Math.sin(a2) * v2 * r, s * 0.8, a2, a * 0.8);
    etiqueta(x, 'Voyager 1', cx + r, cy - s * 2.2, a, '#e3e9ff');
    etiqueta(x, 'Voyager 2', cx + Math.cos(a2) * v2 * r, cy + Math.sin(a2) * v2 * r + s * 2.2, a * 0.8);
    etiqueta(x, 'heliopausa', cx - r * 0.06, cy - r * 0.79, a * 0.8, '#c9bcff');
  }

  // Un año luz: la nube de Oort rodea al Sol
  const OORT = cache(() => {
    const rn = azar(233);
    return Array.from({ length: 520 }, () => { const d = 0.035 * Math.pow(1.75 / 0.035, rn()); const ang = rn() * TAU; return [Math.cos(ang) * d, Math.sin(ang) * d * (0.92 + rn() * 0.16), rn()]; });
  });
  function anioLuz(x, c) {
    const { cx, cy, r, t, a } = c;
    brillo(x, cx, cy, r * 1.6, '#8fa8ff', 0.08 * a);
    const rot = t * 0.004, co = Math.cos(rot), si = Math.sin(rot);
    for (const [px, py, f] of OORT()) {
      const d = Math.hypot(px, py);
      x.fillStyle = rgba('#d3dcff', (0.18 + 0.4 * f) * a * (1 - ss(1.4, 1.75, d)));
      x.fillRect(cx + (px * co - py * si) * r, cy + (px * si + py * co) * r, 1.1, 1.1);
    }
    const k = (t / 6) % 1;
    x.strokeStyle = rgba('#fff2c4', 0.6 * (1 - k * 0.6) * a); x.lineWidth = 1.5; circulo(x, cx, cy, r * k); x.stroke();
    x.setLineDash([2, 5]); x.strokeStyle = rgba('#fff2c4', 0.35 * a); x.lineWidth = 1; circulo(x, cx, cy, r); x.stroke(); x.setLineDash([]);
    estrella(x, cx, cy, 2.2, '#ffcf6b', a, 10);
    etiqueta(x, 'nube de Oort', cx - r * 0.55, cy - r * 0.62, a * 0.85, '#c7d2ff');
  }

  // Próxima Centauri, con el Sol en el centro
  function proxima(x, c) {
    const { cx, cy, r, t, a } = c;
    x.setLineDash([3, 6]); x.lineDashOffset = -t * 6; x.strokeStyle = rgba('#cfd8ff', 0.28 * a); x.lineWidth = 1;
    x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + r, cy); x.stroke(); x.setLineDash([]); x.lineDashOffset = 0;
    x.strokeStyle = rgba('#cfd8ff', 0.12 * a); circulo(x, cx, cy, r * (1 / 4.24)); x.stroke();
    estrella(x, cx, cy, 2.4, '#ffcf6b', a, 12);
    estrella(x, cx + r, cy, 1.8, '#ff6b4a', a, 9);
    const ang = t * 0.15, ax = cx + r * 1.03, ay = cy - r * 0.11;
    estrella(x, ax + Math.cos(ang) * 3, ay + Math.sin(ang) * 1.5, 2.2, '#fff1c9', a, 11);
    estrella(x, ax - Math.cos(ang) * 4, ay - Math.sin(ang) * 2, 1.7, '#ffd28a', a * 0.9, 7);
    estrella(x, cx + Math.cos(3.9) * r * 1.41, cy + Math.sin(3.9) * r * 1.41 * 0.7, 1.3, '#ff8a5c', a * 0.7);
    etiqueta(x, 'Sol', cx, cy + 16, a);
    etiqueta(x, 'Próxima Centauri', cx + r, cy + 16, a, '#ffc2b0');
    etiqueta(x, 'α Centauri A y B', ax, ay - 16, a * 0.85, '#ffe7b0');
  }

  /* =================== ESCALA CÓSMICA =================== */

  // La Vía Láctea: brazos en espiral y un puntito que dice «estás acá»
  const GALAXIA = cache(() => {
    const rn = azar(401), gauss = () => rn() + rn() + rn() - 1.5;
    const brazos = [], campo = [], bulbo = [], rosa = [];
    for (let i = 0; i < 1500; i++) {
      const k = i % 4, mayor = k % 2 === 0;
      if (!mayor && rn() < 0.4) continue;
      const d = 0.13 + Math.pow(rn(), 0.85) * 0.87;
      const th = Math.log(d / 0.13) / 0.24 + (k * Math.PI) / 2;
      const sg = 0.025 + 0.05 * d;
      const p = [Math.cos(th) * d + gauss() * sg, Math.sin(th) * d + gauss() * sg, rn()];
      brazos.push(p);
      if (rn() < 0.04) rosa.push(p);
    }
    for (let i = 0; i < 450; i++) { const d = Math.sqrt(rn()) * 1.02, ang = rn() * TAU; campo.push([Math.cos(ang) * d, Math.sin(ang) * d, rn()]); }
    const bar = 0.45;
    for (let i = 0; i < 320; i++) { const u = gauss() * 0.16, v = gauss() * 0.07; bulbo.push([u * Math.cos(bar) - v * Math.sin(bar), u * Math.sin(bar) + v * Math.cos(bar), rn()]); }
    return { brazos, campo, bulbo, rosa, sol: [0.52, 0.95] };
  });
  function nubePuntos(x, pts, cx, cy, r, co, si, tam, col, al) {
    x.fillStyle = rgba(col, al); x.beginPath();
    for (const [px, py] of pts) x.rect(cx + (px * co - py * si) * r - tam / 2, cy + (px * si + py * co) * r - tam / 2, tam, tam);
    x.fill();
  }
  function viaLactea(x, c) {
    const { cx, cy, r, t, a } = c;
    const G = GALAXIA();
    brillo(x, cx, cy, r * 1.1, '#8fa8ff', 0.2 * a);
    brillo(x, cx, cy, r * 0.42, '#ffd9a0', 0.55 * a);
    const rot = t * 0.02, co = Math.cos(rot), si = Math.sin(rot);
    const tam = Math.max(0.9, r * 0.007);
    nubePuntos(x, G.campo, cx, cy, r, co, si, tam, '#b9c8ff', 0.3 * a);
    nubePuntos(x, G.brazos.filter((p) => p[2] < 0.5), cx, cy, r, co, si, tam, '#d5e2ff', 0.75 * a);
    nubePuntos(x, G.brazos.filter((p) => p[2] >= 0.5), cx, cy, r, co, si, tam * 1.4, '#e8efff', 0.5 * a);
    nubePuntos(x, G.bulbo, cx, cy, r, co, si, tam * 1.2, '#ffe2b0', 0.7 * a);
    nubePuntos(x, G.rosa, cx, cy, r, co, si, tam * 1.8, '#ff8fb8', 0.75 * a);
    brillo(x, cx, cy, r * 0.13, '#fff4dc', 0.75 * a);
    const [d, ang] = G.sol, sa = ang + rot, sx = cx + Math.cos(sa) * d * r, sy = cy + Math.sin(sa) * d * r;
    const k = (t * 0.6) % 1;
    x.strokeStyle = rgba('#ffd28a', 0.8 * (1 - k) * a); x.lineWidth = 1.2; circulo(x, sx, sy, 3 + k * 12); x.stroke();
    x.fillStyle = rgba('#ffd28a', a); circulo(x, sx, sy, 2.4); x.fill();
    if (r > 50) etiqueta(x, 'Estás acá', sx, sy - 16, a, '#ffd28a', 'center', 11);
  }

  // Vía Láctea y Andrómeda, frente a frente
  function galaxiaMini(x, px, py, rad, incl, rot, a, giro) {
    x.save(); x.translate(px, py); x.rotate(rot); x.scale(1, incl);
    brillo(x, 0, 0, rad * 1.5, '#9fb4ff', 0.35 * a);
    const g = x.createRadialGradient(0, 0, 0, 0, 0, rad);
    g.addColorStop(0, rgba('#fff2d6', 0.95 * a)); g.addColorStop(0.22, rgba('#ffd9a0', 0.65 * a)); g.addColorStop(0.6, rgba('#b9c6ff', 0.3 * a)); g.addColorStop(1, rgba('#b9c6ff', 0));
    x.fillStyle = g; circulo(x, 0, 0, rad); x.fill();
    if (rad > 6) {
      x.strokeStyle = rgba('#e6ecff', 0.45 * a); x.lineWidth = Math.max(0.6, rad * 0.05);
      for (let k = 0; k < 2; k++) {
        x.beginPath();
        for (let i = 0; i <= 30; i++) { const s = i / 30, th = s * 4.2 + k * Math.PI + giro, d = rad * (0.15 + 0.8 * s); const qx = Math.cos(th) * d, qy = Math.sin(th) * d; if (i) x.lineTo(qx, qy); else x.moveTo(qx, qy); }
        x.stroke();
      }
    }
    x.restore();
  }
  function andromeda(x, c) {
    const { cx, cy, r, t, a } = c;
    const k = 2 / 2.54e6;
    const mw = cx - r, an = cx + r;
    x.setLineDash([3, 7]); x.lineDashOffset = -t * 4; x.strokeStyle = rgba('#cfd8ff', 0.25 * a); x.lineWidth = 1;
    x.beginPath(); x.moveTo(mw + 10, cy); x.lineTo(cx - 3, cy); x.stroke();
    x.lineDashOffset = t * 4; x.beginPath(); x.moveTo(an - 12, cy); x.lineTo(cx + 3, cy); x.stroke();
    x.setLineDash([]); x.lineDashOffset = 0;
    brillo(x, mw, cy, 18, '#b9c6ff', 0.3 * a); brillo(x, an, cy, 22, '#b9c6ff', 0.3 * a);
    galaxiaMini(x, mw, cy, Math.max(7, 50000 * k * r), 1, 0, a, t * 0.05);
    galaxiaMini(x, an, cy, Math.max(10, 76000 * k * r), 0.3, -0.65, a, t * 0.04);
    galaxiaMini(x, an - r * 0.2, cy + r * 0.24, Math.max(3, 30000 * k * r), 0.6, 0.4, a * 0.7, 0);
    brillo(x, mw + r * 0.05, cy + r * 0.07, 3.5, '#d5e2ff', 0.6 * a);
    brillo(x, mw + r * 0.03, cy + r * 0.1, 2.6, '#d5e2ff', 0.5 * a);
    etiqueta(x, 'Vía Láctea', mw, cy + r * 0.2, a);
    etiqueta(x, 'Andrómeda', an, cy - r * 0.18, a);
  }

  // Laniakea: las galaxias fluyen hacia el Gran Atractor
  const LANIAKEA = cache(() => {
    const rn = azar(421);
    const A = [0.04, -0.03];
    const borde = (th) => 1 + 0.12 * Math.sin(3 * th + 1) + 0.07 * Math.sin(5 * th + 2) + 0.05 * Math.sin(7 * th);
    const lineas = [];
    for (let i = 0; i < 80; i++) {
      const th = rn() * TAU, d = borde(th) * (0.85 + rn() * 0.2);
      let px = Math.cos(th) * d, py = Math.sin(th) * d;
      const l = [[px, py]];
      for (let s = 0; s < 90; s++) {
        const dx = A[0] - px, dy = A[1] - py, n = Math.hypot(dx, dy);
        if (n < 0.04) break;
        const vx = dx / n + 0.55 * Math.sin(3.1 * py + 1.3), vy = dy / n + 0.55 * Math.cos(2.7 * px - 0.4);
        const m = Math.hypot(vx, vy) || 1;
        px += (vx / m) * 0.026; py += (vy / m) * 0.026;
        l.push([px, py]);
      }
      lineas.push({ l, f: rn(), v: 0.04 + rn() * 0.04 });
    }
    const contorno = Array.from({ length: 90 }, (_, i) => { const th = (i / 90) * TAU; return [Math.cos(th) * borde(th), Math.sin(th) * borde(th)]; });
    return { lineas, contorno, A };
  });
  function laniakea(x, c) {
    const { cx, cy, r, t, a } = c;
    const L = LANIAKEA();
    brillo(x, cx + L.A[0] * r, cy + L.A[1] * r, r * 0.5, '#a790ff', 0.3 * a);
    x.strokeStyle = rgba('#c7d2ff', 0.2 * a); x.lineWidth = 1;
    for (const { l } of L.lineas) { camino(x, l, cx, cy, r, false); x.stroke(); }
    x.fillStyle = rgba('#ffffff', 0.85 * a);
    for (const { l, f, v } of L.lineas) {
      for (let j = 0; j < 3; j++) {
        const k = (t * v + f + j / 3) % 1, idx = Math.floor(k * (l.length - 1));
        const [px, py] = l[idx];
        x.globalAlpha = Math.sin(Math.PI * k);
        circulo(x, cx + px * r, cy + py * r, 1.2); x.fill();
      }
    }
    x.globalAlpha = 1;
    x.setLineDash([4, 5]); x.strokeStyle = rgba('#ffb44d', 0.55 * a); x.lineWidth = 1.2;
    camino(x, L.contorno, cx, cy, r); x.stroke(); x.setLineDash([]);
    brillo(x, cx + L.A[0] * r, cy + L.A[1] * r, Math.max(6, r * 0.06), '#ffffff', 0.7 * a);
    const mx = cx + r * 0.6, my = cy + r * 0.36, k = (t * 0.6) % 1;
    x.strokeStyle = rgba('#ffd28a', 0.8 * (1 - k) * a); x.lineWidth = 1.2; circulo(x, mx, my, 3 + k * 10); x.stroke();
    x.fillStyle = rgba('#ffd28a', a); circulo(x, mx, my, 2.2); x.fill();
    etiqueta(x, 'Vía Láctea', mx, my + 15, a, '#ffd28a');
    etiqueta(x, 'Gran Atractor', cx + L.A[0] * r, cy + L.A[1] * r - 16, a * 0.85, '#e3dcff');
  }

  // El universo observable: la red cósmica y, en el borde, la luz más vieja
  const UNIVERSO = cache(() => {
    const rn = azar(443);
    const nodos = Array.from({ length: 80 }, () => { const d = Math.sqrt(rn()) * 0.86, ang = rn() * TAU; return [Math.cos(ang) * d, Math.sin(ang) * d, 0.4 + rn() * 0.6]; });
    const aristas = [];
    nodos.forEach((n, i) => {
      const cerca = nodos.map((m, j) => [Math.hypot(m[0] - n[0], m[1] - n[1]), j]).filter(([, j]) => j !== i).sort((p, q) => p[0] - q[0]).slice(0, 3);
      for (const [d, j] of cerca) if (j > i && d < 0.42) aristas.push([n, nodos[j]]);
    });
    const polvo = [];
    for (const [p, q] of aristas) for (let k = 0; k < 4; k++) { const s = rn(); polvo.push([p[0] + (q[0] - p[0]) * s + (rn() - 0.5) * 0.025, p[1] + (q[1] - p[1]) * s + (rn() - 0.5) * 0.025]); }
    const fondo = Array.from({ length: 90 }, (_, i) => { const v = Math.sin(i * 0.7) * 0.5 + Math.sin(i * 1.9 + 1) * 0.3 + (rn() - 0.5) * 0.9; return v; });
    const fondo2 = Array.from({ length: 140 }, () => (rn() - 0.5) * 2);
    return { nodos, aristas, polvo, fondo, fondo2 };
  });
  const CMB = ['#2b5fc7', '#4fa3e0', '#9fd8c8', '#ffd28a', '#ff9a4d', '#e0503a'];
  const colCMB = (v) => CMB[Math.max(0, Math.min(CMB.length - 1, Math.round((v + 1) * 0.5 * (CMB.length - 1))))];
  function universo(x, c) {
    const { cx, cy, r, t, a } = c;
    const U = UNIVERSO();
    brillo(x, cx, cy, r * 1.25, '#ff9a4d', 0.12 * a);
    for (const [lista, rad, ancho] of [[U.fondo, 0.965, 0.07], [U.fondo2, 1.0, 0.03]]) {
      const n = lista.length;
      x.lineWidth = Math.max(1.5, r * ancho);
      for (let i = 0; i < n; i++) {
        const a0 = (i / n) * TAU + t * 0.003, a1 = ((i + 1.15) / n) * TAU + t * 0.003;
        x.strokeStyle = rgba(colCMB(lista[i]), 0.6 * a);
        x.beginPath(); x.arc(cx, cy, r * rad, a0, a1); x.stroke();
      }
    }
    const interior = x.createRadialGradient(cx, cy, 0, cx, cy, r * 0.93);
    interior.addColorStop(0, 'rgba(4,6,16,0.6)'); interior.addColorStop(1, 'rgba(4,6,16,0.85)');
    x.fillStyle = interior; circulo(x, cx, cy, r * 0.93); x.fill();
    const rot = t * 0.006, co = Math.cos(rot), si = Math.sin(rot);
    const P = ([px, py]) => [cx + (px * co - py * si) * r, cy + (px * si + py * co) * r];
    x.strokeStyle = rgba('#a790ff', 0.32 * a); x.lineWidth = Math.max(0.7, r * 0.006);
    x.beginPath();
    for (const [p, q] of U.aristas) { const [x1, y1] = P(p), [x2, y2] = P(q); x.moveTo(x1, y1); x.lineTo(x2, y2); }
    x.stroke();
    nubePuntos(x, U.polvo, cx, cy, r, co, si, Math.max(0.9, r * 0.007), '#d9d0ff', 0.55 * a);
    for (const n of U.nodos) { const [px, py] = P(n); brillo(x, px, py, Math.max(3, r * 0.035 * n[2]), '#e6dcff', 0.55 * a); }
    const k = (t * 0.6) % 1;
    x.strokeStyle = rgba('#ffd28a', 0.8 * (1 - k) * a); x.lineWidth = 1.2; circulo(x, cx, cy, 3 + k * 12); x.stroke();
    x.fillStyle = rgba('#ffd28a', a); circulo(x, cx, cy, 2.4); x.fill();
    etiqueta(x, 'Estás acá', cx, cy - 17, a, '#ffd28a', 'center', 11);
    if (r > 60) etiqueta(x, 'la luz más vieja', cx, cy - r * 0.965, a * 0.9, '#ffe2b8');
  }

  /* Cada dibujo con su regla: [x1, y1, x2, y2] en unidades de r, desde el centro. */
  const H = (y) => [-1, y, 1, y];
  return {
    'Longitud de Planck': { dib: planck, regla: H(1.18) },
    'Protón': { dib: proton, regla: H(1.18) },
    'Átomo de hidrógeno': { dib: atomo, regla: H(1.2) },
    'ADN': { dib: adn, regla: H(1.2) },
    'Virus de la gripe': { dib: virus, regla: H(1.18) },
    'Bacteria': { dib: bacteria, regla: H(0.6) },
    'Glóbulo rojo': { dib: globulo, regla: H(1.18) },
    'Ancho de un pelo': { dib: pelo, regla: H(1.18) },
    'Grano de arena': { dib: arena, regla: H(1.18) },
    'Hormiga': { dib: hormiga, regla: H(0.8) },
    'Vos': { dib: vos, regla: [0.55, -1, 0.55, 1] },
    'Ballena azul': { dib: ballena, regla: H(0.5) },
    'Cancha de fútbol': { dib: cancha, regla: H(0.82) },
    'Monte Everest': { dib: everest, regla: [1.1, -1, 1.1, 1] },
    'Hasta la Estación Espacial': { dib: iss, regla: [0.62, -1, 0.62, 1] },
    'Argentina, de norte a sur': { dib: argentina, regla: [0.9, -1, 0.9, 1] },
    'La Tierra': { dib: tierra, regla: H(1.2) },
    'Júpiter': { dib: jupiter, regla: H(1.2) },
    'Distancia a la Luna': { dib: luna, regla: H(0.5) },
    'El Sol': { dib: sol, regla: H(1.2) },
    'Distancia al Sol': { dib: distSol, regla: [0, 0.34, 1, 0.34] },
    'Hasta Neptuno': { dib: neptuno, regla: [0, 1.14, 1, 1.14] },
    'Un día luz': { dib: diaLuz, regla: [0, 0.36, 1, 0.36] },
    'Un año luz': { dib: anioLuz, regla: [0, 0, 1, 0] },
    'Próxima Centauri': { dib: proxima, regla: [0, 0.2, 1, 0.2] },
    'Vía Láctea': { dib: viaLactea, regla: H(1.15) },
    'Distancia a Andrómeda': { dib: andromeda, regla: H(0.36) },
    'Laniakea': { dib: laniakea, regla: H(1.2) },
    'Universo observable': { dib: universo, regla: H(1.15) }
  };
})();
