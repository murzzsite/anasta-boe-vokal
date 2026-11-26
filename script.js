const LEAD_ENDPOINT = 'https://lead-relay.leestygpt.workers.dev/lead/423CHR73QA';
// Ссылка на бота (гайд-игра), перенесён на аккаунт клиента. Если изменится, поменять только здесь.
const BOT_LINK = 'https://t.me/Anastabbot';

(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  const ease = k => k * k * (3 - 2 * k);
  const seg = (p, a, b) => ease(clamp((p - a) / (b - a)));
  const ROSE = '#D01553', INK = '#141824', LINE = '#C9D1E0';

  $$('[data-bot]').forEach(a => { a.href = BOT_LINK; });
  const yearEl = $('#year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  /* шапка и меню */
  const header = $('#header');
  const onScroll = () => header && header.classList.toggle('scrolled', scrollY > 8);
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();
  const burger = $('#burger'), nav = $('#nav');
  const closeNav = () => { burger.classList.remove('is-open'); nav.classList.remove('is-open'); burger.setAttribute('aria-expanded', 'false'); };
  burger && burger.addEventListener('click', () => {
    const o = burger.classList.toggle('is-open');
    nav.classList.toggle('is-open', o);
    burger.setAttribute('aria-expanded', String(o));
  });
  $$('a', nav).forEach(a => a.addEventListener('click', closeNav));

  /* плавный переход к якорям с учётом шапки */
  $$('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
    const h = a.getAttribute('href');
    if (h.length < 2) return;
    const t = $(h);
    if (!t) return;
    e.preventDefault();
    scrollTo({ top: t.getBoundingClientRect().top + scrollY - 60, behavior: reduce ? 'auto' : 'smooth' });
  }));

  /* счётчики героя */
  const counters = $$('[data-count]');
  if (!reduce && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (!e.isIntersecting) return;
      io.unobserve(e.target);
      const el = e.target, to = +el.dataset.count, t0 = performance.now();
      const tick = t => {
        const p = clamp((t - t0) / 1300);
        el.textContent = Math.round(to * (1 - Math.pow(1 - p, 3)));
        if (p < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }), { threshold: .5 });
    counters.forEach(c => io.observe(c));
  }

  /* общий помощник canvas */
  const fit = (cv) => {
    const r = cv.getBoundingClientRect();
    const dpr = Math.min(2, devicePixelRatio || 1);
    const w = Math.max(10, r.width), h = Math.max(10, r.height);
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    const ctx = cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w, h };
  };
  const onView = (el, cb) => {
    let vis = true;
    if ('IntersectionObserver' in window) new IntersectionObserver(es => { vis = es[0].isIntersecting; cb(vis); }).observe(el);
    return () => vis;
  };

  /* ===== HERO: нотный стан, голос откликается на курсор ===== */
  const hc = $('#heroCanvas');
  if (hc) {
    let px = -1, pk = 0, lastMove = -1e9, raf = 0, vis = true;
    const hero = $('#hero');
    const voice = (u, t, w, g, mid, pm, pxn) => {
      const env = Math.pow(Math.sin(Math.PI * clamp(u, 0, 1)), .7);
      let y = Math.sin(u * 8 + t * 1.1) * g * 1.15 * env + Math.sin(u * 21 - t * 1.7) * g * .28 * env;
      const d = (u - pxn) / .13;
      const bump = Math.exp(-d * d) * pm;
      y += Math.sin(u * 46 - t * 7) * g * 2.1 * bump;
      return mid + y;
    };
    const draw = (now) => {
      raf = 0;
      const { ctx, w, h } = fit(hc);
      const t = reduce ? 1.4 : now / 1000;
      const g = clamp(h / 10, 16, 30), mid = h * .56;
      ctx.clearRect(0, 0, w, h);
      // нотный стан
      ctx.lineWidth = 1.2; ctx.strokeStyle = LINE;
      for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(0, mid + i * g); ctx.lineTo(w, mid + i * g); ctx.stroke(); }
      // положение «голоса»: курсор или медленный дрейф
      const idle = now - lastMove > 2400;
      const pxn = idle ? .5 + .38 * Math.sin(t * .35) : px / w;
      const target = idle ? .35 : 1;
      pk += (target - pk) * .08;
      const pm = reduce ? .3 : pk;
      // эхо-линии и основная
      const step = Math.max(3, w / 320);
      [[3, .12], [1.5, .22], [0, 1]].forEach(([off, a]) => {
        ctx.beginPath();
        for (let x = 0; x <= w + step; x += step) {
          const y = voice(x / w, t - off * .06, w, g, mid, pm, pxn) + off * 3;
          x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
        }
        ctx.strokeStyle = ROSE; ctx.globalAlpha = a; ctx.lineWidth = off ? 1.6 : 3; ctx.lineJoin = 'round'; ctx.stroke();
      });
      ctx.globalAlpha = 1;
      // ноты едут по линии голоса
      [.1, .24, .39, .55, .7, .86].forEach((u, i) => {
        const x = u * w, y = voice(u, t, w, g, mid, pm, pxn);
        ctx.beginPath(); ctx.ellipse(x, y, g * .42, g * .3, -.35, 0, Math.PI * 2);
        ctx.fillStyle = INK; ctx.fill();
        ctx.beginPath(); ctx.moveTo(x + g * .38, y - g * .06); ctx.lineTo(x + g * .38, y - g * 1.9);
        ctx.lineWidth = 1.8; ctx.strokeStyle = INK; ctx.stroke();
      });
      if (!reduce && vis) raf = requestAnimationFrame(draw);
    };
    const start = () => { if (!raf) raf = requestAnimationFrame(draw); };
    hero.addEventListener('pointermove', e => {
      const r = hc.getBoundingClientRect();
      px = clamp(e.clientX - r.left, 0, r.width); lastMove = performance.now();
    });
    hero.addEventListener('pointerleave', () => { lastMove = -1e9; });
    onView(hero, v => { vis = v; if (v) start(); });
    addEventListener('resize', () => { if (reduce) draw(0); });
    if (reduce) draw(0); else start();
  }

  /* ===== SCENE: путь голоса, закреплённая сцена ===== */
  const scene = $('[data-scene]');
  const sc = $('#sceneCanvas');
  if (scene && sc) {
    const stages = $$('[data-stage]', scene), tabs = $$('.scene__tabs button', scene);
    let P = 0, active = 0, raf = 0, vis = true;
    const setStage = i => {
      if (i === active) return;
      active = i;
      stages.forEach((s, k) => s.classList.toggle('is-on', k === i));
      tabs.forEach((b, k) => { b.classList.toggle('is-on', k === i); b.setAttribute('aria-pressed', String(k === i)); });
    };
    const drawScene = (now) => {
      raf = 0;
      const { ctx, w, h } = fit(sc);
      const t = reduce ? 2 : now / 1000;
      ctx.clearRect(0, 0, w, h);
      const yc = h * .42, g = h / 16;
      const crowd = seg(P, .66, .9), harm = seg(P, .42, .68), echo = seg(P, .48, .75), jit = 1 - seg(P, .1, .38);
      // софит на последнем этапе
      if (crowd > 0) {
        const gr = ctx.createLinearGradient(0, 0, 0, h);
        gr.addColorStop(0, 'rgba(208,21,83,' + (.0) + ')'); gr.addColorStop(.5, 'rgba(208,21,83,' + (.07 * crowd) + ')'); gr.addColorStop(1, 'rgba(208,21,83,' + (.02 * crowd) + ')');
        ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(w * .46, 0); ctx.lineTo(w * .54, 0); ctx.lineTo(w * .92, h); ctx.lineTo(w * .08, h); ctx.closePath(); ctx.fill();
      }
      // стан
      ctx.lineWidth = 1.2; ctx.strokeStyle = LINE;
      for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(w * .04, yc + i * g); ctx.lineTo(w * .96, yc + i * g); ctx.stroke(); }
      // дыхание: кольцо
      const br = 1 - seg(P, .0, .3);
      if (br > .01) {
        const k = (Math.sin(t * 1.4) + 1) / 2;
        ctx.beginPath(); ctx.arc(w * .5, yc, g * (1.4 + 3.2 * k), 0, Math.PI * 2);
        ctx.strokeStyle = ROSE; ctx.globalAlpha = .45 * br * (1 - k * .6); ctx.lineWidth = 2; ctx.stroke(); ctx.globalAlpha = 1;
      }
      const A = g * (.9 + 1.7 * seg(P, 0, .2) + .9 * seg(P, .45, .8)) * (1 + .12 * Math.sin(t * 1.4) * br);
      const wave = (u, off) => {
        const env = Math.pow(Math.sin(Math.PI * clamp(u, 0, 1)), .8);
        let y = Math.sin(u * 11 + t * 1.6 - off) * A * env;
        y += jit * (Math.sin(u * 61 + t * 5) * .5 + Math.sin(u * 97 - t * 3.1) * .5) * g * .9 * env;
        y += harm * Math.sin(u * 23 + t * 2.4 - off) * A * .42 * env;
        return yc + y;
      };
      const step = Math.max(3, w / 300);
      const lines = [];
      for (let i = 3; i >= 1; i--) if (echo > .02) lines.push([i * g * .55 * echo, .16 * echo / i * 2, i]);
      lines.push([0, 1, 0]);
      lines.forEach(([dy, a, i]) => {
        ctx.beginPath();
        for (let x = w * .04; x <= w * .96; x += step) {
          const y = wave((x - w * .04) / (w * .92), i * .25) + dy;
          x === w * .04 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
        }
        ctx.strokeStyle = ROSE; ctx.globalAlpha = a; ctx.lineWidth = i ? 1.5 : 3.2; ctx.lineJoin = 'round'; ctx.stroke();
      });
      ctx.globalAlpha = 1;
      // зал
      if (crowd > .01) {
        const cols = Math.max(8, Math.floor(w / 30)), rows = 3;
        for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
          const x = (c + .5 + (r % 2 ? .5 : 0)) * (w / (cols + .5)), baseY = h * (.74 + r * .09);
          const lit = (Math.sin(c * .55 - t * 3 + r) + 1) / 2;
          const y = baseY - crowd * lit * 9;
          ctx.beginPath(); ctx.arc(x, y, 5.2 - r * .5, 0, Math.PI * 2);
          ctx.fillStyle = lit > .62 ? ROSE : '#B3BDD0'; ctx.globalAlpha = crowd * (lit > .62 ? .95 : .85); ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
      if (!reduce && vis) raf = requestAnimationFrame(drawScene);
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(drawScene); };
    const total = () => scene.offsetHeight - $('.scene__stick').offsetHeight;
    const update = () => {
      if (!scene.classList.contains('is-pin')) return;
      P = clamp(-scene.getBoundingClientRect().top / total());
      setStage(Math.min(3, Math.floor(P * 4)));
      if (reduce) kick();
    };
    if (!reduce) {
      scene.classList.add('is-pin');
      tabs.forEach(b => b.addEventListener('click', () => {
        const i = +b.dataset.i;
        scrollTo({ top: scene.getBoundingClientRect().top + scrollY + total() * ((i + .5) / 4), behavior: 'smooth' });
      }));
      update();
      let tick = false;
      addEventListener('scroll', () => { if (tick) return; tick = true; requestAnimationFrame(() => { tick = false; update(); }); }, { passive: true });
      addEventListener('resize', update);
      onView(scene, v => { vis = v; if (v) kick(); });
      kick();
    } else {
      // без анимации: показываем все этапы текстом, на холсте итоговое состояние
      stages.forEach(s => s.classList.add('is-on'));
      P = .95; drawScene(0);
      addEventListener('resize', () => drawScene(0));
    }
  }

  /* ===== роли ===== */
  const rt = $('#rolesTabs');
  if (rt) {
    const panels = $$('[data-role]');
    $$('[data-pill-item]', rt).forEach((b, i) => b.addEventListener('click', () => {
      panels.forEach((p, k) => { p.hidden = k !== i; p.classList.toggle('is-on', k === i); });
    }));
  }

  /* ===== строки прайса и билеты: выбор попадает в форму ===== */
  const sel = $('#interest');
  $$('[data-pick]').forEach(b => b.addEventListener('click', () => {
    const v = b.dataset.pick;
    if (sel) {
      let o = [...sel.options].find(x => x.textContent.trim() === v);
      if (!o) { o = new Option(v, v); sel.add(o, 0); }
      sel.value = o.value;
    }
    const f = $('#contact');
    scrollTo({ top: f.getBoundingClientRect().top + scrollY - 60, behavior: reduce ? 'auto' : 'smooth' });
    setTimeout(() => { const n = $('input[name="name"]'); n && n.focus({ preventScroll: true }); }, reduce ? 0 : 700);
  }));

  /* ===== калькулятор занятий ===== */
  const cn = $('#cn');
  if (cn) {
    const out = $('#cnOut'), sum = $('#cnSum'), note = $('#cnNote'), slots = $('#slots');
    for (let i = 0; i < 8; i++) slots.appendChild(document.createElement('i'));
    const fmt = n => n.toLocaleString('ru-RU').replace(/ /g, ' ');
    const upd = () => {
      const n = +cn.value;
      out.textContent = n;
      $$('i', slots).forEach((el, i) => el.classList.toggle('on', i < n));
      slots.classList.toggle('full', n === 8);
      if (n === 8) {
        sum.textContent = fmt(21600);
        note.innerHTML = 'По абонементу на 8 уроков: <b>на 2 400 ₽ меньше</b>, чем разовыми (24 000 ₽).';
      } else {
        sum.textContent = fmt(n * 3000);
        note.innerHTML = 'Разовыми уроками. Абонемент на 8 уроков выходит по <b>2 700 ₽</b> за урок вместо 3 000 ₽.';
      }
    };
    cn.addEventListener('input', upd);
    upd();
  }

  /* ===== форма ===== */
  const form = $('#leadForm');
  const msg = $('#formMsg');
  form && form.addEventListener('submit', async e => {
    e.preventDefault();
    const btn = form.querySelector('button[type="submit"]');
    const lab = btn.querySelector('.btn__t') || btn;
    const orig = lab.textContent;
    const fd = new FormData(form);
    const payload = {};
    fd.forEach((v, k) => { payload[k] = v; });
    if (payload._gotcha) return;
    msg.classList.remove('err');
    if (!String(payload.name || '').trim() || !String(payload.contact || '').trim()) { msg.textContent = 'Заполните имя и контакт'; msg.classList.add('err'); return; }
    if (!payload.consent) { msg.textContent = 'Нужно согласие на обработку персональных данных'; msg.classList.add('err'); return; }
    delete payload.consent;
    payload.source = 'Анаста Бое, вокал - лендинг';
    btn.disabled = true;
    lab.textContent = 'Отправляем...';
    try {
      const resp = await fetch(LEAD_ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      if (!resp.ok) throw new Error('HTTP ' + resp.status);
      lab.textContent = 'Отправлено';
      msg.textContent = 'Спасибо! Анаста свяжется с вами в ближайшее время.';
      form.reset();
    } catch (err) {
      console.error(err);
      lab.textContent = 'Ошибка, попробуйте ещё раз';
      msg.textContent = 'Не удалось отправить. Попробуйте ещё раз или напишите в Telegram @Anasta_Boe.';
      msg.classList.add('err');
    } finally {
      setTimeout(() => { lab.textContent = orig; btn.disabled = false; }, 3000);
    }
  });
})();
