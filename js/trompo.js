/* The 3D trompo. window.Trompo.create(canvas) returns { draw(p, time), resize() }.
   p runs 0 to 1 as the visitor scrolls: whole, stacked, roasted, shaved, two tacos. */
(function () {
  var T = window.THREE;
  function clamp(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function ease(a, b, x) { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); }
  function mix(a, b, t) { return a + (b - a) * t; }
  var seed = 7;
  function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }

  // Trompo outline, bottom to top
  var PROFILE = [[0, .3], [.06, .43], [.2, .66], [.35, .84], [.5, .97], [.68, 1.06], [.8, 1.08], [.9, 1.02], [.96, .9], [1, .74]];
  function radius(v) {
    for (var i = 1; i < PROFILE.length; i++) if (v <= PROFILE[i][0]) {
      var a = PROFILE[i - 1], b = PROFILE[i]; return mix(a[1], b[1], (v - a[0]) / (b[0] - a[0]));
    }
    return .74;
  }
  function wobble(a, s) { return Math.sin(a * 3 + s * 5.1) * .5 + Math.sin(a * 7 + s * 9.7) * .3 + Math.sin(a * 13 + s * 3.3) * .2; }

  var FLAME = 'varying vec2 u;uniform float t,k;' +
    'float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}' +
    'float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}' +
    'float fb(vec2 p){return n(p)*.55+n(p*2.1)*.28+n(p*4.3)*.17;}' +
    'void main(){vec2 p=u;float w=fb(vec2(p.x*3.,p.y*3.5-t*2.2));' +
    'float x=abs(p.x-.5+(w-.5)*.55*p.y)*2.;float body=1.-smoothstep(.12,.85,x+p.y*.45);' +
    'float f=body*(1.-smoothstep(.45,1.,p.y+(w-.5)*.7))*smoothstep(0.,.1,p.y);' +
    'float hot=clamp(f*1.7*w*1.8,0.,1.);' +
    'vec3 c=mix(vec3(.75,.08,.01),vec3(1.,.42,.04),smoothstep(.1,.55,hot));c=mix(c,vec3(1.,.78,.34),smoothstep(.6,1.05,hot));' +
    'gl_FragColor=vec4(c*hot*k*1.15,0.);}';

  function tortillaTexture() {
    var c = document.createElement('canvas'); c.width = c.height = 512; var g = c.getContext('2d');
    g.fillStyle = '#eecb8b'; g.fillRect(0, 0, 512, 512);
    for (var i = 0; i < 420; i++) {
      var x = rnd() * 512, y = rnd() * 512, r = 4 + rnd() * 24, s = g.createRadialGradient(x, y, 0, x, y, r);
      var brown = rnd() < .22; s.addColorStop(0, brown ? 'rgba(120,58,18,.5)' : 'rgba(255,232,180,.3)'); s.addColorStop(1, 'rgba(200,140,70,0)');
      g.fillStyle = s; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    var t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
  }

  function create(canvas) {
    var gl = new T.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    gl.outputColorSpace = T.SRGBColorSpace; gl.toneMapping = T.ACESFilmicToneMapping; gl.toneMappingExposure = 1.15;
    var scene = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, .1, 60);

    var meat = new T.Texture(); meat.colorSpace = T.SRGBColorSpace; meat.wrapS = meat.wrapT = T.MirroredRepeatWrapping; meat.anisotropy = 4;
    var img = new Image(); img.onload = function () { meat.image = img; meat.needsUpdate = true; api.dirty = true; }; img.src = window.MEAT;
    var meatMat = new T.MeshStandardMaterial({ map: meat, bumpMap: meat, bumpScale: 2.2, roughness: .5, vertexColors: true });

    // Layers of pork
    var N = 30, H = 3.3, spin = new T.Group(), slabs = []; scene.add(spin);
    for (var i = 0; i < N; i++) {
      var v = (i + .5) / N, th = H / N * 1.45, r = radius(v), g = new T.CylinderGeometry(r, r, th, 84, 4, false);
      var pos = g.attributes.position, uv = g.attributes.uv, nor = g.attributes.normal, col = [], shade = .88 + rnd() * .22, shift = rnd() * 2, y0 = (v - .5) * H;
      for (var j = 0; j < pos.count; j++) {
        var x = pos.getX(j), y = pos.getY(j), z = pos.getZ(j), d = Math.hypot(x, z), a = Math.atan2(z, x), side = Math.abs(nor.getY(j)) < .5;
        if (d > .01) {
          var bulge = Math.sqrt(Math.max(0, 1 - Math.pow(y / (th * .62), 2)));
          var rr = r * (.9 + .1 * bulge) + wobble(a, i) * .035 + Math.sin(a * 2 + i * 1.7) * .02;
          pos.setX(j, x / d * rr); pos.setZ(j, z / d * rr); pos.setY(j, y + wobble(a, i + 40) * .022);
        }
        if (side) uv.setXY(j, uv.getX(j) * 4 + shift, clamp((y0 + y) / H + .5)); else uv.setXY(j, x * .5 + .5, z * .3 + v * .5);
        var s = side ? shade : .62; col.push(s, s * .96, s * .92);
      }
      g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
      var m = new T.Mesh(g, meatMat); m.userData = { y: y0, tilt: (rnd() - .5) * .5, turn: (rnd() - .5) * 3 }; spin.add(m); slabs.push(m);
    }
    var steel = new T.MeshStandardMaterial({ color: 0xb9b2a8, metalness: .85, roughness: .32 });
    var rod = new T.Mesh(new T.CylinderGeometry(.045, .045, 6.2, 16), steel); rod.position.y = .1; spin.add(rod);

    // Pineapple
    var pine = new T.Group(); spin.add(pine);
    var pg = new T.SphereGeometry(.42, 40, 30), pp = pg.attributes.position;
    for (i = 0; i < pp.count; i++) {
      var ax = Math.atan2(pp.getZ(i), pp.getX(i)), ay = pp.getY(i) * 9, dd = Math.sin(ax * 7 + ay) * Math.sin(ax * 7 - ay), k = 1 + .045 * Math.abs(dd);
      pp.setXYZ(i, pp.getX(i) * k, pp.getY(i) * k * 1.22, pp.getZ(i) * k);
    }
    pg.computeVertexNormals();
    var pn = pg.attributes.normal; for (i = 0; i <= 30; i++) pn.setXYZ(i * 41 + 40, pn.getX(i * 41), pn.getY(i * 41), pn.getZ(i * 41));
    pine.add(new T.Mesh(pg, new T.MeshStandardMaterial({ color: 0xf0a51c, roughness: .55 })));
    var leafMat = new T.MeshStandardMaterial({ color: 0x4d7d33, roughness: .6, side: T.DoubleSide, flatShading: true });
    for (i = 0; i < 20; i++) {
      var lg = new T.ConeGeometry(.07, .55 + rnd() * .3, 4); lg.translate(0, .3, 0);
      var leaf = new T.Mesh(lg, leafMat), ring = i / 20; leaf.position.y = .44; leaf.rotation.set(0, i * 2.4, 0); leaf.rotateZ(.15 + ring * .75); leaf.scale.z = .45; pine.add(leaf);
    }

    // Fire
    var fire = new T.ShaderMaterial({ uniforms: { t: { value: 0 }, k: { value: 1 } }, transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor,
      vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: FLAME });
    var flames = new T.Group(); scene.add(flames);
    [[-1.2, -1.1, 1.7], [-.75, -1.4, 1.6], [-1.6, -1.5, 1.3]].forEach(function (f) {
      var q = new T.Mesh(new T.PlaneGeometry(f[2], 4.6), fire); q.position.set(f[0], 0, f[1]); flames.add(q);
    });
    var E = 90, ep = new Float32Array(E * 3), es = []; for (i = 0; i < E; i++) es.push([rnd(), rnd(), rnd(), .3 + rnd() * .7]);
    var eg = new T.BufferGeometry(); eg.setAttribute('position', new T.BufferAttribute(ep, 3));
    var em = new T.PointsMaterial({ color: 0xffa040, size: .045, transparent: true, blending: T.AdditiveBlending, depthWrite: false });
    var embers = new T.Points(eg, em); embers.frustumCulled = false; scene.add(embers);

    // Two tortillas
    var tortMap = tortillaTexture(), torts = [];
    for (i = 0; i < 2; i++) {
      var tg = new T.CylinderGeometry(1, .96, .05, 72, 1), tp = tg.attributes.position;
      for (j = 0; j < tp.count; j++) {
        var tx = tp.getX(j), tz = tp.getZ(j), ta = Math.atan2(tz, tx), tr = Math.hypot(tx, tz), w = 1 + wobble(ta, i * 9 + 3) * .012 * tr;
        tp.setX(j, tx * w); tp.setZ(j, tz * w); tp.setY(j, tp.getY(j) + (tr > .5 ? .03 + wobble(ta, i + 2) * .012 : 0));
      }
      tg.computeVertexNormals();
      var tort = new T.Mesh(tg, new T.MeshStandardMaterial({ map: tortMap, roughness: .85 })); scene.add(tort); torts.push(tort);
    }

    // Shavings, then toppings
    var bits = [];
    function bit(geo, mat, kind, n, of) {
      var m = new T.Mesh(geo, mat), a = rnd() * 6.283, d = Math.sqrt(rnd()) * (kind ? .56 : .5);
      m.userData = { kind: kind, side: n % 2, t: n / of, dx: Math.cos(a) * d, dz: Math.sin(a) * d, h: .08 + rnd() * .2 * (1 - d) + (kind ? .16 : 0),
        rx: (rnd() - .5) * 1, ry: rnd() * 6.283, rz: (rnd() - .5) * .8, y: mix(1.1, -1.1, rnd()), a: .55 + rnd() * .75 };
      m.visible = false; scene.add(m); bits.push(m);
    }
    var stripMat = new T.MeshStandardMaterial({ map: meat, bumpMap: meat, bumpScale: 1.5, roughness: .45, side: T.DoubleSide });
    var K = 130;
    for (i = 0; i < K; i++) {
      var sg = new T.BoxGeometry(.26 + rnd() * .3, .028, .07 + rnd() * .07, 8, 1, 2), sp = sg.attributes.position, su = sg.attributes.uv, u0 = rnd() * 3, v0 = rnd() * .8, bend = .25 + rnd() * .5;
      for (j = 0; j < sp.count; j++) { var qx = sp.getX(j); sp.setY(j, sp.getY(j) - qx * qx * bend + Math.sin(qx * 14 + i) * .012); su.setXY(j, u0 + su.getX(j) * .35, v0 + su.getY(j) * .14); }
      sg.computeVertexNormals(); bit(sg, stripMat, 0, i, K);
    }
    var onion = new T.MeshStandardMaterial({ color: 0xfff6e6, roughness: .35 }), green = new T.MeshStandardMaterial({ color: 0x3f8a34, roughness: .6, side: T.DoubleSide }), gold = new T.MeshStandardMaterial({ color: 0xffbe2e, roughness: .45 });
    for (i = 0; i < 154; i++) {
      var type = i % 11 < 5 ? 0 : i % 11 < 9 ? 1 : 2, s1 = .03 + rnd() * .028;
      bit(type === 1 ? new T.CircleGeometry(.032 + rnd() * .03, 5) : new T.BoxGeometry(type === 2 ? .085 : s1, type === 2 ? .05 : s1, type === 2 ? .085 : s1 * 1.5), [onion, green, gold][type], 1, i, 154);
    }

    // Light
    scene.add(new T.HemisphereLight(0xffd9b0, 0x1a0806, .55));
    var key = new T.DirectionalLight(0xffe2bd, 2.4); key.position.set(3, 3.5, 5); scene.add(key);
    var rim = new T.DirectionalLight(0xff5a1f, 2.2); rim.position.set(3, 1, -4); scene.add(rim);
    var glow = new T.PointLight(0xff7a22, 30, 12, 1.6); glow.position.set(-2.1, -.2, .9); scene.add(glow);

    var wide = true, w0 = 0, h0 = 0;
    // p, camera y, camera z, look-at y, sideways shift (share of half the view), vertical shift
    var WIDE = [[0, .3, 11.4, .3, .58, -.1], [.16, .3, 11, .3, .36, 0], [.42, .3, 10.4, .3, .36, 0], [.54, .25, 6.6, .3, .5, 0], [.64, .4, 8.6, 0, .36, 0], [.8, 1.6, 8.6, -2.4, .36, 0], [.93, 2.6, 7.2, -3.5, .4, 0], [1, 2.6, 6.9, -3.5, .4, 0]];
    var TALL = [[0, .3, 13.2, .3, 0, -.36], [.16, .3, 13.2, .3, 0, .2], [.42, .3, 12.4, .3, 0, .22], [.54, .25, 9, .3, 0, .2], [.64, .4, 12, 0, 0, .2], [.8, 2.4, 14.5, -2.4, 0, .2], [.93, 5.4, 14, -3.5, 0, .2], [1, 5.4, 13.4, -3.5, 0, .2]];
    function at(keys, p) {
      for (var i = 1; i < keys.length; i++) if (p <= keys[i][0]) {
        var a = keys[i - 1], b = keys[i], t = ease(a[0], b[0], p); return a.map(function (x, n) { return mix(x, b[n], t); });
      }
      return keys[keys.length - 1];
    }
    var A = new T.Vector3(), B = new T.Vector3();

    var api = {
      dirty: true,
      resize: function () {
        var w = canvas.clientWidth, h = canvas.clientHeight; if (!w || (w === w0 && h === h0)) return;
        w0 = w; h0 = h; wide = w / h > 1; gl.setPixelRatio(Math.min(window.devicePixelRatio || 1, wide ? 1.75 : 2)); gl.setSize(w, h, false);
        cam.aspect = w / h; cam.updateProjectionMatrix(); api.dirty = true;
      },
      draw: function (p, time) {
        var c = at(wide ? WIDE : TALL, p);
        cam.position.set(0, c[1], c[2]); cam.lookAt(0, c[3], 0);
        cam.setViewOffset(w0, h0, -c[4] * w0 / 2, c[5] * h0 / 2, w0, h0);

        // Layers lift away from the top down, then drop back from the bottom up
        var i, fallen = 1;
        for (i = 0; i < N; i++) {
          var f = i / N, up = ease(.05 + (1 - f) * .07, .13 + (1 - f) * .07, p), down = ease(.2 + f * .15, .26 + f * .15, p), lift = up * (1 - down), s = slabs[i];
          s.position.y = s.userData.y + lift * 5.4; s.rotation.set(s.userData.tilt * lift, s.userData.turn * lift, s.userData.tilt * lift);
          s.visible = lift < .995; fallen = down;
        }
        var pl = ease(.03, .1, p) * (1 - ease(.36, .42, p)); pine.position.y = H / 2 + .42 + pl * 5; pine.visible = pl < .99; pine.rotation.z = pl * .6;
        var cut = ease(.64, .9, p); spin.scale.set(1 - cut * .2, 1, 1 - cut * .2);
        spin.rotation.y = time * .35 + p * 9;
        spin.position.y = ease(.78, .95, p) * 2.6;

        // Fire
        var heat = .55 + .75 * ease(.4, .52, p) - .7 * ease(.66, .84, p); heat = Math.max(0, heat);
        fire.uniforms.t.value = time; fire.uniforms.k.value = heat; flames.visible = heat > .02; flames.position.y = spin.position.y;
        glow.intensity = heat * (44 + Math.sin(time * 11) * 5 + Math.sin(time * 17.3) * 4); glow.position.y = -.2 + spin.position.y;
        for (i = 0; i < E; i++) {
          var e = es[i], ly = (e[1] + time * .12 * e[3] + p * 1.5) % 1;
          ep[i * 3] = -2.4 + e[0] * 2.6 + Math.sin(time * e[3] + i) * .2; ep[i * 3 + 1] = -2.6 + ly * 5.4; ep[i * 3 + 2] = -1 + e[2] * 2;
        }
        eg.attributes.position.needsUpdate = true; em.opacity = clamp(heat);

        // Tortillas slide in, shavings land on them
        var show = ease(.66, .8, p);
        for (i = 0; i < 2; i++) {
          var sgn = i ? 1 : -1; torts[i].visible = show > 0;
          torts[i].position.set(wide ? sgn * 1.06 + sgn * (1 - show) * 5 : sgn * .82 + sgn * (1 - show) * 4, -3.55, wide ? (i ? .1 : -.1) : sgn * .85);
          torts[i].rotation.y = sgn * (1 - show) * 4 + i * 2;
        }
        for (i = 0; i < bits.length; i++) {
          var b = bits[i], d = b.userData, t0 = d.kind ? .84 + d.t * .07 : .665 + d.t * .17, q = clamp((p - t0) / (d.kind ? .06 : .09)); b.visible = q > 0; if (!q) continue;
          var home = torts[d.side].position; B.set(home.x + d.dx, home.y + d.h, home.z + d.dz);
          if (d.kind) A.set(B.x + d.rx, B.y + 4, B.z); else { var rr = radius(d.y / H + .5) * .95; A.set(Math.sin(d.a) * rr, d.y + spin.position.y, Math.cos(d.a) * rr); }
          var fall = q * q; b.position.set(mix(A.x, B.x, q), mix(A.y, B.y, fall), mix(A.z, B.z, q) + (d.kind ? 0 : Math.sin(q * 3.1416) * .5));
          b.rotation.set(d.rx * .6 + (1 - q) * 5 * d.rx + (d.kind === 1 && b.geometry.type === 'CircleGeometry' ? -1.4 : 0), d.ry + (1 - q) * 3, d.rz + (1 - q) * 4 * d.rz);
        }
        gl.render(scene, cam); api.dirty = false;
      }
    };
    api.resize(); return api;
  }
  window.Trompo = { create: create };
})();
