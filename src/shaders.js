// GLSL shaders ported from oNin Hermes-Web-UI MorphCanvas (blob / lattice /
// metamorph / particles). Each is a plain string so the browser chunk can be
// bundled without a ?raw import.
export const SHADERS = {
  blobVert: `
varying vec2 vUv;
varying vec3 vNormal;
varying float vNoise;
varying vec3 vWorldPosition;

uniform float uTime;
uniform float uTurbulence;
uniform float uDisplacementStrength;
uniform float uBreathSpeed;

vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 permute(vec4 x) { return mod289(((x*34.0)+1.0)*x); }
vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }

float snoise(vec3 v) {
  const vec2 C = vec2(1.0/6.0, 1.0/3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - D.yyy;
  i = mod289(i);
  vec4 p = permute(permute(permute(
    i.z + vec4(0.0, i1.z, i2.z, 1.0))
    + i.y + vec4(0.0, i1.y, i2.y, 1.0))
    + i.x + vec4(0.0, i1.x, i2.x, 1.0));
  float n_ = 0.142857142857;
  vec3 ns = n_ * D.wyz - D.xzx;
  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);
  vec4 x = x_ * ns.x + ns.yyyy;
  vec4 y = y_ * ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0)*2.0 + 1.0;
  vec4 s1 = floor(b1)*2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw*sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw*sh.zzww;
  vec3 p0 = vec3(a0.xy, h.x);
  vec3 p1 = vec3(a0.zw, h.y);
  vec3 p2 = vec3(a1.xy, h.z);
  vec3 p3 = vec3(a1.zw, h.w);
  vec4 norm = taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2,p2), dot(p3,p3)));
  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
  vec4 m = max(0.6 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0);
  m = m * m;
  return 42.0 * dot(m*m, vec4(dot(p0,x0), dot(p1,x1), dot(p2,x2), dot(p3,x3)));
}

float fbm(vec3 p) {
  float v = 0.0;
  float a = 0.5;
  float f = 1.0;
  for (int i = 0; i < 3; i++) {
    v += a * snoise(p * f);
    a *= 0.5;
    f *= 2.0;
  }
  return v;
}

float secondaryWave(vec3 pos, float t) {
  float wave1 = sin(pos.x * 3.0 + t * 1.2) * cos(pos.y * 2.5 + t * 0.8);
  float wave2 = sin(pos.z * 2.0 + t * 1.5) * cos(pos.x * 1.8 + t * 0.6);
  float wave3 = sin(pos.y * 3.5 + t * 0.9) * cos(pos.z * 2.2 + t * 1.1);
  return (wave1 + wave2 + wave3) / 3.0;
}

void main() {
  vUv = uv;
  vNormal = normalize(normalMatrix * normal);

  vec3 newPos = position;
  float breath = sin(uTime * uBreathSpeed * 0.7) * 0.06;
  newPos += normal * breath;

  float noiseFreq = 1.0 + uTurbulence * 0.8;
  float noiseTime = uTime * (0.1 + uTurbulence * 0.2);
  vec3 noisePos = position * noiseFreq + vec3(noiseTime);
  float noiseVal = fbm(noisePos);
  vNoise = noiseVal * 0.5 + 0.5;

  float displacement = noiseVal * uDisplacementStrength * (0.6 + uTurbulence * 0.5);
  float secWave = secondaryWave(position, uTime * uBreathSpeed);
  displacement += secWave * 0.15 * (1.0 + uTurbulence);
  float ringWave = sin(length(position.xz) * 4.0 - uTime * 2.0) * 0.08;
  displacement += ringWave;

  newPos += normal * displacement;

  float eps = 0.02;
  float n1 = fbm(noisePos + vec3(eps, 0.0, 0.0));
  float n2 = fbm(noisePos + vec3(0.0, eps, 0.0));
  float n3 = fbm(noisePos + vec3(0.0, 0.0, eps));
  vec3 fakeNormal = normalize(vec3(n1 - noiseVal, n2 - noiseVal, n3 - noiseVal));
  vNormal = normalize(normalMatrix * (normal + fakeNormal * 0.15));

  vec4 worldPos = modelMatrix * vec4(newPos, 1.0);
  vWorldPosition = worldPos.xyz;

  gl_Position = projectionMatrix * modelViewMatrix * vec4(newPos, 1.0);
}
`,
  blobFrag: `
varying vec2 vUv;
varying vec3 vNormal;
varying float vNoise;
varying vec3 vWorldPosition;

uniform vec3 uColor1;
uniform vec3 uColor2;
uniform vec3 uColor3;
uniform float uTime;
uniform float uTurbulence;
uniform float uOpacity;
uniform float uHueShift;
uniform float uTimeRatio;

vec3 shiftHue(vec3 color, float shift) {
  vec3 k = vec3(0.57735);
  float angle = shift * 6.28318;
  float c = cos(angle);
  float s = sin(angle);
  return color * c + cross(k, color) * s + k * dot(k, color) * (1.0 - c);
}

void main() {
  vec3 viewDir = normalize(cameraPosition - vWorldPosition);
  float ndotv = max(dot(vNormal, viewDir), 0.0);
  float fresnel = pow(1.0 - ndotv, 3.0);

  float t = vNoise;
  vec3 c1 = shiftHue(uColor1, uHueShift);
  vec3 c2 = shiftHue(uColor2, uHueShift);

  vec3 col = mix(c1, c2, smoothstep(0.2, 0.6, t));
  col = mix(col, uColor3, smoothstep(0.5, 0.9, t) * 0.6);
  float urgency = 1.0 - uTimeRatio;
  col = mix(col, uColor3, urgency * 0.4);

  vec3 rimColor = mix(c1, vec3(0.75, 0.88, 1.0), 0.5);
  col += rimColor * fresnel * 0.6;

  vec3 lightDir = normalize(vec3(5.0, 5.0, 5.0));
  vec3 halfDir = normalize(lightDir + viewDir);
  float specAngle = max(dot(halfDir, vNormal), 0.0);
  float specular = pow(specAngle, 32.0) * 0.5;
  col += vec3(specular);

  float turbStreak = smoothstep(0.55, 1.0, vNoise) * uTurbulence;
  col += c1 * turbStreak * 0.2;

  float breathe = sin(uTime * 1.5) * 0.04 + 1.0;
  col *= breathe;
  col = max(col, c1 * 0.5 + vec3(0.3));

  float edgeDist = length(vUv - 0.5) * 2.0;
  float vignette = 1.0 - smoothstep(0.6, 1.0, edgeDist);
  col = mix(col, col * 1.05, (1.0 - vignette) * 0.3);

  col = clamp(col, vec3(0.0), vec3(1.0));
  gl_FragColor = vec4(col, uOpacity);
}
`,
  latticeVert: `
varying vec2 vUv;
varying vec3 vNormal;
varying float vLattice;
varying vec3 vWorldPosition;
varying float vRidge;

uniform float uTime;
uniform float uTurbulence;
uniform float uDisplacementStrength;
uniform float uBreathSpeed;

float crystalField(vec3 p, float t, float turb) {
  float w1 = cos(p.x * 1.8 + t * 0.4) + cos(p.y * 1.8 + t * 0.35) * 0.8;
  float w2 = cos(p.y * 1.6 + t * 0.3) + cos(p.z * 1.6 + t * 0.45) * 0.8;
  float w3 = cos(p.z * 1.4 + t * 0.38) + cos(p.x * 1.4 + t * 0.32) * 0.8;
  float field = (w1 + w2 + w3) / 3.0;
  float angle = atan(p.y, p.x);
  float radius = length(p.xy);
  float spiral = cos(radius * 2.5 - angle * 2.0 + t * 0.5 * uBreathSpeed) * 0.25;
  field += spiral;
  float turbWave = cos(p.x * 2.2 + p.y * 1.7 - t * 0.6) * cos(p.z * 1.9 - p.x * 1.5 + t * 0.5) * 0.15;
  field += turbWave * turb;
  return field;
}

void main() {
  vUv = uv;
  vNormal = normalize(normalMatrix * normal);
  vec3 newPos = position;
  float breath = sin(uTime * uBreathSpeed * 0.5) * 0.035;
  newPos += normal * breath;
  float latticeVal = crystalField(position, uTime, uTurbulence);
  vLattice = latticeVal;
  float displacement = latticeVal * uDisplacementStrength * (0.5 + uTurbulence * 0.35);
  newPos += normal * displacement;
  float eps = 0.03;
  float n1 = crystalField(position + vec3(eps, 0.0, 0.0), uTime, uTurbulence);
  float n2 = crystalField(position + vec3(0.0, eps, 0.0), uTime, uTurbulence);
  float n3 = crystalField(position + vec3(0.0, 0.0, eps), uTime, uTurbulence);
  float grad = length(vec3(n1 - latticeVal, n2 - latticeVal, n3 - latticeVal));
  vRidge = grad;
  vec3 fakeNormal = normalize(vec3(n1 - latticeVal, n2 - latticeVal, n3 - latticeVal));
  vNormal = normalize(normalMatrix * (normal + fakeNormal * 0.15));
  vec4 worldPos = modelMatrix * vec4(newPos, 1.0);
  vWorldPosition = worldPos.xyz;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(newPos, 1.0);
}
`,
  latticeFrag: `
varying vec2 vUv;
varying vec3 vNormal;
varying float vLattice;
varying vec3 vWorldPosition;
varying float vRidge;

uniform vec3 uColor1;
uniform vec3 uColor2;
uniform vec3 uColor3;
uniform float uTime;
uniform float uTurbulence;
uniform float uOpacity;
uniform float uHueShift;
uniform float uTimeRatio;

vec3 shiftHue(vec3 color, float shift) {
  vec3 k = vec3(0.57735);
  float angle = shift * 6.28318;
  float c = cos(angle);
  float s = sin(angle);
  return color * c + cross(k, color) * s + k * dot(k, color) * (1.0 - c);
}

void main() {
  vec3 viewDir = normalize(cameraPosition - vWorldPosition);
  float ndotv = max(dot(vNormal, viewDir), 0.0);
  float fresnel = pow(1.0 - ndotv, 3.0);
  float t = vLattice * 0.5 + 0.5;
  vec3 c1 = shiftHue(uColor1, uHueShift);
  vec3 c2 = shiftHue(uColor2, uHueShift);
  float contour = smoothstep(0.45, 0.55, fract(t * 5.0));
  vec3 col = mix(c2, c1, contour);
  float ridgeLine = smoothstep(0.5, 0.7, vRidge);
  col = mix(col, uColor3, ridgeLine * 0.6);
  float peak = smoothstep(0.7, 1.0, t);
  col += c1 * peak * 0.4;
  float urgency = 1.0 - uTimeRatio;
  col = mix(col, uColor3, urgency * 0.3);
  float streak = smoothstep(0.4, 0.8, vRidge) * uTurbulence;
  col += c1 * streak * 0.25;
  float valley = smoothstep(0.0, 0.35, t);
  col = mix(c2 * 0.7, col, valley * 0.85 + 0.15);
  col += mix(c1, vec3(0.75, 0.88, 1.0), 0.5) * fresnel * 0.55;
  vec3 lightDir = normalize(vec3(5.0, 5.0, 5.0));
  vec3 halfDir = normalize(lightDir + viewDir);
  float specAngle = max(dot(halfDir, vNormal), 0.0);
  float specular = pow(specAngle, 30.0) * 0.5;
  col += vec3(specular);
  float breathe = sin(uTime * 1.5) * 0.04 + 1.0;
  col *= breathe;
  col = max(col, c1 * 0.5 + vec3(0.25));
  float edgeDist = length(vUv - 0.5) * 2.0;
  float vignette = 1.0 - smoothstep(0.6, 1.0, edgeDist);
  col = mix(col, col * 1.05, (1.0 - vignette) * 0.25);
  col = clamp(col, vec3(0.0), vec3(1.0));
  gl_FragColor = vec4(col, uOpacity);
}
`,
  metamorphVert: `
varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vWorldPosition;
varying float vDistortion;

uniform float uTime;
uniform float uTurbulence;
uniform float uDisplacementStrength;
uniform float uBreathSpeed;

vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 permute(vec4 x) { return mod289(((x*34.0)+1.0)*x); }
vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }
vec3 fade(vec3 t) { return t*t*t*(t*(t*6.0-15.0)+10.0); }

float pnoise(vec3 P, vec3 rep) {
  vec3 Pi0 = mod(floor(P), rep);
  vec3 Pi1 = mod(Pi0 + vec3(1.0), rep);
  Pi0 = mod289(Pi0);
  Pi1 = mod289(Pi1);
  vec3 Pf0 = fract(P);
  vec3 Pf1 = Pf0 - vec3(1.0);
  vec4 ix = vec4(Pi0.x, Pi1.x, Pi0.x, Pi1.x);
  vec4 iy = vec4(Pi0.yy, Pi1.yy);
  vec4 iz0 = Pi0.zzzz;
  vec4 iz1 = Pi1.zzzz;
  vec4 ixy = permute(permute(ix) + iy);
  vec4 ixy0 = permute(ixy + iz0);
  vec4 ixy1 = permute(ixy + iz1);
  vec4 gx0 = ixy0 * (1.0 / 7.0);
  vec4 gy0 = fract(floor(gx0) * (1.0 / 7.0)) - 0.5;
  gx0 = fract(gx0);
  vec4 gz0 = vec4(0.5) - abs(gx0) - abs(gy0);
  vec4 sz0 = step(gz0, vec4(0.0));
  gx0 -= sz0 * (step(0.0, gx0) - 0.5);
  gy0 -= sz0 * (step(0.0, gy0) - 0.5);
  vec4 gx1 = ixy1 * (1.0 / 7.0);
  vec4 gy1 = fract(floor(gx1) * (1.0 / 7.0)) - 0.5;
  gx1 = fract(gx1);
  vec4 gz1 = vec4(0.5) - abs(gx1) - abs(gy1);
  vec4 sz1 = step(gz1, vec4(0.0));
  gx1 -= sz1 * (step(0.0, gx1) - 0.5);
  gy1 -= sz1 * (step(0.0, gy1) - 0.5);
  vec3 g000 = vec3(gx0.x,gy0.x,gz0.x);
  vec3 g100 = vec3(gx0.y,gy0.y,gz0.y);
  vec3 g010 = vec3(gx0.z,gy0.z,gz0.z);
  vec3 g110 = vec3(gx0.w,gy0.w,gz0.w);
  vec3 g001 = vec3(gx1.x,gy1.x,gz1.x);
  vec3 g101 = vec3(gx1.y,gy1.y,gz1.y);
  vec3 g011 = vec3(gx1.z,gy1.z,gz1.z);
  vec3 g111 = vec3(gx1.w,gy1.w,gz1.w);
  vec4 norm0 = taylorInvSqrt(vec4(dot(g000,g000), dot(g010,g010), dot(g100,g100), dot(g110,g110)));
  g000 *= norm0.x; g010 *= norm0.y; g100 *= norm0.z; g110 *= norm0.w;
  vec4 norm1 = taylorInvSqrt(vec4(dot(g001,g001), dot(g011,g011), dot(g101,g101), dot(g111,g111)));
  g001 *= norm1.x; g011 *= norm1.y; g101 *= norm1.z; g111 *= norm1.w;
  float n000 = dot(g000, Pf0);
  float n100 = dot(g100, vec3(Pf1.x, Pf0.yz));
  float n010 = dot(g010, vec3(Pf0.x, Pf1.y, Pf0.z));
  float n110 = dot(g110, vec3(Pf1.xy, Pf0.z));
  float n001 = dot(g001, vec3(Pf0.xy, Pf1.z));
  float n101 = dot(g101, vec3(Pf1.x, Pf0.y, Pf1.z));
  float n011 = dot(g011, vec3(Pf0.x, Pf1.yz));
  float n111 = dot(g111, Pf1);
  vec3 fade_xyz = fade(Pf0);
  vec4 n_z = mix(vec4(n000, n100, n010, n110), vec4(n001, n101, n011, n111), fade_xyz.z);
  vec2 n_yz = mix(n_z.xy, n_z.zw, fade_xyz.y);
  float n_xyz = mix(n_yz.x, n_yz.y, fade_xyz.x);
  return 2.2 * n_xyz;
}

void main() {
  vUv = uv;
  vec3 pos = position;
  vec3 nrm = normal;
  float freq = 1.2 + uTurbulence * 1.6;
  float strength = uDisplacementStrength * 0.55;
  float n = pnoise(nrm * freq + uTime * 0.12 * uBreathSpeed, vec3(10.0));
  pos += nrm * n * strength;
  float twist = sin(uv.y * (1.2 + uTurbulence * 2.8) + uTime * 0.2) * 0.35 * strength;
  pos.x += twist;
  vDistortion = n;
  float eps = 0.05;
  float n1 = pnoise(nrm * freq + uTime * 0.12 * uBreathSpeed + vec3(eps, 0.0, 0.0), vec3(10.0));
  float n2 = pnoise(nrm * freq + uTime * 0.12 * uBreathSpeed + vec3(0.0, eps, 0.0), vec3(10.0));
  float n3 = pnoise(nrm * freq + uTime * 0.12 * uBreathSpeed + vec3(0.0, 0.0, eps), vec3(10.0));
  vec3 fakeNormal = normalize(vec3(n1 - n, n2 - n, n3 - n));
  vNormal = normalize(normalMatrix * (nrm + fakeNormal * 0.15));
  vec4 worldPos = modelMatrix * vec4(pos, 1.0);
  vWorldPosition = worldPos.xyz;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
}
`,
  metamorphFrag: `
varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vWorldPosition;
varying float vDistortion;

uniform vec3 uColor1;
uniform vec3 uColor2;
uniform vec3 uColor3;
uniform float uOpacity;
uniform float uTime;
uniform float uTurbulence;
uniform float uHueShift;
uniform float uTimeRatio;

vec3 shiftHue(vec3 color, float shift) {
  vec3 k = vec3(0.57735);
  float angle = shift * 6.28318;
  float c = cos(angle);
  float s = sin(angle);
  return color * c + cross(k, color) * s + k * dot(k, color) * (1.0 - c);
}

vec3 cosinePalette(float t, vec3 a, vec3 b, vec3 c, vec3 d) {
  return a + b * cos(6.28318 * (c * t + d));
}

void main() {
  vec3 c1 = shiftHue(uColor1, uHueShift);
  vec3 c2 = shiftHue(uColor2, uHueShift);
  float tNorm = clamp(vDistortion * 0.5 + 0.5, 0.0, 1.0);
  vec3 base = mix(c1, c2, smoothstep(0.25, 0.75, tNorm));
  vec3 paletteA = vec3(0.5, 0.45, 0.4);
  vec3 paletteB = vec3(0.4, 0.3, 0.25);
  vec3 paletteC = vec3(1.0, 0.9, 0.8);
  vec3 paletteD = vec3(0.0, 0.15, 0.25);
  vec3 shimmer = cosinePalette(tNorm + uTime * 0.05, paletteA, paletteB, paletteC, paletteD);
  base += shimmer * 0.08 * (0.4 + uTurbulence);
  base = mix(base, uColor3, smoothstep(0.55, 1.0, tNorm) * 0.5);
  float urgency = 1.0 - uTimeRatio;
  base = mix(base, uColor3, urgency * 0.3);
  vec3 viewDir = normalize(cameraPosition - vWorldPosition);
  float ndotv = max(dot(vNormal, viewDir), 0.0);
  float fresnel = pow(1.0 - ndotv, 2.8);
  vec3 rim = mix(c1, vec3(0.95, 0.97, 1.0), 0.5);
  base += rim * fresnel * 0.55;
  vec3 lightDir = normalize(vec3(4.0, 5.0, 6.0));
  vec3 halfDir = normalize(lightDir + viewDir);
  float spec = pow(max(dot(halfDir, vNormal), 0.0), 28.0) * 0.45;
  base += vec3(spec);
  base = max(base, c1 * 0.5 + vec3(0.28));
  float edgeDist = length(vUv - 0.5) * 2.0;
  float vignette = 1.0 - smoothstep(0.65, 1.0, edgeDist);
  base = mix(base, base * 1.04, (1.0 - vignette) * 0.25);
  base = clamp(base, vec3(0.0), vec3(1.0));
  gl_FragColor = vec4(base, uOpacity);
}
`,
  particlesVert: `
uniform float uTime;
uniform float uTurbulence;
uniform float uDisplacementStrength;
uniform float uBreathSpeed;

varying float vNoise;

vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 permute(vec4 x) { return mod289(((x * 34.0) + 1.0) * x); }
vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }

float snoise(vec3 v) {
  const vec2 C = vec2(1.0/6.0, 1.0/3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - D.yyy;
  i = mod289(i);
  vec4 p = permute(permute(permute(
    i.z + vec4(0.0, i1.z, i2.z, 1.0))
    + i.y + vec4(0.0, i1.y, i2.y, 1.0))
    + i.x + vec4(0.0, i1.x, i2.x, 1.0));
  float n_ = 0.142857142857;
  vec3 ns = n_ * D.wyz - D.xzx;
  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);
  vec4 x = x_ * ns.x + ns.yyyy;
  vec4 y = y_ * ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0) * 2.0 + 1.0;
  vec4 s1 = floor(b1) * 2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw*sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw*sh.zzww;
  vec3 p0 = vec3(a0.xy, h.x);
  vec3 p1 = vec3(a0.zw, h.y);
  vec3 p2 = vec3(a1.xy, h.z);
  vec3 p3 = vec3(a1.zw, h.w);
  vec4 norm = taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2,p2), dot(p3,p3)));
  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
  vec4 m = max(0.6 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0);
  m = m * m;
  return 42.0 * dot(m * m, vec4(dot(p0,x0), dot(p1,x1), dot(p2,x2), dot(p3,x3)));
}

void main() {
  float t = uTime * (0.08 + uBreathSpeed * 0.05);
  float freq = 0.22 + uTurbulence * 0.18;
  float amp = 0.6 + uDisplacementStrength * 0.6;
  float n = snoise(vec3(position.x * freq, position.y * freq, position.z * freq + t));
  vNoise = n;
  vec3 newPos = position + normal * n * amp;
  vec4 mv = modelViewMatrix * vec4(newPos, 1.0);
  gl_PointSize = (8.0 + 4.0 * n) * (10.0 / -mv.z);
  gl_Position = projectionMatrix * mv;
}
`,
  particlesFrag: `
uniform vec3 uColor1;
uniform vec3 uColor2;
uniform vec3 uColor3;
uniform float uOpacity;
uniform float uTurbulence;
uniform float uHueShift;
uniform float uTimeRatio;

varying float vNoise;

vec3 shiftHue(vec3 color, float shift) {
  vec3 k = vec3(0.57735);
  float angle = shift * 6.28318;
  float c = cos(angle);
  float s = sin(angle);
  return color * c + cross(k, color) * s + k * dot(k, color) * (1.0 - c);
}

void main() {
  vec2 xy = gl_PointCoord.xy - vec2(0.5);
  float dist = length(xy);
  if (dist > 0.5) discard;
  vec3 c1 = shiftHue(uColor1, uHueShift);
  vec3 c2 = shiftHue(uColor2, uHueShift);
  vec3 base = mix(c2, c1, vNoise * 0.5 + 0.5);
  base = mix(base, uColor3, smoothstep(0.3, 0.9, vNoise) * 0.6);
  float urgency = 1.0 - uTimeRatio;
  base = mix(base, uColor3, urgency * 0.35);
  base += c1 * smoothstep(0.4, 0.9, vNoise) * uTurbulence * 0.15;
  float alpha = (0.5 - dist) * 2.0;
  alpha *= smoothstep(-0.8, 0.4, vNoise);
  alpha *= uOpacity;
  gl_FragColor = vec4(base, alpha);
}
`,
}
