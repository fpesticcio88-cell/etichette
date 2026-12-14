/*!
 * stampa-etichette.js
 * Stampa diretta di etichette con il nome del cliente su Brother QL-820NWB
 * (rotolo 62 mm continuo, DK-22205) via Bluetooth, dal browser.
 * Funziona con Chrome per Android (e Chrome per computer) tramite Web Serial.
 * Stesso motore dell'app Etichette: https://github.com/fpesticcio88-cell/etichette
 *
 * Uso:
 *   EtichetteQL.isSupported()                       -> true se il browser pu\u00f2 stampare
 *   await EtichetteQL.printName('Rossi')             -> stampa un'etichetta
 *   await EtichetteQL.printNames(['Rossi','Bianchi']) -> stampa pi\u00f9 etichette in un solo invio
 *   await EtichetteQL.choosePrinter()                -> sceglie la stampante (da un click)
 *   await EtichetteQL.checkPrinter()                 -> controlla rotolo, coperchio, errori
 *   EtichetteQL.preview('Rossi', { lengthMm: 29 })  -> <canvas> con l'anteprima
 * Opzioni di stampa: { lengthMm: 13\u2013100 (default 29), copies: 1\u201320, upper: true, cutEach: true, onProgress(f) }
 * I nomi non vengono salvati n\u00e9 inviati da nessuna parte: vanno solo alla stampante.
 */
