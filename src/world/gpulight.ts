// Runde 43c (Wunsch der Person: Licht über die Grafikkarte, „SEHR schön und gut für die Augen“, Leistungs-Modus = altes Licht).
// Setzt Spielwelt, Dunkelheit und Licht auf der Grafikkarte zusammen (WebGL2) statt per Canvas2D-Mischung:
// - Lichtinseln in der Dunkelheit als Vierecke mit weichem, knickfreiem Verlauf (statt gestempelter 3-Stufen-Verläufe)
// - Licht färbt die Welt warm ein (Oberflächen werden angestrahlt), statt sie nur aufzuhellen; sanfte Begrenzung, nie Weiß
// - zarter Schein um helle Dinge (Erz, Lava, Laternen), nur dort wo Licht ist, gedeckelt
// - feines Rauschen gegen Farbstufen in den dunklen Verläufen
// Fällt still auf den alten Weg zurück: kein WebGL2, Software-Grafik, Leistungs-Modus oder verlorener Kontext.

import { BLOCK } from './field';
import type { ReliefKarte } from './relief';

/** Licht als 4 Zahlen je Eintrag: Mitte x, y und Radius in CSS-Pixeln der Spielfläche, Stärke 0..1. */
export type LightList = number[];

export type GpuMode = 'auto' | 'on' | 'off';

export interface GpuLook {
  /** wie stark Licht die Welt einfärbt (0 = wie früher nur aufhellen) */
  tint: number;
  /** Stärke des weichen Scheins um helle Dinge */
  bloom: number;
}

const VS_QUAD = `#version 300 es
in vec2 p; out vec2 uv;
void main(){ uv = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }`;

// Lichtinseln: ein Viereck je Licht (instanziert), schreibt Deckkraft a*f(r); Mischung ZERO, ONE_MINUS_SRC_ALPHA
// = Dunkelheit *= (1 - a f) wie früher destination-out.
const VS_LIGHT = `#version 300 es
in vec2 p; in vec4 L; uniform vec2 view; out vec2 q; out float a;
void main(){ q = p; a = L.w; vec2 c = L.xy + p * L.z; gl_Position = vec4(c.x / view.x * 2.0 - 1.0, 1.0 - c.y / view.y * 2.0, 0.0, 1.0); }`;
const FS_LIGHT = `#version 300 es
precision mediump float; in vec2 q; in float a; out vec4 o;
void main(){ float r2 = dot(q, q); if (r2 >= 1.0) discard;
  // weich ohne Knick: hell in der Mitte, langer Ausläufer (alter Verlauf: 1 / 0,6 bei halbem Radius / 0)
  float f = pow(1.0 - r2, 1.7);
  o = vec4(0.0, 0.0, 0.0, a * f); }`;

// Runde 44: farbige Lichtflecken der Licht-Ebene (statt Bild-Stempel je Fleck in Canvas2D). Ein Viereck je Fleck,
// gleicher Verlauf wie das alte Stempel-Bild (glow.ts: 1 / 0,4 bei 40 % / 0 bzw. gleichmäßig), additiv vormultipliziert.
const VS_GLOW = `#version 300 es
in vec2 p; in vec4 L; in vec4 C; uniform vec2 size; out vec2 q; out vec4 col;
void main(){ q = p; col = C; vec2 c = L.xy + p * L.zw; gl_Position = vec4(c.x / size.x * 2.0 - 1.0, 1.0 - c.y / size.y * 2.0, 0.0, 1.0); }`;
const FS_GLOW = `#version 300 es
precision mediump float; in vec2 q; in vec4 col; out vec4 o;
void main(){ float t = length(q); if (t >= 1.0) discard;
  float a = abs(col.a);
  float f = col.a < 0.0 ? 1.0 - t : (t < 0.4 ? 1.0 - t * 1.5 : 0.4 * (1.0 - t) / 0.6);
  o = vec4(col.rgb * a * f, a * f); }`;
