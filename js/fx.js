/* Screen effects: glow around bright things, light shafts from the sun, colour grade, vignette, grain, speed blur. */
(function (PN) {
'use strict';
if (!PN || PN.failed) return;
const T = PN.T, renderer = PN.renderer, gl2 = renderer.capabilities.isWebGL2, clamp = PN.clamp;

/* per sky: glow threshold and strength, shaft strength, saturation, contrast, shadow tint, highlight tint, vignette */
const LOOK = {
  afternoon: { thresh: 0.84, knee: 0.18, bloom: 0.26, rays: 0.34, sat: 1.15, contrast: 0.23, lo: [-0.006, 0.0, 0.014], hi: [1.03, 1.0, 0.955], vig: 0.16 },   /* warm sun, cool shadows, deeper contrast */
  dusk: { thresh: 0.84, knee: 0.18, bloom: 0.28, rays: 0.16, sat: 1.08, contrast: 0.18, lo: [0.0, 0.003, 0.014], hi: [1.03, 0.995, 0.96], vig: 0.18 },
  night: { thresh: 0.42, knee: 0.3, bloom: 0.5, rays: 0.12, sat: 1.1, contrast: 0.14, lo: [0.0, 0.004, 0.016], hi: [1.01, 1.0, 1.0], vig: 0.22 }
};
const N = 5;
const floatOK = gl2 && renderer.extensions.has('EXT_color_buffer_float');
let W = 0, H = 0, mode = '', sceneRT = null, raysRT = null, down = [], up = [], ok = true;

function dispose() { [sceneRT, raysRT].concat(down, up).forEach(t => { if (t) t.dispose(); }); down = []; up = []; sceneRT = raysRT = null; }
function alloc(w, h) {
  dispose(); W = w; H = h; mode = PN.quality;
  const o = { minFilter: T.LinearFilter, magFilter: T.LinearFilter, format: T.RGBAFormat, stencilBuffer: false };
  /* depth: asking for a stencil buffer too is what makes this target 24-bit deep. Without it the depth is 16-bit and far roads, markings and light pools shimmer */
  const od = Object.assign({}, o, { stencilBuffer: true });
  if (PN.quality === 'high' && gl2) { sceneRT = new T.WebGLMultisampleRenderTarget(w, h, od); sceneRT.samples = Math.min(4, renderer.capabilities.maxSamples); }
  else sceneRT = new T.WebGLRenderTarget(w, h, od);
  sceneRT.texture.encoding = T.sRGBEncoding; sceneRT.texture.generateMipmaps = false;
  const mk = (ww, hh) => { const t = new T.WebGLRenderTarget(Math.max(2, ww), Math.max(2, hh), Object.assign({ depthBuffer: false, type: floatOK ? T.HalfFloatType : T.UnsignedByteType }, o)); t.texture.generateMipmaps = false; return t; };
  let ww = w, hh = h;
  for (let i = 0; i < N; i++) { ww = Math.round(ww / 2); hh = Math.round(hh / 2); down.push(mk(ww, hh)); if (i < N - 1) up.push(mk(ww, hh)); }
  raysRT = mk(Math.round(w / 4), Math.round(h / 4));
}

const tri = new T.BufferGeometry();
tri.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); tri.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
const quad = new T.Mesh(tri, null); quad.frustumCulled = false;
const fsScene = new T.Scene(); fsScene.add(quad); const fsCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const mat = (fs, uniforms) => new T.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false, toneMapped: false });
const U = v => ({ value: v });

