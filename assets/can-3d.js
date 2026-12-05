import { CAN_PROFILE } from './can-profile.js';

const PROFILE = CAN_PROFILE;
const CAN_HEIGHT = 1.717;
const RMAX = 0.5;
const SEGMENTS = 96;
const STEPS = 72;
const MOTION_QUERY = '(prefers-reduced-motion: reduce)';

const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

function profileRadius(t) {
  for (let i = 0; i < PROFILE.length - 1; i += 1) {
    if (t >= PROFILE[i][0] && t <= PROFILE[i + 1][0]) {
      const s = (t - PROFILE[i][0]) / (PROFILE[i + 1][0] - PROFILE[i][0]);
      return lerp(PROFILE[i][1], PROFILE[i + 1][1], s);
    }
  }
  return PROFILE[PROFILE.length - 1][1];
}

function compileShader(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    console.warn(gl.getShaderInfoLog(shader));
    return null;
  }
  return shader;
}

function perspective(fov, aspect, near, far) {
  const f = 1 / Math.tan(fov / 2);
  const nf = 1 / (near - far);
  return new Float32Array([
    f / aspect, 0, 0, 0,
    0, f, 0, 0,
    0, 0, (far + near) * nf, -1,
    0, 0, 2 * far * near * nf, 0
  ]);
}

function viewMatrix(distance) {
  return new Float32Array([
    1, 0, 0, 0,
    0, 1, 0, 0,
    0, 0, 1, 0,
    0, 0, -distance, 1
  ]);
}

function multiply(a, b) {
  const out = new Float32Array(16);
  for (let column = 0; column < 4; column += 1) {
    for (let row = 0; row < 4; row += 1) {
      out[column * 4 + row] =
        a[row] * b[column * 4] +
        a[4 + row] * b[column * 4 + 1] +
        a[8 + row] * b[column * 4 + 2] +
        a[12 + row] * b[column * 4 + 3];
    }
  }
  return out;
}

function rotateX(angle) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return new Float32Array([
    1, 0, 0, 0,
    0, c, s, 0,
    0, -s, c, 0,
    0, 0, 0, 1
  ]);
}

function rotateY(angle) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return new Float32Array([
    c, 0, -s, 0,
    0, 1, 0, 0,
    s, 0, c, 0,
    0, 0, 0, 1
  ]);
}

function scaleMatrix(scale) {
  return new Float32Array([
    scale, 0, 0, 0,
    0, scale, 0, 0,
    0, 0, scale, 0,
    0, 0, 0, 1
  ]);
}