// Runde 44: einfarbige Teilchen-Rechtecke (Leinwand-Pixel, Farbe vormultipliziert) auf die Spielwelt
const VS_RECT = `#version 300 es
in vec2 p; in vec4 L; in vec4 C; uniform vec2 size; out vec4 col;
void main(){ col = C; vec2 c = L.xy + (p * 0.5 + 0.5) * L.zw; gl_Position = vec4(c.x / size.x * 2.0 - 1.0, 1.0 - c.y / size.y * 2.0, 0.0, 1.0); }`;
const FS_RECT = `#version 300 es
precision mediump float; in vec4 col; out vec4 o;
void main(){ o = col; }`;
const FS_COPY = `#version 300 es
precision mediump float; in vec2 uv; out vec4 o; uniform sampler2D src;
void main(){ o = texture(src, uv); }`;

// Heller Schein: helle, angeleuchtete Pixel herausziehen (Viertel-Auflösung)
const FS_BRIGHT = `#version 300 es
precision mediump float; in vec2 uv; out vec4 o;
uniform sampler2D world, dark, mask; uniform vec2 px; uniform float vf;
void main(){ vec3 s = vec3(0.0); vec2 du = vec2(uv.x / vf, uv.y);
  for (int i = 0; i < 4; i++) { vec2 d = vec2(float(i & 1) - 0.5, float(i >> 1) - 0.5) * px; s += texture(world, uv + d).rgb; }
  s *= 0.25;
  float A = du.x > 1.0 ? 0.0 : texture(dark, du).a * texture(mask, du).r;
  float lum = dot(s, vec3(0.299, 0.587, 0.114));
  float k = smoothstep(0.62, 0.95, lum) * (1.0 - A);
  o = vec4(s * k, 1.0); }`;

const FS_BLUR = `#version 300 es
precision mediump float; in vec2 uv; out vec4 o; uniform sampler2D src; uniform vec2 dir;
void main(){ vec3 c = texture(src, uv).rgb * 0.227;
  c += (texture(src, uv + dir * 1.385).rgb + texture(src, uv - dir * 1.385).rgb) * 0.316;
  c += (texture(src, uv + dir * 3.231).rgb + texture(src, uv - dir * 3.231).rgb) * 0.070;
  o = vec4(c, 1.0); }`;

// Runde 56: Richtung des Lichts. Alle Lichter addieren ihren Vektor (zum Licht hin, z = Höhe über dem Fels) mal Stärke
// in eine gemeinsame Karte; der Stein wird im letzten Schritt nur einmal beleuchtet, egal wie viele Lichter brennen.
const FS_DIR = `#version 300 es
precision highp float; in vec2 q; in float a; out vec4 o;
void main(){ float r2 = dot(q, q); if (r2 >= 1.0) discard;
  float f = a * pow(1.0 - r2, 1.7);
  o = vec4(normalize(vec3(-q, 0.3)) * f, f); }`;

