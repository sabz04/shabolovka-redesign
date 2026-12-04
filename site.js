window.addEventListener('pagereveal', (event) => {
  document.documentElement.toggleAttribute('data-view-enter', Boolean(event.viewTransition));
  event.viewTransition?.ready.catch(() => {});
  const activation = window.navigation?.activation;
  document.documentElement.toggleAttribute('data-history-back',
    Boolean(activation?.from && activation.entry && activation.navigationType === 'traverse'
      && activation.from.index > activation.entry.index));
});

const pagePresented = new Promise((resolve) => {
  if (!('onpagereveal' in window)) {
    resolve();
    return;
  }
  window.addEventListener('pagereveal', (event) => {
    if (event.viewTransition) event.viewTransition.finished.then(resolve, resolve);
    else resolve();
  }, { once: true });
});

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const backToTop = document.querySelector('[data-back-top]');
if (backToTop) {
  function updateBackToTop() { backToTop.hidden = scrollY < 720; }
  window.addEventListener('scroll', updateBackToTop, { passive: true });
  updateBackToTop();
}

const runningAnimations = new WeakMap();
function animateUpdate(target) {
  if (reducedMotion.matches || !target?.animate) return;
  runningAnimations.get(target)?.cancel();
  const animation = target.animate(
    [{ opacity: .63, transform: 'translateY(4px)' }, { opacity: 1, transform: 'none' }],
    { duration: 185, easing: 'cubic-bezier(.21,.71,.24,1)' },
  );
  runningAnimations.set(target, animation);
}

const menu = document.querySelector('[data-menu]');
const nav = document.querySelector('#primary-nav');
if (menu && nav) {
  const compactLayout = matchMedia('(max-width: 1010px)');
  const sections = [...nav.querySelectorAll('[data-nav-group]')].map((group) => ({
    group, button: group.querySelector('[data-nav-expand]'), panel: group.querySelector('.nav-drop'),
  }));
  function showSection(target = null) {
    for (const section of sections) {
      const active = section === target;
      section.button.setAttribute('aria-expanded', String(active));
      section.panel.hidden = !active;
    }
  }
  function showMenu(open) {
    menu.setAttribute('aria-expanded', String(open));
    nav.inert = compactLayout.matches && !open;
    if (!open) showSection();
  }
  menu.hidden = false;
  showMenu(false);
  for (const section of sections) {
    section.button.hidden = false;
    const parentLink = section.group.querySelector('.nav-group-label a');
    section.button.addEventListener('click', () => showSection(section.panel.hidden ? section : null));
    parentLink.addEventListener('pointerenter', (event) => {
      if (!compactLayout.matches && event.pointerType === 'mouse') showSection(section);
    });
    section.group.addEventListener('pointerleave', (event) => {
      if (!compactLayout.matches && event.pointerType === 'mouse' && !section.group.contains(document.activeElement)) {
        if (!section.panel.hidden) showSection();
      }
    });
  }
  menu.addEventListener('click', () => showMenu(menu.getAttribute('aria-expanded') === 'false'));
  nav.addEventListener('click', (event) => {
    if (event.target.closest('a')) showMenu(false);
  });
  document.addEventListener('click', (event) => {
    if (!nav.contains(event.target) && !menu.contains(event.target)) showMenu(false);
  });
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    const openSection = sections.find((section) => !section.panel.hidden);
    if (openSection) {
      showSection();
      openSection.button.focus();
    } else if (menu.getAttribute('aria-expanded') === 'true') {
      showMenu(false);
      menu.focus();
    }
  });
  compactLayout.addEventListener('change', () => showMenu(false));
}

for (const sidebar of document.querySelectorAll('[data-sidebar-fold]')) {
  const narrow = matchMedia('(max-width: 765px)');
  function updateSidebar() { sidebar.open = !narrow.matches; }
  updateSidebar();
  narrow.addEventListener('change', updateSidebar);
}

function element(tag, value = '', className = '') {
  const part = document.createElement(tag);
  part.textContent = value;
  if (className) part.className = className;
  return part;
}

if (!reducedMotion.matches && 'IntersectionObserver' in window) {
  const reveal = new IntersectionObserver((entries, observer) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('reveal-active');
      observer.unobserve(entry.target);
    }
  }, { threshold: .12 });
  for (const scene of document.querySelectorAll('[data-reveal]:not(.page-intro)')) {
    if (scene.getBoundingClientRect().top > innerHeight - 80) reveal.observe(scene);
  }
}