function buildGeometry(gl) {
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];

  for (let step = 0; step <= STEPS; step += 1) {
    const t = step / STEPS;
    const radius = profileRadius(t);
    const y = (0.5 - t) * CAN_HEIGHT;
    const dt = 0.0015;
    const r0 = profileRadius(Math.max(0, t - dt));
    const r1 = profileRadius(Math.min(1, t + dt));
    const dr = ((r1 - r0) / (Math.min(1, t + dt) - Math.max(0, t - dt))) * RMAX;
    const dy = -CAN_HEIGHT;

    for (let segment = 0; segment <= SEGMENTS; segment += 1) {
      const angle = (segment / SEGMENTS) * Math.PI * 2;
      const ca = Math.cos(angle);
      const sa = Math.sin(angle);
      positions.push(radius * ca, y, radius * sa);

      const nx = -dy * ca;
      const ny = dr;
      const nz = -dy * sa;
      const length = Math.hypot(nx, ny, nz) || 1;
      normals.push(nx / length, ny / length, nz / length);
      uvs.push(t, 0.5);
    }
  }

  for (let row = 0; row < STEPS; row += 1) {
    for (let column = 0; column < SEGMENTS; column += 1) {
      const a = row * (SEGMENTS + 1) + column;
      const b = a + 1;
      const c = a + SEGMENTS + 1;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const capPositions = [];
  const capNormals = [];
  const capIndices = [];

  function addDisc(y, radius, up) {
    const center = capPositions.length / 3;
    capPositions.push(0, y + (up ? 0.008 : -0.004), 0);
    capNormals.push(0, up ? 1 : -1, 0);

    const ring = 28;
    for (let i = 0; i <= ring; i += 1) {
      const angle = (i / ring) * Math.PI * 2;
      capPositions.push(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
      capNormals.push(0, up ? 1 : -1, 0);
    }

    for (let i = 0; i < ring; i += 1) {
      if (up) {
        capIndices.push(center, center + 2 + i, center + 1 + i);
      } else {
        capIndices.push(center, center + 1 + i, center + 2 + i);
      }
    }
  }

  addDisc(0.5 * CAN_HEIGHT + 0.0005, 0.344, true);
  addDisc(-0.5 * CAN_HEIGHT - 0.0005, 0.36, false);

  const buffers = {
    bodyPosition: gl.createBuffer(),
    bodyNormal: gl.createBuffer(),
    bodyUv: gl.createBuffer(),
    bodyIndex: gl.createBuffer(),
    capPosition: gl.createBuffer(),
    capNormal: gl.createBuffer(),
    capIndex: gl.createBuffer()
  };

  gl.bindBuffer(gl.ARRAY_BUFFER, buffers.bodyPosition);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(positions), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffers.bodyNormal);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(normals), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffers.bodyUv);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(uvs), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffers.bodyIndex);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffers.capPosition);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(capPositions), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffers.capNormal);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(capNormals), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffers.capIndex);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(capIndices), gl.STATIC_DRAW);

  return { buffers, indexCount: indices.length, capIndexCount: capIndices.length };
}

class Can3D extends HTMLElement {
  static get observedAttributes() {
    return ['data-texture'];
  }

  constructor() {
    super();
    this.frame = this.frame.bind(this);
    this.onPointerDown = this.onPointerDown.bind(this);
    this.onPointerMove = this.onPointerMove.bind(this);
    this.onPointerUp = this.onPointerUp.bind(this);
    this.onPointerLeave = this.onPointerLeave.bind(this);
    this.onDoubleClick = this.onDoubleClick.bind(this);
    this.onContextLost = this.onContextLost.bind(this);
    this.initialized = false;
    this.destroyed = false;
    this.running = false;
    this.visible = true;
    this.raf = 0;
    this.textureReady = false;
    this.texLoaded = false;
    this.dragYaw = 0;
    this.dragPitch = 0;
    this.hoverX = 0;
    this.hoverY = 0;
    this.dragging = false;
    this.lastX = 0;
    this.lastY = 0;
  }

  connectedCallback() {
    if (this.initialized) return;
    if (window.matchMedia(MOTION_QUERY).matches) return;

    this.canvas = this.querySelector('.can-3d__canvas');
    this.fallback = this.querySelector('.can-3d__fallback');
    if (!this.canvas) return;

    this.initialized = true;
    this.destroyed = false;
    this.baseYaw = this.numberAttribute('data-yaw', -0.42);
    this.basePitch = this.numberAttribute('data-pitch', -0.045);
    this.spin = this.booleanAttribute('data-spin', true);
    this.drag = this.booleanAttribute('data-drag', true);
    this.spinDuration = this.numberAttribute('data-spin-duration', 6);
    this.spinAmount = this.numberAttribute('data-spin-amount', 0.9);
    this.textureUrl = this.dataset.texture || '';
    this.animationsEnabled = document.documentElement.dataset.animations !== 'false';

    this.init();
  }

  disconnectedCallback() {
    this.dispose();
  }

  attributeChangedCallback(name, oldValue, newValue) {
    if (name !== 'data-texture' || oldValue === newValue || !this.initialized) return;
    this.textureUrl = newValue || '';
    if (this.gl && this.textureUrl) {
      this.loadTexture(this.textureUrl);
    }
  }

  numberAttribute(name, fallback) {
    const value = parseFloat(this.getAttribute(name));
    return Number.isFinite(value) ? value : fallback;
  }