(function (global) {
  'use strict';
  const SPP = '00001101-0000-1000-8000-00805f9b34fb';
  const DOTS = 696, MM = 300 / 25.4, HEAD = 90, MIN_ROWS = 150;
  const FAM = '"Roboto Condensed","Arial Narrow","Helvetica Neue",Roboto,Arial,sans-serif';
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const fail = (code, message, fatal = true) => Object.assign(new Error(message), { code, fatal });

  const AIUTO = [
    'Sulla stampante: Menu \u2192 Bluetooth \u2192 On.',
    'La stampante si collega a un solo dispositivo alla volta: scollegala da altri telefoni, tablet o computer.',
    'Sul tablet: Impostazioni \u2192 Dispositivi connessi \u2192 Associa nuovo dispositivo \u2192 QL-820NWB.',
    'Se \u00e8 associata ma non compare: Impostazioni \u2192 App \u2192 Chrome \u2192 Autorizzazioni \u2192 Dispositivi nelle vicinanze \u2192 Consenti.',
    'Poi riprova e scegli la QL-820NWB nell\'elenco di Chrome.'
  ];

  /* ---------- testo ---------- */
  const font = (w, s) => `${w} ${s}px ${FAM}`;
  function balance(ctx, words) {
    let best = [words.join(' ')], bw = Infinity;
    for (let i = 1; i < words.length; i++) {
      const a = words.slice(0, i).join(' '), b = words.slice(i).join(' ');
      const m = Math.max(ctx.measureText(a).width, ctx.measureText(b).width);
      if (m < bw) { bw = m; best = [a, b] }
    }
    return best;
  }
  function fitText(ctx, text, x, y, w, h, o = {}) {
    const { weight = 800, lines: maxL = 1, squeeze = .8, align = 'left' } = o;
    const words = String(text).split(/\s+/).filter(Boolean);
    if (!words.length) return;
    ctx.font = font(weight, 100);
    let best = null;
    for (let n = 1; n <= Math.min(maxL, words.length); n++) {
      const ls = n === 1 ? [words.join(' ')] : balance(ctx, words);
      let asc = 0, dsc = 0, wid = 0;
      for (const l of ls) { const m = ctx.measureText(l); asc = Math.max(asc, m.actualBoundingBoxAscent); dsc = Math.max(dsc, m.actualBoundingBoxDescent); wid = Math.max(wid, m.width) }
      const g = 22, size = Math.min(h * 100 / (n * (asc + dsc) + (n - 1) * g), w * 100 / (wid * squeeze));
      if (!best || size > best.size * 1.12) best = { ls, size, asc, dsc, g, wid };
    }
    const { ls, size, asc, dsc, g, wid } = best, k = size / 100, sc = Math.min(1, w / (wid * k));
    const lh = (asc + dsc) * k, gap = g * k;
    let yy = y + (h - (ls.length * lh + (ls.length - 1) * gap)) / 2 + asc * k;
    ctx.font = font(weight, size); ctx.fillStyle = '#000'; ctx.textBaseline = 'alphabetic';
    for (const l of ls) {
      const lw = ctx.measureText(l).width * sc;
      const xx = align === 'center' ? x + (w - lw) / 2 : x;
      ctx.save(); ctx.translate(xx, yy); ctx.scale(sc, 1); ctx.fillText(l, 0, 0); ctx.restore();
      yy += lh + gap;
    }
  }

  /* ---------- etichetta: solo il nome, centrato, il pi\u00f9 grande possibile ---------- */
  function render(name, opt = {}) {
    const len = Math.max(13, Math.min(100, Number(opt.lengthMm) || 29));
    const W = DOTS, H = Math.max(MIN_ROWS, Math.round(len * MM));
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
    const t = String(name || '').trim();
    const P = 22, py = H < 200 ? 8 : H < 330 ? 14 : 22;
    fitText(ctx, opt.upper === false ? t : t.toLocaleUpperCase('it-IT'), P, py, W - 2 * P, H - 2 * py, { lines: 2, align: 'center' });
    const img = ctx.getImageData(0, 0, W, H), px = img.data, mono = new Uint8Array(W * H);
    for (let i = 0, j = 0; i < px.length; i += 4, j++) {
      const b = (px[i] * 299 + px[i + 1] * 587 + px[i + 2] * 114) / 1000 < 150 ? 1 : 0;
      mono[j] = b; px[i] = px[i + 1] = px[i + 2] = b ? 0 : 255; px[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    return { canvas: c, mono, W, H };
  }

  /* ---------- linguaggio raster Brother QL (verificato byte per byte con brother_ql) ---------- */
  function packbits(d) {
    const n = d.length; if (!n) return []; if (n === 1) return [0, d[0]];
    const res = []; let buf = [], pos = 0, rep = 0, rle = false;
    const fraw = () => { if (!buf.length) return; res.push(buf.length - 1, ...buf); buf = [] };
    const frle = () => res.push(256 - (rep - 1), d[pos]);
    while (pos < n - 1) {
      const cur = d[pos];
      if (d[pos] === d[pos + 1]) {
        if (!rle) { fraw(); rle = true; rep = 1 } else { if (rep === 127) { frle(); rep = 0 } rep++ }
      } else if (rle) { rep++; frle(); rle = false; rep = 0 }
      else { if (buf.length === 127) fraw(); buf.push(cur) }
      pos++;
    }
    if (!rle) { buf.push(d[pos]); fraw() } else { rep++; frle() }
    return res;
  }
  function lines(page) {
    if (page._lines) return page._lines;
    const { mono, W, H } = page, out = [];
    for (let y = 0; y < H; y++) {
      const r = new Uint8Array(HEAD), o = y * W;
      for (let x = 0; x < W; x++) if (mono[o + x]) { const c = 707 - x; r[c >> 3] |= 0x80 >> (c & 7) }
      out.push(packbits(r));
    }
    return (page._lines = out);
  }
  function buildJob(pages, cutEach = true) {
    const out = [], P = (...a) => { for (const x of a) out.push(x) };
    P(0x1B, 0x69, 0x61, 0x01);
    for (let i = 0; i < 400; i++) out.push(0);
    P(0x1B, 0x40, 0x1B, 0x69, 0x61, 0x01);
    pages.forEach((pg, p) => {
      const H = pg.H;
      P(0x1B, 0x69, 0x7A, 0xCE, 0x0A, 62, 0, H & 255, (H >> 8) & 255, (H >> 16) & 255, (H >>> 24) & 255, p ? 1 : 0, 0);
      P(0x1B, 0x69, 0x4D, 0x40);
      P(0x1B, 0x69, 0x41, cutEach ? 1 : Math.min(pages.length, 255));
      P(0x1B, 0x69, 0x4B, 0x08);
      P(0x1B, 0x69, 0x64, 35, 0);
      P(0x4D, 0x02);
      for (const l of lines(pg)) { out.push(0x67, 0x00, l.length); for (const b of l) out.push(b) }
      out.push(p === pages.length - 1 ? 0x1A : 0x0C);
    });
    return Uint8Array.from(out);
  }

  /* ---------- stampante via Web Serial (Bluetooth SPP) ---------- */
  const E1 = { 1: 'Manca il rotolo di etichette', 2: 'Rotolo finito', 4: 'Taglierina bloccata', 16: 'Stampante occupata', 32: 'Stampante spenta' };
  const E2 = { 1: 'Rotolo non adatto: serve il 62 mm continuo', 2: 'Memoria della stampante piena', 4: 'Errore di trasmissione', 16: 'Coperchio aperto', 64: 'Il rotolo non avanza (finito o inceppato)', 128: 'Errore di sistema della stampante' };
  const statusErr = s => [...Object.entries(E1).filter(([b]) => s.e1 & b), ...Object.entries(E2).filter(([b]) => s.e2 & b)].map(([, t]) => t).join(' \u00b7 ');
  const isSupported = () => typeof navigator !== 'undefined' && 'serial' in navigator;

  const pr = { port: null, open: false, rx: new Uint8Array(0), st: [], reader: null, idle: null, busy: false };
  async function knownPort() {
    if (pr.port) return pr.port;
    try { const ps = await navigator.serial.getPorts(); pr.port = ps[ps.length - 1] || null } catch (e) {}
    return pr.port;
  }
  async function choosePrinter() {
    if (!isSupported()) throw fail('NON_SUPPORTATO', 'Per stampare apri il sistema in Chrome sul tablet Android associato alla stampante.');
    try {
      const p = await navigator.serial.requestPort({ filters: [{ bluetoothServiceClassId: SPP }], allowedBluetoothServiceClassIds: [SPP] });
      if (pr.port && pr.port !== p) await close();
      pr.port = p; return true;
    } catch (e) {
      if (e.name === 'NotFoundError') throw fail('NESSUNA_STAMPANTE', 'Nessuna stampante scelta. Se la QL-820NWB non compare nell\'elenco: ' + AIUTO.join(' '));
      if (e.name === 'SecurityError') throw fail('BLUETOOTH_BLOCCATO', 'Il browser non permette di usare la stampante da questa pagina (serve https e Chrome).');
      throw e;
    }
  }
  async function connect() {
    clearTimeout(pr.idle);
    if (!(await knownPort())) await choosePrinter();
    if (pr.open && pr.port.writable) return;
    let to;
    try {
      await Promise.race([pr.port.open({ baudRate: 9600 }), new Promise((_, rej) => { to = setTimeout(() => rej(fail('NON_RISPONDE', 'La stampante non risponde. \u00c8 accesa, con il Bluetooth attivo?', false)), 15000) })]);
    } catch (e) { if (e.name !== 'InvalidStateError') throw e }
    finally { clearTimeout(to) }
    pr.open = true; pr.rx = new Uint8Array(0); pr.st = [];
    loop(pr.port);
  }
  async function loop(port) {
    while (pr.open && port === pr.port && port.readable) {
      const r = pr.reader = port.readable.getReader();
      try { for (;;) { const { value, done } = await r.read(); if (done) break; if (value) feed(value) } }
      catch (e) { pr.open = false }
      finally { try { r.releaseLock() } catch (e) {} }
    }
  }
  function feed(v) {
    const b = new Uint8Array(pr.rx.length + v.length); b.set(pr.rx); b.set(v, pr.rx.length); pr.rx = b;
    for (;;) {
      let i = 0; while (i + 2 < pr.rx.length && !(pr.rx[i] === 0x80 && pr.rx[i + 1] === 0x20 && pr.rx[i + 2] === 0x42)) i++;
      if (pr.rx.length - i < 32) { pr.rx = pr.rx.slice(i); return }
      const s = pr.rx.slice(i, i + 32); pr.rx = pr.rx.slice(i + 32);
      pr.st.push({ e1: s[8], e2: s[9], width: s[10], type: s[11], kind: s[18] });
    }
  }
  async function write(data, prog) {
    const w = pr.port.writable.getWriter();
    try { for (let i = 0; i < data.length; i += 1024) { await w.write(data.subarray(i, i + 1024)); prog && prog(Math.min(1, (i + 1024) / data.length)) } }
    finally { w.releaseLock() }
  }
  async function close() {
    clearTimeout(pr.idle); pr.open = false;
    try { await pr.reader?.cancel() } catch (e) {}
    try { await pr.port?.close() } catch (e) {}
  }
  // libera la stampante dopo un minuto di inattivit\u00e0 o quando la pagina va in secondo piano,
  // cos\u00ec anche l'app Etichette (o un altro dispositivo) pu\u00f2 usarla
  const release = () => { clearTimeout(pr.idle); pr.idle = setTimeout(() => { if (!pr.busy) close() }, 60000) };
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && !pr.busy && pr.open) close() });

  async function status() {
    const from = pr.st.length, q = new Uint8Array(405); q.set([0x1B, 0x40, 0x1B, 0x69, 0x53], 400);
    await write(q);
    const end = Date.now() + 2500;
    while (Date.now() < end) { if (pr.st.length > from) return pr.st[from]; await sleep(60) }
    return null;
  }
  function check(s) {
    if (!s) return;
    const e = statusErr(s); if (e) throw fail('ERRORE_STAMPANTE', e);
    if (s.type === 0x0B) throw fail('ROTOLO', 'Nella stampante ci sono etichette pretagliate: serve il rotolo continuo da 62 mm.');
    if (s.width && s.width !== 62) throw fail('ROTOLO', `Nella stampante c'\u00e8 un rotolo da ${s.width} mm: serve il 62 mm.`);
  }
  async function run(fn) {
    if (pr.busy) throw fail('OCCUPATA', 'Stampa gi\u00e0 in corso.');
    pr.busy = true;
    let tries = 0;
    try {
      for (;;) {
        try { await connect(); return await fn() }
        catch (e) { if (e.fatal || tries++ >= 1) throw e; await close(); await sleep(600) }
      }
    } finally { pr.busy = false; release() }
  }
  async function checkPrinter() {
    return run(async () => { const s = await status(); check(s); return { ok: true, answered: !!s, widthMm: s ? s.width : null } });
  }
  async function printNames(names, opt = {}) {
    if (!isSupported()) throw fail('NON_SUPPORTATO', 'Per stampare apri il sistema in Chrome sul tablet Android associato alla stampante.');
    const list = (Array.isArray(names) ? names : [names]).map(n => String(n ?? '').trim()).filter(Boolean);
    if (!list.length) throw fail('NESSUN_NOME', 'Non c\'\u00e8 nessun nome da stampare.');
    const copies = Math.max(1, Math.min(20, Math.floor(opt.copies) || 1));
    const pages = [];
    for (const n of list) { const r = render(n, opt); for (let i = 0; i < copies; i++) pages.push(r) }
    if (pages.length > 300) throw fail('TROPPE', 'Troppe etichette in una volta (massimo 300).');
    const job = buildJob(pages, opt.cutEach !== false);
    return run(async () => {
      const s = await status(); check(s);
      const from = pr.st.length;
      await write(job, opt.onProgress);
      if (!s) return { printed: pages.length, confirmed: false };
      const end = Date.now() + 7000 + pages.length * 2500;
      while (Date.now() < end) {
        const got = pr.st.slice(from), bad = got.find(x => x.kind === 2);
        if (bad) throw fail('ERRORE_STAMPANTE', statusErr(bad) || 'La stampante ha segnalato un errore.');
        if (got.filter(x => x.kind === 1).length >= pages.length) return { printed: pages.length, confirmed: true };
        await sleep(80);
      }
      return { printed: pages.length, confirmed: false };
    });
  }

  global.EtichetteQL = {
    isSupported,
    hasPrinter: async () => isSupported() && !!(await knownPort()),
    choosePrinter, checkPrinter, printNames,
    printName: (name, opt) => printNames([name], opt),
    preview: (name, opt) => render(name, opt).canvas,
    disconnect: close,
    aiutoAssociazione: AIUTO.slice(),
    _test: { render, buildJob, packbits }
  };
})(typeof window !== 'undefined' ? window : globalThis);
