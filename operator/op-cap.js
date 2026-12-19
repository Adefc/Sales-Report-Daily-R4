(() => {
  // Capture HD: gambar PNG tajam (3x) dari seluruh tabel (semua baris & kolom), dengan judul + filter, untuk dibagikan ke WhatsApp
  const OP = window.OP || {};
  const box = () => document.getElementById('op-cap');
  const cap = { blob: null, url: '', name: '', file: null };
  let dl = null; try { if (window.claude && window.claude.use) window.claude.use('downloads').then((x) => { dl = x; }).catch(() => {}); } catch (e) { /* tanpa downloads */ }
  const SHORT = { Indosat: 'Indosat', 'XL Axiata': 'XL', Telkomsel: 'Telkomsel', SEMUA: 'Semua provider' };

  // ---------- warna: ubah hasil getComputedStyle (rgb/rgba/color(srgb ...)) jadi rgba() yang pasti dibaca canvas
  const rgba = (c) => {
    if (!c) return null; let m = c.match(/^rgba?\(([^)]+)\)$/);
    if (m) { const p = m[1].split(/[\s,/]+/).filter(Boolean).map(Number); const a = p.length > 3 ? p[3] : 1; return a <= 0 ? null : 'rgba(' + p[0] + ',' + p[1] + ',' + p[2] + ',' + a + ')'; }
    m = c.match(/^color\(srgb\s+([^)]+)\)$/);
    if (m) { const p = m[1].split(/[\s/]+/).filter(Boolean).map(Number); const a = p.length > 3 ? p[3] : 1; return a <= 0 ? null : 'rgba(' + Math.round(p[0] * 255) + ',' + Math.round(p[1] * 255) + ',' + Math.round(p[2] * 255) + ',' + a + ')'; }
    return c === 'transparent' ? null : c;
  };
  const fontOf = (cs, px) => (cs.fontStyle === 'italic' ? 'italic ' : '') + cs.fontWeight + ' ' + (px || cs.fontSize) + ' ' + cs.fontFamily;
  const solidBg = (el) => { for (let p = el; p; p = p.parentElement) { const b = rgba(getComputedStyle(p).backgroundColor); if (b && !/,\s*0?\.\d+\)$/.test(b)) return b; } return '#161a24'; };

  // ---------- baca tabel dari halaman: tiap sel jadi baris-baris teks (run) dengan warna/tebal masing-masing
  function readTable(t) {
    const rows = []; const ctx = document.createElement('canvas').getContext('2d');
    const measure = (font, s) => { ctx.font = font; return ctx.measureText(s).width; };
    Array.from(t.rows).forEach((tr) => {
      if (tr.hidden || getComputedStyle(tr).display === 'none') return;
      const cells = [];
      Array.from(tr.cells).forEach((td) => {
        const cs = getComputedStyle(td); const lines = [];
        const run = (el, text) => { const s = getComputedStyle(el); const op = parseFloat(s.opacity); return { t: text, font: fontOf(s), color: rgba(s.color) || '#fff', alpha: isNaN(op) ? 1 : op, size: parseFloat(s.fontSize) }; };
        const st = td.querySelector('.bv-store');
        if (st) { lines.push([run(st, (st.title || st.textContent || '').trim())]); const tg = td.querySelector('.bv-tag'); if (tg && tg.textContent.trim()) lines.push([run(tg, tg.textContent.trim())]); }
        else {
          const line = []; const walk = (el) => el.childNodes.forEach((n) => { if (n.nodeType === 3) { if (n.textContent) line.push(run(el, n.textContent)); } else if (n.nodeType === 1) { if (n.children && n.children.length) walk(n); else if (n.textContent) line.push(run(n, n.textContent)); } }); walk(td);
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

  // simpan kolom pertama (store), N kolom sebelum kolom terakhir (hari terakhir) dan kolom terakhir (Total)
  function lastCols(rows, N) {
    const n = Math.max(...rows.map((r) => r.cells.reduce((a, c) => a + c.span, 0))); if (n - 2 <= N) return false;
    const keep = (j) => j === 0 || j === n - 1 || j >= n - 1 - N;
    rows.forEach((r) => { let k = 0; r.cells = r.cells.filter((c) => { let cnt = 0; for (let j = k; j < k + c.span; j++) if (keep(j)) cnt++; k += c.span; c.span = cnt; return cnt > 0; }); });
    return true;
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

  // satu gambar berisi satu atau beberapa tabel bertumpuk (data-cap: id wrapper dipisah spasi)
  async function render(btn) {
    const ids = (btn.getAttribute('data-cap') || '').split(/\s+/).filter(Boolean);
    const titles = (btn.getAttribute('data-captitles') || '').split('|'), subs = (btn.getAttribute('data-capsubs') || '').split('|');
    const lasts = (btn.getAttribute('data-caplast') || '').split('|').map((x) => parseInt(x, 10) || 0);
    try { if (document.fonts && document.fonts.ready) await document.fonts.ready; } catch (e) { /* font default */ }
    const info = OP.rows ? (OP.rows('info') || [])[0] : null;
    const defSub = info ? 'data s/d ' + (OP.dshort ? OP.dshort(info.cutoff) : info.cutoff) + ' · sisa ' + info.days_left + ' hari' : '';
    const headOf = (t, box) => { for (let el = t.parentElement; el && el !== box.parentElement; el = el.parentElement) { const h = el.querySelector(':scope > .hd b, :scope > h2, :scope > h3'); if (h) return (h.firstChild && h.firstChild.nodeType === 3 ? h.firstChild.textContent : h.textContent).trim(); } return ''; };
    const secs = []; ids.forEach((id, k) => { const w = document.getElementById(id); if (!w) return;
      const tabs = Array.from(w.querySelectorAll('table')).filter((t) => t.offsetParent !== null || t.getClientRects().length);
      tabs.forEach((t, j) => { const rows = readTable(t); if (!rows.length) return; const cut = lasts[k] ? lastCols(rows, lasts[k]) : false; const cw = layout(rows);
        const se = subs[k] ? document.querySelector('[data-draw="' + subs[k] + '"]') : null;
        const ttl = titles[k] || (tabs.length > 1 ? headOf(t, w) : '');
        let sub = se ? se.textContent.trim() : (ids.length > 1 && !j ? defSub : '');
        if (cut) sub = lasts[k] + ' hari terakhir · Total = semua hari bulan ini (MTD)' + (sub ? ' · ' + sub : '');
        secs.push({ t, rows, cw, tw: cw.reduce((a, b) => a + b, 0), th: rows.reduce((a, r) => a + r.h, 0), title: ttl, sub }); }); });
    if (!secs.length) return null;
    const t0 = secs[0].t; const root = t0.closest('.bv') || document.body; const rcs = getComputedStyle(root);
    const bg = solidBg(t0.parentElement || t0); const fg = rgba(rcs.getPropertyValue('--color-fg').trim()) || rgba(getComputedStyle(t0).color) || '#f4f0ee';
    const muted = rgba(rcs.getPropertyValue('--color-fg-muted').trim()) || fg; const line = rgba(rcs.getPropertyValue('--color-border-line').trim()) || 'rgba(128,128,128,.3)';
    const head = rcs.getPropertyValue('--bv-head').trim() || rcs.fontFamily; const body = rcs.getPropertyValue('--bv-sans').trim() || rcs.fontFamily;
    // judul & filter
    const pvs = btn.getAttribute('data-capscope') === 'pv';
    const p = OP.p ? OP.p() : {}; const terrSel = document.getElementById('f-terr'); const tshSel = pvs ? document.querySelector('select[data-draw="pvtsh"]') : document.getElementById('f-tsh');
    const iop = btn.closest('.op-fw, .bv-card') && btn.closest('.op-fw, .bv-card').querySelector('.op-iop[aria-pressed="true"]');
    const opName = pvs ? SHORT[(OP.pv && OP.pv.op) || 'SEMUA'] || '' : iop ? (/^All|^Semua/.test(iop.textContent.trim()) ? 'Semua provider' : iop.textContent.trim()) : SHORT[p.op || 'SEMUA'] || '';
    const terr = terrSel && terrSel.selectedOptions[0] ? terrSel.selectedOptions[0].text : (p.region || '');
    const tsh = tshSel && tshSel.selectedOptions[0] ? tshSel.selectedOptions[0].text : '';
    const title = btn.getAttribute('data-captitle') || secs[0].title || 'Tabel';
    const filt = ['Territory ' + terr, btn.getAttribute('data-capscope') === 'cmp' ? '' : tsh ? (/^Semua/.test(tsh) ? tsh : 'TSH ' + tsh) : 'Semua TSH', opName ? (opName === 'Semua provider' ? opName : 'Provider ' + opName) : ''].filter(Boolean).join('  ·  ');
    const filtLine = filt + (!secs.some((x) => x.sub) && defSub ? '  ·  ' + defSub : '');
    const now = new Date(); const stamp = 'Operator Performance Dashboard  ·  dibuat ' + now.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) + ' ' + now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
    const PAD = 24, HH = 78, SH = 50, GAP = 26;
    const W = Math.max(...secs.map((s) => s.tw)) + PAD * 2, H = HH + secs.reduce((a, s) => a + (s.title && s.sub ? SH : s.title || s.sub ? 28 : 4) + s.th + GAP, 0) - GAP + PAD + 30;
    const S = Math.max(1, Math.min(3, Math.sqrt(30e6 / (W * H)), 16000 / W, 16000 / H));
    const cv = document.createElement('canvas'); cv.width = Math.round(W * S); cv.height = Math.round(H * S);
    const g = cv.getContext('2d'); g.scale(S, S); g.textBaseline = 'middle';
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    g.fillStyle = '#ff8c42'; g.fillRect(PAD, 22, 4, 26);
    g.fillStyle = fg; g.font = '700 20px ' + head; g.fillText(title, PAD + 14, 36);
    g.fillStyle = fg; g.font = '600 13px ' + body; g.fillText(filtLine, PAD, 64);
    const ln = (b, x1, y1, x2, y2) => { if (!b) return; g.strokeStyle = b.c; g.lineWidth = b.w; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); };
    let y = HH;
    secs.forEach((s) => {
      if (s.title || s.sub) { g.fillStyle = fg; g.font = '700 15px ' + head; g.fillText(s.title, PAD, y + 16);
        g.fillStyle = muted; g.font = '400 12px ' + body; g.fillText(s.sub, PAD, s.title ? y + 36 : y + 16); y += s.title && s.sub ? SH : 28; } else y += 4;
      const x0 = PAD, top = y;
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
    const i = info;
    const name = [clean(title), clean(opName), tsh && !/^Semua/.test(tsh) ? 'TSH_' + clean(tsh) : clean(terr), i ? clean(OP.dshort ? OP.dshort(i.cutoff) : i.cutoff) : ''].filter(Boolean).join('_') + '.png';
    return { blob, url, name, w: cv.width, h: cv.height };
  }

  // ---------- jendela hasil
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
    const btn = ev.target.closest && ev.target.closest('.op-cbtn'); if (!btn || busy) return;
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
    if (k === 'save' && !dl) { // di luar Claude (GitHub Pages): unduh biasa
      try { const u = URL.createObjectURL(cap.blob); const x = document.createElement('a'); x.href = u; x.download = cap.name; x.click(); setTimeout(() => URL.revokeObjectURL(u), 60000); msg('saved'); } catch (e) { msg('nosave'); a.hidden = true; } return; }
    if (k === 'save' && dl) { try { const r = await dl.save({ filename: cap.name, data: cap.blob }); if (r && r.status === 'saved') msg('saved'); }
      catch (e) { const c = e && e.code; if (c === 'declined') return; if (c === 'rate_limited') { msg('wait'); return; } msg('nosave'); a.hidden = true; } }
  });
  document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') close(); });
  document.addEventListener('click', (ev) => { const b = box(); if (b && !b.hidden && ev.target === b) close(); });
})();