const FS_FINAL = `#version 300 es
precision highp float; in vec2 uv; out vec4 o;
uniform sampler2D world, dark, mask, light, bloom;
uniform vec2 size; uniform float tint, bloomK, darkAlpha, seed, vf;
// Runde 56: Relief-Karte des Feldes (relief.ts), Lage in CSS-Pixeln: org = linke obere Ecke, zo = CSS-Pixel je Welt-Pixel
uniform highp sampler2D relief, dirs; uniform vec2 org, css; uniform float zo, rel, boden, heiss; uniform vec3 stimm;
// Farbverlauf nach Helligkeit: kaltes Lila, Mauve, warmes Orange (in Glut-Höhlen Creme statt Orange)
vec3 verlauf(float k){
  vec3 kalt = vec3(1.0, 0.92, 1.5) * stimm, mitte = vec3(1.22, 1.0, 1.14) * mix(vec3(1.0), stimm, 0.6), warm = mix(vec3(1.28, 1.08, 0.84), vec3(1.18, 1.1, 0.98), heiss);
  return k < 0.55 ? mix(kalt, mitte, smoothstep(0.15, 0.55, k)) : mix(mitte, warm, smoothstep(0.55, 0.95, k)); }
float hell(vec3 c){ return dot(c, vec3(0.299, 0.587, 0.114)); }
float hash(vec2 p){ p = fract(p * vec2(443.897, 441.423) + seed); p += dot(p, p.yx + 19.19); return fract((p.x + p.y) * p.x); }
void main(){
  vec4 w4 = texture(world, uv);
  // wo die Leinwand durchsichtig ist (Himmel), lag früher der Bühnen-Hintergrund darunter (#stage in style.css)
  float gy = 1.0 - uv.y;
  vec3 bg = gy < 0.6 ? mix(vec3(28.0, 16.0, 51.0), vec3(14.0, 8.0, 25.0), gy / 0.6) : mix(vec3(14.0, 8.0, 25.0), vec3(7.0, 4.0, 13.0), (gy - 0.6) / 0.4);
  vec3 w = w4.rgb + bg / 255.0 * (1.0 - w4.a);
  // Dunkel/Licht decken nur die Spielfläche ab (Leiste rechts: Leinwand ist breiter)
  vec2 du = vec2(uv.x / vf, uv.y); float inV = du.x > 1.0 ? 0.0 : 1.0;
  // Dunkelheit (vormultipliziert) mal Lichtinseln
  float mk = texture(mask, du).r, glut = 0.0, glanz = 0.0;
  vec2 cp = vec2(uv.x * css.x, gy * css.y);
  if (rel > 0.0) {
    vec2 m = floor((cp - org) / zo); ivec2 ts = textureSize(relief, 0);
    if (m.x >= 0.0 && m.y >= 0.0 && m.x < float(ts.x) && m.y < float(ts.y)) {
      vec4 r = texelFetch(relief, ivec2(m), 0);
      float ar = floor(r.a * 255.0 + 0.5), art = floor(ar / 64.0);
      if (art > 0.0) {
        // Licht in der Mitte des Welt-Pixels abfragen: jeder Pixel hat genau eine Helligkeit
        vec2 tc = (m + 0.5) * zo + org, tu = vec2(tc.x / css.x, 1.0 - tc.y / css.y), td = vec2(tu.x / vf, tu.y);
        vec3 n = vec3((r.rg * 255.0 - 128.0) / 127.0, 1.0);
        vec3 px = texture(world, tu).rgb; float hi = max(px.r, max(px.g, px.b)), satt = hi - min(px.r, min(px.g, px.b));
        if (art > 1.0 && satt > 0.28) {
          // Erz: eigenes kleines Relief aus seinem Bild
          vec2 e = zo / css;
          n.x += (hell(texture(world, tu - vec2(e.x, 0.0)).rgb) - hell(texture(world, tu + vec2(e.x, 0.0)).rgb)) * -0.7;
          n.y += (hell(texture(world, tu + vec2(0.0, e.y)).rgb) - hell(texture(world, tu - vec2(0.0, e.y)).rgb)) * -0.7;
          if (art > 2.0) glut = smoothstep(0.68, 0.86, hi) * smoothstep(0.3, 0.5, satt) * smoothstep(0.55, 0.95, r.b);
          else glanz = smoothstep(0.75, 0.95, hi);
        }
        n = normalize(n);
        vec4 D = texture(dirs, td);
        float L = 1.0 - texture(mask, td).r, k = 1.0;
        if (D.w > 0.004) { float nl = max(dot(n, D.xyz) / D.w, 0.0), ebene = max(D.z / D.w, 0.45); k = clamp(nl / ebene - 0.05, 0.25, 1.6); }
        L = clamp(L * mix(1.0, k, rel) * r.b, 0.0, 1.0);
        // Stufen, deren Kanten den Brocken folgen
        float korn = mod(ar, 64.0) / 63.0;
        L = clamp(floor(L * 6.0 + 0.5 + (korn - 0.5) * 0.9) / 6.0, 0.0, 1.0);
        glanz *= smoothstep(0.45, 0.9, L) * smoothstep(1.0, 1.35, k);
        mk = 1.0 - L;
      }
    }
  }
  vec4 d = texture(dark, du) * mk * darkAlpha * inV;
  float unten = smoothstep(boden - 6.0 * zo, boden + 10.0 * zo, cp.y) * inV * step(0.0, heiss);
  vec3 c = w * (1.0 - d.a) * mix(vec3(1.0), verlauf(1.0 - d.a), unten) + d.rgb;
  c = max(c, w * glut * 0.62 * inV); c += vec3(1.0, 0.86, 0.6) * glanz * 0.16;
  // Vignette wie früher (Rand leicht lila-dunkel)
  vec2 sp = uv * size; vec2 vs = vec2(size.x * vf, size.y); vec2 m = vs * 0.5;
  float rr = length(sp - m), r0 = min(vs.x, vs.y) * 0.35, r1 = max(vs.x, vs.y) * 0.75;
  float va = clamp((rr - r0) / (r1 - r0), 0.0, 1.0) * 0.55 * inV;
  c = c * (1.0 - va) + vec3(4.0, 0.0, 10.0) / 255.0 * va;
  // farbiges Licht: strahlt die Oberflächen in seiner Farbe an, dann sanft aufhellen (Bildschirm-Mischung)
  vec3 L = min(texture(light, du).rgb, vec3(1.0)) * inV;
  c += w * L * tint * (1.0 - d.a * 0.5);
  c = c + L * (1.0 - c);
  // weicher Schein um helle Dinge, nur zart
  c += texture(bloom, uv).rgb * bloomK * (1.0 - c);
  // sanfte Schulter: nie grell weiß
  c = min(c, vec3(1.0)) ; c = c - max(c - 0.86, 0.0) * 0.35;
  // feines Rauschen gegen Farbstufen
  c += (hash(sp) - 0.5) / 255.0;
  o = vec4(c, 1.0); }`;

