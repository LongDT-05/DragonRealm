// Bộ Custom GLSL Shaders (WebGL2 / PixiJS v8) cho môi trường Đảo Mây:
// 1. WaterFlowFilter: khúc xạ sóng nước + phản quang caustics & specular shimmer chảy liên tục.
// 2. PortalVortexFilter: thấu kính xoáy không gian + sắc sai (chromatic aberration) + viền sáng.
// 3. CosmicNebulaFilter: domain warping cuộn khí tinh vân mềm mại + sao nhấp nháy trên nền Ngân Hà.
import { Filter, GlProgram, UniformGroup } from 'pixi.js';

const ENV_FILTER_VERT = /* glsl */ `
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

// ------------------------------------------------------------------ 1. WaterFlowFilter
const WATER_FLOW_FRAG = /* glsl */ `
in vec2 vTextureCoord;
in vec2 vFilterCoord;
out vec4 finalColor;

uniform sampler2D uTexture;
uniform vec4 uInputSize;
uniform vec4 uOutputFrame;

uniform float uTime;
uniform float uFlowSpeed;
uniform float uStrength;
uniform float uShimmer;
uniform float uAstral;
uniform vec3 uReflectTint;
uniform float uSurge;

float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
}

float noise2D(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float caustics(vec2 uv, float t) {
    vec2 p1 = uv * vec2(11.0, 7.5) + vec2(sin(uv.y * 5.0 + t * 0.9) * 0.4, -t * 1.45);
    vec2 p2 = uv * vec2(17.0, 12.0) + vec2(cos(uv.y * 7.0 - t * 1.1) * 0.35, -t * 2.15);
    float w1 = sin(p1.x + sin(p1.y * 1.4 + t * 0.8));
    float w2 = sin(p2.x * 0.85 - cos(p2.y * 1.25 - t * 1.2));
    float net = abs(w1 + w2) * 0.5;
    float ridge = pow(max(0.0, 1.0 - net), 3.4);
    float n = noise2D(uv * vec2(14.0, 10.0) + vec2(0.0, -t * 1.9));
    return ridge * (0.55 + 0.45 * n);
}

void main(void)
{
    vec2 maxUv = max(vec2(0.002), uOutputFrame.zw * uInputSize.zw);
    float t = uTime * uFlowSpeed;

    // Sóng khúc xạ chảy liên tục từ trên xuống dưới (y tăng theo chiều chảy xuống thác)
    vec2 flowUv = vFilterCoord * vec2(1.0, 1.35);
    float waveX = sin(flowUv.y * 34.0 - t * 3.8 + flowUv.x * 10.0) * 0.65
                + sin(flowUv.y * 62.0 - t * 5.6 - flowUv.x * 16.0) * 0.35;
    float waveY = cos(flowUv.x * 26.0 + flowUv.y * 22.0 - t * 4.4) * 0.6
                + (noise2D(flowUv * 18.0 + vec2(0.0, -t * 2.4)) - 0.5) * 0.8;

    vec2 offset = vec2(waveX, waveY * 0.75) * uStrength;
    vec2 sampleUv = clamp(vTextureCoord + offset, vec2(0.001), maxUv - vec2(0.001));
    vec4 col = texture(uTexture, sampleUv);

    if (col.a <= 0.001) {
        finalColor = vec4(0.0);
        return;
    }

    vec3 rgb = col.rgb / col.a;

    // Vệt phản quang caustics & specular shimmer lấp lánh trên mặt nước
    float c = caustics(vFilterCoord, t);
    float specWave = pow(max(0.0, sin(flowUv.y * 46.0 - t * 5.2 + sin(flowUv.x * 22.0 + t * 1.3) * 1.6)), 8.0);
    float glintNoise = smoothstep(0.68, 0.96, noise2D(vFilterCoord * vec2(32.0, 26.0) + vec2(0.0, -t * 3.2)));
    float shimmer = (c * 0.65 + specWave * 0.42 + glintNoise * 0.55) * (uShimmer + uSurge * 0.48);

    vec3 baseWaterTint = mix(vec3(0.76, 0.96, 1.0), vec3(0.68, 0.90, 1.0), uAstral);
    vec3 causticCol = mix(baseWaterTint, uReflectTint, 0.72);

    // Giữ độ trong trẻo của màu nước gốc, đồng bộ ánh phản chiếu thời tiết / vũ trụ & chớp sét (uSurge)
    rgb = mix(rgb, rgb * mix(vec3(1.0), uReflectTint, 0.45), 0.32);
    rgb += causticCol * shimmer * 0.52;
    rgb += mix(vec3(1.0, 0.99, 0.95), uReflectTint, 0.35) * (specWave * glintNoise * 0.58 * uShimmer + uSurge * (0.28 + c * 0.45));
    rgb = clamp(rgb, 0.0, 1.0);

    finalColor = vec4(rgb * col.a, col.a);
}
`;

export class WaterFlowFilter extends Filter {
  constructor() {
    const glProgram = GlProgram.from({
      vertex: ENV_FILTER_VERT,
      fragment: WATER_FLOW_FRAG,
      name: 'dragon-realm-water-flow-filter',
    });
    super({
      glProgram,
      resources: {
        waterUniforms: new UniformGroup({
          uTime: { value: 0, type: 'f32' },
          uFlowSpeed: { value: 1.0, type: 'f32' },
          uStrength: { value: 0.0038, type: 'f32' },
          uShimmer: { value: 0.46, type: 'f32' },
          uAstral: { value: 0, type: 'f32' },
          uReflectTint: { value: new Float32Array([1.0, 0.94, 0.78]), type: 'vec3<f32>' },
          uSurge: { value: 0, type: 'f32' },
        }),
      },
    });
  }

  set time(v: number) {
    this.resources.waterUniforms.uniforms.uTime = v;
  }
  set flowSpeed(v: number) {
    this.resources.waterUniforms.uniforms.uFlowSpeed = v;
  }
  set strength(v: number) {
    this.resources.waterUniforms.uniforms.uStrength = v;
  }
  set shimmer(v: number) {
    this.resources.waterUniforms.uniforms.uShimmer = v;
  }
  set astral(v: number) {
    this.resources.waterUniforms.uniforms.uAstral = v;
  }
  set surge(v: number) {
    this.resources.waterUniforms.uniforms.uSurge = v;
  }
  setReflectTintHex(hex: number) {
    const arr = this.resources.waterUniforms.uniforms.uReflectTint as Float32Array;
    arr[0] = ((hex >> 16) & 255) / 255;
    arr[1] = ((hex >> 8) & 255) / 255;
    arr[2] = (hex & 255) / 255;
  }
}

// ------------------------------------------------------------------ 2. PortalVortexFilter
const PORTAL_VORTEX_FRAG = /* glsl */ `
in vec2 vTextureCoord;
in vec2 vFilterCoord;
out vec4 finalColor;

uniform sampler2D uTexture;
uniform float uTime;
uniform float uIntensity;
uniform float uSwirl;
uniform vec3 uGlowColor;

float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
        mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
        mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
        u.y
    );
}

