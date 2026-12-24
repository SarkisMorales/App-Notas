// Lo que se dibuja encima del mundo 3D en primera persona: barras, números, mira, palanca y bordes de color.
// Un lienzo del tamaño de la pantalla obliga a Safari a mezclarla entera en cada cuadro. Acá cada cosa es un lienzo
// chiquito: la placa solo lo mueve, y se vuelve a pintar únicamente cuando cambia lo que dice.

export class Carteles {
  constructor(cont) {
    this.cont = cont; this.puestos = new Map(); this.libres = []; this.halos = {}; this.anchos = new Map(); this.vuelta = 0;
    this.regla = document.createElement('canvas').getContext('2d');
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
  }

  // Cambió el tamaño de la pantalla: se rehacen los bordes y todo se vuelve a pintar
  medir(w, h) {
    this.w = w; this.h = h; this.dpr = Math.min(2, window.devicePixelRatio || 1);
    for (const k in this.halos) this.halos[k].el.remove();
    this.halos = {}; for (const f of this.puestos.values()) f.firma = null;
  }

  empezar() { this.vuelta++; }

  // clave: quién es (la misma en todos los cuadros). firma: qué dice; si no cambió, no se pinta. x, y: el centro.
  poner(clave, firma, w, h, pintar, x, y, al = 1, esc = 1, giro = 0) {
    let f = this.puestos.get(clave);
    if (!f) {
      f = this.libres.pop();
      if (!f) { const el = document.createElement('canvas'); this.cont.appendChild(el); f = { el, c: el.getContext('2d'), w: 0, h: 0, tr: '', al: -1 }; }
      f.firma = null; f.el.style.display = ''; this.puestos.set(clave, f);
    }
    f.vuelta = this.vuelta;
    if (f.firma !== firma) {
      f.firma = firma; w = Math.ceil(w); h = Math.ceil(h);
      const pw = Math.round(w * this.dpr), ph = Math.round(h * this.dpr);
      if (f.w !== w || f.h !== h || f.el.width !== pw || f.el.height !== ph) { f.w = w; f.h = h; f.el.width = pw; f.el.height = ph; f.el.style.width = w + 'px'; f.el.style.height = h + 'px'; }
      const c = f.c; c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); c.clearRect(0, 0, w, h); c.translate(w / 2, h / 2); c.globalAlpha = 1;
      pintar(c, w, h);
    }
    const tr = `translate3d(${(x - f.w / 2).toFixed(1)}px,${(y - f.h / 2).toFixed(1)}px,0)${giro ? ` rotate(${giro.toFixed(3)}rad)` : ''}${esc !== 1 ? ` scale(${esc.toFixed(3)})` : ''}`;
    if (tr !== f.tr) f.el.style.transform = f.tr = tr;
    al = Math.round(al * 50) / 50; if (al !== f.al) f.el.style.opacity = f.al = al;
  }

  // Texto con borde. Se pinta a un tamaño redondo y la diferencia la da la escala, así acercarse no lo vuelve a pintar.
  texto(clave, t, x, y, tam, col, al = 1, borde = 0.24) {
    const base = Math.ceil(tam / 6) * 6;
    this.poner(clave, `${t}|${base}|${col}`, this.ancho(t) * base + base * 0.6, base * 1.7, (c) => {
      c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.font = `${base}px Lilita, sans-serif`;
      if (borde) { c.lineWidth = base * borde; c.strokeStyle = '#1b1030'; c.strokeText(t, 0, 0); }
      c.fillStyle = col; c.fillText(t, 0, 0);
    }, x, y, al, tam / base);
  }
  ancho(t) { // cuánto ocupa con letra de 1 px
    let a = this.anchos.get(t);
    if (a === undefined) { if (this.anchos.size > 400) this.anchos.clear(); this.regla.font = '50px Lilita, sans-serif'; a = this.regla.measureText(t).width / 50; this.anchos.set(t, a); }
    return a;
  }

  // Borde de color de toda la pantalla: se pinta una vez y después solo cambia cuánto se ve
  halo(clave, col, al, desde = 0.36, hasta = 0.62) {
    let q = this.halos[clave];
    if (!q) {
      if (al <= 0.02) return;
      const el = document.createElement('div'), a = Math.min(this.w, this.h) * desde, b = Math.max(this.w, this.h) * hasta;
      el.style.background = desde ? `radial-gradient(circle at 50% 50%, rgba(${col},0) ${a.toFixed(0)}px, rgb(${col}) ${b.toFixed(0)}px)` : `rgb(${col})`;
      this.cont.prepend(el); q = this.halos[clave] = { el, al: -1 };
    }
    al = al > 0.02 ? Math.round(al * 50) / 50 : 0;
    if (al !== q.al) { q.el.style.display = al ? '' : 'none'; q.el.style.opacity = q.al = al; }
  }

  // Lo que este cuadro no se pidió, se guarda para volver a usarlo
  terminar() {
    for (const [k, f] of this.puestos) if (f.vuelta !== this.vuelta) { f.el.style.display = 'none'; this.puestos.delete(k); this.libres.push(f); }
  }
}
