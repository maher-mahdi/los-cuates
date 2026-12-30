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

  var canvas = $('#trompo'), trompo = null;
  try { trompo = window.Trompo.create(canvas); } catch (e) { root.classList.add('no3d'); }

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
  var pours = $$('.salsa .pour'), names = $$('.salsa .name'), cookP = 0;
  var run = {
    cook: function (p) {
      cookP = p;
      lines.forEach(function (l) {
        var i = ease(l.a, l.a + .035, p), o = l.b >= 1 ? 0 : ease(l.b - .035, l.b, p);
        l.el.style.opacity = i * (1 - o); l.el.style.transform = 'translate3d(0,' + ((1 - i) * 70 - o * 70) + 'px,0)'; l.el.style.visibility = i * (1 - o) < .01 ? 'hidden' : 'visible';
      });
    },
    salsa: function (p) {
      var x = p * 4, cur = Math.min(3, Math.floor(x + .35));
      pours.forEach(function (el, i) { el.style.transform = 'translate3d(0,' + (i ? 112 * (1 - ease(i - .55, i + .15, x)) : 0) + '%,0)'; });
      names.forEach(function (el, i) { el.classList.toggle('on', i === cur); });
    }
  };
  var scenes = $$('.scene').map(function (el) { return { el: el, id: el.dataset.scene, p: -1 }; }), smooth = 0, start = performance.now();
  var bar = $('.top'), lastY = 0;

  function frame(now) {
    if (lenis) lenis.raf(now);
    var vh = innerHeight, y = scrollY;
    scenes.forEach(function (s) {
      var r = s.el.getBoundingClientRect(), p = clamp(-r.top / Math.max(1, r.height - vh)); s.live = r.top < vh && r.bottom > 0;
      if (Math.abs(p - s.p) > .0002) { s.p = p; s.el.style.setProperty('--p', p.toFixed(4)); if (run[s.id]) run[s.id](p); }
    });
    if (Math.abs(y - lastY) > 6) { bar.classList.toggle('hide', y > lastY && y > 300); lastY = y; }
    if (trompo && scenes[0].live) {
      smooth += (cookP - smooth) * .14; if (Math.abs(cookP - smooth) < .0004) smooth = cookP;
      trompo.resize(); trompo.draw(smooth, (now - start) / 1000);
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