/* bright pass. Works on squared colours, which is close to linear light, and keeps "how much of this pixel is sky" in alpha */
const mPre = mat(`uniform sampler2D tMap; uniform vec2 uTexel; uniform float uThresh; uniform float uKnee; varying vec2 vUv;
void main(){
  vec4 s = texture2D(tMap, vUv + uTexel * vec2(-0.5, -0.5)) + texture2D(tMap, vUv + uTexel * vec2(0.5, -0.5)) + texture2D(tMap, vUv + uTexel * vec2(-0.5, 0.5)) + texture2D(tMap, vUv + uTexel * vec2(0.5, 0.5));
  s *= 0.25; vec3 c = s.rgb * s.rgb; float br = max(c.r, max(c.g, c.b)); c *= 1.0 / (1.0 + 0.9 * br);   /* damp single very bright pixels, which make the glow pulse as they move */
  gl_FragColor = vec4(c * smoothstep(uThresh, uThresh + uKnee, br), 1.0 - s.a);
}`, { tMap: U(null), uTexel: U(new T.Vector2()), uThresh: U(0.7), uKnee: U(0.2) });
const mDown = mat(`uniform sampler2D tMap; uniform vec2 uTexel; varying vec2 vUv;
void main(){
  vec4 s = texture2D(tMap, vUv) * 4.0 + texture2D(tMap, vUv + uTexel * vec2(-1.0, -1.0)) + texture2D(tMap, vUv + uTexel * vec2(1.0, -1.0)) + texture2D(tMap, vUv + uTexel * vec2(-1.0, 1.0)) + texture2D(tMap, vUv + uTexel * vec2(1.0, 1.0));
  gl_FragColor = s * 0.125;
}`, { tMap: U(null), uTexel: U(new T.Vector2()) });
const mUp = mat(`uniform sampler2D tMap; uniform sampler2D tBase; uniform vec2 uTexel; varying vec2 vUv;
void main(){
  vec2 h = uTexel * 0.5;
  vec3 s = texture2D(tMap, vUv + vec2(-2.0, 0.0) * h).rgb + texture2D(tMap, vUv + vec2(2.0, 0.0) * h).rgb + texture2D(tMap, vUv + vec2(0.0, 2.0) * h).rgb + texture2D(tMap, vUv + vec2(0.0, -2.0) * h).rgb
    + 2.0 * (texture2D(tMap, vUv + vec2(-1.0, 1.0) * h).rgb + texture2D(tMap, vUv + vec2(1.0, 1.0) * h).rgb + texture2D(tMap, vUv + vec2(1.0, -1.0) * h).rgb + texture2D(tMap, vUv + vec2(-1.0, -1.0) * h).rgb);
  gl_FragColor = vec4(texture2D(tBase, vUv).rgb + s / 12.0, 1.0);
}`, { tMap: U(null), tBase: U(null), uTexel: U(new T.Vector2()) });
/* light shafts: smear the bright sky toward the sun's place on screen */
const mRays = mat(`uniform sampler2D tMap; uniform vec2 uSun; uniform float uAspect; varying vec2 vUv;
void main(){
  vec2 d = uSun - vUv; float dist = length(d * vec2(uAspect, 1.0));
  vec2 st = d * (0.92 / 24.0); vec2 p = vUv; vec3 acc = vec3(0.0); float w = 1.0;
  for (int i = 0; i < 24; i++) { p += st; vec4 s = texture2D(tMap, clamp(p, 0.002, 0.998)); acc += s.rgb * s.a * w; w *= 0.957; }
  gl_FragColor = vec4(acc * (1.0 / 24.0) * smoothstep(1.7, 0.15, dist), 1.0);
}`, { tMap: U(null), uSun: U(new T.Vector2(0.5, 0.5)), uAspect: U(1) });
const mOut = mat(`uniform sampler2D tScene; uniform sampler2D tBloom; uniform sampler2D tRays;
uniform float uBloom; uniform float uRays; uniform float uTime; uniform float uVig; uniform float uSat; uniform float uContrast; uniform float uBlur; uniform float uCA; uniform float uGrain;
uniform vec3 uLo; uniform vec3 uHi; varying vec2 vUv;
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
void main(){
  vec2 c = vUv - 0.5; float r2 = dot(c, c); float n = hash(gl_FragCoord.xy + fract(uTime) * 97.0);
  vec3 col;
  if (uBlur > 0.002) {
    vec2 d = -c * uBlur * smoothstep(0.02, 0.4, r2); vec3 acc = vec3(0.0);
    for (int i = 0; i < 7; i++) acc += texture2D(tScene, vUv + d * ((float(i) + n) / 7.0)).rgb;
    col = acc / 7.0;
  } else {
    vec2 o = c * r2 * uCA;
    col = vec3(texture2D(tScene, vUv + o).r, texture2D(tScene, vUv).g, texture2D(tScene, vUv - o).b);
  }
  vec3 lin = col * col + texture2D(tBloom, vUv).rgb * uBloom + texture2D(tRays, vUv).rgb * uRays;
  col = sqrt(lin);
  col = mix(col, 0.82 + 0.18 * (1.0 - exp(-(col - 0.82) / 0.18)), step(0.82, col));      /* soft shoulder, so glow fades to white instead of clipping */
  float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = mix(vec3(l), col, uSat);
  col = mix(col, col * col * (3.0 - 2.0 * col), uContrast);
  col += uLo * (1.0 - l) * (1.0 - l);
  col *= mix(vec3(1.0), uHi, l);
  col *= 1.0 - uVig * smoothstep(0.1, 0.72, r2 * 1.6);
  col += (n - 0.5) * uGrain;
  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`, { tScene: U(null), tBloom: U(null), tRays: U(null), uBloom: U(0.5), uRays: U(0), uTime: U(0), uVig: U(0.3), uSat: U(1.1), uContrast: U(0.2), uBlur: U(0), uCA: U(0.012), uGrain: U(0.022), uLo: U(new T.Vector3()), uHi: U(new T.Vector3(1, 1, 1)) });