function isSoftware(gl: WebGL2RenderingContext): boolean {
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const r = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)).toLowerCase();
  return /swiftshader|llvmpipe|software|basic render|softpipe|mesa offscreen/.test(r);
}

/** Wo die Relief-Karte im Bild liegt (CSS-Pixel). boden = Höhe der Erdoberfläche, heiss = 0..1 Glut-Höhle. karte null = nur Farbverlauf. */
export interface ReliefLage { karte: ReliefKarte | null; x: number; y: number; zoom: number; boden: number; heiss: number; /** Färbung der Schatten (Traum der schlanken Fassung) */ stimm?: readonly [number, number, number] }

interface Target { fb: WebGLFramebuffer; tex: WebGLTexture; w: number; h: number }

export class GpuLight {
  readonly canvas: HTMLCanvasElement;
  private gl: WebGL2RenderingContext | null = null;
  private progs: Record<string, WebGLProgram> = {};
  private quad!: WebGLVertexArrayObject;
  private lightVao!: WebGLVertexArrayObject;
  private lightBuf!: WebGLBuffer;
  private tex: Record<string, WebGLTexture> = {};
  private mask: Target | null = null;
  private b1: Target | null = null;
  private b2: Target | null = null;
  private lit: Target | null = null;
  private dir: Target | null = null;
  private relTex: WebGLTexture | null = null;
  private leer: WebGLTexture | null = null;
  private relKarte: ReliefKarte | null = null;
  private glowVao!: WebGLVertexArrayObject;
  private glowBuf!: WebGLBuffer;
  private glowData = new Float32Array(8 * 256);
  private wp: Target | null = null;
  private rectVao!: WebGLVertexArrayObject;
  private rectBuf!: WebGLBuffer;
  private rectData = new Float32Array(8 * 1024);
  /** Licht-Ebene in Halb-Gleitkomma (keine Farbstufen beim Aufaddieren), falls die Grafikkarte das kann */
  private floatLit = false;
  private lost = false;
  private data = new Float32Array(4 * 512);
  /** Grafikkarte da und nicht nur Software-Ersatz */
  hardware = false;
  /** gerade aktiv (zeigt das Bild) */
  active = false;
  look: GpuLook = { tint: 0.7, bloom: 0.22 };