for (const carousel of document.querySelectorAll('[data-carousel]')) {
  const track = carousel.querySelector('.parish-track');
  const items = [...track.querySelectorAll('.parish-slide')];
  const tools = carousel.querySelector('[data-carousel-tools]');
  const previous = tools.querySelector('[data-carousel-prev]');
  const next = tools.querySelector('[data-carousel-next]');
  if (items.length < 2) continue;

  function updateCarousel() {
    const end = track.scrollWidth - track.clientWidth;
    tools.hidden = end <= 2;
    previous.disabled = track.scrollLeft <= 2;
    next.disabled = track.scrollLeft >= end - 2;
  }

  function go(direction) {
    const step = items[1].offsetLeft - items[0].offsetLeft;
    track.scrollTo({
      left: (Math.round(track.scrollLeft / step) + direction) * step,
      behavior: reducedMotion.matches ? 'instant' : 'smooth',
    });
  }

  previous.addEventListener('click', () => go(-1));
  next.addEventListener('click', () => go(1));
  track.addEventListener('scroll', updateCarousel, { passive: true });
  window.addEventListener('resize', updateCarousel);
  updateCarousel();
}

const monthSelect = document.querySelector('[data-archive-select]');
if (monthSelect) {
  monthSelect.addEventListener('change', () => {
    if (monthSelect.value) location.href = monthSelect.value;
  });
}

function installEmbeds() {
  for (const button of document.querySelectorAll('[data-embed-url]')) {
    button.addEventListener('click', () => {
      const frame = element('iframe');
      frame.src = button.dataset.embedUrl;
      frame.title = button.dataset.embedTitle;
      frame.allow = 'fullscreen; picture-in-picture; encrypted-media';
      frame.allowFullscreen = true;
      frame.referrerPolicy = 'strict-origin-when-cross-origin';
      button.replaceWith(frame);
      animateUpdate(frame);
      frame.focus();
    }, { once: true });
  }
}
installEmbeds();

function installPhotos() {
  if (!document.querySelector('[data-photo]')) return;
  const dialog = element('dialog', '', 'media-dialog on-dark');
  dialog.setAttribute('aria-label', 'Просмотр фотографий');
  const img = element('img');
  const controls = element('div', '', 'media-controls');
  const prev = element('button', 'Предыдущая');
  const next = element('button', 'Следующая');
  const close = element('button', 'Закрыть');
  const count = element('span', '', 'media-count');
  count.setAttribute('aria-live', 'polite');
  controls.append(prev, count, next, close);
  dialog.append(img, controls);
  document.body.append(dialog);
  let group = [];
  let active = 0;
  let trigger;

  function show(index) {
    active = (index + group.length) % group.length;
    const link = group[active];
    img.src = link.href;
    img.alt = link.querySelector('img')?.alt || 'Фотография прихода';
    count.textContent = `${active + 1} из ${group.length}`;
    if (dialog.open) animateUpdate(img);
  }
  prev.addEventListener('click', () => show(active - 1));
  next.addEventListener('click', () => show(active + 1));
  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => trigger?.focus());
  dialog.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowLeft') show(active - 1);
    if (event.key === 'ArrowRight') show(active + 1);
  });
  document.addEventListener('click', (event) => {
    const link = event.target.closest('[data-photo]');
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (!dialog.showModal) return;
    event.preventDefault();
    trigger = link;
    group = [...(link.closest('.photo-grid, .prose') ?? document).querySelectorAll('[data-photo]')];
    show(group.indexOf(link));
    prev.hidden = next.hidden = group.length < 2;
    dialog.showModal();
    close.focus();
  });
}
installPhotos();

const print = document.querySelector('[data-print]');
if (print) print.addEventListener('click', () => window.print());
const copy = document.querySelector('[data-copy-bank]');
if (copy) {
  copy.addEventListener('click', async () => {
    const rows = [...document.querySelectorAll('.bank-list > div')];
    const value = rows.map((row) => row.querySelector('dt').textContent + ': ' + row.querySelector('dd').textContent).join('\n');
    const status = document.querySelector('[data-copy-status]');
    try {
      await navigator.clipboard.writeText(value);
      status.textContent = 'Реквизиты скопированы.';
    } catch {
      const range = document.createRange();
      range.selectNodeContents(document.querySelector('.bank-list'));
      const selection = getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      status.textContent = 'Реквизиты выделены. Их можно скопировать вручную.';
    }
  });
}