function pass(m, target) { quad.material = m; renderer.setRenderTarget(target); renderer.render(fsScene, fsCam); }
const size = new T.Vector2(), sv = new T.Vector3();

PN.fx = {
  enabled: true, LOOK,
  get active() { return ok && this.enabled; },
  /* blur: 0 to 1 speed blur. time: seconds, for the grain */
  render(blur, time) {
    const scene = PN.scene, camera = PN.camera;
    if (!ok || !this.enabled) { renderer.setRenderTarget(null); renderer.render(scene, camera); return; }
    try {
      renderer.getDrawingBufferSize(size);
      if (size.x !== W || size.y !== H || mode !== PN.quality) alloc(size.x, size.y);
      const L = LOOK[PN.skyName] || LOOK.afternoon, high = PN.quality === 'high';
      renderer.setRenderTarget(sceneRT); renderer.render(scene, camera);
      mPre.uniforms.tMap.value = sceneRT.texture; mPre.uniforms.uTexel.value.set(1 / W, 1 / H); mPre.uniforms.uThresh.value = L.thresh; mPre.uniforms.uKnee.value = L.knee;
      pass(mPre, down[0]);
      for (let i = 1; i < N; i++) { mDown.uniforms.tMap.value = down[i - 1].texture; mDown.uniforms.uTexel.value.set(1 / down[i - 1].width, 1 / down[i - 1].height); pass(mDown, down[i]); }
      let src = down[N - 1];
      for (let i = N - 2; i >= 0; i--) { mUp.uniforms.tMap.value = src.texture; mUp.uniforms.tBase.value = down[i].texture; mUp.uniforms.uTexel.value.set(1 / src.width, 1 / src.height); pass(mUp, up[i]); src = up[i]; }
      /* where the sun is on screen, and how much of it counts */
      let rays = 0;
      if (high && L.rays > 0 && PN.sunTrue) {
        sv.copy(camera.position).addScaledVector(PN.sunTrue, 1000).applyMatrix4(camera.matrixWorldInverse);
        if (sv.z < -1) {
          sv.applyMatrix4(camera.projectionMatrix); const far = Math.max(Math.abs(sv.x), Math.abs(sv.y));
          rays = L.rays * PN.smooth(1.7, 1.0, far);
          if (rays > 0.001) { mRays.uniforms.tMap.value = down[1].texture; mRays.uniforms.uSun.value.set(sv.x * 0.5 + 0.5, sv.y * 0.5 + 0.5); mRays.uniforms.uAspect.value = W / H; pass(mRays, raysRT); }
        }
      }
      const u = mOut.uniforms;
      u.tScene.value = sceneRT.texture; u.tBloom.value = up[0].texture; u.tRays.value = raysRT.texture; u.uBloom.value = L.bloom * 0.3; u.uRays.value = rays > 0.001 ? rays * 1.6 : 0;
      u.uTime.value = time || 0; u.uVig.value = L.vig; u.uSat.value = L.sat; u.uContrast.value = L.contrast; u.uLo.value.fromArray(L.lo); u.uHi.value.fromArray(L.hi);
      u.uBlur.value = high && !PN.reduceMotion ? clamp(blur || 0, 0, 1) * 0.03 : 0; u.uCA.value = 0; u.uGrain.value = 0.008;
      pass(mOut, null);
    } catch (e) {
      console.warn('[fx] screen effects switched off: ' + e.message); ok = false; dispose();
      renderer.setRenderTarget(null); renderer.render(scene, camera);
    }
  }
};
})(window.PN);
