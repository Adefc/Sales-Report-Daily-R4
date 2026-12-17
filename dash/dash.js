/* Static runtime for the dashboards on this site.
 * Implements the small `dash` API the dashboard pages use (data, calc, draw,
 * onData, params, setLink) on top of plain data files in each folder's data/.
 * Each page folder has: index.html (this loader), page.html (the dashboard),
 * its script files, data/ and datasets.json (dataset id -> file). */
(function () {
  'use strict';
  var DATA = {};      // id -> {status, data, columns, meta, message}
  var CALCS = {};     // id -> {inputs, fn, title, description, value, columns, valid, usesParams, status, message}
  var DRAWS = {};     // name -> fn | {mount, update, unmount}
  var ONDATA = [];
  var PARAMS = {}, DEFAULTS = {};
  var ROOT = null, BOOTED = false, GEN = 0, CALC_STACK = [];
  var FAILED = [];
  var ELSTATE = new WeakMap(); // el -> {gen, made, mounted, width}

  function isRows(v) { return Array.isArray(v); }
  function colsOf(rows) {
    if (rows && rows.columns) return rows.columns.slice();
    if (isRows(rows) && rows.length && rows[0] && typeof rows[0] === 'object') return Object.keys(rows[0]);
    return [];
  }

  function parseCSV(text) {
    text = text.replace(/^\uFEFF/, '');
    var head = text.slice(0, text.indexOf('\n') < 0 ? text.length : text.indexOf('\n'));
    var cnt = function (c) { return head.split(c).length - 1; };
    var delim = ',', best = cnt(',');
    if (cnt(';') > best) { delim = ';'; best = cnt(';'); }
    if (cnt('\t') > best) { delim = '\t'; }
    var rows = d3.dsvFormat(delim).parse(text, function (r) {
      for (var k in r) { if (r[k] === '') r[k] = null; else if (typeof r[k] === 'string') r[k] = r[k].replace(/\r$/, ''); }
      return r;
    });
    rows.columns = rows.columns.map(function (c) { return c.replace(/\r$/, ''); });
    return rows;
  }

  function load(base, sets) {
    var ids = Object.keys(sets);
    return Promise.all(ids.map(function (id) {
      var s = sets[id];
      var url = base + s.file + '?v=' + encodeURIComponent(s.updated || '');
      var get = function (n) {
        return fetch(url, { cache: 'no-cache' }).then(function (r) {
          if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + s.file);
          return r.text();
        }).catch(function (e) {
          if (n <= 0) throw e;
          return new Promise(function (ok) { setTimeout(ok, 1200); }).then(function () { return get(n - 1); });
        });
      };
      return get(3).then(function (t) {
        var data, meta = null;
        if (s.format === 'csv' || s.format === 'tsv') data = parseCSV(t);
        else if (s.format === 'json') {
          var j = JSON.parse(t);
          if (Array.isArray(j)) data = j;
          else if (j && typeof j === 'object' && (Array.isArray(j.rows) || Array.isArray(j.data) || Array.isArray(j.results))) {
            data = j.rows || j.data || j.results; meta = j.meta || null;
          } else data = j;
        } else data = t;
        DATA[id] = { status: 'ok', data: data, columns: colsOf(data), meta: meta, message: null };
      }).catch(function (e) {
        console.error(e);
        FAILED.push(s.file + ' (' + String(e.message || e) + ')');
        DATA[id] = { status: 'error', data: [], columns: [], meta: null, message: String(e.message || e) };
      });
    }));
  }

  function valueOf(id) {
    if (CALCS[id]) { computeCalc(id); var c = CALCS[id]; return c.status === 'ok' ? c.value : null; }
    var d = DATA[id];
    if (!d || d.status !== 'ok') return [];
    return typeof d.data === 'string' ? [] : d.data;
  }

  function computeCalc(id) {
    var c = CALCS[id];
    if (c.valid) return;
    if (CALC_STACK.indexOf(id) >= 0) { c.status = 'error'; c.message = 'cycle'; c.value = null; return; }
    CALC_STACK.push(id); c.usesParams = false;
    try {
      var args = (c.inputs || []).map(valueOf);
      var bad = (c.inputs || []).filter(function (i) { var d = CALCS[i] || DATA[i]; return !d || d.status !== 'ok'; });
      if (bad.length) { c.status = (DATA[bad[0]] || CALCS[bad[0]] || {}).status || 'missing'; c.value = null; c.message = 'input ' + bad[0]; }
      else { c.value = c.fn.apply(null, args); c.status = 'ok'; c.message = null; }
    } catch (e) {
      console.error('calc ' + id, e); c.status = 'error'; c.message = String(e && e.message || e); c.value = null;
    }
    CALC_STACK.pop();
    c.valid = true;
  }

  function invalidateForParams() {
    var dirty = {}, changed = true;
    Object.keys(CALCS).forEach(function (id) { if (CALCS[id].usesParams) dirty[id] = true; });
    while (changed) {
      changed = false;
      Object.keys(CALCS).forEach(function (id) {
        if (dirty[id]) return;
        if ((CALCS[id].inputs || []).some(function (i) { return dirty[i]; })) { dirty[id] = true; changed = true; }
      });
    }
    Object.keys(dirty).forEach(function (id) { CALCS[id].valid = false; });
  }

  function visible(el) { return el.isConnected && !el.closest('[hidden]') && !(el.parentElement && el.parentElement.closest('[data-draw]')); }

  function drawEl(name, el) {
    var spec = DRAWS[name]; if (!spec) return;
    var st = ELSTATE.get(el) || {};
    st.gen = GEN; st.width = Math.round(el.clientWidth);
    ELSTATE.set(el, st);
    try {
      if (typeof spec === 'function') spec.call(el, el);
      else {
        if (!st.mounted) { el.replaceChildren(); st.made = spec.mount ? spec.mount(el) : undefined; st.mounted = true; }
        if (spec.update) spec.update(el, st.made);
      }
    } catch (e) {
      console.error('draw ' + name, e);
      if (typeof spec === 'object' && st.mounted) { try { spec.unmount && spec.unmount(el, st.made); } catch (e2) {} st.mounted = false; }
    }
    if (window.ResizeObserver && !st.ro) { st.ro = true; RO.observe(el); }
  }

  function drawName(name) {
    if (!ROOT) return;
    ROOT.querySelectorAll('[data-draw]').forEach(function (el) {
      if (el.getAttribute('data-draw') === name && visible(el)) drawEl(name, el);
    });
  }

  function drawAll() {
    if (!BOOTED) return;
    GEN++;
    ONDATA.slice().forEach(function (fn) { try { fn(); } catch (e) { console.error('onData', e); } });
    ROOT.querySelectorAll('[data-draw]').forEach(function (el) {
      if (visible(el)) drawEl(el.getAttribute('data-draw'), el);
    });
  }

  function drawPending() {
    if (!BOOTED) return;
    ROOT.querySelectorAll('[data-draw]').forEach(function (el) {
      var st = ELSTATE.get(el);
      if ((!st || st.gen !== GEN) && visible(el)) drawEl(el.getAttribute('data-draw'), el);
    });
  }

  var pendingAll = false, pendingSome = false;
  function schedule(all) {
    if (all) pendingAll = true; else pendingSome = true;
    requestAnimationFrame(function () {
      if (pendingAll) { pendingAll = pendingSome = false; drawAll(); }
      else if (pendingSome) { pendingSome = false; drawPending(); }
    });
  }

  var RO = window.ResizeObserver ? new ResizeObserver(function (entries) {
    entries.forEach(function (en) {
      var el = en.target, st = ELSTATE.get(el);
      if (!st || !visible(el)) return;
      var w = Math.round(el.clientWidth);
      if (Math.abs(w - st.width) > 1) { st.width = w; drawEl(el.getAttribute('data-draw'), el); }
    });
  }) : null;

  var lastRootW = 0;
  var dash = {
    data: function (id) {
      if (CALCS[id]) {
        computeCalc(id);
        var c = CALCS[id];
        if (CALC_STACK.length) { /* reading a calc from a calc */ }
        return { status: c.status, data: c.status === 'ok' ? c.value : null, columns: colsOf(c.value), message: c.message, refreshing: false, truncated: false, meta: null };
      }
      var d = DATA[id];
      if (!d) return { status: 'missing', data: [], columns: [], message: 'Dataset ' + id + ' tidak ada', refreshing: false, truncated: false, meta: null };
      return { status: d.status, data: d.data, columns: d.columns, message: d.message, refreshing: false, truncated: false, meta: d.meta };
    },
    calc: function (id, o) {
      (window.__CALC_IDS = window.__CALC_IDS || []).push(id);
      CALCS[id] = { inputs: o.inputs || [], fn: o.fn, title: o.title, description: o.description, valid: false, status: 'loading', value: null };
    },
    loader: function () {},
    onData: function (fn) { ONDATA.push(fn); if (BOOTED) { try { fn(); } catch (e) { console.error(e); } } else { try { fn(); } catch (e) { console.error(e); } } },
    draw: function (name, fn) {
      if (fn === undefined) { if (BOOTED) drawName(name); return; }
      DRAWS[name] = fn;
      if (BOOTED) drawName(name);
    },
    params: function () {
      if (CALC_STACK.length) CALCS[CALC_STACK[CALC_STACK.length - 1]].usesParams = true;
      return Object.assign({}, PARAMS);
    },
    setParams: function (o) {
      Object.keys(o || {}).forEach(function (k) { if (o[k] === null || o[k] === undefined) delete PARAMS[k]; else PARAMS[k] = o[k]; });
      saveParams(); invalidateForParams(); schedule(true);
    },
    resetParams: function () { PARAMS = Object.assign({}, DEFAULTS); saveParams(); invalidateForParams(); schedule(true); },
    setLink: function (name) { try { history.replaceState(null, '', name ? '#' + name : location.pathname + location.search); } catch (e) {} },
    refresh: function () {},
    colors: ['#3b82f6', '#f97316', '#10b981', '#a855f7', '#ef4444', '#eab308', '#06b6d4', '#ec4899'],
    loading: function () { return false; }
  };

  function saveParams() {
    try {
      var u = new URL(location.href);
      var diff = {};
      Object.keys(PARAMS).forEach(function (k) { if (DEFAULTS[k] !== PARAMS[k]) diff[k] = PARAMS[k]; });
      Object.keys(DEFAULTS).forEach(function (k) { if (!(k in PARAMS)) diff[k] = null; });
      if (Object.keys(diff).length) u.searchParams.set('f', JSON.stringify(diff)); else u.searchParams.delete('f');
      history.replaceState(null, '', u.pathname + u.search + u.hash);
    } catch (e) {}
  }
  function readParams() {
    PARAMS = Object.assign({}, DEFAULTS);
    try {
      var f = new URL(location.href).searchParams.get('f');
      if (f) { var o = JSON.parse(f); Object.keys(o).forEach(function (k) { if (o[k] === null) delete PARAMS[k]; else PARAMS[k] = o[k]; }); }
    } catch (e) {}
  }

  window.dash = dash;
  window.claude = window.claude || {
    use: function (name) {
      if (name !== 'downloads') return Promise.reject(new Error('Tidak tersedia: ' + name));
      return Promise.resolve({
        save: function (o) {
          var blob = o.data instanceof Blob ? o.data : new Blob([o.data], { type: o.mime || (/\.pdf$/i.test(o.filename) ? 'application/pdf' : 'application/octet-stream') });
          var a = document.createElement('a');
          a.href = URL.createObjectURL(blob); a.download = o.filename || 'download';
          document.body.appendChild(a); a.click();
          setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
          return Promise.resolve(true);
        }
      });
    }
  };

  function runScripts(holder, base) {
    var scripts = Array.prototype.slice.call(holder.querySelectorAll('script'));
    return scripts.reduce(function (p, s) {
      return p.then(function () {
        var src = s.getAttribute('src');
        var get = src ? fetch(base + src, { cache: 'no-cache' }).then(function (r) { return r.text(); }) : Promise.resolve(s.textContent);
        return get.then(function (code) {
          var n = document.createElement('script');
          n.textContent = '(function(){\n' + code + '\n})();\n//# sourceURL=' + (src || 'inline-script.js');
          s.replaceWith(n);
        });
      });
    }, Promise.resolve());
  }

  window.DashBoot = function (opt) {
    ROOT = document.getElementById('dash-root');
    var base = opt.base || './';
    var status = document.getElementById('dash-loading');
    return Promise.all([
      fetch(base + 'datasets.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }),
      fetch(base + 'page.html', { cache: 'no-cache' }).then(function (r) { return r.text(); })
    ]).then(function (res) {
      var cfg = res[0], html = res[1];
      DEFAULTS = cfg.params || {}; readParams();
      if (cfg.title) document.title = cfg.title;
      return load(base + 'data/', cfg.datasets).then(function () { return html; });
    }).then(function (html) {
      ROOT.innerHTML = html;
      return runScripts(ROOT, base);
    }).then(function () {
      if (status) status.remove();
      if (FAILED.length) {
        var b = document.createElement('div'); b.className = 'dash-warn';
        b.textContent = 'Sebagian data gagal dimuat: ' + FAILED.join(', ') + '. Coba muat ulang halaman.';
        document.body.insertBefore(b, ROOT);
      }
      BOOTED = true;
      try { window.DashBottomNav && window.DashBottomNav(ROOT); } catch (e) { console.error('bottom nav', e); }
      try { window.DashFreezeHeader && window.DashFreezeHeader(ROOT); } catch (e) { console.error('freeze header', e); }
      drawAll();
      lastRootW = ROOT.clientWidth;
      new MutationObserver(function (recs) {
        var need = false;
        recs.forEach(function (r) {
          if (r.type === 'attributes') { if ((r.oldValue !== null) !== r.target.hasAttribute('hidden')) need = true; }
          else if (r.addedNodes.length) need = true;
        });
        if (need) schedule(false);
      }).observe(ROOT, { subtree: true, childList: true, attributes: true, attributeFilter: ['hidden'], attributeOldValue: true });
      window.addEventListener('resize', function () {
        var w = ROOT.clientWidth;
        if (Math.abs(w - lastRootW) > 1) { lastRootW = w; schedule(true); }
      });
      if (location.hash) {
        var t = document.getElementById(location.hash.slice(1));
        if (t) setTimeout(function () { t.scrollIntoView({ block: 'start' }); }, 300);
      }
    }).catch(function (e) {
      console.error(e);
      if (status) status.textContent = 'Gagal memuat dashboard: ' + (e.message || e);
    });
  };
})();