float vortexArm(vec2 p, float t, float swirlAmt, float phaseOffset) {
    float r = length(p);
    float a = atan(p.y, p.x);
    float twist = swirlAmt * pow(max(0.0, 1.0 - r), 1.65) - t * 2.1 + phaseOffset;
    float spiral = sin(a * 3.0 + twist * 2.2 - r * 7.5);
    float ripples = sin(r * 16.0 + t * 4.2 + a * 2.0);
    float n = vnoise(vec2(a * 1.8 + t * 0.4, r * 6.0 + t * 1.2));
    return smoothstep(-0.25, 0.92, spiral * 0.62 + ripples * 0.22 + (n - 0.5) * 0.45);
}

void main(void)
{
    vec2 p = (vFilterCoord - 0.5) * 2.0;
    float r = length(p);
    float shapeA = texture(uTexture, vTextureCoord).a;

    // Mềm viền ngoài oval để không bao giờ lộ cạnh chữ nhật
    float outerMask = (1.0 - smoothstep(0.84, 1.0, r)) * smoothstep(0.02, 0.35, shapeA);
    if (outerMask <= 0.001 || uIntensity <= 0.001) {
        finalColor = vec4(0.0);
        return;
    }

    float t = uTime;

    // Chromatic aberration theo bán kính xoáy không gian (lệch pha R / G / B)
    float armR = vortexArm(p * 0.97, t, uSwirl * 1.08, 0.18);
    float armG = vortexArm(p,        t, uSwirl,        0.0);
    float armB = vortexArm(p * 1.03, t, uSwirl * 0.92, -0.18);

    // Vòng năng lượng rìa cổng (glowing edge) có gợn plasma
    float a = atan(p.y, p.x);
    float edgeWave = 0.03 * sin(a * 6.0 - t * 3.4) + 0.02 * cos(a * 9.0 + t * 2.3);
    float rim = exp(-pow((r - (0.82 + edgeWave)) * 9.5, 2.0));
    float innerRim = exp(-pow((r - 0.58) * 7.0, 2.0)) * 0.45;

    // Lõi thấu kính tối nhẹ bán trong suốt ở tâm để tạo chiều sâu không gian
    float corePull = exp(-r * r * 5.2);
    float coreHalo = exp(-pow((r - 0.22) * 5.5, 2.0)) * 0.55;

    vec3 colCyan   = uGlowColor;
    vec3 colViolet = vec3(0.68, 0.42, 1.0);
    vec3 colGold   = vec3(1.0, 0.90, 0.64);

    vec3 swirlCol = vec3(
        armR * (colViolet.r * 0.72 + colGold.r * 0.35),
        armG * (colCyan.g * 0.78 + colViolet.g * 0.32),
        armB * (colCyan.b * 0.92 + colViolet.b * 0.28)
    );

    vec3 rimCol = mix(colCyan, colGold, 0.35 + 0.35 * sin(a * 2.0 - t * 2.5)) * rim * 1.35;
    float boost = max(1.0, uIntensity);
    vec3 rgb = (swirlCol * 0.92 + rimCol + colViolet * innerRim + colGold * coreHalo * 0.65) * boost;
    // Điểm sáng trắng ở tâm hút (rực hơn khi hover cổng)
    rgb += mix(vec3(0.95, 0.97, 1.0), colGold, clamp((boost - 1.0) * 1.6, 0.0, 0.75)) * corePull * (0.35 + 0.15 * sin(t * 4.5)) * boost * 1.15;

    float energyAlpha = clamp((armG * 0.44 + rim * 0.85 + innerRim * 0.38 + corePull * 0.42 + 0.12) * outerMask * min(1.0, uIntensity), 0.0, 0.94);
    rgb = clamp(rgb, 0.0, 1.45);

    finalColor = vec4(rgb * energyAlpha, energyAlpha);
}
`;

export class PortalVortexFilter extends Filter {
  constructor() {
    const glProgram = GlProgram.from({
      vertex: ENV_FILTER_VERT,
      fragment: PORTAL_VORTEX_FRAG,
      name: 'dragon-realm-portal-vortex-filter',
    });
    super({
      glProgram,
      padding: 6,
      resources: {
        portalUniforms: new UniformGroup({
          uTime: { value: 0, type: 'f32' },
          uIntensity: { value: 1, type: 'f32' },
          uSwirl: { value: 3.9, type: 'f32' },
          uGlowColor: { value: new Float32Array([0.48, 0.86, 1.0]), type: 'vec3<f32>' },
        }),
      },
    });
  }

  set time(v: number) {
    this.resources.portalUniforms.uniforms.uTime = v;
  }
  set intensity(v: number) {
    this.resources.portalUniforms.uniforms.uIntensity = v;
  }
  set swirl(v: number) {
    this.resources.portalUniforms.uniforms.uSwirl = v;
  }
  setGlowColorHex(hex: number) {
    const arr = this.resources.portalUniforms.uniforms.uGlowColor as Float32Array;
    arr[0] = ((hex >> 16) & 255) / 255;
    arr[1] = ((hex >> 8) & 255) / 255;
    arr[2] = (hex & 255) / 255;
  }
}

// ------------------------------------------------------------------ 3. CosmicNebulaFilter
const COSMIC_NEBULA_FRAG = /* glsl */ `
in vec2 vTextureCoord;
in vec2 vFilterCoord;
out vec4 finalColor;

