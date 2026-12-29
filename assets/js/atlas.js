/* The interactive CT on the home page. Plain WebGL2, no library.
   Organs below the scan plane are solid, organs above it are still points; the plane shows the real CT slice.
   Data: assets/anatomy (see CREDITS.txt there). */
(function () {
  'use strict';
  var host = document.getElementById('atlas');
  if (!host) return;
  var canvas = host.querySelector('canvas'), base = host.getAttribute('data-src');
  var slider = document.getElementById('atlasSlice'), playBtn = document.getElementById('atlasPlay');
  var legend = [].slice.call(document.querySelectorAll('#atlasLegend [data-parts]'));
  var still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var gl = canvas.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true });
  if (!gl || typeof DecompressionStream === 'undefined') { host.classList.add('is-still'); return; }

  // soft, chalky colours; bones are left out on purpose
  var COL = { skin: 'c9d3d8', lungs: 'b7dcef', airway: '8fc3dc', heart: 'e98f95', arteries: 'ec9a95', veins: '93aee2', liver: 'f0a692', spleen: 'bf9bc9', kidneys: 'f4c684', stomach: 'f6bcc8', esophagus: 'e6b3c6', pancreas: 'efd88a', gallbladder: 'a6d1a3', colon: '8dcdc4', bowel: 'c2e5dc', bladder: '9fcdea', prostate: 'b9aae3', adrenals: 'dcb488' };
  function rgb(h) { return [0, 2, 4].map(function (i) { return parseInt(h.substr(i, 2), 16) / 255; }); }

  function program(vs, fs) {
    var p = gl.createProgram();
    [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].forEach(function (a) {
      var s = gl.createShader(a[0]); gl.shaderSource(s, '#version 300 es\nprecision highp float;\n' + a[1]); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    });
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    var u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (var i = 0; i < n; i++) { var a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); }
    return { p: p, u: u };
  }

  var VS = 'layout(location=0) in vec3 P; layout(location=1) in vec3 N; layout(location=2) in float A; uniform mat4 M; out vec3 w, n; out float ao; void main(){ w=P; n=N; ao=A; gl_Position=M*vec4(P,1.); }';
  var solid = program(VS,
    'in vec3 w,n; in float ao; out vec4 o; uniform vec3 C,E,L; uniform float Y,dim,night;' +
    'void main(){ if(w.y>Y) discard; vec3 N=normalize(n), V=normalize(E-w); if(dot(N,V)<0.) N=-N;' +
    ' float d=dot(N,L), wrap=clamp((d+.55)/1.55,0.,1.), hemi=.5+.5*N.y; vec3 H=normalize(L+V);' +
    ' float sp=pow(max(dot(N,H),0.),10.)*.07, rim=pow(1.-max(dot(N,V),0.),3.);' +
    ' float a=mix(.62,1.,ao); vec3 sh=mix(C*mix(C,vec3(.80,.82,.92),.55),C,wrap); vec3 c=sh*(.70+.32*wrap+.10*hemi)*a;' +
    ' c+=sp*mix(vec3(1.),C,.25)+rim*mix(vec3(.22),C*.35,night)*a; float edge=smoothstep(.10,0.,Y-w.y); c+=C*edge*.16;' +
    ' float g=dot(c,vec3(.3,.59,.11)); c=mix(c,mix(vec3(g),night>.5?vec3(.13,.16,.18):vec3(.90),.62),dim); o=vec4(c,1.); }');
  var glass = program(VS,
    'in vec3 w,n; in float ao; out vec4 o; uniform vec3 E,K; uniform float Y,k;' +
    'void main(){ vec3 N=normalize(n), V=normalize(E-w); float f=pow(1.-abs(dot(N,V)),2.6); float a=f*(w.y>Y?.30:.62)*k;' +
    ' a*=smoothstep(-1.012,-.90,w.y)*(1.-smoothstep(.90,1.012,w.y)); o=vec4(K*a,a); }');
  var ghost = program(VS,
    'in vec3 w,n; in float ao; out vec4 o; uniform vec3 C,E; uniform float Y,k;' +
    'void main(){ float h=w.y-Y; if(h<0.) discard; vec3 N=normalize(n), V=normalize(E-w); float f=pow(1.-abs(dot(N,V)),1.7); float a=(f*.55+.035)*k*smoothstep(0.,.05,h)*(1.-smoothstep(.80,1.01,w.y)); o=vec4(C*a,a); }');
  // Small quads, one per vertex: gl.POINTS takes about 110 ms a frame on Apple GPUs, this takes about 1.
  var dots = program(
    'layout(location=0) in vec3 P; layout(location=1) in vec3 N; layout(location=2) in vec2 Q; uniform mat4 M; uniform vec3 E; uniform vec2 R; uniform float Y,s; out float v; out vec2 q; void main(){ float h=P.y-Y; if(h<.03){ gl_Position=vec4(2.,2.,2.,1.); return; } float near=exp(-h*9.);' +
    ' float f=max(dot(normalize(N),normalize(E-P)),0.); v=(.10+.26*f)*smoothstep(1.06,.86,P.y); q=Q*.5; vec4 g=M*vec4(P,1.); g.xy+=Q*s*(1.+.35*near)/R*g.w; gl_Position=g; }',
    'in float v; in vec2 q; out vec4 o; uniform vec3 C,K; uniform float mixc,k; void main(){ float a=smoothstep(.5,.32,length(q))*v*k; o=vec4(mix(K,C,mixc)*a,a); }');
  var plane = program(
    'layout(location=0) in vec2 Q; uniform mat4 M; uniform float Y; uniform vec4 B; out vec2 t; void main(){ t=Q; gl_Position=M*vec4(mix(B.x,B.y,Q.x),Y,mix(B.z,B.w,Q.y),1.); }',
    'in vec2 t; out vec4 o; uniform sampler2D T,S; uniform float z;' +
    'vec4 tile(sampler2D s,float k){ vec2 c=vec2(mod(k,9.),floor(k/9.)); return texture(s,(c+clamp(t,.006,.994))/9.); }' +
    'void main(){ float a=floor(z), f=z-a, b=min(a+1.,80.); vec4 q=mix(tile(T,a),tile(T,b),f), l=mix(tile(S,a),tile(S,b),f);' +
    ' if(q.a<.5) discard; float g=q.r; g=pow(g,.86); vec3 base=mix(vec3(.40,.48,.53),vec3(1.),g); vec3 c=mix(base,mix(l.rgb,vec3(1.),.42)*(.66+.42*g),l.a*.62); o=vec4(c,1.); }');
  var line = program(
    'layout(location=0) in vec2 Q; layout(location=1) in vec4 S; layout(location=2) in vec3 K; uniform mat4 M; uniform float Y,wd; uniform vec2 R; out vec3 c; out float e;' +
    'void main(){ vec4 a=M*vec4(S.x,Y,S.y,1.), b=M*vec4(S.z,Y,S.w,1.); vec2 p=a.xy/a.w*R, q=b.xy/b.w*R, d=q-p; float L=length(d); d=L>1e-4?d/L:vec2(1.,0.); vec2 n=vec2(-d.y,d.x);' +
    ' vec4 g=mix(a,b,Q.x); vec2 off=(n*Q.y+d*(Q.x*2.-1.)*.5)*wd; g.xy+=off/R*g.w; g.z-=.0012*g.w; c=K; e=Q.y; gl_Position=g; }',
    'in vec3 c; in float e; out vec4 o; void main(){ float a=smoothstep(1.,.45,abs(e)); o=vec4(c*a,a); }');

  function persp(f, asp, n, fr) { var t = 1 / Math.tan(f / 2); return [t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (fr + n) / (n - fr), -1, 0, 0, 2 * fr * n / (n - fr), 0]; }
  function mul(a, b) { var o = new Float32Array(16); for (var i = 0; i < 4; i++) for (var j = 0; j < 4; j++) { var s = 0; for (var k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k]; o[i * 4 + j] = s; } return o; }
  function look(e, c) {
    var z = norm([e[0] - c[0], e[1] - c[1], e[2] - c[2]]), x = norm(cross([0, 1, 0], z)), y = cross(z, x);
    return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1];
  }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function norm(a) { var l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }

  function texture(img, unit) {
    var t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach(function (k) { gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR); });
    [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(function (k) { gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); });
  }
  function image(src) { return new Promise(function (ok, no) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = no; i.src = src; }); }

  var corner = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, corner); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

  function parse(buf) {
    var hl = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl))), at = 4 + hl;
    var ao = at; head.parts.forEach(function (p) { ao += p.v * 6 + p.t * 6; });
    var list = [], one = function (p) {
      var n = p.v, d = new Int16Array(buf.slice(at, at + n * 6)), P = new Float32Array(n * 3), k, i; at += n * 6;
      for (k = 0; k < 3; k++) { var acc = 0; for (i = 0; i < n; i++) { acc += d[k * n + i]; P[i * 3 + k] = acc / head.scale; } }
      var di = new Int16Array(buf.slice(at, at + p.t * 6)), I = new Uint16Array(p.t * 3); at += p.t * 6;
      for (i = 0, k = 0; i < I.length; i++) { k += di[i]; I[i] = k; }
      var A = new Uint8Array(buf.slice(ao, ao + n)); ao += n;
      var N = new Float32Array(n * 3);
      for (i = 0; i < I.length; i += 3) {
        var a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
        var x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
        [a, b, c].forEach(function (q) { N[q] += x; N[q + 1] += y; N[q + 2] += z; });
      }
      var vao = gl.createVertexArray(), dot = gl.createVertexArray(), bufs = []; gl.bindVertexArray(vao);
      [[P, 3, gl.FLOAT, false], [N, 3, gl.FLOAT, false], [A, 1, gl.UNSIGNED_BYTE, true]].forEach(function (s, j) {
        bufs[j] = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bufs[j]); gl.bufferData(gl.ARRAY_BUFFER, s[0], gl.STATIC_DRAW); gl.enableVertexAttribArray(j); gl.vertexAttribPointer(j, s[1], s[2], s[3], 0, 0);
      });
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, I, gl.STATIC_DRAW);
      gl.bindVertexArray(dot);
      [[bufs[0], 3, 1], [bufs[1], 3, 1], [corner, 2, 0]].forEach(function (s, j) { gl.bindBuffer(gl.ARRAY_BUFFER, s[0]); gl.enableVertexAttribArray(j); gl.vertexAttribPointer(j, s[1], gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(j, s[2]); });
      gl.bindVertexArray(null);
      return { n: p.n, P: P, I: I, vao: vao, dot: dot, count: I.length, verts: n, c: rgb(COL[p.n]), dim: 0 };
    };
    // a few organs at a time, with short breaks, so the page stays responsive on a slow phone
    return new Promise(function (ok, no) {
      (function next(k) { var t = performance.now(); try { while (k < head.parts.length && performance.now() - t < 24) list.push(one(head.parts[k++])); } catch (e) { return no(e); } if (k < head.parts.length) setTimeout(next, 0, k); else ok(list); })(0);
    });
  }

  var parts, quad, seg, segBuf, segData = new Float32Array(7 * 9000), segN = 0, slab;
  var yaw = -.42, pitch = .33, vy = 0, slice = .1, target = null, playing = !still, focus = null, seen = true, drag = null, last = 0, clock = 6.66, dirty = true;
  var Y0 = -1.0125, YR = 2.025, LOW = .13, HIGH = .93;

  function cut(y) {
    segN = 0; var on = {}, acc = rgb(getComputedStyle(host).getPropertyValue('--laser').trim().slice(1) || 'e8432e');
    parts.forEach(function (p) {
      var P = p.P, I = p.I, c = p.n === 'skin' ? acc : p.c, hit = 0;
      for (var i = 0; i < I.length; i += 3) {
        var a = I[i] * 3, b = I[i + 1] * 3, e = I[i + 2] * 3, ya = P[a + 1] - y, yb = P[b + 1] - y, ye = P[e + 1] - y;
        if ((ya > 0) === (yb > 0) && (yb > 0) === (ye > 0)) continue;
        if (segN >= 9000) break;
        var o = segN * 7, w = 0;
        [[a, b, ya, yb], [b, e, yb, ye], [e, a, ye, ya]].forEach(function (q) {
          if ((q[2] > 0) === (q[3] > 0) || w > 2) return;
          var t = q[2] / (q[2] - q[3]); segData[o + w] = P[q[0]] + (P[q[1]] - P[q[0]]) * t; segData[o + w + 1] = P[q[0] + 2] + (P[q[1] + 2] - P[q[0] + 2]) * t; w += 2;
        });
        segData[o + 4] = c[0]; segData[o + 5] = c[1]; segData[o + 6] = c[2]; segN++; hit++;
      }
      on[p.n] = hit > 3;
    });
    return on;
  }

  function resize() {
    var r = canvas.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2), w = Math.round(r.width * d), h = Math.round(r.height * d);
    if (w && (canvas.width !== w || canvas.height !== h)) { canvas.width = w; canvas.height = h; dirty = true; }
    return d;
  }

  function draw() {
    var d = resize(), w = canvas.width, h = canvas.height, asp = w / h, night = document.documentElement.getAttribute('data-theme') === 'dark' ? 1 : 0;
    var fov = .46, need = Math.max(1.04 / Math.tan(fov / 2), .76 / Math.tan(fov / 2) / asp), dist = need + .35, cy = -.02;
    var E = [Math.sin(yaw) * Math.cos(pitch) * dist, cy + Math.sin(pitch) * dist, Math.cos(yaw) * Math.cos(pitch) * dist], M = mul(persp(fov, asp, .5, 20), look(E, [0, cy, 0]));
    var y = Y0 + slice * YR, z = Math.max(0, Math.min(80, slice * 81)), L = norm([Math.sin(yaw - .75) * .8, .85, Math.cos(yaw - .75) * .8]);
    var on = cut(y);
    legend.forEach(function (b) { b.classList.toggle('is-on', b.getAttribute('data-parts').split(' ').some(function (n) { return on[n]; })); });
    gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND);

    gl.useProgram(solid.p); gl.uniformMatrix4fv(solid.u.M, false, M); gl.uniform3fv(solid.u.E, E); gl.uniform3fv(solid.u.L, L); gl.uniform1f(solid.u.Y, y); gl.uniform1f(solid.u.night, night);
    parts.forEach(function (p) { if (p.n === 'skin') return; gl.uniform3fv(solid.u.C, p.c); gl.uniform1f(solid.u.dim, p.dim); gl.bindVertexArray(p.vao); gl.drawElements(gl.TRIANGLES, p.count, gl.UNSIGNED_SHORT, 0); });

    gl.useProgram(plane.p); gl.uniformMatrix4fv(plane.u.M, false, M); gl.uniform1f(plane.u.Y, y); gl.uniform4f(plane.u.B, -.71, .73, .5, -.5); gl.uniform1f(plane.u.z, z); gl.uniform1i(plane.u.T, 0); gl.uniform1i(plane.u.S, 1);
    gl.bindVertexArray(quad); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    gl.useProgram(dots.p); gl.uniformMatrix4fv(dots.u.M, false, M); gl.uniform3fv(dots.u.E, E); gl.uniform1f(dots.u.Y, y); gl.uniform1f(dots.u.s, Math.max(1.5, h / 520)); gl.uniform2f(dots.u.R, w, h); gl.uniform1f(dots.u.k, night ? .85 : .9); gl.uniform3fv(dots.u.K, night ? [.72, .82, .86] : [.36, .44, .48]);
    parts.forEach(function (p) { if (p.n === 'skin') return; gl.uniform3fv(dots.u.C, p.c); gl.uniform1f(dots.u.mixc, .62 * (1 - p.dim)); gl.bindVertexArray(p.dot); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, p.verts); });

    gl.useProgram(ghost.p); gl.uniformMatrix4fv(ghost.u.M, false, M); gl.uniform3fv(ghost.u.E, E); gl.uniform1f(ghost.u.Y, y);
    parts.forEach(function (p) { if (p.n === 'skin') return; gl.uniform3fv(ghost.u.C, p.c); gl.uniform1f(ghost.u.k, (night ? .8 : .95) * (1 - p.dim * .85)); gl.bindVertexArray(p.vao); gl.drawElements(gl.TRIANGLES, p.count, gl.UNSIGNED_SHORT, 0); });

    gl.useProgram(glass.p); gl.uniformMatrix4fv(glass.u.M, false, M); gl.uniform3fv(glass.u.E, E); gl.uniform1f(glass.u.Y, y); gl.uniform3fv(glass.u.K, night ? [.62, .80, .86] : [.40, .50, .56]); gl.uniform1f(glass.u.k, night ? .62 : .55);
    gl.bindVertexArray(parts[0].vao); gl.enable(gl.CULL_FACE); [gl.FRONT, gl.BACK].forEach(function (f) { gl.cullFace(f); gl.drawElements(gl.TRIANGLES, parts[0].count, gl.UNSIGNED_SHORT, 0); }); gl.disable(gl.CULL_FACE);

    gl.useProgram(line.p); gl.uniformMatrix4fv(line.u.M, false, M); gl.uniform1f(line.u.Y, y + .001); gl.uniform1f(line.u.wd, 1.8 * d); gl.uniform2f(line.u.R, w, h);
    gl.bindVertexArray(seg); gl.bindBuffer(gl.ARRAY_BUFFER, segBuf); gl.bufferData(gl.ARRAY_BUFFER, segData.subarray(0, segN * 7), gl.DYNAMIC_DRAW); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, segN);
    gl.bindVertexArray(null);
  }

  function tick(now) {
    requestAnimationFrame(tick);
    if (!seen || document.hidden) { last = now; return; }
    var dt = Math.min(.05, (now - last) / 1000); last = now;
    if (playing && !drag) { clock += dt; target = LOW + (HIGH - LOW) * (.5 - .5 * Math.cos(clock * .27)); if (!focus) yaw += Math.cos(clock * .21) * .0011 * dt * 60; dirty = true; }
    if (target !== null) { var g = target - slice; slice += g * Math.min(1, dt * 9); if (Math.abs(g) > 1e-4) dirty = true; if (slider && document.activeElement !== slider || playing) slider.value = Math.round(slice * 405); }
    if (!drag && Math.abs(vy) > 1e-4) { yaw += vy; vy *= .93; dirty = true; }
    parts.forEach(function (p) { var t = focus && focus.indexOf(p.n) < 0 ? 1 : 0; if (Math.abs(p.dim - t) > .004) { p.dim += (t - p.dim) * Math.min(1, dt * 8); dirty = true; } });
    if (dirty) { dirty = false; draw(); }
  }
  function setPlay(on) { playing = on; if (on) clock = Math.acos(Math.max(-1, Math.min(1, 1 - 2 * (slice - LOW) / (HIGH - LOW)))) / .27; playBtn.setAttribute('aria-pressed', on ? 'true' : 'false'); playBtn.querySelector('span').textContent = on ? 'Pause' : 'Play'; }

  function wire() {
    canvas.addEventListener('pointerdown', function (e) { drag = { x: e.clientX, y: e.clientY, touch: e.pointerType === 'touch' }; canvas.setPointerCapture(e.pointerId); host.classList.add('is-drag'); });
    canvas.addEventListener('pointermove', function (e) { if (!drag) return; var dx = e.clientX - drag.x, dy = e.clientY - drag.y; vy = dx * .0065; yaw += vy; if (!drag.touch) pitch = Math.max(.24, Math.min(.85, pitch + dy * .004)); drag.x = e.clientX; drag.y = e.clientY; dirty = true; });
    ['pointerup', 'pointercancel'].forEach(function (k) { canvas.addEventListener(k, function () { drag = null; host.classList.remove('is-drag'); }); });
    slider.addEventListener('input', function () { setPlay(false); target = slider.value / 405; dirty = true; });
    playBtn.addEventListener('click', function () { setPlay(!playing); });
    legend.forEach(function (b) {
      var names = b.getAttribute('data-parts').split(' ');
      function clear() { legend.forEach(function (o) { o.setAttribute('aria-pressed', 'false'); }); }
      b.addEventListener('click', function () {
        var was = b.getAttribute('aria-pressed') === 'true'; clear(); focus = was ? null : names; b.setAttribute('aria-pressed', was ? 'false' : 'true');
        if (!was) { // bring the plane to the middle of the chosen organ
          var lo = 9, hi = -9; parts.forEach(function (p) { if (names.indexOf(p.n) > -1) for (var i = 1; i < p.P.length; i += 3) { lo = Math.min(lo, p.P[i]); hi = Math.max(hi, p.P[i]); } });
          setPlay(false); target = Math.max(.06, Math.min(.95, ((lo + hi) / 2 - Y0) / YR));
        }
        dirty = true;
      });
    });
    new IntersectionObserver(function (e) { seen = e[0].isIntersecting; dirty = true; }).observe(host);
    new MutationObserver(function () { dirty = true; }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    addEventListener('resize', function () { dirty = true; });
  }

  Promise.all([
    fetch(base + 'organs.bin').then(function (r) { if (!r.ok) throw 0; return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); }),
    image(base + 'ct.webp'), image(base + 'labels.webp')
  ]).then(function (r) { return parse(r[0]).then(function (list) { return [list, r[1], r[2]]; }); }).then(function (r) {
    parts = r[0]; texture(r[1], 0); texture(r[2], 1);
    quad = gl.createVertexArray(); gl.bindVertexArray(quad); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    seg = gl.createVertexArray(); gl.bindVertexArray(seg); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, -1, 1, -1, 0, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    segBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, segBuf);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 28, 0); gl.vertexAttribDivisor(1, 1); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 28, 16); gl.vertexAttribDivisor(2, 1); gl.bindVertexArray(null);
    slice = LOW + (HIGH - LOW) * (.5 - .5 * Math.cos(clock * .27)); target = slice;
    var q = /[?&]slice=([\d.]+)(?:&yaw=(-?[\d.]+))?/.exec(location.search); if (q) { slice = target = +q[1]; playing = false; if (q[2]) yaw = +q[2]; }
    wire(); setPlay(playing); draw(); host.classList.add('is-ready'); requestAnimationFrame(function (t) { last = t; tick(t); });
  }).catch(function (e) { host.classList.add('is-still'); if (window.console) console.warn('3D view not available', e); });
})();