  booleanAttribute(name, fallback) {
    const value = this.getAttribute(name);
    if (value === null || value === '') return fallback;
    return value === 'true';
  }

  init() {
    let gl = null;
    try {
      gl = this.canvas.getContext('webgl', {
        alpha: true,
        antialias: true,
        premultipliedAlpha: true,
        powerPreference: 'high-performance'
      });
    } catch (error) {
      gl = null;
    }

    if (!gl) {
      this.showFallback();
      return;
    }

    this.gl = gl;
    this.canvas.addEventListener('webglcontextlost', this.onContextLost);

    this.geometry = buildGeometry(gl);

    const vertexSource = [
      'attribute vec3 aPos;',
      'attribute vec3 aNor;',
      'attribute vec2 aUV;',
      'uniform mat4 uModel;',
      'uniform mat4 uView;',
      'uniform mat4 uProj;',
      'varying vec3 vN;',
      'varying vec3 vView;',
      'varying vec3 vWorld;',
      'varying vec2 vUV;',
      'void main(){',
      '  vec4 world = uModel * vec4(aPos, 1.0);',
      '  vec4 view = uView * world;',
      '  vWorld = world.xyz;',
      '  vView = view.xyz;',
      '  vec3 wn = normalize(mat3(uModel) * aNor);',
      '  vN = wn;',
      '  vUV = vec2(0.5 + 0.5 * clamp(wn.x, -1.0, 1.0), aUV.x);',
      '  gl_Position = uProj * view;',
      '}'
    ].join('\n');

    const fragmentSource = [
      'precision highp float;',
      'varying vec3 vN;',
      'varying vec3 vView;',
      'varying vec3 vWorld;',
      'varying vec2 vUV;',
      'uniform sampler2D uTex;',
      'uniform float uTexMix;',
      'uniform vec3 uTint;',
      'uniform float uTime;',
      'uniform float uCap;',
      'void main(){',
      '  vec3 N = normalize(vN);',
      '  vec3 V = normalize(-vView);',
      '  vec3 tex = texture2D(uTex, vUV).rgb;',
      '  vec3 base = mix(vec3(0.815, 0.825, 0.835), tex, uTexMix * 0.72 + 0.12);',
      '  base *= uTint;',
      '  base = mix(base, vec3(0.66, 0.675, 0.69), uCap * 0.85);',
      '  vec3 L1 = normalize(vec3(-0.55, 0.78, 0.85));',
      '  vec3 L2 = normalize(vec3(0.9, 0.12, 0.38));',
      '  vec3 L3 = normalize(vec3(0.08, -0.62, 0.55));',
      '  float d1 = max(dot(N, L1), 0.0);',
      '  float d2 = max(dot(N, L2), 0.0);',
      '  float d3 = max(dot(N, L3), 0.0);',
      '  vec3 H1 = normalize(L1 + V);',
      '  vec3 H2 = normalize(L2 + V);',
      '  float s1 = pow(max(dot(N, H1), 0.0), 110.0);',
      '  float s2 = pow(max(dot(N, H2), 0.0), 42.0);',
      '  vec3 R = reflect(-V, N);',
      '  float hy = clamp(R.y * 0.5 + 0.5, 0.0, 1.0);',
      '  vec3 env = mix(vec3(0.16, 0.15, 0.19), vec3(0.86, 0.88, 0.93), smoothstep(0.28, 0.82, hy));',
      '  env += vec3(0.5, 0.56, 0.68) * pow(smoothstep(0.52, 0.78, hy), 2.0);',
      '  vec3 col = base * (0.20 + 0.46 * d1 + 0.19 * d2 + 0.10 * d3);',
      '  col += env * (0.40 - uCap * 0.14);',
      '  col += vec3(1.0) * s1 * (1.35 - uCap * 0.85);',
      '  col += vec3(1.0, 0.74, 0.58) * s2 * (0.55 - uCap * 0.25);',
      '  float stripeA = pow(max(0.0, 1.0 - abs(N.x - 0.46) * 3.1), 7.0);',
      '  float stripeB = pow(max(0.0, 1.0 - abs(N.x + 0.72) * 4.6), 5.0);',
      '  col += vec3(0.95, 0.97, 1.0) * stripeA * (0.26 - uCap * 0.16);',
      '  col += vec3(1.0, 0.86, 0.72) * stripeB * (0.12 - uCap * 0.08);',
      '  float fres = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 3.4);',
      '  col += vec3(0.90, 0.96, 1.0) * fres * 0.30;',
      '  col *= 0.97 + 0.06 * smoothstep(0.0, 0.55, vWorld.y);',
      '  col = col / (col + vec3(0.90)) * 1.52;',
      '  gl_FragColor = vec4(col, 1.0);',
      '}'
    ].join('\n');

    const vertexShader = compileShader(gl, gl.VERTEX_SHADER, vertexSource);
    const fragmentShader = compileShader(gl, gl.FRAGMENT_SHADER, fragmentSource);
    if (!vertexShader || !fragmentShader) {
      this.showFallback();
      return;
    }

    const program = gl.createProgram();
    gl.attachShader(program, vertexShader);
    gl.attachShader(program, fragmentShader);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.warn(gl.getProgramInfoLog(program));
      this.showFallback();
      return;
    }