if (typeof parishSchedule !== 'undefined') {
  const preview = document.querySelector('[data-next-services]');
  const list = document.querySelector('[data-day-list]');
  const calendar = document.querySelector('[data-calendar]');
  const filters = [...document.querySelectorAll('[data-period]')];
  const isoMoscow = new Intl.DateTimeFormat('sv-SE', { timeZone:'Europe/Moscow', year:'numeric', month:'2-digit', day:'2-digit' });
  const weekday = new Intl.DateTimeFormat('ru', { weekday:'long', timeZone:'UTC' });
  const today = isoMoscow.format(new Date());
  const monthNames = ['янв','фев','мар','апр','май','июн','июл','авг','сен','окт','ноя','дек'];
  const dateFor = (day) => new Date(day.date + 'T12:00:00Z');
  const dateLabel = (day) => dateFor(day).toLocaleDateString('ru',{day:'numeric',month:'long',timeZone:'UTC'});
  const official = 'http://www.hram-na-shabolovke.ru/raspisanie-bogosluzhenij/';
  const hasService = (day) => day.services.some(([, detail]) => !/при[её]м записок/i.test(detail));

  function dayElement(day, compact) {
    const date = dateFor(day);
    const current = day.date === today;
    const dayName = weekday.format(date);
    const dayLabel = dayName[0].toUpperCase()+dayName.slice(1);
    const card = element('article', '', (compact ? 'day-card' : 'day-row') + (current ? ' is-today' : ''));
    const head = element('div', '', 'day-head');
    const time = element('time', '', 'day-date');
    time.dateTime = day.date;
    time.append(element('strong', String(date.getUTCDate())), element('small', monthNames[date.getUTCMonth()]));
    const title = element('div');
    if (day.title || current) {
      title.append(element('span', current ? (day.title ? 'Сегодня, '+dayName : 'Сегодня') : dayLabel, 'day-weekday'));
    }
    title.append(element(compact ? 'h3' : 'h2', day.title || dayLabel));
    if (!compact && day.memory) title.append(element('p', day.memory));
    head.append(time, title);
    const events = element('ul', '', 'event-list');
    for (const [hour, details] of day.services) {
      const line = element('li');
      const words = compact ? details.replace(/\s*\((?:о\.|диак\.|вс[её] духовенство)[^)]*\)/giu, '').replace(/^(Исповедь\..+) Исповедь\.$/iu,'$1') : details;
      line.append(element('span', hour, 'event-time'), element('span', words));
      events.append(line);
    }
    card.append(head, events);
    if (compact) {
      const link = element('a', 'Этот день', 'button button-line day-link');
      link.href = preview.dataset.nextServices + '?date=' + encodeURIComponent(day.date) + '#schedule-list';
      link.setAttribute('aria-label', 'Расписание на ' + dateLabel(day));
      card.append(link);
    }
    return card;
  }

  function renderDays(container, days, compact = false) {
    if (!days.length) {
      const note = element('p', 'Это расписание завершилось. ', 'status');
      const link = element('a', 'Открыть актуальные даты', 'text-link');
      link.href = official;
      note.append(link);
      container.replaceChildren(note);
      return;
    }
    container.replaceChildren(...days.map((day) => dayElement(day, compact)));
  }
  if (preview) renderDays(preview, parishSchedule.filter((day) => day.date >= today && hasService(day)).slice(0,3), true);
  if (list && calendar) {
    const queryDate = new URLSearchParams(location.search).get('date');
    const heading = document.querySelector('[data-schedule-title]');
    let selected = parishSchedule.find((day) => day.date === queryDate) ?? null;
    let period = selected ? 'date' : 'upcoming';
    const titles = { upcoming: 'Ближайшие богослужения', all: 'Расписание на месяц', weekend: 'Субботы и воскресенья' };
    const dates = [];
    function selectedDays() {
      if (period === 'date') return [selected];
      if (period === 'upcoming') return parishSchedule.filter((day) => day.date >= today);
      if (period === 'weekend') return parishSchedule.filter((day) => [0,6].includes(dateFor(day).getUTCDay()));
      return parishSchedule;
    }
    function render(update = false) {
      for (const button of filters) button.setAttribute('aria-pressed',String(button.dataset.period === period));
      for (const [button, day] of dates) button.setAttribute('aria-pressed', String(period === 'date' && day === selected));
      heading.textContent = period === 'date' ? dateLabel(selected) : titles[period];
      renderDays(list, selectedDays());
      if (update) animateUpdate(list);
    }
    function replaceDateParam(day) {
      const url = new URL(location.href);
      if (day) url.searchParams.set('date', day.date);
      else url.searchParams.delete('date');
      try { history.replaceState(history.state,'',url); } catch {}
    }
    function installCalendar() {
      const buttons = ['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map((name) => element('abbr',name));
      const offset = (dateFor(parishSchedule[0]).getUTCDay()+6)%7;
      for (let i=0;i<offset;i++) buttons.push(element('span'));
      for (const day of parishSchedule) {
        const date = dateFor(day);
        const button = element('button', date.getUTCMonth() === 0 ? '1 янв' : String(date.getUTCDate()), day.date === today ? 'today' : '');
        button.type = 'button';
        button.setAttribute('aria-label', dateLabel(day));
        dates.push([button, day]);
        button.addEventListener('click', () => {
          selected = day;
          period = 'date';
          replaceDateParam(day);
          render(true);
          if (matchMedia('(max-width: 810px)').matches) {
            heading.scrollIntoView({ behavior: reducedMotion.matches ? 'instant' : 'smooth' });
          }
        });
        if (date.getUTCMonth() === 0) {
          const line = element('div','','calendar-next');
          line.append(button);
          buttons.push(line);
        } else {
          buttons.push(button);
        }
      }
      calendar.replaceChildren(...buttons);
    }
    for (const button of filters) button.addEventListener('click', () => {
      if (period === button.dataset.period) return;
      period = button.dataset.period;
      replaceDateParam(null);
      render(true);
    });
    installCalendar();
    render();
    pagePresented.then(() => document.querySelector('.schedule-controls').removeAttribute('data-awaiting-page'));
  }
}