uniform sampler2D uTexture;
uniform vec4 uInputSize;
uniform vec4 uOutputFrame;

uniform float uTime;
uniform float uIntensity;
uniform float uWarpStrength;
uniform float uTwinkle;
uniform float uMood;

float hash21(vec2 p) {
    p = fract(p * vec2(234.34, 435.345));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
}

float smoothNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
        mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
        mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
        u.y
    );
}

float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 3; i++) {
        v += a * smoothNoise(p);
        p = rot * p * 2.02 + vec2(13.7, 7.3);
        a *= 0.5;
    }
    return v;
}

void main(void)
{
    vec2 maxUv = max(vec2(0.002), uOutputFrame.zw * uInputSize.zw);
    float t = uTime * 0.14;

    // Domain warping mềm mại trên tinh vân mà KHÔNG cần xoay bức ảnh nền
    vec2 p = vFilterCoord * 3.2;
    vec2 q = vec2(
        fbm(p + vec2(t * 0.85, -t * 0.55)),
        fbm(p + vec2(-t * 0.65, t * 0.72) + vec2(5.2, 1.3))
    );
    vec2 r = vec2(
        fbm(p + 2.4 * q + vec2(1.7, 9.2) + vec2(t * 0.4, t * 0.3)),
        fbm(p + 2.4 * q + vec2(8.3, 2.8) + vec2(-t * 0.35, t * 0.45))
    );

    vec2 warpOffset = (r - 0.5) * uWarpStrength * uIntensity;
    vec2 warpedUv = clamp(vTextureCoord + warpOffset, vec2(0.001), maxUv - vec2(0.001));
    vec4 baseCol = texture(uTexture, warpedUv);

    if (baseCol.a <= 0.001) {
        finalColor = vec4(0.0);
        return;
    }

    vec3 rgb = baseCol.rgb / baseCol.a;

    // Lấp lánh sao trực tiếp trên các điểm sáng của astral_sky_bg.png
    float lum = dot(rgb, vec3(0.299, 0.587, 0.114));
    float starMask = smoothstep(0.56, 0.92, lum);
    vec2 starCell = floor(vFilterCoord * 180.0);
    float cellSeed = hash21(starCell);
    float twinkle = 0.5 + 0.5 * sin(uTime * (2.2 + cellSeed * 4.5) + cellSeed * 6.2831);
    float starBoost = starMask * (0.28 + 0.72 * pow(twinkle, 3.0)) * uTwinkle * uIntensity;

    // Ánh thở tinh vân nhẹ đồng bộ với chế độ thời tiết Ngân Hà (uMood: 0=nebula, 1=meteor, 2=solar_storm)
    float nebulaVeil = smoothstep(0.32, 0.82, fbm(p + 1.8 * r)) * 0.11 * uIntensity;
    vec3 moodCol = uMood > 1.5
        ? mix(vec3(0.24, 0.92, 0.78), vec3(0.75, 0.36, 1.0), q.x)
        : uMood > 0.5
            ? mix(vec3(0.36, 0.78, 1.0), vec3(1.0, 0.86, 0.58), q.y)
            : mix(vec3(0.48, 0.26, 0.95), vec3(0.30, 0.76, 1.0), q.x);

    rgb += moodCol * nebulaVeil;
    rgb += mix(vec3(0.88, 0.94, 1.0), vec3(1.0, 0.93, 0.76), cellSeed) * starBoost * 0.65;
    rgb = clamp(rgb, 0.0, 1.0);

    finalColor = vec4(rgb * baseCol.a, baseCol.a);
}
`;

export class CosmicNebulaFilter extends Filter {
  constructor() {
    const glProgram = GlProgram.from({
      vertex: ENV_FILTER_VERT,
      fragment: COSMIC_NEBULA_FRAG,
      name: 'dragon-realm-cosmic-nebula-filter',
    });
    super({
      glProgram,
      resources: {
        nebulaUniforms: new UniformGroup({
          uTime: { value: 0, type: 'f32' },
          uIntensity: { value: 1, type: 'f32' },
          uWarpStrength: { value: 0.011, type: 'f32' },
          uTwinkle: { value: 0.72, type: 'f32' },
          uMood: { value: 0, type: 'f32' },
        }),
      },
    });
  }

  set time(v: number) {
    this.resources.nebulaUniforms.uniforms.uTime = v;
  }
  set intensity(v: number) {
    this.resources.nebulaUniforms.uniforms.uIntensity = v;
  }
  set warpStrength(v: number) {
    this.resources.nebulaUniforms.uniforms.uWarpStrength = v;
  }
  set twinkle(v: number) {
    this.resources.nebulaUniforms.uniforms.uTwinkle = v;
  }
  set mood(v: number) {
    this.resources.nebulaUniforms.uniforms.uMood = v;
  }
}
