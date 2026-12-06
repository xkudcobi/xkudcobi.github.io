/* ------------------------------------------------------------------
   LESS ORDINARY STUDIO — site behaviour
   No framework, no build step.
   ------------------------------------------------------------------ */
(function () {
  'use strict';

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var noHover = window.matchMedia('(hover: none)').matches;

  /* =================================================================
     1. TextReveal
     Markup:  <span class="tr tr-wave tr-element" data-delay="120"
                    data-underlines="December 2024">Text</span>
     tier: tr-element | tr-word | tr-line
     ================================================================= */

  function appendWithUnderlines(host, text, unders) {
    if (!unders || !unders.length) {
      host.appendChild(document.createTextNode(text));
      return;
    }
    var i = 0;
    while (i < text.length) {
      var best = -1, bestWord = '';
      for (var k = 0; k < unders.length; k++) {
        var u = unders[k];
        if (!u) continue;
        var p = text.indexOf(u, i);
        if (p !== -1 && (best === -1 || p < best)) { best = p; bestWord = u; }
      }
      if (best === -1) { host.appendChild(document.createTextNode(text.slice(i))); return; }
      if (best > i) host.appendChild(document.createTextNode(text.slice(i, best)));
      var tag = document.createElement('u');
      tag.textContent = bestWord;
      host.appendChild(tag);
      i = best + bestWord.length;
    }
  }

  function marchingNode(text, unders) {
    var ms = document.createElement('span');
    ms.className = 'ms';
    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'ms-ants');
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.setAttribute('viewBox', '0 0 100 100');
    var rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    rect.setAttribute('x', '1'); rect.setAttribute('y', '1');
    rect.setAttribute('width', '98'); rect.setAttribute('height', '98');
    rect.setAttribute('vector-effect', 'non-scaling-stroke');
    svg.appendChild(rect);
    var txt = document.createElement('span');
    txt.className = 'ms-text';
    appendWithUnderlines(txt, text, unders);
    ms.appendChild(svg); ms.appendChild(txt);
    return ms;
  }

  function waveNode(text, unders) {
    var clip = document.createElement('span');
    clip.className = 'wv-clip';
    var inner = document.createElement('span');
    inner.className = 'wv-inner';
    appendWithUnderlines(inner, text, unders);
    clip.appendChild(inner);
    return clip;
  }

  function fragmentFor(word, unders) {
    if (!unders) return [];
    if (unders.indexOf(word) !== -1) return [word];
    for (var r = word.length - 1; r > 0; r--) {
      var head = word.slice(0, r);
      if (head && unders.some(function (u) { return u.slice(-head.length) === head; })) return [head];
      var tail = word.slice(word.length - r);
      if (tail && unders.some(function (u) { return u.slice(0, tail.length) === tail; })) return [tail];
    }
    return [];
  }

  function splitInto(el, mode, tier, text, unders) {
    var make = mode === 'marching' ? marchingNode : waveNode;

    if (tier === 'word') {
      el.textContent = '';
      var parts = text.split(/(\s+)/);
      for (var i = 0; i < parts.length; i++) {
        var p = parts[i];
        if (!p) continue;
        if (/^\s+$/.test(p)) { el.appendChild(document.createTextNode(p)); continue; }
        el.appendChild(make(p, unders && unders.indexOf(p) !== -1 ? [p] : undefined));
      }
      return;
    }

    if (tier === 'line') {
      // measure natural line breaks, then wrap each visual line
      el.textContent = '';
      var words = text.trim().split(/\s+/);
      var measured = [];
      words.forEach(function (w, idx) {
        var m = document.createElement('span');
        m.style.display = 'inline-block';
        m.textContent = w;
        el.appendChild(m);
        measured.push({ m: m, w: w });
        if (idx < words.length - 1) el.appendChild(document.createTextNode(' '));
      });
      var lines = [], lastTop = null, cur = [];
      measured.forEach(function (o) {
        var top = o.m.offsetTop;
        if (lastTop === null || Math.abs(top - lastTop) < 4) cur.push(o.w);
        else { lines.push(cur); cur = [o.w]; }
        lastTop = top;
      });
      if (cur.length) lines.push(cur);

      el.textContent = '';
      lines.forEach(function (ws) {
        var lineText = ws.join(' ');
        var local = unders
          ? unders.reduce(function (acc, u) { return acc.concat(fragmentFor(u, [lineText]).length ? fragmentFor(u, [lineText]) : (lineText.indexOf(u) !== -1 ? [u] : [])); }, [])
          : undefined;
        var wrap = document.createElement('span');
        wrap.className = 'line-wrap';
        wrap.appendChild(make(lineText, local && local.length ? local : undefined));
        el.appendChild(wrap);
      });
      return;
    }

    el.textContent = '';
    el.appendChild(make(text, unders));
  }

  function runReveal(el, mode, timers) {
    if (mode === 'marching') {
      var items = Array.prototype.slice.call(el.querySelectorAll('.ms'));
      var t = 0;
      items.forEach(function (ms) {
        timers.push(setTimeout(function () { ms.classList.add('drawing'); }, t));
        timers.push(setTimeout(function () { ms.classList.add('revealed'); }, t + 220));
        timers.push(setTimeout(function () {
          var a = ms.querySelector('.ms-ants'); if (a) a.classList.add('marching');
        }, t + 560));
        timers.push(setTimeout(function () {
          var a = ms.querySelector('.ms-ants'); if (a) a.classList.add('fading');
        }, t + 800));
        t += 200;
      });
      return;
    }
    var clips = Array.prototype.slice.call(el.querySelectorAll('.wv-clip'));
    var step = el.classList.contains('tr-element') ? 0
      : el.classList.contains('tr-line') ? 150 : 90;
    var acc = 0;
    clips.forEach(function (c) {
      timers.push(setTimeout(function () { c.classList.add('revealed'); }, acc));
      acc += step;
    });
  }

  function initTextReveal(root) {
    var nodes = (root || document).querySelectorAll('.tr:not([data-tr-ready])');
    Array.prototype.forEach.call(nodes, function (el) {
      el.setAttribute('data-tr-ready', '1');
      var text = (el.getAttribute('data-text') || el.textContent || '').replace(/\s+/g, ' ').trim();
      var mode = el.classList.contains('tr-marching') ? 'marching' : 'wave';
      var tier = el.classList.contains('tr-word') ? 'word'
        : el.classList.contains('tr-line') ? 'line' : 'element';
      var delay = parseInt(el.getAttribute('data-delay') || '0', 10) || 0;
      var undersAttr = el.getAttribute('data-underlines');
      var unders = undersAttr ? undersAttr.split('|').filter(Boolean) : undefined;
      var threshold = parseFloat(el.getAttribute('data-threshold') || '0.4');

      if (reduceMotion) {
        el.style.opacity = '0';
        el.style.transition = 'opacity 200ms linear';
        var ro = new IntersectionObserver(function (entries) {
          if (entries[0].isIntersecting) {
            requestAnimationFrame(function () { el.style.opacity = '1'; });
            ro.disconnect();
          }
        }, { threshold: threshold });
        ro.observe(el);
        return;
      }

      splitInto(el, mode, tier, text, unders);

      var timers = [], fired = false;
      var io = new IntersectionObserver(function (entries) {
        if (!entries[0].isIntersecting || fired) return;
        fired = true;
        requestAnimationFrame(function () {
          requestAnimationFrame(function () {
            timers.push(setTimeout(function () { runReveal(el, mode, timers); }, delay));
          });
        });
        io.disconnect();
      }, { threshold: threshold });
      io.observe(el);
    });
  }

  /* =================================================================
     2. Navigation + index overlay
     ================================================================= */

  function initNav() {
    document.body.classList.add('loaded');
    var burger = document.querySelector('.site-burger');
    var overlay = document.querySelector('.index-overlay');
    if (!burger || !overlay) return;
    var close = overlay.querySelector('.close');

    function open() {
      overlay.classList.add('open');
      overlay.setAttribute('aria-hidden', 'false');
      burger.setAttribute('aria-expanded', 'true');
    }
    function shut() {
      overlay.classList.remove('open');
      overlay.setAttribute('aria-hidden', 'true');
      burger.setAttribute('aria-expanded', 'false');
    }
    burger.addEventListener('click', open);
    if (close) close.addEventListener('click', shut);
    Array.prototype.forEach.call(overlay.querySelectorAll('a'), function (a) {
      a.addEventListener('click', shut);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') shut();
    });

    // mark current page
    var path = location.pathname.replace(/index\.html$/, '');
    Array.prototype.forEach.call(document.querySelectorAll('.site-links a'), function (a) {
      var href = a.getAttribute('href');
      if (!href || href.charAt(0) !== '/') return;
      var active = href === '/' ? (path === '/' || path === '') : path.indexOf(href) === 0;
      if (active) { a.classList.add('is-active'); a.setAttribute('aria-current', 'page'); }
    });
  }

  /* =================================================================
     3. Cursor marquee
     ================================================================= */

  var HOVER_SEL = 'a, button, [role="button"], .ants-underline, .selected .photo, .week-list li, .index-overlay li, .corner-index';

  function initCursor() {
    var root = document.querySelector('.cursor-marquee');
    if (!root || noHover) return;
    var circle = root.querySelector('.cm-circle');
    var dot = root.querySelector('.cm-dot');
    if (!circle || !dot) return;

    var tx = -100, ty = -100, cx = -100, cy = -100;
    window.addEventListener('mousemove', function (e) { tx = e.clientX; ty = e.clientY; });
    document.addEventListener('mouseover', function (e) {
      var t = e.target;
      if (t && t.closest && t.closest(HOVER_SEL)) root.classList.add('hovering');
    });
    document.addEventListener('mouseout', function (e) {
      var r = e.relatedTarget;
      if (!r || !r.closest || !r.closest(HOVER_SEL)) root.classList.remove('hovering');
    });
    (function loop() {
      cx += (tx - cx) * 0.18;
      cy += (ty - cy) * 0.18;
      circle.style.transform = 'translate(' + cx + 'px, ' + cy + 'px) translate(-50%, -50%)';
      dot.style.transform = 'translate(' + tx + 'px, ' + ty + 'px) translate(-50%, -50%)';
      requestAnimationFrame(loop);
    })();
  }

  /* =================================================================
     4. Home — intro gate
     ================================================================= */

  var TRAIL = ['/selected/rei.jpg', '/selected/idil-lara.jpg', '/selected/zeynep.jpg',
    '/selected/beril.jpg', '/selected/ozlem.jpg', '/selected/yasemin.jpg', '/selected/olcay.jpg'];

  function initIntro() {
    var gate = document.querySelector('.intro-gate');
    if (!gate) return;
    var trail = gate.querySelector('.intro-trail');
    var audio = document.querySelector('audio[data-site-audio]');
    var seen = sessionStorage.getItem('lost-intro-seen') === '1';

    if (seen) {
      gate.remove();
      if (audio) audio.play().catch(function () {});
      return;
    }

    document.body.classList.add('intro-active');
    var last = null, idx = 0, leaving = false;

    gate.addEventListener('pointermove', function (e) {
      if (leaving || !trail) return;
      if (!last) { last = { x: e.clientX, y: e.clientY }; return; }
      if (Math.hypot(e.clientX - last.x, e.clientY - last.y) < 60) return;
      last = { x: e.clientX, y: e.clientY };
      var img = document.createElement('img');
      img.src = TRAIL[idx % TRAIL.length];
      idx += 1;
      img.className = 'intro-trail-img';
      img.alt = '';
      img.draggable = false;
      img.style.left = e.clientX + 'px';
      img.style.top = e.clientY + 'px';
      img.style.setProperty('--rot', ((Math.random() * 2 - 1) * 8) + 'deg');
      img.addEventListener('animationend', function () { img.remove(); });
      trail.appendChild(img);
    });

    gate.addEventListener('click', function () {
      if (leaving) return;
      sessionStorage.setItem('lost-intro-seen', '1');
      if (audio) audio.play().catch(function () {});
      document.body.classList.remove('intro-active');
      if (reduceMotion) { gate.remove(); return; }
      leaving = true;
      gate.classList.add('leaving');
      setTimeout(function () { gate.remove(); }, 700);
    });
  }

  /* =================================================================
     5. Home — orbit stage
     ================================================================= */

  function orbitAspect(img) {
    if (!img.naturalWidth || !img.naturalHeight) return;
    var btn = img.closest('.orbit-work');
    if (!btn) return;
    var ar = img.naturalWidth / img.naturalHeight;
    btn.style.setProperty('--ar', String(ar));
    btn.style.setProperty('--wk', String(Math.sqrt(1.25 * ar)));
  }

  function ease(x, dt) { return 1 - Math.pow(1 - x, dt / 16.667); }

  function initOrbit() {
    var stage = document.querySelector('.orbit-stage');
    if (!stage) return;
    var btns = Array.prototype.slice.call(stage.querySelectorAll('.orbit-work'));
    var n = btns.length;
    if (!n) return;

    var base = btns.map(function (_, i) { return (i / n) * Math.PI * 2; });
    var parts = btns.map(function (b) {
      return {
        btn: b,
        img: b.querySelector('.orbit-img'),
        tag: b.querySelector('.orbit-tag'),
        frame: b.querySelector('.orbit-frame')
      };
    });
    var hoverAmt = new Array(n).fill(0);
    var phase = reduceMotion ? 0.5 * Math.PI : 0;
    var speed = reduceMotion ? 0 : 0.16;
    var dim = 0, prevPick = -1;
    var px = 0, py = 0, inside = false;
    var focused = -1;

    btns.forEach(function (b, i) {
      b.addEventListener('focus', function () { focused = i; });
      b.addEventListener('blur', function () { if (focused === i) focused = -1; });
      b.addEventListener('click', function () {
        if (noHover) focused = focused === i ? -1 : i;
      });
      var img = b.querySelector('.orbit-img');
      if (img) {
        if (img.complete) orbitAspect(img);
        img.addEventListener('load', function () { orbitAspect(img); });
      }
    });

    function onMove(e) {
      var r = stage.getBoundingClientRect();
      px = e.clientX - r.left;
      py = e.clientY - r.top;
      inside = px >= 0 && px <= r.width && py >= 0 && py <= r.height;
    }
    function onLeave() { inside = false; }
    if (!noHover) {
      stage.addEventListener('pointermove', onMove);
      stage.addEventListener('pointerleave', onLeave);
    }

    function pick(cx, cy, rx, ry, maxDist) {
      var best = -1, bestScore = Infinity, bestDist = Infinity;
      for (var i = 0; i < n; i++) {
        var a = base[i] + phase;
        var d = Math.hypot(px - (cx + rx * Math.cos(a)), py - (cy + ry * Math.sin(a)));
        var score = d - ((Math.sin(a) + 1) / 2) * 70 - 90 * (i === prevPick);
        if (score < bestScore) { bestScore = score; best = i; bestDist = d; }
      }
      return bestDist < maxDist ? best : -1;
    }

    function frame(dt, animate) {
      var w = stage.clientWidth || 1, h = stage.clientHeight || 1;
      var narrow = w < 760;
      var cx = 0.5 * w, cy = 0.54 * h;
      var rx = w * (narrow ? 0.297 : 0.27);
      var ry = h * (narrow ? 0.15225 : 0.145);

      var sel = focused;
      if (sel < 0 && inside && !noHover) sel = pick(cx, cy, rx, ry, 0.15 * w);
      prevPick = sel;

      if (animate) {
        var target = (sel >= 0 || reduceMotion) ? 0 : 0.16;
        speed += (target - speed) * ease(0.05, dt);
        phase += (dt / 1000) * speed;
        dim += ((sel >= 0 ? 1 : 0) - dim) * ease(0.1, dt);
      }

      for (var i = 0; i < n; i++) {
        var p = parts[i];
        if (!p.btn) continue;
        var a = base[i] + phase;
        var x = cx + rx * Math.cos(a);
        var y = cy + ry * Math.sin(a);
        var depth = (Math.sin(a) + 1) / 2;
        var want = i === sel ? 1 : 0;
        hoverAmt[i] = animate ? hoverAmt[i] + (want - hoverAmt[i]) * ease(0.16, dt) : want;
        var hv = hoverAmt[i];
        var s0 = 0.74 + 0.26 * depth;
        var scale = s0 + (1.55 - s0) * hv;
        var fx = x + 0.18 * hv * (cx - x);
        var fy = y + 0.10 * hv * (cy - y);

        p.btn.style.transform = 'translate(' + fx + 'px, ' + fy + 'px) translate(-50%, -50%) scale(' + scale + ')';
        p.btn.style.zIndex = String(i === sel ? 1000 : Math.round(100 * depth) + 1);
        if (p.img) {
          var o = 0.62 + 0.38 * depth;
          var mul = i === sel ? 1 : 1 - 0.55 * dim;
          p.img.style.opacity = String((o + (1 - o) * hv) * mul);
        }
        if (p.tag) {
          p.tag.style.opacity = String(hv);
          p.tag.style.transform = 'translateY(' + ((1 - hv) * 8) + 'px)';
        }
        if (p.frame) p.frame.style.opacity = String(hv);
      }
    }

    window.addEventListener('resize', function () { frame(16.667, false); });
    frame(16.667, false);
    stage.classList.add('is-ready');

    var prev = performance.now();
    (function tick(now) {
      var dt = Math.min(50, now - prev);
      prev = now;
      frame(dt, true);
      requestAnimationFrame(tick);
    })(prev);
  }

  /* =================================================================
     6. Exhibitions — slider
     ================================================================= */

  function initExhibitions() {
    var wrap = document.querySelector('.exhibitions');
    if (!wrap) return;
    var labels = Array.prototype.slice.call(wrap.querySelectorAll('.exh-label'));
    var figures = Array.prototype.slice.call(wrap.querySelectorAll('.exh-figure'));
    var dots = Array.prototype.slice.call(wrap.querySelectorAll('.exh-dots span'));
    var stage = wrap.querySelector('.exh-stage');
    var prevBtn = wrap.querySelector('.exh-arrow[data-dir="prev"]');
    var nextBtn = wrap.querySelector('.exh-arrow[data-dir="next"]');
    var total = labels.length;
    if (!total) return;
    var cur = 0;

    function show(i) {
      cur = (i + total) % total;
      labels.forEach(function (l, k) {
        var on = k === cur;
        l.hidden = !on;
        if (on) {
          // replay the slide-in animation
          l.style.animation = 'none';
          void l.offsetWidth;
          l.style.animation = '';
          // replay the reveal for the newly shown slide
          Array.prototype.forEach.call(l.querySelectorAll('.tr'), function (el) {
            el.removeAttribute('data-tr-ready');
            el.textContent = el.getAttribute('data-text') || el.textContent;
          });
          initTextReveal(l);
        }
      });
      figures.forEach(function (f, k) { f.hidden = k !== cur; });
      dots.forEach(function (d, k) { d.className = k === cur ? 'is-active' : ''; });
      // fade the bottom edge only when the text actually overflows
      var live = labels[cur];
      requestAnimationFrame(function () {
        live.classList.toggle('is-scrollable', live.scrollHeight > live.clientHeight + 2);
        foldText(live);
      });
    }

    // On a phone a six-paragraph text pushes the poster and the
    // photographs off the bottom of the page, so it is folded down to a
    // few lines with a control to open it. A short text is left alone.
    // Only the slide on screen can be measured, so this runs per slide.
    var narrow = window.matchMedia('(max-width: 1024px)');

    function foldText(label) {
      var body = label.querySelector('.exh-body');
      if (!body) return;
      var btn = label.querySelector('.exh-more');

      if (!narrow.matches) {
        body.classList.remove('is-clamped');
        if (btn) btn.hidden = true;
        return;
      }

      body.classList.add('is-clamped');
      if (body.scrollHeight <= body.clientHeight + 8) {
        body.classList.remove('is-clamped');     // it fits; nothing to fold
        if (btn) btn.hidden = true;
        return;
      }

      if (!btn) {
        btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'exh-more';
        btn.addEventListener('click', function (e) {
          e.stopPropagation();
          var folded = body.classList.toggle('is-clamped');
          btn.textContent = folded ? '[ READ MORE ]' : '[ READ LESS ]';
          btn.setAttribute('aria-expanded', folded ? 'false' : 'true');
          if (!folded) return;
          // collapsing from the bottom would leave the reader in mid-air
          var top = label.getBoundingClientRect().top + window.pageYOffset - 80;
          window.scrollTo({ top: top, behavior: 'smooth' });
        });
        body.insertAdjacentElement('afterend', btn);
      }
      btn.hidden = false;
      btn.textContent = '[ READ MORE ]';
      btn.setAttribute('aria-expanded', 'false');
    }

    narrow.addEventListener('change', function () { foldText(labels[cur]); });

    // cache original text before first reveal pass
    Array.prototype.forEach.call(wrap.querySelectorAll('.tr'), function (el) {
      if (!el.getAttribute('data-text')) {
        el.setAttribute('data-text', (el.textContent || '').replace(/\s+/g, ' ').trim());
      }
    });

    if (stage) {
      stage.addEventListener('click', function () { show(cur + 1); });
      stage.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); show(cur + 1); }
        else if (e.key === 'ArrowRight') { e.preventDefault(); show(cur + 1); }
        else if (e.key === 'ArrowLeft') { e.preventDefault(); show(cur - 1); }
      });
    }
    if (prevBtn) prevBtn.addEventListener('click', function () { show(cur - 1); });
    if (nextBtn) nextBtn.addEventListener('click', function () { show(cur + 1); });

    show(0);
  }

  /* =================================================================
     6b. Installation shots — full-size viewer
     ================================================================= */

  function initLightbox() {
    var box = document.querySelector('.lightbox');
    if (!box) return;
    var img = box.querySelector('img');
    var closeBtn = box.querySelector('.lightbox-close');
    var prevBtn = box.querySelector('.lightbox-nav.prev');
    var nextBtn = box.querySelector('.lightbox-nav.next');
    var count = box.querySelector('.lightbox-count');

    var shots = [];   // the strip the open photo came from
    var at = 0;

    function pad(n) { return (n < 10 ? '0' : '') + n; }

    function show(i) {
      at = (i + shots.length) % shots.length;       // wraps both ways
      var shot = shots[at];
      img.src = shot.getAttribute('data-full');
      img.alt = (shot.querySelector('img') || {}).alt || '';
      if (count) count.textContent = pad(at + 1) + ' / ' + pad(shots.length);
    }

    function open(shot) {
      // only the strip this thumbnail belongs to, so each exhibition
      // steps through its own photos
      var strip = shot.closest('.exh-shots') || document;
      shots = Array.prototype.slice.call(strip.querySelectorAll('.exh-shot'));
      box.classList.toggle('is-single', shots.length < 2);
      show(shots.indexOf(shot));
      box.hidden = false;
      document.body.style.overflow = 'hidden';
      closeBtn.focus();
    }

    function shut() {
      box.hidden = true;
      img.removeAttribute('src');
      document.body.style.overflow = '';
    }

    document.addEventListener('click', function (e) {
      var shot = e.target.closest && e.target.closest('.exh-shot');
      if (!shot) return;
      e.preventDefault();
      e.stopPropagation();           // do not advance the exhibition slider
      open(shot);
    }, true);

    if (prevBtn) prevBtn.addEventListener('click', function () { show(at - 1); });
    if (nextBtn) nextBtn.addEventListener('click', function () { show(at + 1); });

    closeBtn.addEventListener('click', shut);
    box.addEventListener('click', function (e) { if (e.target === box) shut(); });

    document.addEventListener('keydown', function (e) {
      if (box.hidden) return;
      if (e.key === 'Escape') { shut(); return; }
      if (shots.length < 2) return;
      if (e.key === 'ArrowLeft') { e.preventDefault(); show(at - 1); }
      if (e.key === 'ArrowRight') { e.preventDefault(); show(at + 1); }
    });

    // swipe, for touch
    var x0 = null;
    box.addEventListener('touchstart', function (e) {
      x0 = e.touches[0].clientX;
    }, { passive: true });
    box.addEventListener('touchend', function (e) {
      if (x0 === null || shots.length < 2) return;
      var dx = e.changedTouches[0].clientX - x0;
      x0 = null;
      if (Math.abs(dx) > 48) show(at + (dx < 0 ? 1 : -1));
    }, { passive: true });
  }


  /* =================================================================
     7. Podcast — active episode
     ================================================================= */

  function initRail(selector) {
    var rail = document.querySelector(selector);
    if (!rail) return;
    var items = Array.prototype.slice.call(rail.querySelectorAll('.tx-list li'));
    var posters = Array.prototype.slice.call(rail.querySelectorAll('.tx-poster'));
    function setActive(i) {
      items.forEach(function (li, k) { li.classList.toggle('is-active', k === i); });
      posters.forEach(function (p, k) { p.classList.toggle('is-active', k === i); });
    }
    items.forEach(function (li, i) {
      li.tabIndex = 0;
      ['mouseenter', 'pointerdown', 'focus'].forEach(function (ev) {
        li.addEventListener(ev, function () { setActive(i); });
      });
    });
    // hovering a cover in the deck selects it too
    posters.forEach(function (p, i) {
      p.addEventListener('mouseenter', function () { setActive(i); });
    });
    setActive(0);
  }

  /* =================================================================
     8. Collaborations — hover blurb
     ================================================================= */

  function initCollabs() {
    var root = document.querySelector('.collabs');
    if (!root) return;
    var list = root.querySelector('.collab-list');
    var rows = Array.prototype.slice.call(root.querySelectorAll('.collab-row'));
    var blurb = root.querySelector('.collab-blurb');
    if (!list || !blurb) return;
    var em = blurb.querySelector('em');
    var active = null;

    function render(i) {
      active = i;
      list.className = 'collab-list' + (i !== null ? ' has-active' : '');
      rows.forEach(function (r, k) {
        r.className = 'collab-row' + (k === i ? ' is-active' : '');
      });
      blurb.className = 'collab-blurb' + (i !== null ? ' is-active' : '');
      em.textContent = '';
      if (i === null) return;
      var text = rows[i].getAttribute('data-blurb') || '';
      var span = document.createElement('span');
      span.className = 'tr tr-wave tr-line';
      span.textContent = text;
      em.appendChild(span);
      initTextReveal(em);
    }

    rows.forEach(function (r, i) {
      r.addEventListener('mouseenter', function () { render(i); });
      var link = r.querySelector('.collab-link');
      if (link) {
        link.addEventListener('click', function (e) {
          if ((noHover || window.matchMedia('(pointer: coarse)').matches) && active !== i) {
            e.preventDefault();
            render(i);
          }
        });
      }
    });
    list.addEventListener('mouseleave', function () { render(null); });
  }

  /* ================================================================= */

  function boot() {
    initNav();
    initCursor();
    initIntro();
    initOrbit();
    initExhibitions();
    initLightbox();
    initRail('.rail.podcast');
    initRail('.rail.series');
    initCollabs();
    initTextReveal(document);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
