// Bộ 4 Custom GLSL Shaders cục bộ chuẩn WebGL2 / PixiJS v8 cho 3 Đảo PNG sắc nét:
// 1. WindFoliageFilter  — Gió thổi tán cây & chùm rễ rủ (giữ cứng 100% kiến trúc đá/công trình)
// 2. WaterCascadeFilter — Suối chảy có hướng + caustics (mode 0) & Thác đổ bọt trắng cel-shaded (mode 1)
// 3. PortalVortexFilter — Vòng xoáy không gian cực (polar UV swirl) trong vòm Cổng Thế Giới
// 4. FlameHeatFilter    — Ngọn lửa bập bùng & sóng nhiệt hướng lên cho Hỏa Đỉnh, Đài Lai Tạo & Lư Hương
import { Filter, GlProgram, UniformGroup } from 'pixi.js';

const LIVE_FILTER_VERT = /* glsl */ `
in vec2 aPosition;
out vec2 vTextureCoord;
out vec2 vFilterCoord;

uniform vec4 uInputSize;
uniform vec4 uOutputFrame;
uniform vec4 uOutputTexture;

vec4 filterVertexPosition( void )
{
    vec2 position = aPosition * uOutputFrame.zw + uOutputFrame.xy;
    position.x = position.x * (2.0 / uOutputTexture.x) - 1.0;
    position.y = position.y * (2.0 * uOutputTexture.z / uOutputTexture.y) - uOutputTexture.z;
    return vec4(position, 0.0, 1.0);
}

vec2 filterTextureCoord( void )
{
    return aPosition * (uOutputFrame.zw * uInputSize.zw);
}

void main(void)
{
    gl_Position = filterVertexPosition();
    vTextureCoord = filterTextureCoord();
    vFilterCoord = aPosition;
}
`;

// ------------------------------------------------------------------ 1. WindFoliageFilter
export interface WindZoneDef {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  /** 'canopy': neo gốc dưới (ngọn trên đung đưa mạnh); 'roots': neo đá trên (đầu rễ dưới đung đưa mạnh) */
  anchor: 'canopy' | 'roots';
  amp?: number;
  phase?: number;
}

const WIND_FOLIAGE_FRAG = /* glsl */ `
in vec2 vTextureCoord;
in vec2 vFilterCoord;
out vec4 finalColor;

uniform sampler2D uTexture;
uniform vec4 uInputSize;
uniform vec4 uOutputFrame;

uniform float uTime;
uniform float uWindStrength;
uniform float uZoneCount;
uniform vec4 uZones[8];     // cx, cy, rx, ry (0..1)
uniform vec4 uZoneMeta[8];  // anchorMode (0=canopy, 1=roots), ampMult, phase, 0

void main(void)
{
    vec2 uv = vFilterCoord;
    vec2 maxUv = max(vec2(0.002), uOutputFrame.zw * uInputSize.zw);

    float totalWeight = 0.0;
    vec2 totalDisp = vec2(0.0);

    for (int i = 0; i < 8; i++) {
        if (float(i) >= uZoneCount) break;
        vec4 z = uZones[i];
        vec4 m = uZoneMeta[i];
        vec2 rel = (uv - z.xy) / max(z.zw, vec2(0.001));
        float dist = length(rel);
        if (dist < 1.0) {
            float feather = smoothstep(1.0, 0.22, dist);
            // Neo cứng phần gốc thân cây hoặc vách đá trên; tăng dần biên độ về phía ngọn/đầu rễ
            float ramp = m.x < 0.5
                ? clamp((z.y + z.w - uv.y) / max(0.001, 2.0 * z.w), 0.0, 1.0)
                : clamp((uv.y - (z.y - z.w)) / max(0.001, 2.0 * z.w), 0.0, 1.0);
            ramp = ramp * ramp * (3.0 - 2.0 * ramp);

            float w = feather * ramp * m.y;
            float wave1 = sin(uTime * 1.8 + uv.y * 18.0 + uv.x * 10.0 + m.z);
            float wave2 = sin(uTime * 3.1 + uv.y * 30.0 - uv.x * 13.0 + m.z * 1.7);
            float gust  = 0.72 + 0.28 * sin(uTime * 0.65 + uv.x * 3.2);
            vec2 disp = vec2((wave1 * 0.68 + wave2 * 0.32) * gust, wave2 * 0.24) * w;

            totalDisp += disp;
            totalWeight = max(totalWeight, w);
        }
    }

    vec2 offset = totalDisp * uWindStrength;
    vec2 sampleUv = clamp(vTextureCoord + offset, vec2(0.0005), maxUv - vec2(0.0005));
    finalColor = texture(uTexture, sampleUv);
}
`;

