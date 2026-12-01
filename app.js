(function () {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();
  const todayDate = now.getDate();

  let selectedDay = todayDate;

  const monthFormatter = new Intl.DateTimeFormat('id-ID', {
    month: 'long',
    year: 'numeric',
  });
  const shortMonthFormatter = new Intl.DateTimeFormat('id-ID', {
    month: 'short',
    year: 'numeric',
  });
  const monthOnlyShortFormatter = new Intl.DateTimeFormat('id-ID', {
    month: 'short',
  });
  const fullDateFormatter = new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const shortDateFormatter = new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  // Theme Toggle (Dark / Light)
  const THEME_KEY = 'r4_theme_v1';
  const themeToggleBtn = document.getElementById('themeToggleBtn');
  const themeIconSun = document.getElementById('themeIconSun');
  const themeIconMoon = document.getElementById('themeIconMoon');

  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    if (themeIconSun && themeIconMoon) {
      themeIconSun.hidden = theme === 'light';
      themeIconMoon.hidden = theme === 'dark';
    }
  }

  const savedTheme = localStorage.getItem(THEME_KEY) || 'dark';
  applyTheme(savedTheme);

  if (themeToggleBtn) {
    themeToggleBtn.addEventListener('click', () => {
      const current = document.documentElement.getAttribute('data-theme') || 'dark';
      const next = current === 'dark' ? 'light' : 'dark';
      localStorage.setItem(THEME_KEY, next);
      applyTheme(next);
    });
  }

  // Sidebar Rail Toggle
  const RAIL_KEY = 'r4_rail_v1';
  const railToggleBtn = document.getElementById('railToggleBtn');
  if (localStorage.getItem(RAIL_KEY) === 'true') {
    document.documentElement.classList.add('is-rail');
  }
  if (railToggleBtn) {
    railToggleBtn.addEventListener('click', () => {
      const isRail = document.documentElement.classList.toggle('is-rail');
      localStorage.setItem(RAIL_KEY, String(isRail));
    });
  }

  // Greeting based on local hour
  const greetingTitle = document.getElementById('greetingTitle');
  const hour = now.getHours();
  let greeting = 'Selamat malam';
  if (hour >= 4 && hour < 11) greeting = 'Selamat pagi';
  else if (hour >= 11 && hour < 15) greeting = 'Selamat siang';
  else if (hour >= 15 && hour < 18) greeting = 'Selamat sore';
  if (greetingTitle) {
    greetingTitle.textContent = `${greeting}, Tim Region 4`;
  }

  // Live clock
  const liveClockText = document.getElementById('liveClockText');
  function updateClock() {
    const d = new Date();
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    if (liveClockText) liveClockText.textContent = `${hh}:${mm}`;
  }
  updateClock();
  setInterval(updateClock, 15000);

  // Month stats & sidebar/KPI progress
  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
  const daysRemaining = Math.max(0, daysInMonth - todayDate);
  const monthPct = Math.round((todayDate / daysInMonth) * 100);

  const sidebarDayBadge = document.getElementById('sidebarDayBadge');
  const sidebarMonthPill = document.getElementById('sidebarMonthPill');
  const sidebarProgressText = document.getElementById('sidebarProgressText');
  const sidebarProgressFill = document.getElementById('sidebarProgressFill');
  const todayShortLabel = document.getElementById('todayShortLabel');
  const calendarMonthTitle = document.getElementById('calendarMonthTitle');
  const daysRemainingVal = document.getElementById('daysRemainingVal');
  const monthPctVal = document.getElementById('monthPctVal');
  const kpiMonthShort = document.getElementById('kpiMonthShort');
  const kpiDayTag = document.getElementById('kpiDayTag');
  const kpiTodoVal = document.getElementById('kpiTodoVal');
  const footerDateStamp = document.getElementById('footerDateStamp');

  if (sidebarDayBadge) sidebarDayBadge.textContent = `${todayDate}`;
  if (sidebarMonthPill) sidebarMonthPill.textContent = shortMonthFormatter.format(now);
  if (sidebarProgressText) {
    sidebarProgressText.textContent = `Hari ke-${todayDate} dari ${daysInMonth} hari`;
  }
  if (sidebarProgressFill) sidebarProgressFill.style.width = `${monthPct}%`;
  if (todayShortLabel) todayShortLabel.textContent = `Hari Ini · ${shortDateFormatter.format(now)}`;
  if (calendarMonthTitle) calendarMonthTitle.textContent = monthFormatter.format(now);
  if (daysRemainingVal) {
    daysRemainingVal.textContent = `${daysRemaining}`;
    daysRemainingVal.setAttribute('data-count', String(daysRemaining));
  }
  if (monthPctVal) monthPctVal.textContent = `${monthPct}%`;
  if (kpiMonthShort) kpiMonthShort.textContent = monthOnlyShortFormatter.format(now);
  if (kpiDayTag) kpiDayTag.textContent = `Hari ${todayDate}/${daysInMonth}`;
  if (footerDateStamp) footerDateStamp.textContent = `Aktif: ${fullDateFormatter.format(now)}`;

  // To-Do List, Google Calendar & Alarm state
  const TODO_STORAGE_KEY = 'r4_todos_v1';
  const ALARM_STORAGE_KEY = 'r4_alarm_enabled_v1';
  const todoForm = document.getElementById('todoForm');
  const todoInput = document.getElementById('todoInput');
  const todoTimeInput = document.getElementById('todoTimeInput');
  const todoListEl = document.getElementById('todoList');
  const todoCountPill = document.getElementById('todoCountPill');
  const alarmToggleBtn = document.getElementById('alarmToggleBtn');
  const alarmToggleLabel = document.getElementById('alarmToggleLabel');
  const testAlarmBtn = document.getElementById('testAlarmBtn');
  const alarmBanner = document.getElementById('alarmBanner');
  const alarmBannerTitle = document.getElementById('alarmBannerTitle');
  const stopAlarmBtn = document.getElementById('stopAlarmBtn');

  function getDateKey(year, month, day) {
    return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  }

  function loadTodosMap() {
    try {
      return JSON.parse(localStorage.getItem(TODO_STORAGE_KEY) || '{}');
    } catch {
      return {};
    }
  }

  function saveTodosMap(map) {
    localStorage.setItem(TODO_STORAGE_KEY, JSON.stringify(map));
  }

  let todosMap = loadTodosMap();
  let alarmEnabled = localStorage.getItem(ALARM_STORAGE_KEY) !== 'false';
  let activeAlarmInterval = null;
  let audioCtx = null;

  function playChime() {
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return;
      if (!audioCtx) audioCtx = new AudioContextClass();
      if (audioCtx.state === 'suspended') audioCtx.resume();

      const freqs = [587.33, 880, 1174.66];
      freqs.forEach((freq, idx) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        const start = audioCtx.currentTime + idx * 0.14;
        gain.gain.setValueAtTime(0.001, start);
        gain.gain.exponentialRampToValueAtTime(0.16, start + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.32);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(start);
        osc.stop(start + 0.34);
      });
    } catch {
      // Ignore audio errors if blocked by browser autoplay policy
    }
  }

  function stopAlarm() {
    if (activeAlarmInterval) {
      clearInterval(activeAlarmInterval);
      activeAlarmInterval = null;
    }
    if (alarmBanner) alarmBanner.hidden = true;
  }

  function triggerAlarm(title) {
    if (alarmBanner && alarmBannerTitle) {
      alarmBannerTitle.textContent = title;
      alarmBanner.hidden = false;
    }
    playChime();
    if (activeAlarmInterval) clearInterval(activeAlarmInterval);
    activeAlarmInterval = setInterval(playChime, 2600);

    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification('Pengingat Sales Review Hub · R4', {
        body: title,
        icon: 'favicon.svg',
      });
    }
  }

  function updateAlarmToggleUI() {
    if (!alarmToggleBtn || !alarmToggleLabel) return;
    alarmToggleBtn.classList.toggle('active', alarmEnabled);
    alarmToggleBtn.setAttribute('aria-pressed', alarmEnabled ? 'true' : 'false');
    alarmToggleLabel.textContent = alarmEnabled ? '🔔 Alarm Aktif' : '🔕 Alarm Mati';
  }

  if (alarmToggleBtn) {
    alarmToggleBtn.addEventListener('click', () => {
      alarmEnabled = !alarmEnabled;
      localStorage.setItem(ALARM_STORAGE_KEY, String(alarmEnabled));
      updateAlarmToggleUI();
      if (alarmEnabled && 'Notification' in window && Notification.permission === 'default') {
        Notification.requestPermission();
      }
      if (!alarmEnabled) stopAlarm();
    });
  }

  if (testAlarmBtn) {
    testAlarmBtn.addEventListener('click', () => {
      triggerAlarm('Tes Pengingat Sales Review Region 4');
    });
  }

  if (stopAlarmBtn) {
    stopAlarmBtn.addEventListener('click', stopAlarm);
  }

  updateAlarmToggleUI();

  function buildGoogleCalendarUrl(dateKey, task) {
    const [y, m, d] = dateKey.split('-');
    const baseDate = `${y}${m}${d}`;
    let datesParam = '';

    if (task.time && /^\d{2}:\d{2}$/.test(task.time)) {
      const [hh, mm] = task.time.split(':').map(Number);
      const startObj = new Date(Number(y), Number(m) - 1, Number(d), hh, mm, 0);
      const endObj = new Date(startObj.getTime() + 30 * 60000);
      const fmtLocal = (dt) =>
        `${dt.getFullYear()}${String(dt.getMonth() + 1).padStart(2, '0')}${String(dt.getDate()).padStart(2, '0')}T${String(dt.getHours()).padStart(2, '0')}${String(dt.getMinutes()).padStart(2, '0')}00`;
      datesParam = `${fmtLocal(startObj)}/${fmtLocal(endObj)}`;
    } else {
      const nextDay = new Date(Number(y), Number(m) - 1, Number(d) + 1);
      const nextStr = `${nextDay.getFullYear()}${String(nextDay.getMonth() + 1).padStart(2, '0')}${String(nextDay.getDate()).padStart(2, '0')}`;
      datesParam = `${baseDate}/${nextStr}`;
    }

    const params = new URLSearchParams({
      action: 'TEMPLATE',
      text: `[R4 Review] ${task.text}`,
      dates: datesParam,
      details: 'Pengingat tugas harian dari Sales Review Hub · Erajaya Region 4.',
    });
    return `https://calendar.google.com/calendar/render?${params.toString()}`;
  }

  function renderTodosForDay(day) {
    if (!todoListEl) return;
    const key = getDateKey(currentYear, currentMonth, day);
    const items = todosMap[key] || [];
    const doneCount = items.filter((t) => t.done).length;
    const ratio = `${doneCount}/${items.length}`;

    if (todoCountPill) todoCountPill.textContent = ratio;
    if (kpiTodoVal) kpiTodoVal.textContent = ratio;

    todoListEl.innerHTML = '';

    if (items.length === 0) {
      const empty = document.createElement('li');
      empty.className = 'todo-empty';
      empty.textContent = 'Belum ada tugas untuk tanggal ini. Tambahkan di atas.';
      todoListEl.appendChild(empty);
      return;
    }

    items.forEach((task) => {
      const li = document.createElement('li');
      li.className = `todo-item${task.done ? ' is-done' : ''}`;

      const left = document.createElement('div');
      left.className = 'todo-left';

      const check = document.createElement('input');
      check.type = 'checkbox';
      check.className = 'todo-check';
      check.checked = Boolean(task.done);
      check.setAttribute('aria-label', `Tandai selesai: ${task.text}`);
      check.addEventListener('change', () => {
        task.done = check.checked;
        saveTodosMap(todosMap);
        renderTodosForDay(selectedDay);
        renderCalendar();
      });

      const textWrap = document.createElement('div');
      textWrap.className = 'todo-text-wrap';

      const span = document.createElement('span');
      span.className = 'todo-text';
      span.textContent = task.text;
      textWrap.appendChild(span);

      if (task.time) {
        const timeTag = document.createElement('span');
        timeTag.className = 'todo-time-tag';
        timeTag.textContent = `⏰ ${task.time}`;
        textWrap.appendChild(timeTag);
      }

      left.appendChild(check);
      left.appendChild(textWrap);

      const actions = document.createElement('div');
      actions.className = 'todo-actions';

      const gcalLink = document.createElement('a');
      gcalLink.className = 'btn-gcal';
      gcalLink.href = buildGoogleCalendarUrl(key, task);
      gcalLink.target = '_blank';
      gcalLink.rel = 'noopener';
      gcalLink.title = 'Simpan ke Google Calendar';
      gcalLink.textContent = '📅 GCal';

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn-todo-del';
      delBtn.setAttribute('aria-label', `Hapus tugas: ${task.text}`);
      delBtn.textContent = '×';
      delBtn.addEventListener('click', () => {
        todosMap[key] = (todosMap[key] || []).filter((t) => t.id !== task.id);
        if (todosMap[key].length === 0) delete todosMap[key];
        saveTodosMap(todosMap);
        renderTodosForDay(selectedDay);
        renderCalendar();
      });

      actions.appendChild(gcalLink);
      actions.appendChild(delBtn);

      li.appendChild(left);
      li.appendChild(actions);
      todoListEl.appendChild(li);
    });
  }

  if (todoForm) {
    todoForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const text = (todoInput?.value || '').trim();
      if (!text) return;
      const time = todoTimeInput?.value || '';
      const key = getDateKey(currentYear, currentMonth, selectedDay);

      if (!todosMap[key]) todosMap[key] = [];
      todosMap[key].push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        text,
        time,
        done: false,
        triggeredMinute: '',
      });
      saveTodosMap(todosMap);

      if (todoInput) todoInput.value = '';
      if (todoTimeInput) todoTimeInput.value = '';

      if (time && alarmEnabled && 'Notification' in window && Notification.permission === 'default') {
        Notification.requestPermission();
      }

      renderTodosForDay(selectedDay);
      renderCalendar();
    });
  }

  function checkScheduledAlarms() {
    if (!alarmEnabled) return;
    const nowCheck = new Date();
    const todayKey = getDateKey(nowCheck.getFullYear(), nowCheck.getMonth(), nowCheck.getDate());
    const hhmm = `${String(nowCheck.getHours()).padStart(2, '0')}:${String(nowCheck.getMinutes()).padStart(2, '0')}`;
    const todayItems = todosMap[todayKey] || [];
    let changed = false;

    todayItems.forEach((task) => {
      if (!task.done && task.time === hhmm && task.triggeredMinute !== `${todayKey} ${hhmm}`) {
        task.triggeredMinute = `${todayKey} ${hhmm}`;
        changed = true;
        triggerAlarm(`${task.text} (${task.time})`);
      }
    });

    if (changed) saveTodosMap(todosMap);
  }
  setInterval(checkScheduledAlarms, 5000);

  // Calendar rendering (Monday-first)
  const calendarGrid = document.getElementById('calendarGrid');
  const selectedDateHeading = document.getElementById('selectedDateHeading');
  const selectedDateBadge = document.getElementById('selectedDateBadge');
  const selectedDayNumber = document.getElementById('selectedDayNumber');
  const selectedDateFull = document.getElementById('selectedDateFull');
  const selectedDateNote = document.getElementById('selectedDateNote');
  const resetTodayBtn = document.getElementById('resetTodayBtn');
  const jumpTodayBtn = document.getElementById('jumpTodayBtn');
  const todayPillBtn = document.getElementById('todayPillBtn');

  function updateSelectedDatePanel(day) {
    const picked = new Date(currentYear, currentMonth, day);
    const isToday = day === todayDate;
    const isPast = day < todayDate;

    if (selectedDayNumber) selectedDayNumber.textContent = String(day).padStart(2, '0');
    if (selectedDateFull) selectedDateFull.textContent = fullDateFormatter.format(picked);

    if (isToday) {
      if (selectedDateHeading) selectedDateHeading.textContent = 'Tanggal Aktif Hari Ini';
      if (selectedDateBadge) {
        selectedDateBadge.textContent = 'Hari Ini · Aktif';
        selectedDateBadge.style.background = 'rgba(116, 220, 168, 0.16)';
        selectedDateBadge.style.color = 'var(--good)';
      }
      if (selectedDateNote) {
        selectedDateNote.textContent = 'Review harian aktif untuk seluruh cabang Region 4.';
      }
    } else if (isPast) {
      if (selectedDateHeading) selectedDateHeading.textContent = `Arsip Tanggal ${day}`;
      if (selectedDateBadge) {
        selectedDateBadge.textContent = 'Selesai';
        selectedDateBadge.style.background = 'rgba(140, 199, 255, 0.16)';
        selectedDateBadge.style.color = 'var(--info)';
      }
      if (selectedDateNote) {
        selectedDateNote.textContent = `Menampilkan penanda tanggal ${shortDateFormatter.format(picked)} pada bulan berjalan.`;
      }
    } else {
      if (selectedDateHeading) selectedDateHeading.textContent = `Jadwal Tanggal ${day}`;
      if (selectedDateBadge) {
        selectedDateBadge.textContent = 'Mendatang';
        selectedDateBadge.style.background = 'rgba(242, 194, 107, 0.16)';
        selectedDateBadge.style.color = 'var(--warn)';
      }
      if (selectedDateNote) {
        selectedDateNote.textContent = `Tanggal mendatang pada periode ${monthFormatter.format(now)}.`;
      }
    }

    if (resetTodayBtn) {
      resetTodayBtn.classList.toggle('active', isToday);
    }
  }

  function renderCalendar() {
    if (!calendarGrid) return;
    calendarGrid.innerHTML = '';

    const firstDayJs = new Date(currentYear, currentMonth, 1).getDay();
    const leadingBlanks = (firstDayJs + 6) % 7;

    for (let i = 0; i < leadingBlanks; i++) {
      const blank = document.createElement('div');
      blank.className = 'cal-cell is-empty';
      blank.setAttribute('aria-hidden', 'true');
      calendarGrid.appendChild(blank);
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cal-cell';
      btn.textContent = String(day);
      btn.setAttribute('aria-label', `${day} ${monthFormatter.format(now)}`);

      if (day === todayDate) {
        btn.classList.add('is-today');
        btn.setAttribute('aria-current', 'date');
      }
      const dayKey = getDateKey(currentYear, currentMonth, day);
      if ((todosMap[dayKey] || []).some((t) => !t.done)) {
        btn.classList.add('has-todo');
      }
      if (day === selectedDay) {
        btn.classList.add('is-selected');
      }
      btn.setAttribute('aria-pressed', day === selectedDay ? 'true' : 'false');

      btn.addEventListener('click', () => {
        selectedDay = day;
        renderCalendar();
        updateSelectedDatePanel(day);
        renderTodosForDay(day);
      });

      calendarGrid.appendChild(btn);
    }
  }

  function selectToday() {
    selectedDay = todayDate;
    renderCalendar();
    updateSelectedDatePanel(todayDate);
    renderTodosForDay(todayDate);
  }

  if (resetTodayBtn) resetTodayBtn.addEventListener('click', selectToday);
  if (jumpTodayBtn) {
    jumpTodayBtn.addEventListener('click', () => {
      selectToday();
      document.getElementById('kalender-aktif')?.scrollIntoView({ behavior: 'smooth' });
    });
  }
  if (todayPillBtn) {
    todayPillBtn.addEventListener('click', () => {
      selectToday();
      document.getElementById('kalender-aktif')?.scrollIntoView({ behavior: 'smooth' });
    });
  }

  renderCalendar();
  updateSelectedDatePanel(selectedDay);
  renderTodosForDay(selectedDay);

  // Filter & Search for Dashboard Cards
  const filterTabs = document.querySelectorAll('.filter-tab');
  const dashCards = document.querySelectorAll('.dash-card');
  const searchInput = document.getElementById('searchInput');
  const emptyState = document.getElementById('emptyState');

  let activeFilter = 'all';
  let searchQuery = '';

  function applyFilters() {
    let visibleCount = 0;
    dashCards.forEach((card) => {
      const cat = card.getAttribute('data-category') || '';
      const keywords = (card.getAttribute('data-keywords') || '').toLowerCase();
      const text = card.textContent.toLowerCase();

      const matchesCategory = activeFilter === 'all' || cat === activeFilter;
      const matchesSearch =
        !searchQuery || keywords.includes(searchQuery) || text.includes(searchQuery);

      const show = matchesCategory && matchesSearch;
      card.classList.toggle('is-hidden', !show);
      if (show) visibleCount++;
    });

    if (emptyState) {
      emptyState.hidden = visibleCount > 0;
    }
  }

  filterTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      filterTabs.forEach((t) => t.classList.remove('active'));
      tab.classList.add('active');
      activeFilter = tab.getAttribute('data-filter') || 'all';
      applyFilters();
    });
  });

  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      searchQuery = e.target.value.trim().toLowerCase();
      applyFilters();
    });
  }

  // Sidebar & Mobile Tabbar active highlight + breadcrumb sync
  const navItems = document.querySelectorAll('.snav__item');
  const tabItems = document.querySelectorAll('.tabbar__item');
  const crumbCurrent = document.getElementById('crumbCurrent');

  navItems.forEach((item) => {
    item.addEventListener('click', () => {
      navItems.forEach((n) => n.classList.remove('active'));
      item.classList.add('active');
      const label = item.querySelector('.snav__text')?.textContent?.trim();
      if (crumbCurrent && label) crumbCurrent.textContent = label;
    });
  });

  tabItems.forEach((tab) => {
    tab.addEventListener('click', () => {
      tabItems.forEach((t) => t.classList.remove('active'));
      tab.classList.add('active');
    });
  });

  // Sorvo-style Choreographed GSAP Motion System
  function initSorvoMotion() {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || typeof window.gsap === 'undefined') return;

    const gsap = window.gsap;

    // 1. Character-split H1 entrance (Sorvo `ao`) — wrap words so words never break mid-word
    if (greetingTitle) {
      const raw = greetingTitle.textContent || '';
      greetingTitle.textContent = '';
      const frag = document.createDocumentFragment();
      const words = raw.split(' ');
      words.forEach((word, wIdx) => {
        const wordSpan = document.createElement('span');
        wordSpan.className = 'word';
        Array.from(word).forEach((ch) => {
          const span = document.createElement('span');
          span.className = 'ch';
          span.textContent = ch;
          wordSpan.appendChild(span);
        });
        frag.appendChild(wordSpan);
        if (wIdx < words.length - 1) {
          frag.appendChild(document.createTextNode(' '));
        }
      });
      greetingTitle.appendChild(frag);

      gsap.from(greetingTitle.querySelectorAll('.ch'), {
        yPercent: 115,
        rotation: 6,
        opacity: 0,
        duration: 0.85,
        ease: 'power4.out',
        stagger: 0.02,
        clearProps: 'transform,opacity',
      });
    }

    // 2. KPI tilt-clip entrance (Sorvo `uo`) + count-up
    const kpiCards = document.querySelectorAll('.kpi');
    if (kpiCards.length) {
      gsap.from(kpiCards, {
        y: 34,
        scale: 0.95,
        opacity: 0,
        rotation: (i) => (i % 2 === 0 ? -2.2 : 2.2),
        duration: 0.85,
        ease: 'back.out(1.4)',
        stagger: 0.07,
        clearProps: 'transform,opacity',
      });

      document.querySelectorAll('.kpi__val[data-count]').forEach((el) => {
        const target = Number(el.getAttribute('data-count') || '0');
        const counter = { val: 0 };
        gsap.to(counter, {
          val: target,
          duration: 1.1,
          ease: 'power3.out',
          onUpdate: () => {
            el.textContent = String(Math.round(counter.val));
          },
        });
      });
    }

    // 3. Iris clip-path card reveal (Sorvo `so`)
    const revealCards = document.querySelectorAll('[data-reveal]');
    if (revealCards.length) {
      gsap.from(revealCards, {
        y: 26,
        scale: 0.975,
        opacity: 0,
        clipPath: 'inset(10% 4% 10% 4% round 22px)',
        duration: 0.9,
        ease: 'expo.out',
        stagger: 0.08,
        clearProps: 'transform,opacity,clipPath',
      });
    }

    // 4. Staggered dashboard cards entrance
    if (dashCards.length) {
      gsap.from(dashCards, {
        y: 22,
        scale: 0.97,
        opacity: 0,
        duration: 0.72,
        ease: 'power3.out',
        stagger: 0.06,
        delay: 0.16,
        clearProps: 'transform,opacity',
      });
    }

    // 5. Hover lift (`[data-lift]`)
    document.querySelectorAll('[data-lift]').forEach((el) => {
      el.addEventListener('mouseenter', () => {
        gsap.to(el, { y: -4, duration: 0.35, ease: 'power3.out', overwrite: 'auto' });
      });
      el.addEventListener('mouseleave', () => {
        gsap.to(el, { y: 0, duration: 0.4, ease: 'power3.out', overwrite: 'auto' });
      });
    });

    // 6. Magnetic pointer attraction (`.magnetic`)
    document.querySelectorAll('.magnetic').forEach((btn) => {
      const xTo = gsap.quickTo(btn, 'x', { duration: 0.35, ease: 'power3.out' });
      const yTo = gsap.quickTo(btn, 'y', { duration: 0.35, ease: 'power3.out' });
      btn.addEventListener('mousemove', (e) => {
        const rect = btn.getBoundingClientRect();
        const dx = (e.clientX - (rect.left + rect.width / 2)) * 0.18;
        const dy = (e.clientY - (rect.top + rect.height / 2)) * 0.24;
        xTo(dx);
        yTo(dy);
      });
      btn.addEventListener('mouseleave', () => {
        xTo(0);
        yTo(0);
      });
    });
  }

  initSorvoMotion();
})();
