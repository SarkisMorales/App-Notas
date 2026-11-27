/* Zip mínimo, sin librerías.
   - build(): arma un .zip sin comprimir (las fotos y videos ya vienen comprimidos),
     con carpetas por categoría, que se abre en la app Archivos del iPhone.
   - read(): lee un .zip (el nuestro o uno hecho con "Comprimir" en Archivos). */
'use strict';

const Zip = (() => {
  const CRC_TABLE = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      t[n] = c >>> 0;
    }
    return t;
  })();

  function crcUpdate(crc, bytes) {
    let c = crc;
    for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
    return c;
  }

  async function crcOfBlob(blob) {
    const CHUNK = 4 * 1024 * 1024;
    let c = 0xffffffff;
    for (let off = 0; off < blob.size; off += CHUNK) {
      const buf = new Uint8Array(await blob.slice(off, off + CHUNK).arrayBuffer());
      c = crcUpdate(c, buf);
    }
    return (c ^ 0xffffffff) >>> 0;
  }

  function dosDateTime(d) {
    const date = ((Math.max(1980, d.getFullYear()) - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    const time = (d.getHours() << 11) | (d.getMinutes() << 5) | Math.floor(d.getSeconds() / 2);
    return { date, time };
  }

  /** entries: [{ name, blob, date }] → Blob .zip */
  async function build(entries, onProgress) {
    const enc = new TextEncoder();
    const parts = [];
    const central = [];
    let offset = 0;
    let done = 0;
    for (const e of entries) {
      const name = enc.encode(e.name);
      const size = e.blob.size;
      const crc = await crcOfBlob(e.blob);
      const { date, time } = dosDateTime(e.date || new Date());

      const lh = new DataView(new ArrayBuffer(30));
      lh.setUint32(0, 0x04034b50, true);
      lh.setUint16(4, 20, true);
      lh.setUint16(6, 0x0800, true); // nombres en UTF-8
      lh.setUint16(8, 0, true);      // sin comprimir
      lh.setUint16(10, time, true);
      lh.setUint16(12, date, true);
      lh.setUint32(14, crc, true);
      lh.setUint32(18, size, true);
      lh.setUint32(22, size, true);
      lh.setUint16(26, name.length, true);
      lh.setUint16(28, 0, true);
      parts.push(lh.buffer, name, e.blob);

      const ch = new DataView(new ArrayBuffer(46));
      ch.setUint32(0, 0x02014b50, true);
      ch.setUint16(4, 20, true);
      ch.setUint16(6, 20, true);
      ch.setUint16(8, 0x0800, true);
      ch.setUint16(10, 0, true);
      ch.setUint16(12, time, true);
      ch.setUint16(14, date, true);
      ch.setUint32(16, crc, true);
      ch.setUint32(20, size, true);
      ch.setUint32(24, size, true);
      ch.setUint16(28, name.length, true);
      ch.setUint32(42, offset, true);
      central.push(ch.buffer, name);

      offset += 30 + name.length + size;
      done++;
      if (onProgress) onProgress(done / entries.length);
    }
    const cdSize = central.reduce((s, p) => s + p.byteLength, 0);
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true);
    end.setUint16(8, entries.length, true);
    end.setUint16(10, entries.length, true);
    end.setUint32(12, cdSize, true);
    end.setUint32(16, offset, true);
    return new Blob([...parts, ...central, end.buffer], { type: 'application/zip' });
  }

  /** Devuelve [{ name, size, blob() }] sin cargar todo el archivo en memoria. */
  async function read(file) {
    const tailLen = Math.min(file.size, 65557);
    const tail = new DataView(await file.slice(file.size - tailLen).arrayBuffer());
    let at = -1;
    for (let i = tailLen - 22; i >= 0; i--) {
      if (tail.getUint32(i, true) === 0x06054b50) { at = i; break; }
    }
    if (at < 0) throw new Error('No es un archivo .zip');
    const count = tail.getUint16(at + 10, true);
    const cdSize = tail.getUint32(at + 12, true);
    const cdOff = tail.getUint32(at + 16, true);
    const cd = new DataView(await file.slice(cdOff, cdOff + cdSize).arrayBuffer());
    const dec = new TextDecoder();
    const out = [];
    let p = 0;
    for (let n = 0; n < count; n++) {
      if (cd.getUint32(p, true) !== 0x02014b50) break;
      const method = cd.getUint16(p + 10, true);
      const csize = cd.getUint32(p + 20, true);
      const usize = cd.getUint32(p + 24, true);
      const nameLen = cd.getUint16(p + 28, true);
      const extraLen = cd.getUint16(p + 30, true);
      const commentLen = cd.getUint16(p + 32, true);
      const localOff = cd.getUint32(p + 42, true);
      const name = dec.decode(new Uint8Array(cd.buffer, cd.byteOffset + p + 46, nameLen));
      p += 46 + nameLen + extraLen + commentLen;
      if (name.endsWith('/')) continue;
      out.push({
        name,
        size: usize,
        async blob(type) {
          const lh = new DataView(await file.slice(localOff, localOff + 30).arrayBuffer());
          const start = localOff + 30 + lh.getUint16(26, true) + lh.getUint16(28, true);
          const raw = file.slice(start, start + csize);
          if (method === 0) return new Blob([raw], { type: type || '' });
          if (method === 8 && typeof DecompressionStream !== 'undefined') {
            const stream = raw.stream().pipeThrough(new DecompressionStream('deflate-raw'));
            const blob = await new Response(stream).blob();
            return new Blob([blob], { type: type || '' });
          }
          throw new Error('Formato de compresión no soportado');
        },
      });
    }
    return out;
  }

  return { build, read };
})();