export class WindFoliageFilter extends Filter {
  private u: UniformGroup;

  constructor(zones: WindZoneDef[] = []) {
    const uZones = new Float32Array(32);
    const uZoneMeta = new Float32Array(32);
    const count = Math.min(8, zones.length);
    for (let i = 0; i < count; i++) {
      const z = zones[i];
      uZones[i * 4 + 0] = z.cx;
      uZones[i * 4 + 1] = z.cy;
      uZones[i * 4 + 2] = z.rx;
      uZones[i * 4 + 3] = z.ry;
      uZoneMeta[i * 4 + 0] = z.anchor === 'roots' ? 1.0 : 0.0;
      uZoneMeta[i * 4 + 1] = z.amp ?? 1.0;
      uZoneMeta[i * 4 + 2] = z.phase ?? i * 1.3;
      uZoneMeta[i * 4 + 3] = 0.0;
    }

    const u = new UniformGroup({
      uTime: { value: 0, type: 'f32' },
      uWindStrength: { value: 0.0032, type: 'f32' },
      uZoneCount: { value: count, type: 'f32' },
      uZones: { value: uZones, type: 'vec4<f32>', size: 8 },
      uZoneMeta: { value: uZoneMeta, type: 'vec4<f32>', size: 8 },
    });

    super({
      glProgram: GlProgram.from({ vertex: LIVE_FILTER_VERT, fragment: WIND_FOLIAGE_FRAG }),
      resources: { windUniforms: u },
      padding: 4,
    });
    this.u = u;
  }

  set time(v: number) { this.u.uniforms.uTime = v; }
  set strength(v: number) { this.u.uniforms.uWindStrength = v; }
}

// ------------------------------------------------------------------ 2. WaterCascadeFilter
const WATER_CASCADE_FRAG = /* glsl */ `
in vec2 vTextureCoord;
in vec2 vFilterCoord;
out vec4 finalColor;

uniform sampler2D uTexture;
uniform vec4 uInputSize;
uniform vec4 uOutputFrame;

uniform float uTime;
uniform float uMode;         // 0.0 = Suối & Ao (caustics); 1.0 = Thác đổ (bọt trắng cel-shaded)
uniform float uSpeed;
uniform float uStrength;
uniform vec2  uFlowDir;
uniform float uCausticAlpha;
uniform vec3  uReflectTint;

float hash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.5);
    return fract(p.x * p.y);
}

float noise2D(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
        mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
        mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
        u.y
    );
}

float causticsPattern(vec2 uv, float t) {
    vec2 p1 = uv * vec2(26.0, 20.0) - uFlowDir * (t * 2.2);
    vec2 p2 = uv * vec2(38.0, 28.0) - uFlowDir * (t * 3.1);
    float w1 = sin(p1.x + sin(p1.y * 1.3 + t));
    float w2 = sin(p2.x * 0.9 - cos(p2.y * 1.2 - t * 1.1));
    float ridge = pow(max(0.0, 1.0 - abs(w1 + w2) * 0.5), 3.6);
    return ridge * (0.55 + 0.45 * noise2D(uv * 24.0 - uFlowDir * t * 2.4));
}

void main(void)
{
    vec2 maxUv = max(vec2(0.002), uOutputFrame.zw * uInputSize.zw);
    vec2 uv = vFilterCoord;
    float t = uTime * uSpeed;

    if (uMode < 0.5) {
        // CHẾ ĐỘ SUỐI & AO: Khúc xạ có hướng + vân phản quang caustics trắng-ngọc lam mờ (~0.22)
        vec2 flow = uv * vec2(28.0, 22.0) - uFlowDir * (t * 3.2);
        float rx = sin(flow.y * 1.4 + flow.x * 0.6) * 0.6 + (noise2D(flow * 0.7) - 0.5) * 0.8;
        float ry = cos(flow.x * 1.2 + flow.y * 0.9) * 0.6;
        vec2 sampleUv = clamp(vTextureCoord + vec2(rx, ry) * uStrength, vec2(0.0005), maxUv - vec2(0.0005));
        vec4 col = texture(uTexture, sampleUv);
        if (col.a <= 0.001) { finalColor = vec4(0.0); return; }

        vec3 rgb = col.rgb / col.a;
        float c = causticsPattern(uv, t);
        vec3 causticCol = mix(vec3(0.74, 0.98, 1.0), uReflectTint, 0.45);
        rgb = clamp(rgb + causticCol * c * uCausticAlpha, 0.0, 1.0);
        finalColor = vec4(rgb * col.a, col.a);
    } else {
        // CHẾ ĐỘ THÁC ĐỔ: Cuộn dọc tốc độ cao + vệt bọt trắng cel-shaded chảy dọc liên tục
        float fallT = t * 2.1;
        float wx = sin(uv.y * 52.0 - fallT * 6.5 + uv.x * 18.0) * 0.55;
        float wy = (noise2D(vec2(uv.x * 36.0, uv.y * 18.0 - fallT * 5.2)) - 0.5) * 1.2;
        vec2 sampleUv = clamp(vTextureCoord + vec2(wx * 0.7, wy) * uStrength * 1.35, vec2(0.0005), maxUv - vec2(0.0005));
        vec4 col = texture(uTexture, sampleUv);
        if (col.a <= 0.001) { finalColor = vec4(0.0); return; }

        vec3 rgb = col.rgb / col.a;
        // Vệt bọt trắng cel-shaded chạy dọc theo trục thác
        float streak1 = noise2D(vec2(uv.x * 78.0, uv.y * 11.0 - fallT * 4.8));
        float streak2 = noise2D(vec2(uv.x * 124.0 + 4.1, uv.y * 17.0 - fallT * 6.9));
        float foam = smoothstep(0.64, 0.80, streak1 * 0.62 + streak2 * 0.38);
        // Cel-shading bước mềm cho bọt trắng
        float celFoam = smoothstep(0.25, 0.65, foam) * 0.42;
        vec3 foamCol = mix(vec3(0.95, 0.99, 1.0), uReflectTint, 0.22);
        rgb = mix(rgb, foamCol, celFoam);
        finalColor = vec4(rgb * col.a, col.a);
    }
}
`;

