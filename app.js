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

  // Month stats & sidebar progress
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
  const footerDateStamp = document.getElementById('footerDateStamp');

  if (sidebarDayBadge) sidebarDayBadge.textContent = `${todayDate}`;
  if (sidebarMonthPill) sidebarMonthPill.textContent = shortMonthFormatter.format(now);
  if (sidebarProgressText) {
    sidebarProgressText.textContent = `Hari ke-${todayDate} dari ${daysInMonth} hari`;
  }
  if (sidebarProgressFill) sidebarProgressFill.style.width = `${monthPct}%`;
  if (todayShortLabel) todayShortLabel.textContent = `Hari Ini · ${shortDateFormatter.format(now)}`;
  if (calendarMonthTitle) calendarMonthTitle.textContent = monthFormatter.format(now);
  if (daysRemainingVal) daysRemainingVal.textContent = `${daysRemaining}`;
  if (monthPctVal) monthPctVal.textContent = `${monthPct}%`;
  if (footerDateStamp) footerDateStamp.textContent = `Aktif: ${fullDateFormatter.format(now)}`;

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
        selectedDateBadge.style.background = 'rgba(16, 185, 129, 0.18)';
        selectedDateBadge.style.color = '#065f46';
      }
      if (selectedDateNote) {
        selectedDateNote.textContent = 'Review harian aktif untuk seluruh cabang Region 4.';
      }
    } else if (isPast) {
      if (selectedDateHeading) selectedDateHeading.textContent = `Arsip Tanggal ${day}`;
      if (selectedDateBadge) {
        selectedDateBadge.textContent = 'Selesai';
        selectedDateBadge.style.background = 'rgba(14, 165, 233, 0.16)';
        selectedDateBadge.style.color = '#075985';
      }
      if (selectedDateNote) {
        selectedDateNote.textContent = `Menampilkan penanda tanggal ${shortDateFormatter.format(picked)} pada bulan berjalan.`;
      }
    } else {
      if (selectedDateHeading) selectedDateHeading.textContent = `Jadwal Tanggal ${day}`;
      if (selectedDateBadge) {
        selectedDateBadge.textContent = 'Mendatang';
        selectedDateBadge.style.background = 'rgba(245, 158, 11, 0.18)';
        selectedDateBadge.style.color = '#92400e';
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

    // 0 = Sun..6 = Sat -> convert to Monday-first (0 = Mon..6 = Sun)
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
      if (day === selectedDay) {
        btn.classList.add('is-selected');
      }
      btn.setAttribute('aria-pressed', day === selectedDay ? 'true' : 'false');

      btn.addEventListener('click', () => {
        selectedDay = day;
        renderCalendar();
        updateSelectedDatePanel(day);
      });

      calendarGrid.appendChild(btn);
    }
  }

  function selectToday() {
    selectedDay = todayDate;
    renderCalendar();
    updateSelectedDatePanel(todayDate);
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

  // Sidebar active highlight on click
  const navItems = document.querySelectorAll('.nav-item');
  navItems.forEach((item) => {
    item.addEventListener('click', () => {
      navItems.forEach((n) => n.classList.remove('active'));
      item.classList.add('active');
    });
  });
})();
