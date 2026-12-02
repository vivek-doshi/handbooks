/* Cyber effects layer for index.html. Purely additive: script.js still owns
   handbook cards, filters, search and the preloader timing. */
(function () {
  'use strict';

  const root = document.documentElement;
  const body = document.body;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(pointer: fine)').matches;
  const $ = (selector, scope) => (scope || document).querySelector(selector);
  const $$ = (selector, scope) => Array.from((scope || document).querySelectorAll(selector));
  const pointer = { x: -9999, y: -9999 };

  const PALETTE_KEY = 'handbooks-palette';
  const PALETTES = ['cyan', 'magenta', 'toxic', 'amber'];

  /* ---------- helpers ---------- */
  function whenReady(callback) {
    if (!body.classList.contains('is-loading')) {
      callback();
      return;
    }
    const observer = new MutationObserver(() => {
      if (!body.classList.contains('is-loading')) {
        observer.disconnect();
        callback();
      }
    });
    observer.observe(body, { attributes: true, attributeFilter: ['class'] });
  }

  function toast(message) {
    let node = $('.toast');
    if (!node) {
      node = document.createElement('div');
      node.className = 'toast';
      node.setAttribute('role', 'status');
      document.body.appendChild(node);
    }
    node.textContent = message;
    node.classList.add('is-on');
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => node.classList.remove('is-on'), 1900);
  }

  const cssRgb = (name) => getComputedStyle(root).getPropertyValue(name).trim().replace(/\s+/g, ',');

  /* ---------- palette switcher ---------- */
  function setupPalette() {
    const button = $('[data-palette-toggle]');
    if (!button) {
      return;
    }
    button.addEventListener('click', () => {
      const current = root.getAttribute('data-palette') || 'cyan';
      const next = PALETTES[(PALETTES.indexOf(current) + 1) % PALETTES.length];
      root.setAttribute('data-palette', next);
      try {
        localStorage.setItem(PALETTE_KEY, next);
      } catch (error) { /* storage unavailable */ }
      toast('Palette // ' + next);
    });
  }

  /* ---------- matrix rain canvas ---------- */
  function setupMatrix() {
    const canvas = document.getElementById('matrix');
    if (!canvas) {
      return;
    }
    const ctx = canvas.getContext('2d');
    const glyphs = 'アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲン0123456789ABCDEF<>/{}[]$#%=+*';
    const size = 16;
    let width = 0;
    let height = 0;
    let drops = [];
    let fg = '0,240,255';
    let hot = '255,43,214';
    let bg = '2,5,12';
    let last = 0;

    const readColors = () => {
      fg = cssRgb('--c1-rgb');
      hot = cssRgb('--c2-rgb');
      bg = cssRgb('--cy-bg-rgb');
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = 'rgb(' + bg + ')';
      ctx.fillRect(0, 0, width, height);
      const columns = Math.ceil(width / size);
      drops = Array.from({ length: columns }, () => Math.random() * -60);
    };

    const draw = (time) => {
      requestAnimationFrame(draw);
      if (time - last < 42) {
        return;
      }
      last = time;
      paint();
    };

    const paint = () => {
      ctx.fillStyle = 'rgba(' + bg + ',0.09)';
      ctx.fillRect(0, 0, width, height);
      ctx.font = size + 'px "Share Tech Mono", monospace';

      for (let i = 0; i < drops.length; i += 1) {
        const x = i * size;
        const y = drops[i] * size;
        const close = near(x, y);
        if (y > 0) {
          ctx.fillStyle = close ? 'rgb(' + hot + ')' : 'rgba(' + fg + ',0.9)';
          ctx.fillText(glyphs.charAt((Math.random() * glyphs.length) | 0), x, y);
        }
        if (y > height && Math.random() > 0.975) {
          drops[i] = Math.random() * -20;
        }
        drops[i] += close ? 1.6 : 1;
      }
    };

    function near(x, y) {
      return Math.abs(x - pointer.x) < 110 && Math.abs(y - pointer.y) < 140;
    }

    readColors();
    resize();
    new MutationObserver(readColors).observe(root, { attributes: true, attributeFilter: ['data-theme', 'data-palette'] });
    window.addEventListener('resize', resize);

    if (reduceMotion) {
      for (let pass = 0; pass < 40; pass += 1) {
        paint();
      }
      return;
    }
    requestAnimationFrame(draw);
  }

  /* ---------- text effects ---------- */
  function scramble(element) {
    const finalText = element.dataset.scrambleText || element.textContent;
    element.dataset.scrambleText = finalText;
    if (reduceMotion) {
      return;
    }
    const chars = '!<>-_\\/[]{}=+*^?#01';
    let frame = 0;
    const total = 22;
    clearInterval(element.scrambleTimer);
    element.scrambleTimer = setInterval(() => {
      const revealed = Math.floor((frame / total) * finalText.length);
      element.textContent = finalText.split('').map((char, index) => {
        if (index < revealed || char === ' ') {
          return char;
        }
        return chars.charAt((Math.random() * chars.length) | 0);
      }).join('');
      frame += 1;
      if (frame > total) {
        clearInterval(element.scrambleTimer);
        element.textContent = finalText;
      }
    }, 34);
  }

  function setupTyped() {
    const target = $('[data-typed]');
    if (!target) {
      return;
    }
    const phrases = [
      'scan --library --topics all',
      'grep -ri "kubernetes" ./handbooks',
      'open ./gen-ai/langgraph-handbook',
      'cat ./architecture/learning-path',
      'ls ./cloud | sort --by relevance',
      'search "/" --focus --instant',
      'deploy --knowledge --to brain'
    ];
    if (reduceMotion) {
      target.textContent = phrases[0];
      return;
    }
    let phrase = 0;
    let index = 0;
    let deleting = false;
    const tick = () => {
      const text = phrases[phrase];
      index += deleting ? -1 : 1;
      target.textContent = text.slice(0, index);
      let delay = deleting ? 22 : 48 + Math.random() * 50;
      if (!deleting && index === text.length) {
        deleting = true;
        delay = 1700;
      } else if (deleting && index === 0) {
        deleting = false;
        phrase = (phrase + 1) % phrases.length;
        delay = 350;
      }
      setTimeout(tick, delay);
    };
    tick();
  }

  function countUp(element, to, duration) {
    if (reduceMotion) {
      element.textContent = String(to);
      return;
    }
    const start = performance.now();
    const step = (now) => {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 4);
      element.textContent = String(Math.round(to * eased));
      if (progress < 1) {
        requestAnimationFrame(step);
      }
    };
    requestAnimationFrame(step);
  }

  /* ---------- hero: counters, telemetry, equalizer, parallax ---------- */
  function setupHero() {
    const cards = $$('.handbook-card');
    const topics = new Set(cards.map((card) => ($('.card-tag', card) || {}).textContent));
    const totalNode = $('[data-handbook-total]');
    const topicNode = $('[data-topic-total]');
    const total = cards.length;
    const hudNodes = $('[data-hud-nodes]');
    if (hudNodes) {
      hudNodes.textContent = String(total);
    }
    if (totalNode) {
      totalNode.textContent = '0';
    }
    if (topicNode) {
      topicNode.textContent = '0';
    }
    whenReady(() => {
      if (totalNode) {
        countUp(totalNode, total, 1500);
      }
      if (topicNode) {
        countUp(topicNode, topics.size, 1200);
      }
      $$('[data-scramble]').forEach((node, index) => setTimeout(() => scramble(node), 200 + index * 160));
    });

    const eq = $('[data-eq]');
    if (eq) {
      for (let i = 0; i < 26; i += 1) {
        const bar = document.createElement('span');
        bar.style.setProperty('--i', String(i));
        eq.appendChild(bar);
      }
    }

    const tele = {};
    $$('[data-tele]').forEach((node) => {
      tele[node.dataset.tele] = { node, value: 30 + Math.random() * 40, unit: node.dataset.unit || '%' };
    });
    const updateTele = () => {
      Object.keys(tele).forEach((key) => {
        const entry = tele[key];
        entry.value = Math.max(8, Math.min(97, entry.value + (Math.random() - 0.5) * 26));
        const label = $('b', entry.node);
        if (label) {
          label.textContent = key === 'lat' ? Math.round(entry.value / 4 + 4) + ' ms' : Math.round(entry.value) + entry.unit;
        }
        entry.node.style.setProperty('--v', entry.value.toFixed(0));
      });
    };
    updateTele();
    if (!reduceMotion) {
      setInterval(updateTele, 1300);
    }

    const hero = $('.cyber-hero');
    const core = $('.core');
    if (hero && core && finePointer && !reduceMotion) {
      hero.addEventListener('pointermove', (event) => {
        const rect = hero.getBoundingClientRect();
        core.style.setProperty('--mx', (((event.clientX - rect.left) / rect.width) * 2 - 1).toFixed(3));
        core.style.setProperty('--my', (((event.clientY - rect.top) / rect.height) * 2 - 1).toFixed(3));
      });
      hero.addEventListener('pointerleave', () => {
        core.style.setProperty('--mx', '0');
        core.style.setProperty('--my', '0');
      });
    }
  }

  /* ---------- clock + uptime ---------- */
  function setupClock() {
    const clock = $('[data-clock]');
    const uptime = $('[data-uptime]');
    const started = Date.now();
    const pad = (value) => String(value).padStart(2, '0');
    const render = () => {
      const now = new Date();
      if (clock) {
        clock.textContent = pad(now.getHours()) + ':' + pad(now.getMinutes()) + ':' + pad(now.getSeconds());
      }
      if (uptime) {
        const seconds = Math.floor((Date.now() - started) / 1000);
        uptime.textContent = pad(Math.floor(seconds / 60)) + ':' + pad(seconds % 60);
      }
    };
    render();
    setInterval(render, 1000);
  }

  /* ---------- topic colours, ticker, card tilt ---------- */
  function setupTopics() {
    const cards = $$('.handbook-card');
    const names = Array.from(new Set(cards.map((card) => ($('.card-tag', card) || {}).textContent.trim()))).sort();
    const hueFor = (name) => {
      const index = names.indexOf(name);
      return Math.round((index * (360 / Math.max(names.length, 1)) + 188) % 360);
    };

    cards.forEach((card) => {
      const tag = $('.card-tag', card);
      card.style.setProperty('--h', String(hueFor(tag ? tag.textContent.trim() : '')));
    });

    const paintFilters = () => {
      $$('[data-topic-filters] .topic-filter').forEach((button) => {
        const topic = button.dataset.topic;
        if (topic && topic !== '__all__') {
          button.style.setProperty('--h', String(hueFor(topic)));
        }
      });
    };
    const filterHost = $('[data-topic-filters]');
    if (filterHost) {
      new MutationObserver(paintFilters).observe(filterHost, { childList: true });
    }
    paintFilters();

    const ticker = $('[data-ticker]');
    if (ticker) {
      const counts = new Map();
      cards.forEach((card) => {
        const name = ($('.card-tag', card) || {}).textContent.trim();
        counts.set(name, (counts.get(name) || 0) + 1);
      });
      const items = names.map((name) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.style.setProperty('--h', String(hueFor(name)));
        button.dataset.jump = name;
        button.innerHTML = '';
        button.append(name + ' ');
        const count = document.createElement('em');
        count.textContent = '[' + counts.get(name) + ']';
        button.appendChild(count);
        return button;
      });
      const track = document.createElement('div');
      track.className = 'ticker-track';
      items.forEach((item) => track.appendChild(item));
      items.forEach((item) => {
        const clone = item.cloneNode(true);
        clone.tabIndex = -1;
        clone.setAttribute('aria-hidden', 'true');
        track.appendChild(clone);
      });
      ticker.appendChild(track);
      ticker.addEventListener('click', (event) => {
        const button = event.target.closest('button[data-jump]');
        const filter = button && $('[data-topic-filters] [data-topic="' + CSS.escape(button.dataset.jump) + '"]');
        if (filter) {
          filter.click();
          const board = $('[data-lookup-shell]');
          if (board) {
            board.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
          }
        }
      });
    }

    const grid = $('.card-grid');
    if (!grid || !finePointer || reduceMotion) {
      return;
    }
    let active = null;
    let frame = 0;
    const reset = (card) => {
      if (card) {
        card.style.setProperty('--rx', '0deg');
        card.style.setProperty('--ry', '0deg');
      }
    };
    grid.addEventListener('pointermove', (event) => {
      const card = event.target.closest('.handbook-card');
      if (card !== active) {
        reset(active);
        active = card;
      }
      if (!card || frame) {
        return;
      }
      const { clientX, clientY } = event;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const rect = card.getBoundingClientRect();
        const px = (clientX - rect.left) / rect.width;
        const py = (clientY - rect.top) / rect.height;
        card.style.setProperty('--rx', ((py - 0.5) * -9).toFixed(2) + 'deg');
        card.style.setProperty('--ry', ((px - 0.5) * 9).toFixed(2) + 'deg');
        card.style.setProperty('--gx', (px * 100).toFixed(1) + '%');
        card.style.setProperty('--gy', (py * 100).toFixed(1) + '%');
      });
    });
    grid.addEventListener('pointerleave', () => {
      reset(active);
      active = null;
    });
  }

  /* ---------- cursor reticle, click burst, scroll progress ---------- */
  function setupPointerFx() {
    const bar = $('.scroll-progress span');
    const updateProgress = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      if (bar) {
        bar.style.setProperty('--p', max > 0 ? (window.scrollY / max).toFixed(4) : '0');
      }
    };
    window.addEventListener('scroll', updateProgress, { passive: true });
    window.addEventListener('resize', updateProgress);
    updateProgress();

    window.addEventListener('pointermove', (event) => {
      pointer.x = event.clientX;
      pointer.y = event.clientY;
    }, { passive: true });

    if (!finePointer) {
      return;
    }

    const reticle = $('.reticle');
    if (reticle && !reduceMotion) {
      let x = pointer.x;
      let y = pointer.y;
      const loop = () => {
        x += (pointer.x - x) * 0.22;
        y += (pointer.y - y) * 0.22;
        reticle.style.transform = 'translate3d(' + (x - 19).toFixed(1) + 'px,' + (y - 19).toFixed(1) + 'px,0)';
        requestAnimationFrame(loop);
      };
      loop();
      window.addEventListener('pointermove', (event) => {
        reticle.classList.add('is-on');
        reticle.classList.toggle('is-hot', Boolean(event.target.closest('a, button, input, .handbook-card')));
      }, { passive: true });
      document.addEventListener('pointerleave', () => reticle.classList.remove('is-on'));
      window.addEventListener('pointerdown', () => reticle.classList.add('is-down'));
      window.addEventListener('pointerup', () => reticle.classList.remove('is-down'));
    }

    if (!reduceMotion) {
      window.addEventListener('pointerdown', (event) => {
        if (event.button !== 0) {
          return;
        }
        for (let i = 0; i < 10; i += 1) {
          const spark = document.createElement('i');
          const angle = (Math.PI * 2 * i) / 10 + Math.random() * 0.5;
          const distance = 30 + Math.random() * 46;
          spark.className = 'burst';
          spark.style.left = event.clientX + 'px';
          spark.style.top = event.clientY + 'px';
          spark.style.setProperty('--dx', Math.cos(angle) * distance + 'px');
          spark.style.setProperty('--dy', Math.sin(angle) * distance + 'px');
          spark.style.setProperty('--rot', Math.round(Math.random() * 360) + 'deg');
          document.body.appendChild(spark);
          spark.addEventListener('animationend', () => spark.remove());
        }
      });
    }
  }

  /* ---------- konami -> overdrive ---------- */
  function setupKonami() {
    const code = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
    let position = 0;
    document.addEventListener('keydown', (event) => {
      const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
      position = key === code[position] ? position + 1 : (key === code[0] ? 1 : 0);
      if (position === code.length) {
        position = 0;
        const on = body.classList.toggle('overdrive');
        toast(on ? 'Overdrive engaged' : 'Overdrive disengaged');
      }
    });
  }

  setupPalette();
  setupMatrix();
  setupHero();
  setupClock();
  setupTopics();
  setupPointerFx();
  setupKonami();
  setupTyped();
})();