/* Bottom section bar: replaces each page's side menu with a horizontal bar fixed at the bottom. */
(function () {
  var LAYOUTS = [
    { side: '.ra-side', nav: '.ra-nav', item: '.ra-navi', cls: 'dl-ra' },
    { side: '.fx-side', nav: '.fx-nav', item: '.fx-nav a', cls: 'dl-fx' },
    { side: '.bv-side', nav: '.bv-nav', item: '.bv-nav a', cls: 'dl-bv' },
    { side: '#sidemenu', nav: null, item: '#sidemenu .sb-i', cls: 'dl-gx' }
  ];
  function targetOf(it) {
    var id = it.getAttribute('data-go') || it.getAttribute('data-nav') || (it.getAttribute('href') || '').replace(/^#/, '');
    return id ? document.getElementById(id) : null;
  }
  window.DashBottomNav = function (root) {
    var L = null;
    for (var i = 0; i < LAYOUTS.length; i++) if (root.querySelector(LAYOUTS[i].side)) { L = LAYOUTS[i]; break; }
    if (!L) return;
    var items = Array.prototype.slice.call(root.querySelectorAll(L.item));
    if (!items.length) return;
    document.documentElement.classList.add('dl-on', L.cls);
    var bar = document.createElement('nav');
    bar.className = 'dash-bnav'; bar.setAttribute('aria-label', 'Bagian dashboard');
    var track = document.createElement('div'); track.className = 'dash-bnav-track'; bar.appendChild(track);
    var back = document.querySelector('.dash-back');
    if (back) { back.classList.add('dash-bnav-back'); track.appendChild(back); }
    var clones = items.map(function (it) {
      var c = document.createElement('button');
      c.type = 'button'; c.className = 'dash-bnav-i';
      Array.prototype.forEach.call(it.childNodes, function (n) { c.appendChild(n.cloneNode(true)); });
      c.addEventListener('click', function () {
        it.click();
        var t = targetOf(it);
        if (t) setTimeout(function () { var r = t.getBoundingClientRect(); if (Math.abs(r.top) > 40 && !it.href) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 60);
        setActive(clones.indexOf(c), true); hold = 1; clearTimeout(holdT); holdT = setTimeout(function () { hold = 2; }, 1200);
      });
      track.appendChild(c);
      return c;
    });
    root.appendChild(bar);
    var cur = -1, hold = 0, holdT = 0;
    function setActive(i, force) {
      if (i === cur && !force) return;
      cur = i;
      clones.forEach(function (c, k) { c.classList.toggle('on', k === i); if (k === i) c.setAttribute('aria-current', 'true'); else c.removeAttribute('aria-current'); });
      var c = clones[i]; if (!c) return;
      var left = c.offsetLeft - (track.clientWidth - c.offsetWidth) / 2;
      track.scrollTo({ left: Math.max(0, left), behavior: 'smooth' });
    }
    function spy() {
      var hh = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--dash-hhf')) || 0;
      var line = Math.max(Math.min(window.innerHeight * 0.3, 200), hh + 40), best = 0;
      items.forEach(function (it, k) {
        var t = targetOf(it); if (!t || !t.getClientRects().length) return;
        if (t.getBoundingClientRect().top <= line) best = k;
      });
      var se = document.scrollingElement || document.documentElement;
      if (se.scrollTop + window.innerHeight >= se.scrollHeight - 4) {
        for (var k = items.length - 1; k >= 0; k--) { var t = targetOf(items[k]); if (t && t.getClientRects().length) { best = Math.max(best, k); break; } }
      }
      setActive(best);
    }
    var raf = 0;
    window.addEventListener('scroll', function () {
      if (hold === 1) { clearTimeout(holdT); holdT = setTimeout(function () { hold = 2; }, 250); return; }
      if (hold === 2) hold = 0;
      if (!raf) raf = requestAnimationFrame(function () { raf = 0; spy(); }); }, { passive: true });
    window.addEventListener('resize', function () { var c = cur; cur = -1; setActive(c < 0 ? 0 : c); });
    spy(); if (cur < 0) setActive(0);
  };
})();

/* Frozen top header: after the page header scrolls off, it stays fixed at the top (compact on phones). */
(function () {
  var HEADS = [
    { sel: '.ra-top', cls: 'dl-ra' },
    { sel: '.fx-top', cls: 'dl-fx' },
    { sel: '.gx > header#head', cls: 'dl-gx' }
  ];
  window.DashFreezeHeader = function (root) {
    var H = null, hd = null;
    for (var i = 0; i < HEADS.length; i++) { hd = root.querySelector(HEADS[i].sel); if (hd) { H = HEADS[i]; break; } }
    if (!hd) return;
    var de = document.documentElement;
    de.classList.add('dl-hdr');
    hd.classList.add('dash-hdr');
    var ph = document.createElement('div'); ph.className = 'dash-hdr-ph'; ph.setAttribute('aria-hidden', 'true');
    hd.parentNode.insertBefore(ph, hd);
    var stuck = false, fullH = 0, fixH = 0, GAP = 6;
    function narrow() { return window.innerWidth < 720; }
    function measureFix() {
      var was = stuck; if (!was) hd.classList.add('dash-hdr-fix');
      hd.classList.toggle('dash-hdr-cmp', narrow());
      fixH = hd.offsetHeight;
      if (!was) hd.classList.remove('dash-hdr-fix', 'dash-hdr-cmp');
      de.style.setProperty('--dash-hhf', (fixH + GAP) + 'px');
    }
    function place() {
      var r = ph.getBoundingClientRect();
      hd.style.left = r.left + 'px'; hd.style.width = r.width + 'px';
    }
    function markTables() {
      Array.prototype.forEach.call(root.querySelectorAll('table'), function (t) {
        var th = t.querySelector('thead th'); if (!th || getComputedStyle(th).position !== 'sticky') return;
        var vp = true;
        for (var p = t.parentElement; p && p !== document.body; p = p.parentElement) {
          var o = getComputedStyle(p).overflowY; if (o === 'auto' || o === 'scroll') { vp = false; break; }
        }
        t.classList.toggle('dash-vs', vp);
      });
    }
    function setStuck(on) {
      if (on === stuck) return;
      if (on) {
        var hr = hd.getBoundingClientRect(); fullH = hd.offsetHeight; ph.style.height = fullH + 'px'; ph.style.width = hr.width + 'px'; ph.style.display = 'block';
        hd.classList.add('dash-hdr-fix'); hd.classList.toggle('dash-hdr-cmp', narrow()); place();
        fixH = hd.offsetHeight;
        de.style.setProperty('--dash-hh', (fixH + GAP) + 'px');
        de.style.setProperty('--dash-hhf', (fixH + GAP) + 'px');
      } else {
        hd.classList.remove('dash-hdr-fix', 'dash-hdr-cmp'); hd.style.left = ''; hd.style.width = '';
        ph.style.display = ''; ph.style.height = ''; ph.style.width = '';
        de.style.setProperty('--dash-hh', '0px');
      }
      stuck = on;
    }
    function check() {
      if (window.matchMedia && window.matchMedia('print').matches) return;
      var ref = stuck ? ph : hd;
      var top = ref.getBoundingClientRect().top;
      setStuck(top < GAP - 1 && top + (stuck ? fullH : hd.offsetHeight) > -1e6);
    }
    var raf = 0;
    function req() { if (!raf) raf = requestAnimationFrame(function () { raf = 0; check(); }); }
    window.addEventListener('scroll', req, { passive: true });
    window.addEventListener('resize', function () { setStuck(false); measureFix(); markTables(); req(); });
    window.addEventListener('beforeprint', function () { setStuck(false); });
    measureFix(); markTables(); setTimeout(markTables, 1500); check();
  };
})();
