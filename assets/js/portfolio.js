/* Integrated portfolio interactions. No dependencies, no network, no storage.
   Everything here is progressive: without this file all content stays visible and linked. */
(() => {
  'use strict';
  const root = document.documentElement;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];

  /* Scroll reveal with a small stagger per row of siblings. */
  const targets = $$('[data-reveal]');
  if (reduce.matches || !('IntersectionObserver' in window)) {
    targets.forEach((el) => el.classList.add('is-in'));
  } else {
    const io = new IntersectionObserver((entries) => {
      const shown = entries.filter((en) => en.isIntersecting);
      shown.forEach((en, i) => {
        en.target.style.setProperty('--d', `${Math.min(i, 5) * 80}ms`);
        en.target.classList.add('is-in');
        io.unobserve(en.target);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    targets.forEach((el) => io.observe(el));
  }

  /* Header: border after scroll, hide on scroll down, show on scroll up. */
  const nav = $('[data-nav]');
  if (nav) {
    let last = window.scrollY;
    let ticking = false;
    const update = () => {
      const y = window.scrollY;
      nav.classList.toggle('is-scrolled', y > 12);
      const menuOpen = $('.site-menu.is-open');
      const hide = y > 420 && y > last && !menuOpen && !nav.contains(document.activeElement);
      nav.classList.toggle('is-hidden', hide);
      root.classList.toggle('nav-hidden', hide);
      last = y;
      ticking = false;
    };
    window.addEventListener('scroll', () => {
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }, { passive: true });
    update();
  }

  /* Mobile menu. */
  const toggle = $('.nav-toggle');
  const menu = $('#site-menu');
  if (toggle && menu) {
    const setOpen = (open) => {
      menu.classList.toggle('is-open', open);
      toggle.setAttribute('aria-expanded', String(open));
      toggle.firstElementChild.textContent = open ? '메뉴 닫기' : '메뉴 열기';
    };
    toggle.addEventListener('click', () => setOpen(toggle.getAttribute('aria-expanded') !== 'true'));
    document.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') { setOpen(false); toggle.focus(); }
    });
    menu.addEventListener('click', (ev) => { if (ev.target.closest('a')) setOpen(false); });
  }

  /* Home: section filter. */
  const filters = $$('[data-filter]');
  if (filters.length) {
    const cards = $$('.work-card');
    const status = $('[data-filter-status]');
    filters.forEach((btn) => btn.addEventListener('click', () => {
      const key = btn.dataset.filter;
      filters.forEach((b) => {
        const on = b === btn;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-pressed', String(on));
      });
      let count = 0;
      cards.forEach((card) => {
        const show = key === 'all' || card.dataset.section === key;
        card.classList.toggle('is-filtered', !show);
        if (show) { count += 1; card.classList.add('is-in'); }
      });
      if (status) status.textContent = `${count}개 프로젝트를 표시합니다.`;
    }));
  }

  /* Pointer tilt on media and collage parallax (fine pointers only). */
  const fine = window.matchMedia('(hover: hover) and (pointer: fine)');
  if (fine.matches && !reduce.matches) {
    $$('[data-tilt]').forEach((el) => {
      el.addEventListener('pointermove', (ev) => {
        const r = el.getBoundingClientRect();
        const x = (ev.clientX - r.left) / r.width - 0.5;
        const y = (ev.clientY - r.top) / r.height - 0.5;
        el.style.transform = `perspective(900px) rotateX(${(-y * 5).toFixed(2)}deg) rotateY(${(x * 6).toFixed(2)}deg) translateY(-4px)`;
      });
      el.addEventListener('pointerleave', () => { el.style.transform = ''; });
    });
    const collage = $('[data-collage]');
    if (collage) {
      const items = $$('[data-depth]', collage);
      let px = 0, py = 0, raf = 0;
      const paint = () => {
        const sy = Math.min(window.scrollY, 900);
        items.forEach((it) => {
          const d = Number(it.dataset.depth);
          it.style.transform = `translate3d(${(px * d * 26).toFixed(1)}px, ${(py * d * 20 - sy * d * 0.12).toFixed(1)}px, 0)`;
        });
        raf = 0;
      };
      const request = () => { if (!raf) raf = requestAnimationFrame(paint); };
      window.addEventListener('pointermove', (ev) => {
        px = ev.clientX / window.innerWidth - 0.5;
        py = ev.clientY / window.innerHeight - 0.5;
        request();
      }, { passive: true });
      window.addEventListener('scroll', request, { passive: true });
    }
  }

  /* Project page: highlight the current section in the sticky table of contents. */
  const toc = $('[data-toc]');
  if (toc && 'IntersectionObserver' in window) {
    const links = new Map($$('a[href^="#"]', toc).map((a) => [a.getAttribute('href').slice(1), a]));
    const spy = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        links.forEach((a) => { a.classList.remove('is-current'); a.removeAttribute('aria-current'); });
        const a = links.get(en.target.id);
        if (a) {
          a.classList.add('is-current');
          a.setAttribute('aria-current', 'true');
          const box = a.parentElement;
          box.scrollTo({ left: a.offsetLeft - box.clientWidth / 2 + a.clientWidth / 2, behavior: reduce.matches ? 'auto' : 'smooth' });
        }
      });
    }, { rootMargin: '-30% 0px -60% 0px' });
    links.forEach((_, id) => { const sec = document.getElementById(id); if (sec) spy.observe(sec); });
  }

  /* Gallery lightbox with keyboard support and focus return. */
  const shots = $$('[data-lightbox]');
  if (shots.length) {
    let box = null, index = 0, opener = null;
    const show = (i) => {
      index = (i + shots.length) % shots.length;
      const link = shots[index];
      const thumb = $('img', link);
      const cap = link.parentElement.querySelector('figcaption');
      $('img', box).src = link.getAttribute('href');
      $('img', box).alt = thumb ? thumb.alt : '';
      $('figcaption', box).textContent = cap ? cap.textContent : '';
    };
    const close = () => {
      if (!box) return;
      box.remove(); box = null;
      document.body.style.overflow = '';
      if (opener) opener.focus();
    };
    const open = (i, from) => {
      opener = from;
      box = document.createElement('div');
      box.className = 'lightbox';
      box.setAttribute('role', 'dialog');
      box.setAttribute('aria-modal', 'true');
      box.setAttribute('aria-label', '이미지 크게 보기');
      const figure = document.createElement('figure');
      figure.append(document.createElement('img'), document.createElement('figcaption'));
      const mk = (cls, label, text, fn) => {
        const b = document.createElement('button');
        b.type = 'button'; b.className = cls; b.setAttribute('aria-label', label); b.textContent = text;
        b.addEventListener('click', (ev) => { ev.stopPropagation(); fn(); });
        return b;
      };
      const closeBtn = mk('lb-close', '닫기', '×', close);
      box.append(figure, closeBtn);
      if (shots.length > 1) box.append(mk('lb-prev', '이전 이미지', '←', () => show(index - 1)), mk('lb-next', '다음 이미지', '→', () => show(index + 1)));
      box.addEventListener('click', (ev) => { if (ev.target === box) close(); });
      box.addEventListener('keydown', (ev) => {
        if (ev.key === 'Escape') close();
        else if (ev.key === 'ArrowLeft') show(index - 1);
        else if (ev.key === 'ArrowRight') show(index + 1);
        else if (ev.key === 'Tab') {
          const focusables = $$('button', box);
          const first = focusables[0], lastEl = focusables[focusables.length - 1];
          if (ev.shiftKey && document.activeElement === first) { ev.preventDefault(); lastEl.focus(); }
          else if (!ev.shiftKey && document.activeElement === lastEl) { ev.preventDefault(); first.focus(); }
        }
      });
      document.body.append(box);
      document.body.style.overflow = 'hidden';
      show(i);
      requestAnimationFrame(() => box && box.classList.add('is-open'));
      closeBtn.focus();
    };
    shots.forEach((link, i) => link.addEventListener('click', (ev) => {
      if (ev.metaKey || ev.ctrlKey || ev.shiftKey) return;
      ev.preventDefault();
      open(i, link);
    }));
  }
})();
