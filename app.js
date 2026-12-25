(() => {
  const HOUSES = ['sonya', 'mama', 'papa'];
  const KINDS = {
    hint: { label: 'Подсказка', img: 'key' },
    coupon: { label: 'Купон', img: 'coupon' },
    letter: { label: 'Письмо', img: 'letter' },
    task: { label: 'Задание', img: 'mitten' },
    photo: { label: 'Фото', img: 'photo' },
    main: { label: 'Главный подарок', img: 'gift' },
  };
  // Центр окна по горизонтали и верх по вертикали, в процентах ширины домика
  const PLACES = [[25, 61.2], [50, 61.2], [75, 61.2], [25, 86.2], [50, 86.2], [75, 86.2], [50, 26.6]];
  const STORE = 'semeynye-okoshki';

  const $ = (id) => document.getElementById(id);
  const root = document.documentElement;
  const scene = $('scene'), modal = $('modal'), sheet = $('sheet'), hero = $('hero'), body = $('body');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const desktop = matchMedia('(min-width: 900px)');
  const wait = (ms) => new Promise((done) => setTimeout(done, calm.matches ? 0 : ms));
  const icon = (name) => `<svg class="icon" aria-hidden="true"><use href="#i-${name}"/></svg>`;

  // Короткие предлоги не остаются в конце строки
  const tidy = (html) => html.replace(/(?<=^|[\s>«(])([а-яё]{1,2}) (?=[^\s<])/gi, '$1\u00a0');

  /* ---------- Семья и даты ---------- */
  const [year, month, first] = FAMILY.start.split('-').map(Number);
  const dateOf = (n) => new Date(year, month - 1, first + n - 1);
  const dateText = (n) => dateOf(n).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });
  const oneMonth = dateOf(1).getMonth() === dateOf(7).getMonth();
  $('period').textContent = `${first === 2 ? 'Со' : 'С'} ${oneMonth ? first : dateText(1)} по ${dateText(7)}`;
  $('surname').textContent = FAMILY.surname;
  document.title = `Семейные окошки ${FAMILY.surname}`;
  $('day-scale').innerHTML = Array.from({ length: 7 }, (_, i) => `<span>${dateOf(i + 1).getDate()}</span>`).join('');

  /* ---------- Состояние ---------- */
  // День считается от начала календаря, от 1 до 7. Вне праздников показываем третий.
  const passed = Math.floor((Date.now() - dateOf(1)) / 864e5) + 1;
  const today = passed >= 1 && passed <= 7 ? passed : 3;
  const state = { day: today, opened: [], used: [], done: [] };
  try {
    const saved = JSON.parse(localStorage.getItem(STORE));
    if (saved) {
      if (saved.day >= 1 && saved.day <= 7) state.day = Math.round(saved.day);
      for (const key of ['opened', 'used', 'done']) if (Array.isArray(saved[key])) state[key] = saved[key];
    }
  } catch {}
  const save = () => { try { localStorage.setItem(STORE, JSON.stringify(state)); } catch {} };
  const toggle = (list, id, on) => { state[list] = state[list].filter((x) => x !== id); if (on) state[list].push(id); save(); };

  let house = HOUSES.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'sonya';
  let busy = false;

  /* ---------- Окна ---------- */
  const houseEls = Object.fromEntries([...document.querySelectorAll('.house')].map((el) => [el.dataset.house, el]));
  const windows = {};
  for (const who of HOUSES) {
    windows[who] = SURPRISES[who].days.map((surprise, i) => {
      const n = i + 1, big = n === 7;
      const el = document.createElement('button');
      el.type = 'button';
      el.className = `win${big ? ' win--big' : ''}`;
      el.style.setProperty('--x', PLACES[i][0]);
      el.style.setProperty('--y', PLACES[i][1]);
      const leaf = (side) => `<span class="leaf leaf--${side}"><span class="leaf__front"></span><span class="leaf__back"></span>${side === 'l' ? `<span class="leaf__num">${n}</span>` : ''}</span>`;
      el.innerHTML = `<span class="win__light"></span><svg class="win__frame"><use href="#frame${big ? '-big' : ''}"/></svg>
        <span class="win__hole"></span><span class="win__leaves">${leaf('l')}${leaf('r')}</span>`;
      for (const part of el.children) part.setAttribute('aria-hidden', 'true');
      el.addEventListener('click', () => onWindow(who, n));
      houseEls[who].append(el);
      return el;
    });
  }

  const idOf = (who, n) => `${who}-${n}`;
  const statusOf = (who, n) => n > state.day ? 'locked' : state.opened.includes(idOf(who, n)) ? 'open' : 'available';
  const plural = (n, one, few, many) => n % 10 === 1 && n % 100 !== 11 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 > 20) ? few : many;
  const days = (n) => `${n} ${plural(n, 'день', 'дня', 'дней')}`;

  function render() {
    for (const who of HOUSES) {
      windows[who].forEach((el, i) => {
        const n = i + 1, status = statusOf(who, n);
        for (const s of ['locked', 'available', 'open']) el.classList.toggle(`is-${s}`, s === status);
        el.setAttribute('aria-label', `Окошко ${n}: ${status === 'locked' ? `откроется через ${days(n - state.day)}` : status === 'open' ? 'открыто, посмотреть сюрприз' : 'можно открыть'}`);
        const hole = el.querySelector('.win__hole');
        if (status === 'open' && !hole.firstChild) hole.innerHTML = `<img class="win__item" src="img/item-${KINDS[SURPRISES[who].days[i].type].img}-s.webp" width="128" height="128" alt="">`;
      });
    }
    const count = (who) => windows[who].filter((el) => el.classList.contains('is-open')).length;
    for (const tab of document.querySelectorAll('.tab')) {
      const n = count(tab.dataset.house);
      tab.querySelector('small').textContent = n === 7 ? 'всё открыто' : `${n} из 7`;
      tab.toggleAttribute('aria-current', tab.dataset.house === house);
      if (tab.dataset.house === house) tab.setAttribute('aria-current', 'page');
    }
    for (const el of document.querySelectorAll('.day-text')) el.textContent = dateText(state.day);
    const range = $('day-range');
    range.value = state.day;
    range.setAttribute('aria-valuetext', dateText(state.day));
    range.style.setProperty('--fill', `${(state.day - 1) / 6 * 100}%`);

    const ready = windows[house].map((el, i) => el.classList.contains('is-available') ? i + 1 : 0).filter(Boolean);
    const { of } = SURPRISES[house];
    const text = count(house) === 7 ? `В домике ${of} открыты все окошки`
      : ready.length > 1 ? `В домике ${of} светятся ${ready.length} ${plural(ready.length, 'окошко', 'окошка', 'окошек')}`
      : ready.length ? `В домике ${of} светится окошко ${ready[0]}`
      : 'Следующее окошко откроется завтра';
    if ($('hint').textContent !== text) $('hint').textContent = text;
  }

  /* ---------- Камера ---------- */
  function loadHouse(who) {
    const img = houseEls[who].querySelector('img');
    const ready = () => houseEls[who].classList.add('is-ready');
    if (img.dataset.src) {
      img.srcset = img.dataset.srcset; img.src = img.dataset.src;
      delete img.dataset.src; delete img.dataset.srcset;
    }
    // Если картинка не загрузилась, окна всё равно должны работать
    if (img.complete && img.src) ready();
    else { img.addEventListener('load', ready, { once: true }); img.addEventListener('error', ready, { once: true }); }
  }

  function goTo(who) {
    house = who;
    const i = HOUSES.indexOf(who);
    loadHouse(who);
    document.body.dataset.house = who;
    root.style.setProperty('--cam', i);
    $('tabs').style.setProperty('--at', i);
    for (const key of HOUSES) houseEls[key].inert = key !== who;
    hideToast();
    render();
  }
  addEventListener('hashchange', () => { const who = location.hash.slice(1); if (HOUSES.includes(who)) goTo(who); });

  // Свайп: сцена едет за пальцем и доезжает до ближайшего домика
  let drag = null, swiped = false;
  const onScene = (target) => !target.closest('.day, .tabs');
  scene.addEventListener('pointerdown', (e) => {
    swiped = false;
    if (e.isPrimary && e.button === 0 && onScene(e.target)) drag = { x: e.clientX, y: e.clientY, t: e.timeStamp, dx: 0, on: false };
  });
  addEventListener('pointermove', (e) => {
    if (!drag || !e.isPrimary) return;
    drag.dx = e.clientX - drag.x;
    if (!drag.on) {
      if (Math.abs(drag.dx) < 10 || Math.abs(drag.dx) < Math.abs(e.clientY - drag.y)) return;
      drag.on = swiped = true;
      scene.classList.add('is-dragging');
      HOUSES.forEach(loadHouse);
    }
    const from = HOUSES.indexOf(house);
    let cam = from - drag.dx / innerWidth;
    if (cam < 0 || cam > 2) cam = Math.min(2, Math.max(0, cam)) + (cam < 0 ? cam : cam - 2) * .25;
    root.style.setProperty('--cam', cam);
  });
  const endDrag = (e) => {
    if (!drag) return;
    const { on, dx, t } = drag;
    drag = null;
    if (!on) return;
    scene.classList.remove('is-dragging');
    const fast = Math.abs(dx) / (e.timeStamp - t) > .4;
    const shift = e.type === 'pointerup' && (Math.abs(dx) > innerWidth * .25 || fast) ? -Math.sign(dx) : 0;
    const who = HOUSES[Math.min(2, Math.max(0, HOUSES.indexOf(house) + shift))];
    if (who !== house) history.replaceState(null, '', `#${who}`);
    goTo(who);
  };
  addEventListener('pointerup', endDrag);
  addEventListener('pointercancel', endDrag);
  scene.addEventListener('dragstart', (e) => e.preventDefault());
  scene.addEventListener('click', (e) => { if (swiped) { e.stopPropagation(); e.preventDefault(); swiped = false; } }, true);

  /* ---------- Параллакс ---------- */
  const layers = [...document.querySelectorAll('.layer')].map((el) => ({ el, depth: Number(el.dataset.depth) }));
  const aim = { x: 0, y: 0 }, at = { x: 0, y: 0 };
  let frame = 0;
  function tick() {
    at.x += (aim.x - at.x) * .09;
    at.y += (aim.y - at.y) * .09;
    const scroll = Math.min(scrollY, scene.offsetHeight);
    for (const { el, depth } of layers) {
      // Дальние слои при прокрутке отстают сильнее ближних
      el.style.transform = `translate3d(${(-at.x * depth).toFixed(2)}px, ${(-at.y * depth * .4 + scroll * (34 - depth) / 90).toFixed(2)}px, 0)`;
    }
    frame = Math.abs(aim.x - at.x) + Math.abs(aim.y - at.y) > .002 ? requestAnimationFrame(tick) : 0;
  }
  const wake = () => { if (!frame && !calm.matches) frame = requestAnimationFrame(tick); };
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
    scene.addEventListener('pointermove', (e) => {
      aim.x = e.clientX / innerWidth - .5; aim.y = e.clientY / innerHeight - .5; wake();
    });
    scene.addEventListener('pointerleave', () => { aim.x = aim.y = 0; wake(); });
  }
  addEventListener('scroll', () => { if (scrollY <= scene.offsetHeight) wake(); }, { passive: true });

  /* ---------- Сообщения ---------- */
  let toastTimer;
  const hideToast = () => $('toast').classList.remove('is-on');
  function say(text) {
    clearTimeout(toastTimer);
    $('toast').textContent = tidy(text);
    $('toast').classList.add('is-on');
    toastTimer = setTimeout(hideToast, 4200);
  }
  const EXCUSES = ['Подглядывать нельзя, даже маме.', 'Ставни держат крепко, мы проверяли.', 'Сюрприз ещё причёсывается.', 'Кот тоже ждёт, и ничего.'];

  /* ---------- Открытие ---------- */
  async function onWindow(who, n) {
    if (busy) return;
    const el = windows[who][n - 1], status = statusOf(who, n);
    if (status === 'locked') {
      el.classList.remove('is-shaking');
      void el.offsetWidth;
      el.classList.add('is-shaking');
      const left = n - state.day;
      say(`Окошко ${n} откроется ${left === 1 ? 'завтра, остался 1 день' : `через ${days(left)}`}. ${EXCUSES[n % EXCUSES.length]}`);
      return;
    }
    busy = true;
    hideToast();
    const surprise = SURPRISES[who].days[n - 1];
    const image = new Image();
    image.src = `img/item-${KINDS[surprise.type].img}.webp`;
    if (status === 'available') {
      toggle('opened', idOf(who, n), true);
      render();
      await wait(520);
    }
    showCard(who, n, el);
    busy = false;
  }

  let opener = null, animations = [];
  const play = (el, frames, options) => {
    if (calm.matches) return null;
    const a = el.animate(frames, { fill: 'backwards', ...options });
    animations.push(a);
    return a;
  };

  function showCard(who, n, el) {
    const s = SURPRISES[who].days[n - 1], kind = KINDS[s.type];
    opener = el;
    animations.forEach((a) => a.cancel());
    animations = [];
    sheet.className = `sheet sheet--${s.type}`;
    sheet.style.transform = '';
    hero.innerHTML = s.type === 'photo'
      ? `<div class="shot shot--${s.crop}"><img src="img/family.webp" width="1080" height="864" alt="${s.alt}"></div>`
      : `<img src="img/item-${kind.img}.webp" width="560" height="560" alt="">`;
    fillCard(s, idOf(who, n), kind);
    modal.showModal();
    body.scrollTop = 0;
    $('close').focus({ preventScroll: true });
    requestAnimationFrame(() => modal.classList.add('is-in'));

    // Предмет вылетает из окошка и садится на своё место в карточке
    const thing = hero.firstElementChild;
    const from = el.querySelector('.win__hole').getBoundingClientRect(), to = thing.getBoundingClientRect();
    const dx = from.left + from.width / 2 - to.left - to.width / 2, dy = from.top + from.height / 2 - to.top - to.height / 2;
    const size = from.width / to.width;
    play(thing, [
      { transform: `translate(${dx}px, ${dy}px) scale(${size})`, opacity: 0, easing: 'ease-out' },
      { transform: `translate(${dx * .9}px, ${dy - 40}px) scale(${size * 1.5})`, opacity: 1, offset: .28, easing: 'cubic-bezier(.5, 0, .2, 1)' },
      { transform: 'none', opacity: 1 },
    ], { duration: 850 });
    const main = s.type === 'main';
    play(sheet.querySelector('.sheet__bg'), main ? [{ opacity: 0 }, { opacity: 1 }] : [{ transform: 'translateY(105%)' }, { transform: 'none' }], { duration: 560, delay: 180, easing: 'cubic-bezier(.22, .8, .24, 1)' });
    for (const part of [body, $('close'), sheet.querySelector('.sheet__grip')]) {
      play(part, [{ opacity: 0, transform: 'translateY(32px)' }, { opacity: 1, transform: 'none' }], { duration: 420, delay: 440, easing: 'cubic-bezier(.22, .8, .24, 1)' });
    }
  }

  function fillCard(source, id, kind) {
    const s = Object.fromEntries(Object.entries(source).map(([key, v]) => [key, Array.isArray(v) ? v.map(tidy) : tidy(v)]));
    const label = `<p class="kind">${kind.label}</p>`, title = `<h2 id="card-title">${s.title}</h2>`;
    if (s.type === 'hint') {
      body.innerHTML = `${label}${title}<p>${s.text}</p><div aria-live="polite"></div><button class="btn" type="button">Подсказать точнее</button>`;
      body.querySelector('.btn').addEventListener('click', (e) => {
        const box = body.querySelector('[aria-live]');
        box.innerHTML = `<p class="answer">${s.answer}</p>`;
        play(box.firstChild, [{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { duration: 250, easing: 'ease-out' });
        e.target.remove();
        $('close').focus({ preventScroll: true });
      });
    } else if (s.type === 'coupon') {
      const draw = (stamped) => {
        const used = state.used.includes(id);
        body.innerHTML = `<div class="${used ? 'is-used' : ''}">${label}<div class="coupon"><div class="coupon__value">${s.value}</div><div class="coupon__cut"></div></div>${title}<p>${s.text}</p>
          ${used ? '<p class="stamp">Использован</p>' : ''}
          <button class="btn${used ? ' btn--back' : ''}" type="button">${used ? `${icon('back')}Вернуть купон` : 'Использовать'}</button></div>`;
        const btn = body.querySelector('.btn');
        btn.addEventListener('click', () => { toggle('used', id, !used); draw(true); });
        if (stamped) {
          btn.focus({ preventScroll: true });
          if (used) play(body.querySelector('.stamp'), [{ opacity: 0, transform: 'rotate(12deg) scale(1.8)' }, { opacity: 1, transform: 'rotate(4deg)' }], { duration: 240, easing: 'cubic-bezier(.3, 0, .2, 1)' });
        }
      };
      draw(false);
    } else if (s.type === 'letter') {
      body.innerHTML = `<div class="letter">${label}${title}${s.text.map((p) => `<p>${p}</p>`).join('')}<p class="letter__sign">${s.sign}</p></div>`;
    } else if (s.type === 'task') {
      body.innerHTML = `${label}${title}<p>${s.text}</p><ul class="steps">${s.steps.map((step, i) => `<li><label class="step"><input type="checkbox" value="${id}-${i}"${state.done.includes(`${id}-${i}`) ? ' checked' : ''}><span class="step__box">${icon('check')}</span><span>${step}</span></label></li>`).join('')}</ul>`;
      body.querySelector('.steps').addEventListener('change', (e) => toggle('done', e.target.value, e.target.checked));
    } else if (s.type === 'main') {
      body.innerHTML = `${label}${title}<p>${s.text}</p><button class="btn" type="button">Ура!</button>`;
      body.querySelector('.btn').addEventListener('click', closeCard);
    } else {
      body.innerHTML = `${label}${title}<p>${s.text}</p>`;
    }
  }

  let closing = false;
  async function closeCard() {
    if (closing || !modal.open) return;
    closing = true;
    modal.classList.remove('is-in');
    if (!calm.matches) {
      const start = sheet.style.transform || 'none';
      const end = desktop.matches ? { transform: 'translateY(24px)', opacity: 0 } : { transform: `translateY(${sheet.offsetHeight + 120}px)`, opacity: 1 };
      const a = sheet.animate([{ transform: start, opacity: 1 }, end], { duration: 260, easing: 'cubic-bezier(.4, 0, .8, .4)', fill: 'forwards' });
      await a.finished;
      modal.close();
      a.cancel();
    } else modal.close();
    sheet.style.transform = '';
    opener?.focus({ preventScroll: true });
    closing = false;
    if (windows[house].every((el) => el.classList.contains('is-open'))) say(document.querySelectorAll('.win:not(.is-open)').length ? 'Семь из семи! Загляните к соседям, там тоже есть что открыть.' : 'Все 21 окошко открыты. Можно пить чай.');
  }
  $('close').addEventListener('click', closeCard);
  modal.addEventListener('cancel', (e) => { e.preventDefault(); closeCard(); });
  modal.addEventListener('click', (e) => { if (e.target === modal) closeCard(); });

  // Смахнуть карточку вниз. Длинный текст внутри при этом прокручивается
  let pull = null;
  sheet.addEventListener('pointerdown', (e) => {
    if (desktop.matches || !e.isPrimary || e.target.closest('button, label')) return;
    pull = { y: e.clientY, t: e.timeStamp, dy: 0, top: body.scrollTop, inBody: body.contains(e.target) };
    sheet.setPointerCapture(e.pointerId);
  });
  sheet.addEventListener('pointermove', (e) => {
    if (!pull) return;
    const dy = e.clientY - pull.y;
    if (pull.inBody && body.scrollHeight > body.clientHeight) body.scrollTop = pull.top - dy;
    pull.dy = Math.max(0, dy - (pull.inBody ? pull.top : 0));
    sheet.style.transform = pull.dy ? `translateY(${pull.dy}px)` : '';
  });
  const endPull = (e) => {
    if (!pull) return;
    const { dy, t } = pull;
    pull = null;
    if (e.type === 'pointerup' && (dy > 120 || (dy > 32 && dy / (e.timeStamp - t) > .5))) return closeCard();
    if (dy) play(sheet, [{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 250, easing: 'ease-out' });
    sheet.style.transform = '';
  };
  sheet.addEventListener('pointerup', endPull);
  sheet.addEventListener('pointercancel', endPull);

  /* ---------- День и сброс ---------- */
  const dayBox = $('day'), dayToggle = $('day-toggle');
  const setPanel = (on) => { dayBox.classList.toggle('is-open', on); dayToggle.setAttribute('aria-expanded', on); };
  dayToggle.addEventListener('click', () => setPanel(!dayBox.classList.contains('is-open')));
  addEventListener('pointerdown', (e) => { if (!e.target.closest('.day')) setPanel(false); });
  dayBox.addEventListener('keydown', (e) => { if (e.key === 'Escape' && dayBox.classList.contains('is-open')) { setPanel(false); dayToggle.focus(); } });
  $('day-range').addEventListener('input', (e) => { state.day = Number(e.target.value); save(); hideToast(); render(); });
  $('reset').addEventListener('click', () => {
    Object.assign(state, { opened: [], used: [], done: [] });
    save(); render(); setPanel(false);
    if (!desktop.matches) dayToggle.focus({ preventScroll: true });
    say('Все окошки закрыты. Можно начинать сначала.');
  });

  /* ---------- Старт ---------- */
  // Лес и снег: один рисунок, повторённый зеркально. Повторов столько, чтобы хватило
  // от первого домика до последнего на экране любой ширины, даже если тянуть за край.
  const TRACKS = [['forest', 'forest', 1440, 352, .35], ['front', 'snow-front', 1440, 315, 1.3]];
  function fillTracks() {
    for (const [id, img, w, h, speed] of TRACKS) {
      const box = $(id), tile = box.offsetHeight * w / h - 1;
      const left = Math.ceil(innerWidth * .3 * speed / tile / 2) * 2; // чётное число: зеркальность не сбивается
      const count = left + Math.ceil((innerWidth * (1.2 + 2.3 * speed) + 80) / tile);
      if (box.children.length !== count) box.innerHTML = `<img src="img/${img}.webp" width="${w}" height="${h}" alt="">`.repeat(count);
      box.style.marginLeft = `${-left * tile}px`;
    }
  }
  fillTracks();
  addEventListener('resize', fillTracks);
  scene.classList.add('is-dragging'); // первый кадр без переезда камеры
  goTo(house);
  requestAnimationFrame(() => requestAnimationFrame(() => scene.classList.remove('is-dragging')));
  const rest = () => HOUSES.forEach(loadHouse);
  if (document.readyState === 'complete') setTimeout(rest, 600); else addEventListener('load', () => setTimeout(rest, 600));
})();
