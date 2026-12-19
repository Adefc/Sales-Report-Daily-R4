(() => {
  // Capture HD: gambar PNG tajam (3x) dari seluruh tabel (semua baris & kolom), dengan judul + filter, untuk dibagikan ke WhatsApp
  // Diadaptasi dari dashboard Operator (op-cap.js) untuk dashboard Financing: tombol .fx-cbtn di setiap .fx-fbar, tabel = tabel di .fx-scroll sesudahnya.
  const box = () => document.getElementById('fx-cap');
  const cap = { blob: null, url: '', name: '', file: null };
  let dl = null; try { if (window.claude && window.claude.use) window.claude.use('downloads').then((x) => { dl = x; }).catch(() => {}); } catch (e) { /* tanpa downloads */ }

  const rgba = (c) => {
    if (!c) return null; let m = c.match(/^rgba?\(([^)]+)\)$/);
    if (m) { const p = m[1].split(/[\s,/]+/).filter(Boolean).map(Number); const a = p.length > 3 ? p[3] : 1; return a <= 0 ? null : 'rgba(' + p[0] + ',' + p[1] + ',' + p[2] + ',' + a + ')'; }
    m = c.match(/^color\(srgb\s+([^)]+)\)$/);
    if (m) { const p = m[1].split(/[\s/]+/).filter(Boolean).map(Number); const a = p.length > 3 ? p[3] : 1; return a <= 0 ? null : 'rgba(' + Math.round(p[0] * 255) + ',' + Math.round(p[1] * 255) + ',' + Math.round(p[2] * 255) + ',' + a + ')'; }
    return c === 'transparent' ? null : c;
  };
  const fontOf = (cs, px) => (cs.fontStyle === 'italic' ? 'italic ' : '') + cs.fontWeight + ' ' + (px || cs.fontSize) + ' ' + cs.fontFamily;
  const solidBg = (el) => { for (let p = el; p; p = p.parentElement) { const b = rgba(getComputedStyle(p).backgroundColor); if (b && !/,\s*0?\.\d+\)$/.test(b)) return b; } return '#161a24'; };

  function readTable(t) {
    const rows = []; const ctx = document.createElement('canvas').getContext('2d');
    const measure = (font, s) => { ctx.font = font; return ctx.measureText(s).width; };
    Array.from(t.rows).forEach((tr) => {
      if (tr.hidden || getComputedStyle(tr).display === 'none') return;
      const cells = [];
      Array.from(tr.cells).forEach((td) => {
        const cs = getComputedStyle(td); const lines = []; if (cs.display === 'none') return;
        const run = (el, text) => { const s = getComputedStyle(el); const op = parseFloat(s.opacity); return { t: text, font: fontOf(s), color: rgba(s.color) || '#fff', alpha: isNaN(op) ? 1 : op, size: parseFloat(s.fontSize) }; };
        {
          const line = []; td.childNodes.forEach((n) => { if (n.nodeType === 3) { if (n.textContent) line.push(run(td, n.textContent.replace(/\s+/g, ' '))); } else if (n.nodeType === 1 && getComputedStyle(n).display !== 'none') { const s = n.textContent.replace(/\s+/g, ' '); if (s.trim()) line.push(run(n, s)); } });
          let txt = line.map((r) => r.t).join('');
          if (td.classList.contains('sortable') && !td.classList.contains('sorted')) txt = txt.trim();
          if (line.length) { line[0].t = line[0].t.replace(/^\s+/, ''); line[line.length - 1].t = line[line.length - 1].t.replace(/\s+$/, ''); }
          lines.push(txt ? line : []);
        }
        lines.forEach((ln) => ln.forEach((r) => { r.w = measure(r.font, r.t); }));
        const bd = (side) => { const w = parseFloat(cs['border' + side + 'Width']); const c = rgba(cs['border' + side + 'Color']); return w > 0 && c && cs['border' + side + 'Style'] !== 'none' ? { w, c } : null; };
        cells.push({ lines, span: td.colSpan || 1, align: cs.textAlign === 'center' ? 'center' : (cs.textAlign === 'left' || cs.textAlign === 'start') ? 'left' : 'right',
          bg: rgba(cs.backgroundColor), pl: parseFloat(cs.paddingLeft) || 8, pr: parseFloat(cs.paddingRight) || 8, pt: parseFloat(cs.paddingTop) || 8, pb: parseFloat(cs.paddingBottom) || 8,
          lh: Math.max(...lines.map((ln) => Math.max(12, ...ln.map((r) => r.size))), 12) * 1.32,
          bt: bd('Top'), bb: bd('Bottom'), bl: bd('Left'), br: bd('Right') });
      });
      rows.push({ cells, bg: rgba(getComputedStyle(tr).backgroundColor) });
    });
    return rows;
  }

  function layout(rows) {
    const n = Math.max(...rows.map((r) => r.cells.reduce((a, c) => a + c.span, 0)));
    const cw = new Array(n).fill(0);
    const need = (c) => Math.ceil(c.pl + c.pr + Math.max(0, ...c.lines.map((ln) => ln.reduce((a, r) => a + r.w, 0)))) + 2;
    rows.forEach((r) => { let k = 0; r.cells.forEach((c) => { c.col = k; if (c.span === 1) cw[k] = Math.max(cw[k], need(c)); k += c.span; }); });
    rows.forEach((r) => r.cells.forEach((c) => { if (c.span > 1) { const have = cw.slice(c.col, c.col + c.span).reduce((a, b) => a + b, 0); const ex = need(c) - have; if (ex > 0) for (let j = 0; j < c.span; j++) cw[c.col + j] += Math.ceil(ex / c.span); } }));
    rows.forEach((r) => { r.h = Math.ceil(Math.max(...r.cells.map((c) => c.pt + c.pb + Math.max(1, c.lines.length) * c.lh))); });
    return cw;
  }

  const txt = (el) => (el ? (el.textContent || '').replace(/\s+/g, ' ').trim() : '');
  const selTxt = (s) => (s && s.selectedOptions && s.selectedOptions[0] ? txt(s.selectedOptions[0]) : '');
  const tableOf = (btn) => { const bar = btn.closest('.fx-fbar'); let n = bar && bar.nextElementSibling;
    while (n && !n.querySelector('table') && !n.matches('.fx-fbar')) n = n.nextElementSibling;
    return { bar, wrap: n, t: n && n.querySelector('table') }; };
  const toolOf = (bar) => { const p = bar && bar.previousElementSibling; if (p && p.classList.contains('fx-toolbar')) return p;
    const c = bar && bar.closest('.fx-card'); return c ? c.querySelector('.fx-toolbar') : null; };
  const cutLabel = () => txt(document.querySelector('[data-draw="kv"][data-source="period"][data-field="cut_label"]'));

  async function render(btn) {
    try { if (document.fonts && document.fonts.ready) await document.fonts.ready; } catch (e) { /* font default */ }
    const { bar, t } = tableOf(btn); if (!t) return null;
    const rows = readTable(t); if (!rows.length) return null; const cw = layout(rows);
    const tb = toolOf(bar); const parts = [];
    if (tb) { tb.querySelectorAll('select').forEach((s) => { const v = selTxt(s); const lab = s.closest('label'); const l = lab ? txt(lab).replace(v, '').trim() : '';
        if (v && !/^Semua/i.test(v)) parts.push((l ? l + ' ' : '') + v); });
      tb.querySelectorAll('input[type="search"]').forEach((i) => { if (i.value.trim()) parts.push('Cari "' + i.value.trim() + '"'); }); }
    const card = bar.closest('.fx-card'); const small = card ? txt(card.querySelector('h3.t small')) : '';
    const secs = [{ t, rows, cw, tw: cw.reduce((a, b) => a + b, 0), th: rows.reduce((a, r) => a + r.h, 0), title: '', sub: [parts.join('  ·  '), small].filter(Boolean).join('  ·  ') }];
    const root = t.closest('.fx') || document.body; const rcs = getComputedStyle(root);
    const bg = solidBg(t.parentElement || t); const fg = rgba(rcs.getPropertyValue('--color-fg').trim()) || rgba(getComputedStyle(t).color) || '#f4f0ee';
    const muted = rgba(rcs.getPropertyValue('--color-fg-muted').trim()) || fg; const line = rgba(rcs.getPropertyValue('--color-border-line').trim()) || 'rgba(128,128,128,.3)';
    const head = rcs.getPropertyValue('--h').trim() || rcs.fontFamily; const body = rcs.getPropertyValue('--s').trim() || rcs.fontFamily;
    const gf = []; document.querySelectorAll('select[data-draw="filter"][data-param]').forEach((s) => { const lab = s.closest('label'); const v = selTxt(s); const l = lab ? txt(lab).replace(v, '').trim() : s.getAttribute('data-param');
      if (v) gf.push(l + ' ' + v); });
    const cut = cutLabel();
    const title = btn.getAttribute('data-captitle') || 'Tabel';
    const filt = [cut ? 'Review ' + cut : '', gf.join('  ·  ')].filter(Boolean).join('  ·  ');
    const now = new Date(); const stamp = 'Sales & Financing Daily Review  ·  dibuat ' + now.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) + ' ' + now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
    const PAD = 24, HH = 78, SH = secs[0].sub ? 26 : 4, GAP = 26;
    const mz = document.createElement('canvas').getContext('2d'); const tw = (f, x) => { mz.font = f; return mz.measureText(x || '').width; };
    const W = Math.ceil(Math.max(...secs.map((s) => s.tw), 420, tw('700 20px ' + head, title) + 14, tw('600 13px ' + body, filt), ...secs.map((s) => tw('400 12px ' + body, s.sub)))) + PAD * 2, H = HH + secs.reduce((a, s) => a + SH + s.th + GAP, 0) - GAP + PAD + 30;
    const S = Math.max(1, Math.min(3, Math.sqrt(30e6 / (W * H)), 16000 / W, 16000 / H));
    const cv = document.createElement('canvas'); cv.width = Math.round(W * S); cv.height = Math.round(H * S);
    const g = cv.getContext('2d'); g.scale(S, S); g.textBaseline = 'middle';
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    g.fillStyle = '#ff8c42'; g.fillRect(PAD, 22, 4, 26);
    g.fillStyle = fg; g.font = '700 20px ' + head; g.fillText(title, PAD + 14, 36);
    g.fillStyle = fg; g.font = '600 13px ' + body; g.fillText(filt, PAD, 64);
    const ln = (b, x1, y1, x2, y2) => { if (!b) return; g.strokeStyle = b.c; g.lineWidth = b.w; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); };
    let y = HH;
    secs.forEach((s) => {
      if (s.sub) { g.fillStyle = muted; g.font = '400 12px ' + body; g.fillText(s.sub, PAD, y + 12); }
      y += SH; const x0 = PAD, top = y;
      g.save(); g.beginPath(); g.rect(x0, top, s.tw, s.th); g.clip();
      s.rows.forEach((r) => {
        if (r.bg) { g.fillStyle = r.bg; g.fillRect(x0, y, s.tw, r.h); }
        r.cells.forEach((c) => {
          const cx = x0 + s.cw.slice(0, c.col).reduce((a, b) => a + b, 0), w2 = s.cw.slice(c.col, c.col + c.span).reduce((a, b) => a + b, 0);
          if (c.bg) { g.fillStyle = c.bg; g.fillRect(cx, y, w2, r.h); }
          if (c.bt) ln(c.bt, cx, y + c.bt.w / 2, cx + w2, y + c.bt.w / 2);
          if (c.bb) ln(c.bb, cx, y + r.h - c.bb.w / 2, cx + w2, y + r.h - c.bb.w / 2);
          if (c.bl) ln(c.bl, cx + c.bl.w / 2, y, cx + c.bl.w / 2, y + r.h);
          if (c.br) ln(c.br, cx + w2 - c.br.w / 2, y, cx + w2 - c.br.w / 2, y + r.h);
          const tot = c.lines.length * c.lh; let ly = y + (r.h - tot) / 2 + c.lh / 2;
          c.lines.forEach((l) => { const lw = l.reduce((a, q) => a + q.w, 0);
            let lx = c.align === 'left' ? cx + c.pl : c.align === 'center' ? cx + (w2 - lw) / 2 : cx + w2 - c.pr - lw;
            l.forEach((q) => { g.globalAlpha = q.alpha; g.fillStyle = q.color; g.font = q.font; g.fillText(q.t, lx, ly); lx += q.w; }); g.globalAlpha = 1; ly += c.lh; });
        });
        y += r.h;
      });
      g.restore();
      g.strokeStyle = line; g.lineWidth = 1; g.beginPath(); g.roundRect ? g.roundRect(x0 + .5, top + .5, s.tw - 1, s.th - 1, 10) : g.rect(x0 + .5, top + .5, s.tw - 1, s.th - 1); g.stroke();
      y += GAP;
    });
    g.fillStyle = muted; g.font = '400 11px ' + body; g.fillText(stamp, PAD, y - GAP + 22);
    const blob = await new Promise((res) => cv.toBlob(res, 'image/png'));
    const url = cv.toDataURL('image/png');
    const clean = (x) => String(x || '').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '');
    const tshSel = document.querySelector('select[data-draw="filter"][data-param="tsh"]'); const tshv = selTxt(tshSel);
    const name = ['Financing', clean(title), tshv && !/^Semua/i.test(tshv) ? 'TSH_' + clean(tshv) : '', clean(cut)].filter(Boolean).join('_') + '.png';
    return { blob, url, name, w: cv.width, h: cv.height };
  }

  const msg = (k) => { const b = box(); if (!b) return; b.querySelectorAll('[data-capmsg]').forEach((m) => { m.hidden = m.getAttribute('data-capmsg') !== k; }); };
  const acts = (on) => { const b = box(); if (!b) return; const f = cap.file;
    const can = { share: !!(on && f && navigator.canShare && (() => { try { return navigator.canShare({ files: [f] }); } catch (e) { return false; } })()),
      copy: !!(on && window.ClipboardItem && navigator.clipboard && navigator.clipboard.write), save: !!(on && (dl || !(window.claude && window.claude.use))) };
    b.querySelectorAll('[data-capact]').forEach((x) => { const a = x.getAttribute('data-capact'); if (a in can) x.hidden = !can[a]; });
    return can; };
  const open = () => { const b = box(); if (!b) return; b.hidden = false; if (typeof b.showPopover === 'function' && b.hasAttribute('popover')) { try { if (!b.matches(':popover-open')) b.showPopover(); } catch (e) { /* tampil biasa */ } } };
  const close = () => { const b = box(); if (!b) return; try { if (b.matches(':popover-open')) b.hidePopover(); } catch (e) { /* sudah tertutup */ } b.hidden = true; };

  dash.draw('capview', (el) => {
    el.replaceChildren(); if (!cap.url) { el.textContent = '—'; return; }
    const img = document.createElement('img'); img.src = cap.url; img.alt = 'Pratinjau ' + cap.name; el.append(img);
  });

  let busy = false;
  document.addEventListener('click', async (ev) => {
    const btn = ev.target.closest && ev.target.closest('.fx-cbtn'); if (!btn || busy) return;
    busy = true; btn.setAttribute('aria-busy', 'true'); cap.url = ''; cap.file = null; open(); acts(false); msg('busy'); dash.draw('capview');
    try { const r = await render(btn); if (!r || !r.blob) throw new Error('kosong');
      Object.assign(cap, r); try { cap.file = new File([r.blob], r.name, { type: 'image/png' }); } catch (e) { cap.file = null; }
      dash.draw('capview'); const can = acts(true); msg(can.share || can.copy || can.save ? 'ready' : 'hold'); }
    catch (e) { console.error(e); msg('err'); }
    finally { busy = false; btn.removeAttribute('aria-busy'); }
  });
  document.addEventListener('click', async (ev) => {
    const a = ev.target.closest && ev.target.closest('[data-capact]'); if (!a) return; const k = a.getAttribute('data-capact');
    if (k === 'close') { close(); return; }
    if (!cap.blob) return;
    if (k === 'share') { try { await navigator.share({ files: [cap.file], title: cap.name.replace(/\.png$/, '') }); msg('shared'); }
      catch (e) { if (e && e.name === 'AbortError') return; msg('noshare'); a.hidden = true; } return; }
    if (k === 'copy') { try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': cap.blob })]); msg('copied'); }
      catch (e) { msg('nocopy'); a.hidden = true; } return; }
    if (k === 'save' && !dl) {
      try { const u = URL.createObjectURL(cap.blob); const x = document.createElement('a'); x.href = u; x.download = cap.name; x.click(); setTimeout(() => URL.revokeObjectURL(u), 60000); msg('saved'); } catch (e) { msg('nosave'); a.hidden = true; } return; }
    if (k === 'save' && dl) { try { const r = await dl.save({ filename: cap.name, data: cap.blob }); if (r && r.status === 'saved') msg('saved'); }
      catch (e) { const c = e && e.code; if (c === 'declined') return; if (c === 'rate_limited') { msg('wait'); return; } msg('nosave'); a.hidden = true; } }
  });
  document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') close(); });
  document.addEventListener('click', (ev) => { const b = box(); if (b && !b.hidden && ev.target === b) close(); });
})();