export class WaterCascadeFilter extends Filter {
  private u: UniformGroup;

  constructor(mode: 'stream' | 'waterfall', flowDir: [number, number] = [0, 1]) {
    const isFall = mode === 'waterfall';
    const u = new UniformGroup({
      uTime: { value: 0, type: 'f32' },
      uMode: { value: isFall ? 1.0 : 0.0, type: 'f32' },
      uSpeed: { value: isFall ? 1.15 : 0.95, type: 'f32' },
      uStrength: { value: isFall ? 0.0026 : 0.0020, type: 'f32' },
      uFlowDir: { value: new Float32Array(flowDir), type: 'vec2<f32>' },
      uCausticAlpha: { value: 0.24, type: 'f32' },
      uReflectTint: { value: new Float32Array([1.0, 0.97, 0.90]), type: 'vec3<f32>' },
    });

    super({
      glProgram: GlProgram.from({ vertex: LIVE_FILTER_VERT, fragment: WATER_CASCADE_FRAG }),
      resources: { waterUniforms: u },
      padding: 4,
    });
    this.u = u;
  }

  set time(v: number) { this.u.uniforms.uTime = v; }
  setReflectTint(r: number, g: number, b: number) {
    const arr = this.u.uniforms.uReflectTint as Float32Array;
    arr[0] = r; arr[1] = g; arr[2] = b;
  }
}

// ------------------------------------------------------------------ 3. PortalVortexFilter
const PORTAL_VORTEX_FRAG = /* glsl */ `
in vec2 vTextureCoord;
in vec2 vFilterCoord;
out vec4 finalColor;

uniform sampler2D uTexture;
uniform float uTime;
uniform float uHover;      // 0..1 khi rê chuột vào Cổng Thế Giới
uniform float uIntensity;

float hash21(vec2 p) {
    p = fract(p * vec2(234.34, 435.345));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
}

float noise2D(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
        mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
        mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
        u.y
    );
}

void main(void)
{
    vec2 p = vFilterCoord * 2.0 - 1.0;
    float r = length(p);
    if (r > 1.0) { finalColor = vec4(0.0); return; }

    float speed = 1.6 + uHover * 1.9;
    float t = uTime * speed;
    float angle = atan(p.y, p.x);

    // Biến dạng tọa độ cực hút vào tâm
    float swirl = (4.2 + uHover * 2.4) * (1.0 - r);
    float a = angle + swirl - t * 1.15;

    float arms = 0.5 + 0.5 * sin(a * 4.0 + r * 7.5 - t * 2.2);
    float suction = 0.5 + 0.5 * sin(r * 16.0 + t * 4.2);
    float n = noise2D(vec2(cos(a) * 3.0 + t * 0.4, sin(a) * 3.0 - t * 0.4) + r * 3.2);

    vec3 deepJade = vec3(0.06, 0.34, 0.46);
    vec3 cyanGlow = vec3(0.28, 0.92, 0.96);
    vec3 coreGold = vec3(0.95, 0.99, 1.0);

    vec3 col = mix(deepJade, cyanGlow, arms * 0.65 + n * 0.35);
    float rim = smoothstep(0.55, 0.88, r) * smoothstep(1.0, 0.86, r);
    float core = exp(-r * 3.6);
    col += cyanGlow * (rim * (0.75 + 0.45 * suction) + uHover * 0.25);
    col = mix(col, coreGold, core * (0.72 + uHover * 0.28));

    float edgeAlpha = smoothstep(1.0, 0.72, r);
    float alpha = clamp((0.55 + arms * 0.28 + rim * 0.35 + core * 0.4) * edgeAlpha * uIntensity, 0.0, 0.95);
    finalColor = vec4(col * alpha, alpha);
}
`;

