/* dubukimch portfolio motion engine. No dependencies, no network, no storage.
   Progressive: without this file every page stays readable and linked.
   Parts: WebGL ink field · split-text · reveal · one rAF scroll loop (parallax, tilt-in,
   velocity marquee, step rail) · cursor/peek · spotlight · magnetic · filter · menu · toc · lightbox. */
(() => {
  'use strict';
  const root = document.documentElement;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const pointer = { x: 0.5, y: 0.5, cx: innerWidth / 2, cy: innerHeight / 2 };
  window.addEventListener('pointermove', (ev) => {
    pointer.cx = ev.clientX; pointer.cy = ev.clientY;
    pointer.x = ev.clientX / innerWidth; pointer.y = ev.clientY / innerHeight;
  }, { passive: true });

  /* ---------- WebGL ink field: domain-warped noise tinted with the page accents ---------- */
  const fx = (() => {
    const canvas = $('[data-fx]');
    if (!canvas) return null;
    const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' });
    if (!gl) return null;
    const vs = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
    const fs = `precision highp float;
uniform vec2 r;uniform float t;uniform vec2 m;uniform float s;uniform float k;uniform vec3 c1;uniform vec3 c2;uniform vec3 c3;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;mat2 R=mat2(.8,.6,-.6,.8);for(int i=0;i<5;i++){v+=a*n(p);p=R*p*2.02;a*=.5;}return v;}
void main(){
  vec2 uv=gl_FragCoord.xy/r;float mn=min(r.x,r.y);
  vec2 p=(gl_FragCoord.xy-.5*r)/mn;
  vec2 mm=(vec2(m.x,1.-m.y)-.5)*r/mn;
  vec2 dm=p-mm;float d=length(dm);
  p+=.16*dm/(d+.05)*exp(-d*2.6);
  p.y-=s*.5;
  float tt=t*.045;
  vec2 q=vec2(fbm(p*1.35+tt),fbm(p*1.35+vec2(5.2,1.3)-tt));
  vec2 w=vec2(fbm(p*1.15+3.2*q+vec2(1.7,9.2)+tt*1.4),fbm(p*1.15+3.2*q+vec2(8.3,2.8)-tt*1.1));
  float f=fbm(p*1.05+3.4*w);
  vec3 col=vec3(.031,.031,.039);
  col=mix(col,c1,smoothstep(.34,.98,f)*.62*(.35+length(w)));
  col=mix(col,c2,smoothstep(.28,1.,w.x*w.x*1.7)*.4);
  col=mix(col,c3,smoothstep(.5,1.,q.y*f*2.3)*.3);
  float ln=abs(fract(f*11.)-.5);
  col+=mix(c1,vec3(1.),.35)*smoothstep(.035,0.,ln)*.075;
  col+=c1*exp(-d*5.)*.1;
  col*=1.-.9*dot(uv-.5,uv-.5);
  gl_FragColor=vec4(col*k,1.);
}`;
    const make = (type, src) => { const sh = gl.createShader(type); gl.shaderSource(sh, src); gl.compileShader(sh); return gl.getShaderParameter(sh, gl.COMPILE_STATUS) ? sh : null; };
    const a = make(gl.VERTEX_SHADER, vs), b = make(gl.FRAGMENT_SHADER, fs);
    if (!a || !b) return null;
    const prog = gl.createProgram();
    gl.attachShader(prog, a); gl.attachShader(prog, b); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const u = {}; ['r', 't', 'm', 's', 'k', 'c1', 'c2', 'c3'].forEach((name) => { u[name] = gl.getUniformLocation(prog, name); });
    const probe = document.createElement('span'); probe.style.display = 'none'; document.body.append(probe);
    const rgb = (name, fallback) => {
      probe.style.color = `var(${name}, ${fallback})`;
      const m = getComputedStyle(probe).color.match(/[\d.]+/g) || [255, 90, 43];
      return m.slice(0, 3).map((v) => Number(v) / 255);
    };
    const colors = () => {
      gl.uniform3fv(u.c1, rgb('--accent', '#ff5a2b'));
      gl.uniform3fv(u.c2, rgb('--accent2', '#8f7bff'));
      gl.uniform3fv(u.c3, rgb('--accent3', '#13c4a3'));
    };
    colors(); probe.remove();
    const size = () => {
      const scale = Math.min(1, 900 / Math.max(innerWidth, innerHeight)) * 0.6;
      canvas.width = Math.max(2, Math.round(innerWidth * scale));
      canvas.height = Math.max(2, Math.round(innerHeight * scale));
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(u.r, canvas.width, canvas.height);
    };
    size(); window.addEventListener('resize', size);
    const m = { x: 0.7, y: 0.3 };
    let lost = false;
    canvas.addEventListener('webglcontextlost', (ev) => { ev.preventDefault(); lost = true; });
    return {
      draw(time, scroll) {
        if (lost) return;
        m.x = lerp(m.x, pointer.x, 0.04); m.y = lerp(m.y, pointer.y, 0.04);
        gl.uniform1f(u.t, time); gl.uniform2f(u.m, m.x, m.y);
        gl.uniform1f(u.s, scroll / innerHeight * 0.35);
        gl.uniform1f(u.k, lerp(1, 0.5, clamp(scroll / (innerHeight * 0.9), 0, 1)));
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      },
    };
  })();

  /* ---------- split text into words/characters (keeps accessible name) ---------- */
  const split = (el) => {
    if (el.dataset.splitDone) return;
    el.dataset.splitDone = '1';
    el.setAttribute('aria-label', el.textContent.replace(/\s+/g, ' ').trim());
    let i = 0;
    const walk = (node) => {
      [...node.childNodes].forEach((child) => {
        if (child.nodeType === 3) {
          const frag = document.createDocumentFragment();
          child.textContent.split(/(\s+)/).forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.append(' '); return; }
            const wd = document.createElement('span'); wd.className = 'wd'; wd.setAttribute('aria-hidden', 'true');
            [...part].forEach((c) => {
              const ch = document.createElement('span'); ch.className = 'ch'; ch.textContent = c; ch.style.setProperty('--i', i); i += 1;
              wd.append(ch);
            });
            frag.append(wd);
          });
          child.replaceWith(frag);
        } else if (child.nodeType === 1) walk(child);
      });
    };
    walk(el);
    el.classList.add('is-split');
  };
  const splitTargets = $$('[data-split]');
  if (!reduce) splitTargets.forEach(split);

  /* ---------- label scramble (mono eyebrows decode on reveal) ---------- */
  const GLYPHS = '▚▞▙▟░▒/\\<>=+*#01';
  const scramble = (el) => {
    const text = el.textContent; const len = text.length; let frame = 0;
    const total = 26;
    const tick = () => {
      frame += 1;
      const done = Math.floor(len * frame / total);
      el.textContent = [...text].map((c, i) => (i < done || c === ' ' ? c : GLYPHS[(Math.random() * GLYPHS.length) | 0])).join('');
      if (frame < total) requestAnimationFrame(tick); else el.textContent = text;
    };
    tick();
  };

  /* ---------- count-up ---------- */
  const countUp = (el) => {
    const target = Number(el.textContent);
    if (!Number.isFinite(target)) return;
    const pad = el.textContent.length; const t0 = performance.now();
    const step = (now) => {
      const p = clamp((now - t0) / 1400, 0, 1);
      el.textContent = String(Math.round(target * (1 - Math.pow(1 - p, 4)))).padStart(pad, '0');
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };

  /* ---------- reveal ---------- */
  const revealTargets = [...new Set([...$$('[data-reveal]'), ...splitTargets, ...$$('.eyebrow'), ...$$('[data-count]')])];
  const show = (el, order = 0) => {
    el.style.setProperty('--d', `${Math.min(order, 6) * 90}ms`);
    el.classList.add('is-in');
    if (reduce) return;
    if (el.classList.contains('eyebrow') && !el.dataset.done) { el.dataset.done = '1'; scramble(el); }
    if (el.hasAttribute('data-count')) countUp(el);
  };
  if (reduce || !('IntersectionObserver' in window)) revealTargets.forEach((el) => show(el));
  else {
    /* A fully clipped element never reports as intersecting, so clip reveals are watched through their parent. */
    const proxies = new Map();
    const io = new IntersectionObserver((entries) => {
      entries.filter((en) => en.isIntersecting).forEach((en, i) => {
        (proxies.get(en.target) || [en.target]).forEach((el) => show(el, i));
        io.unobserve(en.target);
      });
    }, { rootMargin: '0px 0px -7% 0px', threshold: 0.06 });
    revealTargets.forEach((el) => {
      if (el.dataset.reveal !== 'clip') { io.observe(el); return; }
      const host = el.parentElement;
      if (!proxies.has(host)) { proxies.set(host, []); io.observe(host); }
      proxies.get(host).push(el);
    });
  }

  /* ---------- the one scroll/frame loop ---------- */
  const nav = $('[data-nav]');
  const marquees = $$('.marquee-track');
  const speedEls = $$('[data-speed]');
  const tiltIns = $$('[data-tiltin]');
  const rails = $$('.steps');
  const depthEls = $$('[data-depth]');
  const visible = new Set();
  if ('IntersectionObserver' in window) {
    const vio = new IntersectionObserver((entries) => entries.forEach((en) => { if (en.isIntersecting) visible.add(en.target); else visible.delete(en.target); }), { rootMargin: '20% 0px' });
    [...speedEls, ...tiltIns, ...rails].forEach((el) => vio.observe(el.dataset.speed ? el.parentElement : el));
  }
  let lastY = window.scrollY, vel = 0, px = 0.5, py = 0.5, frame = 0;
  const loop = (now) => {
    frame += 1;
    const y = window.scrollY; const vh = innerHeight;
    const max = Math.max(1, document.documentElement.scrollHeight - vh);
    root.style.setProperty('--progress', (y / max).toFixed(4));
    vel = lerp(vel, y - lastY, 0.12);
    if (nav) {
      nav.classList.toggle('is-scrolled', y > 12);
      const hide = y > 420 && y > lastY + 1 && !$('.site-menu.is-open') && !nav.contains(document.activeElement);
      const showNav = y < lastY - 1 || y <= 420;
      if (hide) { nav.classList.add('is-hidden'); root.classList.add('nav-hidden'); }
      else if (showNav) { nav.classList.remove('is-hidden'); root.classList.remove('nav-hidden'); }
    }
    lastY = y;
    if (!reduce) {
      const v = clamp(vel, -40, 40);
      marquees.forEach((el) => el.style.setProperty('--vel', (v * 0.45).toFixed(2)));
      speedEls.forEach((el) => {
        const host = el.parentElement;
        if (!visible.has(host)) return;
        const r = host.getBoundingClientRect();
        el.style.translate = `0 ${(((r.top + r.height / 2) - vh / 2) * -Number(el.dataset.speed)).toFixed(1)}px`;
      });
      tiltIns.forEach((el) => {
        if (!visible.has(el)) return;
        const r = el.getBoundingClientRect();
        el.style.setProperty('--p', clamp((vh - r.top) / (vh * 0.75), 0, 1).toFixed(3));
      });
      rails.forEach((el) => {
        if (!visible.has(el)) return;
        const r = el.getBoundingClientRect();
        el.style.setProperty('--fill', clamp((vh * 0.6 - r.top) / r.height, 0, 1).toFixed(3));
      });
      if (depthEls.length && y < vh * 1.2) {
        px = lerp(px, pointer.x, 0.06); py = lerp(py, pointer.y, 0.06);
        depthEls.forEach((el) => {
          const d = Number(el.dataset.depth);
          el.style.translate = `${((px - 0.5) * d * -46).toFixed(1)}px ${((py - 0.5) * d * -34 - y * d * 0.16).toFixed(1)}px`;
        });
      }
      if (fx && !document.hidden && frame % 2 === 0) fx.draw(now / 1000, y);
    }
    requestAnimationFrame(loop);
  };
  if (reduce) {
    tiltIns.forEach((el) => el.style.setProperty('--p', '1'));
    rails.forEach((el) => el.style.setProperty('--fill', '1'));
    if (fx) fx.draw(12, 0);
  }
  requestAnimationFrame(loop);

  /* ---------- pointer extras (fine pointers only) ---------- */
  if (fine && !reduce) {
    const cursor = document.createElement('div');
    cursor.className = 'cursor'; cursor.setAttribute('aria-hidden', 'true');
    document.body.append(cursor);
    let cx = pointer.cx, cy = pointer.cy;
    const follow = () => {
      cx = lerp(cx, pointer.cx, 0.22); cy = lerp(cy, pointer.cy, 0.22);
      cursor.style.transform = `translate3d(${cx.toFixed(1)}px,${cy.toFixed(1)}px,0)`;
      requestAnimationFrame(follow);
    };
    follow();
    window.addEventListener('pointermove', () => cursor.classList.add('is-on'), { once: true });
    document.addEventListener('pointerleave', () => cursor.classList.remove('is-on'));
    document.addEventListener('pointerenter', () => cursor.classList.add('is-on'));
    document.addEventListener('pointerover', (ev) => {
      const view = ev.target.closest('[data-cursor]');
      const link = ev.target.closest('a,button,[data-lightbox]');
      cursor.classList.toggle('is-view', Boolean(view));
      cursor.classList.toggle('is-link', Boolean(link) && !view);
      cursor.textContent = view ? view.dataset.cursor : '';
    });

    /* spotlight */
    $$('.card,.split-item,.flow-node,.keys-group,.team-mine,.docs a').forEach((el) => {
      el.addEventListener('pointermove', (ev) => {
        const r = el.getBoundingClientRect();
        el.style.setProperty('--mx', `${ev.clientX - r.left}px`);
        el.style.setProperty('--my', `${ev.clientY - r.top}px`);
      });
    });

    /* magnetic buttons */
    $$('.button,.nav-ext,.nav-toggle').forEach((el) => {
      el.addEventListener('pointermove', (ev) => {
        const r = el.getBoundingClientRect();
        el.style.translate = `${((ev.clientX - r.left - r.width / 2) * 0.22).toFixed(1)}px ${((ev.clientY - r.top - r.height / 2) * 0.3).toFixed(1)}px`;
      });
      el.addEventListener('pointerleave', () => { el.style.translate = ''; });
    });

    /* 3D tilt */
    $$('[data-tilt]').forEach((el) => {
      el.style.transition = 'transform .6s cubic-bezier(.16,1,.3,1)';
      el.addEventListener('pointermove', (ev) => {
        const r = el.getBoundingClientRect();
        const x = (ev.clientX - r.left) / r.width - 0.5; const y = (ev.clientY - r.top) / r.height - 0.5;
        el.style.transform = `perspective(1100px) rotateX(${(-y * 7).toFixed(2)}deg) rotateY(${(x * 9).toFixed(2)}deg)`;
      });
      el.addEventListener('pointerleave', () => { el.style.transform = ''; });
    });

    /* works index: floating preview that trails the pointer */
    const rows = $$('.row');
    if (rows.length) {
      const peek = document.createElement('div');
      peek.className = 'peek'; peek.setAttribute('aria-hidden', 'true');
      const imgs = new Map();
      rows.forEach((row) => {
        const src = $('.row-thumb img', row);
        if (!src) return;
        const im = new Image(); im.alt = ''; im.decoding = 'async'; im.dataset.src = src.currentSrc || src.src;
        peek.append(im); imgs.set(row, im);
      });
      document.body.append(peek);
      let fxp = pointer.cx, fyp = pointer.cy, on = false;
      const trail = () => {
        const dx = pointer.cx - fxp;
        fxp = lerp(fxp, pointer.cx, 0.12); fyp = lerp(fyp, pointer.cy, 0.12);
        peek.style.transform = `translate3d(${fxp.toFixed(1)}px,${fyp.toFixed(1)}px,0) rotate(${clamp(dx * 0.06, -9, 9).toFixed(2)}deg)`;
        if (on) requestAnimationFrame(trail);
      };
      rows.forEach((row) => {
        row.addEventListener('pointerenter', () => {
          const im = imgs.get(row);
          if (!im) return;
          if (!im.src) im.src = im.dataset.src;
          imgs.forEach((other) => other.classList.toggle('is-on', other === im));
          peek.classList.add('is-on');
          if (!on) { on = true; fxp = pointer.cx; fyp = pointer.cy; trail(); }
        });
        row.addEventListener('pointerleave', () => { peek.classList.remove('is-on'); on = false; });
      });
    }
  }

  /* ---------- shared-element page transition: clicked media morphs into the next hero ---------- */
  document.addEventListener('click', (ev) => {
    const link = ev.target.closest('a[href]');
    if (!link || ev.metaKey || ev.ctrlKey || ev.shiftKey) return;
    const media = $('.exhibit-media img, .row-thumb img, .collage-item img', link) || (link.closest('.exhibit') && $('.exhibit-media img', link.closest('.exhibit')));
    $$('[style*="view-transition-name"]').forEach((el) => { el.style.viewTransitionName = ''; });
    if (media && media.offsetParent) media.style.viewTransitionName = 'hero-media';
  }, true);

  /* ---------- mobile menu ---------- */
  const toggle = $('.nav-toggle');
  const menu = $('#site-menu');
  if (toggle && menu) {
    const setOpen = (open) => {
      menu.classList.toggle('is-open', open);
      toggle.setAttribute('aria-expanded', String(open));
      toggle.firstElementChild.textContent = open ? '메뉴 닫기' : '메뉴 열기';
      document.body.style.overflow = open ? 'hidden' : '';
    };
    toggle.addEventListener('click', () => setOpen(toggle.getAttribute('aria-expanded') !== 'true'));
    document.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') { setOpen(false); toggle.focus(); }
    });
    menu.addEventListener('click', (ev) => { if (ev.target.closest('a')) setOpen(false); });
  }

  /* ---------- home: section filter ---------- */
  const filters = $$('[data-filter]');
  if (filters.length) {
    const rows = $$('.row');
    const status = $('[data-filter-status]');
    filters.forEach((btn) => btn.addEventListener('click', () => {
      const key = btn.dataset.filter;
      filters.forEach((b) => { const on = b === btn; b.classList.toggle('is-active', on); b.setAttribute('aria-pressed', String(on)); });
      let count = 0;
      rows.forEach((row) => {
        const on = key === 'all' || row.dataset.section === key;
        row.classList.toggle('is-filtered', !on);
        if (on) {
          row.classList.remove('is-in');
          row.style.setProperty('--d', `${Math.min(count, 10) * 45}ms`);
          requestAnimationFrame(() => requestAnimationFrame(() => row.classList.add('is-in')));
          count += 1;
        }
      });
      if (status) status.textContent = `${count}개 프로젝트를 표시합니다.`;
    }));
  }

  /* ---------- project page: current section in the floating table of contents ---------- */
  const toc = $('[data-toc]');
  if (toc && 'IntersectionObserver' in window) {
    const links = new Map($$('a[href^="#"]', toc).map((a) => [a.getAttribute('href').slice(1), a]));
    const spy = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        links.forEach((a) => { a.classList.remove('is-current'); a.removeAttribute('aria-current'); });
        const a = links.get(en.target.id);
        if (a) {
          a.classList.add('is-current'); a.setAttribute('aria-current', 'true');
          const box = a.parentElement;
          box.scrollTo({ left: a.offsetLeft - box.clientWidth / 2 + a.clientWidth / 2, behavior: reduce ? 'auto' : 'smooth' });
        }
      });
    }, { rootMargin: '-30% 0px -60% 0px' });
    links.forEach((_, id) => { const sec = document.getElementById(id); if (sec) spy.observe(sec); });
  }

  /* ---------- gallery lightbox with keyboard support and focus return ---------- */
  const shots = $$('[data-lightbox]');
  if (shots.length) {
    let box = null, index = 0, opener = null;
    const showShot = (i) => {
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
      box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', '이미지 크게 보기');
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
      if (shots.length > 1) box.append(mk('lb-prev', '이전 이미지', '←', () => showShot(index - 1)), mk('lb-next', '다음 이미지', '→', () => showShot(index + 1)));
      box.addEventListener('click', (ev) => { if (ev.target === box) close(); });
      box.addEventListener('keydown', (ev) => {
        if (ev.key === 'Escape') close();
        else if (ev.key === 'ArrowLeft') showShot(index - 1);
        else if (ev.key === 'ArrowRight') showShot(index + 1);
        else if (ev.key === 'Tab') {
          const focusables = $$('button', box);
          const first = focusables[0], lastEl = focusables[focusables.length - 1];
          if (ev.shiftKey && document.activeElement === first) { ev.preventDefault(); lastEl.focus(); }
          else if (!ev.shiftKey && document.activeElement === lastEl) { ev.preventDefault(); first.focus(); }
        }
      });
      document.body.append(box);
      document.body.style.overflow = 'hidden';
      showShot(i);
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