    this.program = program;
    gl.useProgram(program);

    this.glAttributes = {
      position: gl.getAttribLocation(program, 'aPos'),
      normal: gl.getAttribLocation(program, 'aNor'),
      uv: gl.getAttribLocation(program, 'aUV')
    };
    this.uniforms = {
      model: gl.getUniformLocation(program, 'uModel'),
      view: gl.getUniformLocation(program, 'uView'),
      projection: gl.getUniformLocation(program, 'uProj'),
      texture: gl.getUniformLocation(program, 'uTex'),
      textureMix: gl.getUniformLocation(program, 'uTexMix'),
      tint: gl.getUniformLocation(program, 'uTint'),
      time: gl.getUniformLocation(program, 'uTime'),
      cap: gl.getUniformLocation(program, 'uCap')
    };

    this.texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      1,
      1,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      new Uint8Array([232, 232, 232, 255])
    );
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    this.yaw = this.baseYaw;
    this.pitch = this.basePitch;
    this.width = 2;
    this.height = 2;
    this.startTime = performance.now();

    this.resize();
    this.draw();
    this.observe();
    this.bindEvents();
    this.loadTexture(this.textureUrl);
    this.start();
  }

  loadTexture(url) {
    if (!this.gl || !url) {
      this.showFallback();
      return;
    }

    const gl = this.gl;
    const image = new Image();
    image.crossOrigin = 'anonymous';

    image.onload = () => {
      if (this.destroyed || !this.gl) return;
      try {
        gl.bindTexture(gl.TEXTURE_2D, this.texture);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        this.texLoaded = true;
        this.textureReady = true;
        this.classList.add('is-3d');
        this.classList.remove('is-fallback');
        this.draw();
        this.start();
      } catch (error) {
        console.warn('Can texture unavailable, using image fallback.', error);
        this.showFallback();
      }
    };

    image.onerror = () => {
      this.showFallback();
    };

    image.src = url;
  }

  showFallback() {
    this.classList.remove('is-3d');
    this.classList.add('is-fallback');
    this.textureReady = false;
    this.texLoaded = false;
    if (this.fallback) this.fallback.removeAttribute('aria-hidden');
  }

  resize() {
    if (!this.canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(2, Math.round(this.canvas.clientWidth * dpr));
    const height = Math.max(2, Math.round(this.canvas.clientHeight * dpr));
    if (width !== this.width || height !== this.height) {
      this.width = width;
      this.height = height;
      this.canvas.width = width;
      this.canvas.height = height;
    }
  }

  draw() {
    if (!this.gl || !this.program) return;
    const gl = this.gl;
    const geometry = this.geometry;
    const attributes = this.glAttributes;
    const uniforms = this.uniforms;

    this.resize();
    gl.viewport(0, 0, this.width, this.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    const elapsed = (performance.now() - this.startTime) / 1000;
    const spinProgress = clamp(elapsed / Math.max(this.spinDuration, 0.1), 0, 1);
    const introYaw =
      this.spin && this.animationsEnabled
        ? this.spinAmount * (1 - Math.pow(1 - spinProgress, 3))
        : 0;

    const targetYaw = this.baseYaw + introYaw + this.hoverX * 0.34 + this.dragYaw;
    const targetPitch = this.basePitch + this.hoverY * 0.16 + this.dragPitch;
    this.yaw = lerp(this.yaw, targetYaw, 0.085);
    this.pitch = lerp(this.pitch, targetPitch, 0.085);

    const model = multiply(multiply(rotateY(this.yaw), rotateX(-this.pitch)), scaleMatrix(0.93));
    const projection = perspective((28 * Math.PI) / 180, this.width / this.height, 0.1, 20);
    const view = viewMatrix(3.9);

    gl.useProgram(this.program);
    gl.uniformMatrix4fv(uniforms.model, false, model);
    gl.uniformMatrix4fv(uniforms.view, false, view);
    gl.uniformMatrix4fv(uniforms.projection, false, projection);
    gl.uniform3f(uniforms.tint, 1, 1, 1);
    gl.uniform1f(uniforms.time, elapsed);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    gl.uniform1i(uniforms.texture, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, geometry.buffers.bodyPosition);
    gl.enableVertexAttribArray(attributes.position);
    gl.vertexAttribPointer(attributes.position, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, geometry.buffers.bodyNormal);
    gl.enableVertexAttribArray(attributes.normal);
    gl.vertexAttribPointer(attributes.normal, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, geometry.buffers.bodyUv);
    gl.enableVertexAttribArray(attributes.uv);
    gl.vertexAttribPointer(attributes.uv, 2, gl.FLOAT, false, 0, 0);
    gl.uniform1f(uniforms.textureMix, this.texLoaded ? 1 : 0);
    gl.uniform1f(uniforms.cap, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, geometry.buffers.bodyIndex);
    gl.drawElements(gl.TRIANGLES, geometry.indexCount, gl.UNSIGNED_SHORT, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, geometry.buffers.capPosition);
    gl.enableVertexAttribArray(attributes.position);
    gl.vertexAttribPointer(attributes.position, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, geometry.buffers.capNormal);
    gl.enableVertexAttribArray(attributes.normal);
    gl.vertexAttribPointer(attributes.normal, 3, gl.FLOAT, false, 0, 0);
    gl.disableVertexAttribArray(attributes.uv);
    gl.vertexAttrib2f(attributes.uv, 0.5, 0.5);
    gl.uniform1f(uniforms.textureMix, 0);
    gl.uniform1f(uniforms.cap, 1);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, geometry.buffers.capIndex);
    gl.drawElements(gl.TRIANGLES, geometry.capIndexCount, gl.UNSIGNED_SHORT, 0);
  }

  frame() {
    this.raf = 0;
    const previousYaw = this.yaw;
    const previousPitch = this.pitch;
    this.draw();

    const elapsed = (performance.now() - this.startTime) / 1000;
    const introDone = !this.spin || elapsed >= this.spinDuration;
    const moving =
      Math.abs(this.yaw - previousYaw) > 0.0006 ||
      Math.abs(this.pitch - previousPitch) > 0.0006;

    if (this.running && this.visible && (!introDone || this.dragging || moving)) {
      this.raf = requestAnimationFrame(this.frame);
    } else {
      this.running = false;
    }
  }

  start() {
    if (this.running || this.destroyed) return;
    if (window.matchMedia(MOTION_QUERY).matches) return;
    if (!this.animationsEnabled) {
      this.draw();
      return;
    }
    this.running = true;
    if (!this.raf) this.raf = requestAnimationFrame(this.frame);
  }

  stop() {
    this.running = false;
    if (this.raf) {
      cancelAnimationFrame(this.raf);
      this.raf = 0;
    }
  }

  bindEvents() {
    if (this.drag && this.animationsEnabled) {
      this.canvas.addEventListener('pointerdown', this.onPointerDown);
      this.canvas.addEventListener('pointermove', this.onPointerMove);
      this.canvas.addEventListener('pointerup', this.onPointerUp);
      this.canvas.addEventListener('pointercancel', this.onPointerUp);
      this.canvas.addEventListener('pointerleave', this.onPointerLeave);
      this.canvas.addEventListener('dblclick', this.onDoubleClick);
    }
  }

  unbindEvents() {
    if (!this.canvas) return;
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    this.canvas.removeEventListener('pointermove', this.onPointerMove);
    this.canvas.removeEventListener('pointerup', this.onPointerUp);
    this.canvas.removeEventListener('pointercancel', this.onPointerUp);
    this.canvas.removeEventListener('pointerleave', this.onPointerLeave);
    this.canvas.removeEventListener('dblclick', this.onDoubleClick);
    this.canvas.removeEventListener('webglcontextlost', this.onContextLost);
  }

  observe() {
    if ('IntersectionObserver' in window) {
      this.intersectionObserver = new IntersectionObserver(
        (entries) => {
          this.visible = entries[0].isIntersecting;
          if (this.visible) this.start();
          else this.stop();
        },
        { threshold: 0.02 }
      );
      this.intersectionObserver.observe(this);
    }

    if ('ResizeObserver' in window) {
      this.resizeObserver = new ResizeObserver(() => {
        if (!this.gl) return;
        this.resize();
        this.draw();
        this.start();
      });
      this.resizeObserver.observe(this);
    }
  }

  onPointerDown(event) {
    this.start();
    this.dragging = true;
    this.lastX = event.clientX;
    this.lastY = event.clientY;
    try {
      this.canvas.setPointerCapture(event.pointerId);
    } catch (error) {
      /* pointer capture is best effort */
    }
  }

  onPointerMove(event) {
    if (!this.canvas.clientWidth) return;

    if (this.dragging) {
      const dx = event.clientX - this.lastX;
      const dy = event.clientY - this.lastY;
      this.lastX = event.clientX;
      this.lastY = event.clientY;
      this.dragYaw += dx * 0.011;
      this.dragPitch = clamp(this.dragPitch + dy * 0.004, -0.35, 0.35);
      this.draw();
    } else {
      const rect = this.canvas.getBoundingClientRect();
      this.hoverX = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
      this.hoverY = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
    }

    if (!this.running) this.start();
  }

  onPointerUp(event) {
    if (!this.dragging) return;
    this.dragging = false;
    if (event && event.pointerId !== undefined) {
      try {
        this.canvas.releasePointerCapture(event.pointerId);
      } catch (error) {
        /* ignore */
      }
    }
    this.start();
  }

  onPointerLeave() {
    this.hoverX = 0;
    this.hoverY = 0;
    this.onPointerUp();
    this.start();
  }

  onDoubleClick() {
    this.dragYaw = 0;
    this.dragPitch = 0;
    this.start();
  }

  onContextLost(event) {
    event.preventDefault();
    this.showFallback();
    this.stop();
  }

  setTexture(url) {
    this.dataset.texture = url || '';
  }

  get state() {
    return {
      yaw: this.yaw,
      pitch: this.pitch,
      running: this.running,
      textureReady: this.textureReady
    };
  }

  dispose() {
    this.destroyed = true;
    this.initialized = false;
    this.stop();

    if (this.intersectionObserver) {
      this.intersectionObserver.disconnect();
      this.intersectionObserver = null;
    }
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }

    this.unbindEvents();

    if (this.gl) {
      const extension = this.gl.getExtension('WEBGL_lose_context');
      if (extension) extension.loseContext();
      this.gl = null;
    }

    this.program = null;
    this.geometry = null;
    this.texture = null;
    this.textureReady = false;
    this.texLoaded = false;
    this.classList.remove('is-3d');
    this.classList.add('is-fallback');
  }
}

if (!customElements.get('can-3d')) {
  customElements.define('can-3d', Can3D);
}