  constructor(host: HTMLElement, before: Element | null, private force = false) {
    const c = this.canvas = document.createElement('canvas');
    c.id = 'gpulight';
    c.setAttribute('aria-hidden', 'true');
    c.style.cssText = 'position:absolute;top:0;pointer-events:none;display:none;image-rendering:pixelated;';
    host.insertBefore(c, before);
    c.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; this.show(false); });
    c.addEventListener('webglcontextrestored', () => { this.lost = false; this.gl = null; this.init(); });
    this.init();
  }

  /** Kann die Grafikkarte das Licht übernehmen? */
  get usable(): boolean { return !!this.gl && !this.lost && (this.hardware || this.force); }

  private init() {
    const gl = this.canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, premultipliedAlpha: true, preserveDrawingBuffer: false, powerPreference: 'high-performance' });
    if (!gl) return;
    try {
      this.hardware = !isSoftware(gl);
      const mk = (vs: string, fs: string) => {
        const p = gl.createProgram()!;
        for (const [t, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
          const s = gl.createShader(t)!;
          gl.shaderSource(s, src); gl.compileShader(s);
          if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'shader');
          gl.attachShader(p, s);
        }
        gl.bindAttribLocation(p, 0, 'p'); gl.bindAttribLocation(p, 1, 'L'); gl.bindAttribLocation(p, 2, 'C');
        gl.linkProgram(p);
        if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'link');
        return p;
      };
      this.progs = { light: mk(VS_LIGHT, FS_LIGHT), bright: mk(VS_QUAD, FS_BRIGHT), blur: mk(VS_QUAD, FS_BLUR), final: mk(VS_QUAD, FS_FINAL), glow: mk(VS_GLOW, FS_GLOW), copy: mk(VS_QUAD, FS_COPY), dir: mk(VS_LIGHT, FS_DIR), rect: mk(VS_RECT, FS_RECT) };
      this.floatLit = !!gl.getExtension('EXT_color_buffer_float');
      const quadBuf = gl.createBuffer()!;
      gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      this.quad = gl.createVertexArray()!;
      gl.bindVertexArray(this.quad);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      this.lightVao = gl.createVertexArray()!;
      gl.bindVertexArray(this.lightVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      this.lightBuf = gl.createBuffer()!;
      gl.bindBuffer(gl.ARRAY_BUFFER, this.lightBuf);
      gl.bufferData(gl.ARRAY_BUFFER, this.bufSize.light = this.data.byteLength, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(1, 1);
      this.glowVao = gl.createVertexArray()!;
      gl.bindVertexArray(this.glowVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      this.glowBuf = gl.createBuffer()!;
      gl.bindBuffer(gl.ARRAY_BUFFER, this.glowBuf);
      gl.bufferData(gl.ARRAY_BUFFER, this.bufSize.glow = this.glowData.byteLength, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 0); gl.vertexAttribDivisor(1, 1);
      gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 32, 16); gl.vertexAttribDivisor(2, 1);
      this.rectVao = gl.createVertexArray()!;
      gl.bindVertexArray(this.rectVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      this.rectBuf = gl.createBuffer()!;
      gl.bindBuffer(gl.ARRAY_BUFFER, this.rectBuf);
      gl.bufferData(gl.ARRAY_BUFFER, this.bufSize.rect = this.rectData.byteLength, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 0); gl.vertexAttribDivisor(1, 1);
      gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 32, 16); gl.vertexAttribDivisor(2, 1);
      gl.bindVertexArray(null);
      for (const k of ['world', 'dark', 'light']) this.tex[k] = this.newTex(gl);
      // Spielwelt 1:1 und scharf (Pixel-Art): nächster Nachbar statt weich
      gl.bindTexture(gl.TEXTURE_2D, this.tex.world);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      this.mask = this.b1 = this.b2 = this.lit = this.wp = this.dir = null; this.relTex = this.leer = null; this.relKarte = null;
      this.gl = gl;
    } catch (e) {
      console.warn('Licht auf der Grafikkarte nicht möglich:', e);
      this.gl = null;
    }
  }

  private newTex(gl: WebGL2RenderingContext): WebGLTexture {
    const t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    return t;
  }

  private target(old: Target | null, w: number, h: number, float = false): Target {
    const gl = this.gl!;
    if (old && old.w === w && old.h === h) return old;
    if (old) { gl.deleteFramebuffer(old.fb); gl.deleteTexture(old.tex); }
    const tex = this.newTex(gl);
    if (float) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    const fb = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    return { fb, tex, w, h };
  }

  /** Ebene ein-/ausblenden (Lage und Größe wie die Spiel-Leinwand). */
  show(on: boolean) {
    this.active = on;
    this.canvas.style.display = on ? 'block' : 'none';
  }

  /** Lage/Größe an die Spiel-Leinwand anpassen (aus fit()). */
  place(src: HTMLCanvasElement) {
    const c = this.canvas;
    c.style.left = src.style.left;
    c.style.width = src.style.width;
    c.style.height = '100%';
    if (c.width !== src.width || c.height !== src.height) { c.width = src.width; c.height = src.height; }
  }

  /**
   * Ein Bild zusammensetzen. world = fertige Spiel-Leinwand, dark = Dunkelheit ohne Lichtinseln (halbe Auflösung,
   * vormultipliziert), light = farbiges Licht (halbe Auflösung), lights = Lichtinseln, viewW/H = Spielfläche in CSS-Pixeln.
   * Gibt false zurück, wenn es nicht ging (dann malt der Aufrufer den alten Weg).
   */
  render(world: HTMLCanvasElement, cssW: number, dark: HTMLCanvasElement, light: HTMLCanvasElement | null, lights: LightList, viewW: number, viewH: number, darkAlpha = 1, glows: number[] | null = null, rects: number[] | null = null, relief: ReliefLage | null = null): boolean {
    const gl = this.gl;
    if (!gl || this.lost || gl.isContextLost()) return false;
    const W = world.width, H = world.height;
    const vf = Math.min(1, viewW / Math.max(1, cssW));
    if (this.canvas.width !== W || this.canvas.height !== H) { this.canvas.width = W; this.canvas.height = H; }
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    const up = (k: string, src: HTMLCanvasElement) => { gl.bindTexture(gl.TEXTURE_2D, this.tex[k]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); };
    up('world', world);
    up('dark', dark);
    if (light && light.width) up('light', light);
    else { gl.bindTexture(gl.TEXTURE_2D, this.tex.light); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); }
    gl.disable(gl.DEPTH_TEST);
    // 1) Lichtinseln in halber Auflösung: Maske = verbleibende Dunkelheit (1 = ganz dunkel)
    const mw = Math.max(1, Math.ceil(W * vf / 2)), mh = Math.max(1, Math.ceil(H / 2));
    const mask = this.mask = this.target(this.mask, mw, mh);
    gl.bindFramebuffer(gl.FRAMEBUFFER, mask.fb);
    gl.viewport(0, 0, mw, mh);
    gl.clearColor(1, 1, 1, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    const n = lights.length >> 2;
    if (n > 0) {
      if (this.data.length < lights.length) this.data = new Float32Array(lights.length * 2);
      this.data.set(lights);
      gl.useProgram(this.progs.light);
      gl.uniform2f(gl.getUniformLocation(this.progs.light, 'view'), viewW, viewH);
      gl.bindVertexArray(this.lightVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.lightBuf);
      if (this.data.byteLength > this.bufSize.light) gl.bufferData(gl.ARRAY_BUFFER, this.bufSize.light = this.data.byteLength, gl.DYNAMIC_DRAW);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.data, 0, n * 4);
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.ZERO, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE_MINUS_SRC_ALPHA);
      // Maske liegt in R (ZERO/1-a skaliert alle Kanäle gleich)
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
      gl.disable(gl.BLEND);
    }
    // 1a) Runde 56: Licht-Richtung für das Relief (gleiche Lichter noch einmal, addiert; braucht Gleitkomma-Bilder)
    const mitRelief = !!relief?.karte && this.floatLit && relief.karte.w > 0;
    if (mitRelief) {
      const dt = this.dir = this.target(this.dir, Math.ceil(mw / 2), Math.ceil(mh / 2), true);
      gl.bindFramebuffer(gl.FRAMEBUFFER, dt.fb);
      gl.viewport(0, 0, dt.w, dt.h);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      if (n > 0) {
        gl.useProgram(this.progs.dir);
        gl.uniform2f(gl.getUniformLocation(this.progs.dir, 'view'), viewW, viewH);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
        gl.disable(gl.BLEND);
      }
      this.ladeRelief(relief!.karte!);
    }
    if (!this.leer) this.leer = this.newTex(gl);
    gl.bindVertexArray(this.quad);
    const bind = (p: WebGLProgram, unit: number, name: string, t: WebGLTexture) => {
      gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.uniform1i(gl.getUniformLocation(p, name), unit);
    };
    // 1b) Runde 44: farbige Lichtflecken auf die Licht-Ebene (Rest der Ebene kommt aus der Leinwand)
    let lightTex = this.tex.light;
    if (glows && light && light.width) {
      const lw = light.width, lh = light.height;
      const lit = this.lit = this.target(this.lit, lw, lh, this.floatLit);
      gl.bindFramebuffer(gl.FRAMEBUFFER, lit.fb);
      gl.viewport(0, 0, lw, lh);
      let p = this.progs.copy;
      gl.useProgram(p);
      bind(p, 0, 'src', this.tex.light);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      const n = glows.length >> 3;
      if (n > 0) {
        if (this.glowData.length < glows.length) this.glowData = new Float32Array(glows.length * 2);
        this.glowData.set(glows);
        p = this.progs.glow;
        gl.useProgram(p);
        gl.uniform2f(gl.getUniformLocation(p, 'size'), lw, lh);
        gl.bindVertexArray(this.glowVao);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.glowBuf);
        if (this.glowData.byteLength > this.bufSize.glow) gl.bufferData(gl.ARRAY_BUFFER, this.bufSize.glow = this.glowData.byteLength, gl.DYNAMIC_DRAW);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.glowData, 0, n * 8);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
        gl.disable(gl.BLEND);
        gl.bindVertexArray(this.quad);
      }
      lightTex = lit.tex;
    }
    // 1c) Runde 44: Teilchen-Rechtecke auf eine Kopie der Spielwelt (volle Auflösung, scharf)
    let worldTex = this.tex.world;
    const nr = rects ? rects.length >> 3 : 0;
    if (nr > 0) {
      const wp = this.wp = this.target(this.wp, W, H);
      gl.bindTexture(gl.TEXTURE_2D, wp.tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.bindFramebuffer(gl.FRAMEBUFFER, wp.fb);
      gl.viewport(0, 0, W, H);
      let p = this.progs.copy;
      gl.useProgram(p);
      bind(p, 0, 'src', this.tex.world);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      if (this.rectData.length < rects!.length) this.rectData = new Float32Array(rects!.length * 2);
      this.rectData.set(rects!);
      p = this.progs.rect;
      gl.useProgram(p);
      gl.uniform2f(gl.getUniformLocation(p, 'size'), W, H);
      gl.bindVertexArray(this.rectVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.rectBuf);
      if (this.rectData.byteLength > this.bufSize.rect) gl.bufferData(gl.ARRAY_BUFFER, this.bufSize.rect = this.rectData.byteLength, gl.DYNAMIC_DRAW);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.rectData, 0, nr * 8);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, nr);
      gl.disable(gl.BLEND);
      gl.bindVertexArray(this.quad);
      worldTex = wp.tex;
    }
    // 2) weicher Schein in Viertel-Auflösung
    const bk = this.look.bloom;
    const bw = Math.max(1, Math.ceil(W / 4)), bh = Math.max(1, Math.ceil(H / 4));
    if (bk > 0) {
      const b1 = this.b1 = this.target(this.b1, bw, bh), b2 = this.b2 = this.target(this.b2, bw, bh);
      gl.viewport(0, 0, bw, bh);
      let p = this.progs.bright;
      gl.useProgram(p);
      gl.bindFramebuffer(gl.FRAMEBUFFER, b1.fb);
      bind(p, 0, 'world', worldTex); bind(p, 1, 'dark', this.tex.dark); bind(p, 2, 'mask', mask.tex);
      gl.uniform2f(gl.getUniformLocation(p, 'px'), 2 / W, 2 / H);
      gl.uniform1f(gl.getUniformLocation(p, 'vf'), vf);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      p = this.progs.blur;
      gl.useProgram(p);
      for (let k = 0; k < 2; k++) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, b2.fb);
        bind(p, 0, 'src', b1.tex);
        gl.uniform2f(gl.getUniformLocation(p, 'dir'), (1 + k) / bw, 0);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        gl.bindFramebuffer(gl.FRAMEBUFFER, b1.fb);
        bind(p, 0, 'src', b2.tex);
        gl.uniform2f(gl.getUniformLocation(p, 'dir'), 0, (1 + k) / bh);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
    }
    // 3) alles zusammen ins Bild
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, W, H);
    const p = this.progs.final;
    gl.useProgram(p);
    bind(p, 0, 'world', worldTex); bind(p, 1, 'dark', this.tex.dark); bind(p, 2, 'mask', mask.tex);
    bind(p, 3, 'light', lightTex); bind(p, 4, 'bloom', bk > 0 && this.b1 ? this.b1.tex : this.tex.light);
    gl.uniform2f(gl.getUniformLocation(p, 'size'), W, H);
    gl.uniform1f(gl.getUniformLocation(p, 'tint'), this.look.tint);
    gl.uniform1f(gl.getUniformLocation(p, 'bloomK'), bk);
    gl.uniform1f(gl.getUniformLocation(p, 'darkAlpha'), darkAlpha);
    gl.uniform1f(gl.getUniformLocation(p, 'seed'), 0);
    gl.uniform1f(gl.getUniformLocation(p, 'vf'), vf);
    bind(p, 5, 'relief', mitRelief ? this.relTex! : this.leer!); bind(p, 6, 'dirs', mitRelief ? this.dir!.tex : this.leer!);
    gl.uniform2f(gl.getUniformLocation(p, 'css'), cssW, H * cssW / W);
    gl.uniform2f(gl.getUniformLocation(p, 'org'), relief?.x ?? 0, relief?.y ?? 0);
    gl.uniform1f(gl.getUniformLocation(p, 'zo'), relief?.zoom ?? 1);
    gl.uniform1f(gl.getUniformLocation(p, 'rel'), mitRelief ? 1 : 0);
    gl.uniform1f(gl.getUniformLocation(p, 'boden'), relief?.boden ?? 0);
    { const s = relief?.stimm; gl.uniform3f(gl.getUniformLocation(p, 'stimm'), s?.[0] ?? 1, s?.[1] ?? 1, s?.[2] ?? 1); }
    gl.uniform1f(gl.getUniformLocation(p, 'heiss'), relief ? relief.heiss : -1); // -1 = kein Farbverlauf
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindVertexArray(null);
    return true;
  }

  /** Größe der drei Puffer selbst merken: die Grafikkarte danach zu fragen hält das Bild an, bis sie alles Bisherige erledigt hat. */
  private bufSize = { light: 0, glow: 0, rect: 0 };
  /** Relief-Karte hochladen: ganz (neues Feld) oder nur die geänderten Blöcke. */
  private ladeRelief(k: ReliefKarte) {
    const gl = this.gl!;
    if (!this.relTex) { this.relTex = this.newTex(gl); this.relKarte = null; }
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.relTex);
    if (!k.frisch && this.relKarte === k && !k.neu.length) return;
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    if (k.frisch || this.relKarte !== k) {
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, k.w, k.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, k.daten);
      this.relKarte = k; k.frisch = false;
    } else {
      gl.pixelStorei(gl.UNPACK_ROW_LENGTH, k.w);
      for (let i = 0; i < k.neu.length; i += 2) {
        const x = k.neu[i] * BLOCK, y = k.neu[i + 1] * BLOCK;
        gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, BLOCK, BLOCK, gl.RGBA, gl.UNSIGNED_BYTE, k.daten, (y * k.w + x) * 4);
      }
      gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0);
    }
    k.neu.length = 0;
  }
}
