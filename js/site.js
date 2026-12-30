/* Scroll scenes. Each .scene is taller than the screen and holds its .stage still while you scroll;
   its progress (0 to 1) goes to the CSS variable --p and to a handler below. */
(function () {
  var root = document.documentElement, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function clamp(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function ease(a, b, x) { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); }
  function $(s, e) { return (e || document).querySelector(s); }
  function $$(s, e) { return [].slice.call((e || document).querySelectorAll(s)); }

  // Today's hours, in San Antonio time. The day rolls over at 3 AM because Friday and Saturday run until 2 AM.
  var day = new Intl.DateTimeFormat('en-US', { weekday: 'long', timeZone: 'America/Chicago' }).format(new Date(Date.now() - 108e5));
  $$('.hours th').forEach(function (th) {
    if (th.textContent === day) { th.parentNode.className = 'today'; th.insertAdjacentHTML('beforeend', ' <small>Today</small>'); }
  });

  var phone = matchMedia('(pointer: coarse)').matches || innerWidth < 761;
  if (phone) root.classList.add('phone');
  var canvas = $('#trompo'), trompo = null;
  try { trompo = window.Trompo.create(canvas, phone); } catch (e) { root.classList.add('no3d'); }

  if (calm) { // No scroll scenes: one still picture, everything readable
    root.classList.add('calm');
    if (trompo) [0, 300, 1200].forEach(function (ms) { setTimeout(function () { trompo.resize(); trompo.draw(0, 1); }, ms); });
    addEventListener('resize', function () { if (trompo) { trompo.resize(); trompo.draw(0, 1); } });
    return;
  }
  root.classList.add('live');

  // Split headings into words so they can rise one after another
  $$('[data-words]').forEach(function (el) {
    var text = el.textContent.trim(); el.setAttribute('aria-label', text); if (!/^H\d$/.test(el.tagName)) el.setAttribute('role', 'text');
    if (phone) return; // phones move the whole line instead of each word
    el.innerHTML = text.split(/\s+/).map(function (w, i) { return '<span class="w" aria-hidden="true"><i style="--i:' + i + '">' + w + '</i></span>'; }).join(' ');
  });
  var seen = new IntersectionObserver(function (list) {
    list.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); seen.unobserve(e.target); } });
  }, { threshold: .25 });
  $$('[data-words],.rise').forEach(function (el) { seen.observe(el); });

  var lenis = window.Lenis && matchMedia('(pointer: fine)').matches ? new Lenis({ lerp: .1 }) : null;
  $$('a[href^="#"]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      var to = $(a.getAttribute('href')); if (!to || !lenis) return;
      e.preventDefault(); lenis.scrollTo(to, { duration: 1.6 }); history.replaceState(null, '', a.getAttribute('href')); to.setAttribute('tabindex', '-1'); to.focus({ preventScroll: true });
    });
  });

  var lines = $$('.cook .line').map(function (el) { return { el: el, a: +el.dataset.from, b: +el.dataset.to }; });
  var cookStage = $('.cook .stage');
  var pours = $$('.salsa .pour'), names = $$('.salsa .name'), cookP = 0;
  var run = {
    cook: function (p) {
      cookP = p;
      if (phone) { // Phones: just say which caption is on; the browser fades it without redrawing the text
        var on = -1; lines.forEach(function (l, i) { if (p > l.a && (p < l.b - .02 || l.b >= 1)) on = i; });
        if (on !== lines.on) { lines.on = on; lines.forEach(function (l, i) { l.el.classList.toggle('on', i === on); }); }
        if (trompo) trompo.shade = p < .03 || on > -1 ? 1 : 0;
        if ((p > .03) !== lines.gone) { lines.gone = p > .03; cookStage.classList.toggle('gone', lines.gone); }
        return;
      }
      lines.forEach(function (l) {
        var i = ease(l.a, l.a + .035, p), o = l.b >= 1 ? 0 : ease(l.b - .035, l.b, p), k = i + o * 2; if (k === l.k) return; l.k = k;
        l.el.style.opacity = i * (1 - o); l.el.style.transform = 'translate3d(0,' + ((1 - i) * 70 - o * 70) + 'px,0)'; l.el.style.visibility = i * (1 - o) < .01 ? 'hidden' : 'visible';
      });
    },
    salsa: function (p) {
      var x = p * 4, cur = Math.min(3, Math.floor(x + .35));
      pours.forEach(function (el, i) { var v = i ? 112 * (1 - ease(i - .55, i + .15, x)) : 0; if (el._v !== v) { el._v = v; el.style.transform = 'translate3d(0,' + v + '%,0)'; } });
      if (cur !== names.cur) { names.cur = cur; names.forEach(function (el, i) { el.classList.toggle('on', i === cur); }); }
    }
  };
  // Positions are measured once and again only when the layout changes, never while scrolling
  var scenes = $$('.scene').map(function (el) { return { el: el, stage: $('.stage', el), id: el.dataset.scene, p: -1, css: -1, most: el.dataset.scene === 'cook' ? (phone ? 0 : .24) : 1 }; });
  var bar = $('.top'), lastY = 0, hidden = false, solid = false, smooth = 0, start = performance.now(), then = start, slow = 0, count = 0, width = 0;
  function measure() {
    var y = scrollY; scenes.forEach(function (s) { var r = s.el.getBoundingClientRect(); s.top = r.top + y; s.h = r.height; s.vh = s.stage.offsetHeight; });
    if (trompo) trompo.resize();
  }
  measure(); addEventListener('load', measure);
  // Get every photo ready before it is scrolled to, so none of them causes a stutter on arrival
  addEventListener('load', function () { setTimeout(function () { $$('main img:not(.fallback)').forEach(function (i) { i.loading = 'eager'; if (i.decode) i.decode().catch(function () {}); }); }, 600); });
  if (window.ResizeObserver) new ResizeObserver(measure).observe(document.body);
  addEventListener('resize', function () { if (innerWidth !== width) { width = innerWidth; measure(); } });
  if (trompo) trompo.ready = function () { trompo.resize(); trompo.warm(); };

  function frame(now) {
    if (lenis) lenis.raf(now);
    var y = scrollY, dt = Math.min(100, now - then); then = now;
    scenes.forEach(function (s) {
      s.live = s.top < y + s.vh * 1.2 && s.top + s.h > y; var p = clamp((y - s.top) / Math.max(1, s.h - s.vh));
      if (Math.abs(p - s.p) < .0002) return; s.p = p;
      var c = Math.min(p, s.most); if (c !== s.css) { s.css = c; s.stage.style.setProperty('--p', c.toFixed(4)); }
      if (run[s.id]) run[s.id](p);
      if (phone && s.id === 'bar' && (p > .62) !== s.within) { s.within = p > .62; s.stage.classList.toggle('within', s.within); }
    });
    if ((y > 120) !== solid) { solid = y > 120; bar.classList.toggle('solid', solid); }
    if (Math.abs(y - lastY) > 6) { var h = y > lastY && y > 300; if (h !== hidden) { hidden = h; bar.classList.toggle('hide', h); } lastY = y; }
    if (trompo && scenes[0].live) {
      // Catch up by elapsed time, so it feels the same at any frame rate; tighter to the finger on phones
      smooth += (cookP - smooth) * (1 - Math.exp(-dt / (phone ? 45 : 110))); if (Math.abs(cookP - smooth) < .0004) smooth = cookP;
      trompo.draw(smooth, (now - start) / 1000);
      if (now - start > 2500 && dt < 100) { slow += dt; if (++count === 45) { if (slow / count > 21) trompo.lower(); slow = count = 0; } }
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // Add ?speed to the address to see how smoothly each scene runs on this device
  if (/[?&]speed/.test(location.search)) {
    var box = document.createElement('pre'), stats = {}, last = 0; document.body.appendChild(box);
    box.style.cssText = 'position:fixed;left:8px;bottom:84px;z-index:99;margin:0;padding:8px 10px;background:#000;color:#fff;font:14px/1.4 monospace;pointer-events:none';
    (function tick(now) {
      var s = scenes.filter(function (s) { return s.live; })[0], k = s ? s.id : 'other', d = now - last; last = now;
      if (now > 3000 && d > 0 && d < 1000) { var q = stats[k] = stats[k] || { n: 0, t: 0, slow: 0 }; q.n++; q.t += d; if (d > 34) q.slow++; }
      if (Math.floor(now / 500) !== Math.floor((now - d) / 500)) box.textContent = Object.keys(stats).map(function (k) { var q = stats[k]; return k + ': ' + Math.round(1000 * q.n / q.t) + ' fps, ' + q.slow + ' slow'; }).join('\n') + '\n3D ' + canvas.width + 'px';
      requestAnimationFrame(tick);
    })(performance.now());
  }
})();