const form = document.querySelector('[data-search]');
if (form && typeof parishIndex !== 'undefined') {
  const query = form.querySelector('input');
  const list = document.querySelector('[data-search-results]');
  const status = document.querySelector('[data-search-status]');
  const more = document.querySelector('[data-search-more]');
  const normalized = (value) => value.toLocaleLowerCase('ru').replaceAll('ё','е');
  let matches = [];
  let count = 0;
  function showMore(animate = false) {
    for (const entry of matches.slice(count,count+20)) {
      const row = element('li');
      const title = element('a', entry.title);
      title.href = entry.path;
      const label = element('p', entry.type + (entry.date ? ' · ' + entry.date : ''));
      row.append(title,label);
      if (entry.summary) row.append(element('p',entry.summary));
      list.append(row);
    }
    count += 20;
    more.hidden = count >= matches.length;
    if (animate && matches.length) animateUpdate(list);
  }
  function search(value, animate = false) {
    const terms = normalized(value).match(/[\p{L}\p{N}]+/gu) ?? [];
    count = 0;
    list.replaceChildren();
    more.hidden = true;
    if (!terms.length) {
      status.textContent = 'Введите слово или название страницы.';
      return;
    }
    matches = parishIndex.map((entry) => {
      const title = normalized(entry.title);
      const body = normalized(entry.text);
      let score = 0;
      for (const term of terms) {
        if (title.includes(term)) score += 4;
        else if (body.includes(term)) score += 1;
        else return null;
      }
      return {entry,score};
    }).filter(Boolean).sort((a,b) => b.score-a.score).map((match) => match.entry);
    status.textContent = matches.length ? 'Найдено: ' + matches.length : 'Совпадений нет. Попробуйте другое слово.';
    showMore(animate);
  }
  query.value = new URLSearchParams(location.search).get('q') ?? '';
  search(query.value);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const params = new URLSearchParams();
    if (query.value.trim()) params.set('q',query.value.trim());
    try { history.replaceState(null,'',location.pathname+(params.size ? '?'+params : '')); } catch {}
    search(query.value, true);
  });
  more.addEventListener('click', () => showMore(true));
}