export class PortalVortexFilter extends Filter {
  private u: UniformGroup;

  constructor() {
    const u = new UniformGroup({
      uTime: { value: 0, type: 'f32' },
      uHover: { value: 0, type: 'f32' },
      uIntensity: { value: 0.92, type: 'f32' },
    });

    super({
      glProgram: GlProgram.from({ vertex: LIVE_FILTER_VERT, fragment: PORTAL_VORTEX_FRAG }),
      resources: { portalUniforms: u },
    });
    this.u = u;
  }

  set time(v: number) { this.u.uniforms.uTime = v; }
  set hover(v: number) { this.u.uniforms.uHover = v; }
  set intensity(v: number) { this.u.uniforms.uIntensity = v; }
}

// ------------------------------------------------------------------ 4. FlameHeatFilter
const FLAME_HEAT_FRAG = /* glsl */ `
in vec2 vTextureCoord;
in vec2 vFilterCoord;
out vec4 finalColor;

uniform sampler2D uTexture;
uniform float uTime;
uniform float uIntensity;
uniform vec3  uColorInner;
uniform vec3  uColorOuter;

float hash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 41.2);
    return fract(p.x * p.y);
}

float noise2D(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
        mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
        mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
        u.y
    );
}

void main(void)
{
    vec2 p = vFilterCoord * 2.0 - 1.0; // y = -1 ở đỉnh ngọn lửa, y = +1 ở đáy
    float t = uTime * 3.8;

    // Nhiễu nhiệt vươn lên trên liên tục
    float n1 = noise2D(vec2(p.x * 3.2, p.y * 2.8 + t * 1.4));
    float n2 = noise2D(vec2(p.x * 6.5 + 2.3, p.y * 5.2 + t * 2.4));
    float sway = (n1 - 0.5) * 0.42 * clamp(0.5 - p.y * 0.5, 0.0, 1.0);
    vec2 q = vec2(p.x + sway, p.y * 0.92);

    // Hình giọt lửa mềm không viền cứng
    float r = length(vec2(q.x * (1.25 - q.y * 0.35), q.y + 0.12));
    float flicker = 0.85 + 0.15 * sin(t * 2.1 + n2 * 4.0);
    float body = smoothstep(0.95, 0.15, r + (n2 - 0.5) * 0.28);
    float core = smoothstep(0.52, 0.0, r);

    vec3 col = mix(uColorOuter, uColorInner, core) * flicker;
    float alpha = clamp(body * uIntensity * flicker, 0.0, 0.85);
    finalColor = vec4(col * alpha, alpha);
}
`;

export class FlameHeatFilter extends Filter {
  private u: UniformGroup;

  constructor(innerRgb: [number, number, number] = [1.0, 0.95, 0.65], outerRgb: [number, number, number] = [1.0, 0.44, 0.12]) {
    const u = new UniformGroup({
      uTime: { value: 0, type: 'f32' },
      uIntensity: { value: 0.72, type: 'f32' },
      uColorInner: { value: new Float32Array(innerRgb), type: 'vec3<f32>' },
      uColorOuter: { value: new Float32Array(outerRgb), type: 'vec3<f32>' },
    });

    super({
      glProgram: GlProgram.from({ vertex: LIVE_FILTER_VERT, fragment: FLAME_HEAT_FRAG }),
      resources: { flameUniforms: u },
    });
    this.u = u;
  }

  set time(v: number) { this.u.uniforms.uTime = v; }
  set intensity(v: number) { this.u.uniforms.uIntensity = v; }
}
