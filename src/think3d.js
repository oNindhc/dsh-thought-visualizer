// Vanilla Three.js port of the oNin Hermes-Web-UI MorphCanvas.
// Self-contained: builds a renderer on an offscreen canvas, drives the
// four procedural styles (blob / lattice / metamorph / particles) with the
// ported GLSL, tracks global mouse, and exposes a tiny imperative API.
//
// Exposed on `globalThis.THINK3D` by the bundled chunk so the plugin's
// `client.js` factory can `require('./think3d-chunk.js')` (via the client
// module table) and pick up the registered export.
import * as THREE from 'three'
import { SHADERS } from './shaders.js'

// ── global mouse tracking (window-level, works even when canvas is pointer-events:none) ──
const gMouse = { x: 0, y: 0 }
if (typeof window !== 'undefined') {
  window.addEventListener('mousemove', (e) => {
    gMouse.x = (e.clientX / window.innerWidth) * 2 - 1
    gMouse.y = -((e.clientY / window.innerHeight) * 2 - 1)
  }, { passive: true })
}

// ── theme palettes (light / dark variants of the reference's glacier/mint/sunny/sakura) ──
export const PALETTES = {
  glacier: { color1: '#3AA8D8', color2: '#7DD3F0', color3: '#FFFFFF', bg: '#0D1B24' },
  mint:    { color1: '#38B88A', color2: '#7EE0B8', color3: '#FFFFFF', bg: '#0D2018' },
  sunny:   { color1: '#D89430', color2: '#F0C070', color3: '#FFFFFF', bg: '#1C180D' },
  sakura:  { color1: '#D07090', color2: '#E8A0B8', color3: '#FFFFFF', bg: '#1C1018' },
}
// Dark-mode re-tuned palettes: brighter primary, softer secondary, near-black
// background so the 3D glow reads against a dark UI without a light halo.
const DARK_OVERRIDES = {
  glacier: { color1: '#5FC8F5', color2: '#A6E4FF', bg: '#070D14' },
  mint:    { color1: '#5FE0B0', color2: '#A6F0D8', bg: '#05120E' },
  sunny:   { color1: '#F5B84A', color2: '#FFD68A', bg: '#14100A' },
  sakura:  { color1: '#F58AB8', color2: '#FFC0DA', bg: '#160A10' },
}

function resolvePalette(name, dark) {
  const base = PALETTES[name] || PALETTES.glacier
  if (dark) {
    const o = DARK_OVERRIDES[name] || DARK_OVERRIDES.glacier
    return { ...base, color1: o.color1, color2: o.color2, bg: o.bg }
  }
  return base
}

// ── tessellation ──
// The reference renders into a full-height backdrop, where its sphere spans
// ~350px; one 96-segment band is then ~3.6px wide and the noise displacement
// reads as soft swells. On this 200px stage the same sphere spans ~120px, so
// 96 bands put ~1.25px of geometry under each pixel and the high-frequency fbm
// octaves land as visible spikes ("frizzy"). Segments are chosen to keep about
// one band per 3px of on-screen sphere diameter instead.
export const THINK3D_STYLES = ['blob', 'lattice', 'metamorph', 'particles']

// ── tessellation ──
// The sphere carries fbm noise whose feature size is ~0.86 world units, i.e.
// roughly 23 noise periods around its 20-unit circumference. Reproducing that
// shape needs ~4 samples per period, so 96 segments is the reference's value
// and is NOT reducible: fewer segments undersample the noise and the sphere
// turns into a lumpy polyhedron (looks "wrong"), even though it stops looking
// spiky. Anti-spike quality therefore comes from the ball's on-screen size, not
// from lowering this number.
const SPHERE_SEGMENTS = 96
const METAMORPH_DETAIL = 60

// ── settling ramp ──
// `settle` (s) is the single value every phase-driven effect reads: 0 = calm,
// 1 = fully thinking. These are the reference's own useSettling() speeds
// verbatim — deviation here is what makes idle feel restless, because s keeps
// a non-zero tail (and therefore keeps the speed-up alive) for too long.
const SETTLE_SPEED = { thinking: 0.012, settling: 0.003, idle: 0.03 }

// Build one mesh for a style. Returns { mesh, points, uniforms, group, dispose }.
function buildMesh(style, palette, params) {
  const uniforms = {
    uTime: { value: 0 }, uTurbulence: { value: params.turbulence },
    uColor1: { value: new THREE.Color(palette.color1) },
    uColor2: { value: new THREE.Color(palette.color2) },
    uColor3: { value: new THREE.Color(palette.color3) },
    uOpacity: { value: 0.88 }, uDisplacementStrength: { value: params.density },
    uHueShift: { value: params.hueShift }, uBreathSpeed: { value: 1.0 }, uTimeRatio: { value: 1 },
  }

  if (style === 'blob') {
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(3.2, SPHERE_SEGMENTS, SPHERE_SEGMENTS),
      new THREE.ShaderMaterial({
        vertexShader: SHADERS.blobVert, fragmentShader: SHADERS.blobFrag,
        // depthWrite must stay at its default (true): with a DoubleSide
        // translucent shell, disabling it exposes the far wall, whose normals
        // face away from the camera and therefore render as a differently
        // coloured, motion-inverted second surface.
        uniforms, transparent: true, side: THREE.DoubleSide,
      }),
    )
    mesh.scale.setScalar(0.32)
    return { mesh, group: mesh, uniforms, dispose: () => { mesh.geometry.dispose(); mesh.material.dispose() } }
  }
  if (style === 'lattice') {
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(3.2, SPHERE_SEGMENTS, SPHERE_SEGMENTS),
      new THREE.ShaderMaterial({
        vertexShader: SHADERS.latticeVert, fragmentShader: SHADERS.latticeFrag,
        uniforms, transparent: true, side: THREE.DoubleSide,
      }),
    )
    mesh.scale.setScalar(0.45)
    return { mesh, group: mesh, uniforms, dispose: () => { mesh.geometry.dispose(); mesh.material.dispose() } }
  }
  if (style === 'metamorph') {
    const group = new THREE.Group()
    const solid = new THREE.Mesh(
      new THREE.IcosahedronGeometry(3.2, METAMORPH_DETAIL),
      new THREE.ShaderMaterial({
        vertexShader: SHADERS.metamorphVert, fragmentShader: SHADERS.metamorphFrag,
        uniforms, transparent: true, side: THREE.DoubleSide,
      }),
    )
    const wire = new THREE.Mesh(
      new THREE.IcosahedronGeometry(3.22, 4),
      new THREE.MeshBasicMaterial({ color: '#ffffff', wireframe: true, transparent: true, opacity: 0.18 }),
    )
    group.add(solid)
    group.add(wire)
    group.scale.setScalar(0.32)
    return {
      mesh: solid, group, uniforms,
      dispose: () => {
        solid.geometry.dispose(); solid.material.dispose()
        wire.geometry.dispose(); wire.material.dispose()
      },
    }
  }
  // particles
  const group = new THREE.Group()
  const points = new THREE.Points(
    new THREE.TorusKnotGeometry(2, 0.65, 220, 48),
    new THREE.ShaderMaterial({
      vertexShader: SHADERS.particlesVert, fragmentShader: SHADERS.particlesFrag,
      uniforms, transparent: true, depthWrite: false,
    }),
  )
  points.scale.set(1, 1.4, 0.8)
  group.add(points)
  const debrisCount = 600
  const debrisGeo = new THREE.BufferGeometry()
  const debrisPos = new Float32Array(debrisCount * 3)
  for (let i = 0; i < debrisCount * 3; i++) debrisPos[i] = (Math.random() - 0.5) * 14
  debrisGeo.setAttribute('position', new THREE.BufferAttribute(debrisPos, 3))
  const debrisMat = new THREE.PointsMaterial({ size: 0.04, color: palette.color3, transparent: true, opacity: 0.35, sizeAttenuation: true })
  group.add(new THREE.Points(debrisGeo, debrisMat))
  group.scale.setScalar(0.34)
  return {
    mesh: points, group, uniforms,
    dispose: () => {
      points.geometry.dispose(); points.material.dispose()
      debrisGeo.dispose(); debrisMat.dispose()
    },
  }
}

function sceneLights(palette) {
  const scene = new THREE.Scene()
  scene.add(new THREE.AmbientLight(0xffffff, 0.7))
  const spot = new THREE.SpotLight(0xffffff, 1.2)
  spot.position.set(10, 10, 10); spot.angle = 0.3; spot.penumbra = 1; spot.castShadow = false
  scene.add(spot)
  const p1 = new THREE.PointLight(new THREE.Color(palette.color2), 0.35)
  p1.position.set(-10, -10, -5)
  const p2 = new THREE.PointLight(new THREE.Color(palette.color2), 0.25)
  p2.position.set(10, -5, 10)
  const p3 = new THREE.PointLight(0xFFFFFF, 0.2)
  p3.position.set(0, 10, 0)
  const p4 = new THREE.PointLight(new THREE.Color(palette.color1), 0.15)
  p4.position.set(0, 0, -8)
  scene.add(p1, p2, p3, p4)
  return scene
}

export class Think3D {
  constructor(container, options = {}) {
    this.container = container
    this.style = options.style || 'blob'
    this.paletteName = options.paletteName || 'glacier'
    this.dark = options.dark === true
    this.params = {
      density: options.density ?? 0.6,
      turbulence: options.turbulence ?? 0.5,
      hueShift: options.hueShift ?? 0,
    }
    // Distance of the camera from the origin. The reference always renders into
    // a full-height backdrop (7.5); a small inline box needs a closer camera so
    // the sphere still fills it.
    this.cameraZ = options.cameraZ ?? 7.5
    this.debug = options.debug === true
    this.phase = 'idle'
    this.settle = 0
    this.mouseTilt = { x: 0, y: 0 }
    this.scaleRef = 0.32
    this.disposables = []
    this._raf = 0
    this._clock = 0
    // NOTE: no _build() here — the canvas is created in mount(), so a caller may
    // adjust style/palette before mounting without allocating an orphan renderer.
  }

  _palette() {
    return resolvePalette(this.paletteName, this.dark)
  }

  _build() {
    const c = this._canvas
    this.renderer = new THREE.WebGLRenderer({
      canvas: c, antialias: true, alpha: true, powerPreference: 'high-performance',
    })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    this.scene = sceneLights(this._palette())
    this.camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100)
    this.camera.position.set(0, 0, this.cameraZ)
    this._buildActive()
  }

  _buildActive() {
    if (!this.scene) return
    if (this._active) {
      // Detach BEFORE disposing. A disposed geometry or material left in the
      // scene graph keeps being submitted, so the previous style would still be
      // drawn underneath the new one — styles then smear together instead of
      // replacing each other.
      this.scene.remove(this._active.group)
      try { this._active.dispose() } catch { /* ignore */ }
      this._active = null
    }
    const active = buildMesh(this.style, this._palette(), this.params)
    this.scene.add(active.group)
    this._active = active
    this.scaleRef = this.style === 'lattice' ? 0.45 : this.style === 'particles' ? 0.34 : 0.32
  }

  mount() {
    if (!this._canvas) {
      const c = document.createElement('canvas')
      c.setAttribute('aria-hidden', 'true')
      c.style.cssText = 'display:block;width:100%;height:100%;pointer-events:none;'
      this.container.appendChild(c)
      this._canvas = c
      this._resizeObserver = new ResizeObserver(() => this._resize())
      this._resizeObserver.observe(this.container)
    }
    this._build()
    this._resize()
    this._last = performance.now()
    const loop = (now) => {
      const d = Math.min(0.05, (now - this._last) / 1000)
      this._last = now
      this._tick(d)
      this._raf = requestAnimationFrame(loop)
    }
    this._raf = requestAnimationFrame(loop)
  }

  _resize() {
    if (!this._canvas || !this.renderer) return
    const w = this.container.clientWidth || 240
    const h = this.container.clientHeight || 240
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / Math.max(h, 1)
    this.camera.updateProjectionMatrix()
  }

  _tick(d) {
    if (!this._active) return
    this.settle = THREE.MathUtils.lerp(
      this.settle,
      this.phase === 'thinking' ? 1 : 0,
      SETTLE_SPEED[this.phase] ?? SETTLE_SPEED.idle,
    )
    const s = this.settle
    const m = this._active.uniforms
    // Every time constant below is the reference's own. The state difference is
    // carried by amplitude, not by re-timing the clock: turbulence already
    // scales the shaders' internal noise rate (noiseTime = uTime * (0.1 +
    // uTurbulence * 0.2)), which is how the reference makes thinking "flow
    // faster" without disturbing the idle look.
    m.uTime.value += d
    const targetTurb = this.params.turbulence * (0.25 + (0.8 + s * 0.5 - 0.25) * Math.min(1, s * 6))
    m.uTurbulence.value = THREE.MathUtils.lerp(m.uTurbulence.value, targetTurb, 0.018)
    m.uDisplacementStrength.value = this.params.density
    m.uHueShift.value = this.params.hueShift
    m.uBreathSpeed.value = 1
    m.uTimeRatio.value = 1

    if (this.style === 'blob' || this.style === 'metamorph') {
      this.mouseTilt.x = THREE.MathUtils.lerp(this.mouseTilt.x, gMouse.x * 0.8, 0.08)
      this.mouseTilt.y = THREE.MathUtils.lerp(this.mouseTilt.y, gMouse.y * 0.6, 0.08)
      // Reference shape: 0.30 calm, 0.32 + shimmer while thinking. The ramp is
      // eased in so the 0.02 lift is not a visible step at low s.
      const breathe = 0.30 + 0.02 * Math.min(1, s * 6)
        + Math.sin(m.uTime.value * 0.35) * 0.018 * s
      this.scaleRef = THREE.MathUtils.lerp(this.scaleRef, breathe, 0.03)
      this._active.group.scale.setScalar(this.scaleRef)
      this._active.group.rotation.y += d * (0.012 + s * 0.025)
      this._active.group.rotation.x = Math.sin(m.uTime.value * 0.08) * 0.04 * s
      this._active.group.rotation.y += this.mouseTilt.x * d
      this._active.group.rotation.x += this.mouseTilt.y * d
    } else if (this.style === 'lattice') {
      const breathe = s > 0.1 ? 0.435 + Math.sin(m.uTime.value * 0.25) * 0.015 * s : 0.42
      this.scaleRef = THREE.MathUtils.lerp(this.scaleRef, breathe, 0.03)
      this._active.group.scale.setScalar(this.scaleRef)
      this._active.group.rotation.y += d * (0.008 + s * 0.008)
      this._active.group.rotation.x = Math.sin(m.uTime.value * 0.05) * 0.02
    } else if (this.style === 'particles') {
      const breathe = s > 0.1 ? 0.325 + Math.sin(m.uTime.value * 0.22) * 0.01 * s : 0.32
      this.scaleRef = THREE.MathUtils.lerp(this.scaleRef, breathe, 0.03)
      this._active.group.scale.setScalar(this.scaleRef)
      // Same window-level mouse follow the reference applies to this style.
      this.mouseTilt.x = THREE.MathUtils.lerp(this.mouseTilt.x, gMouse.x * 0.8, 0.08)
      this.mouseTilt.y = THREE.MathUtils.lerp(this.mouseTilt.y, gMouse.y * 0.6, 0.08)
      const g = this._active.group
      const turn = s > 0.1 ? 0.04 : 0.03
      g.rotation.y += turn * (this.mouseTilt.x - g.rotation.y)
      g.rotation.x += turn * (this.mouseTilt.y - g.rotation.x)
    }
    if (this.debug) {
      this._dbgFrames = (this._dbgFrames || 0) + 1
      if (this._dbgFrames % 40 === 0) {
        globalThis.console && console.info(
          '[think3d] phase=' + this.phase
          + ' s=' + s.toFixed(2)
          + ' scale=' + this.scaleRef.toFixed(3)
          + ' turb=' + m.uTurbulence.value.toFixed(2),
        )
      }
    }
    this.renderer.render(this.scene, this.camera)
  }

  setStyle(style) {
    if (THINK3D_STYLES.indexOf(style) === -1) style = 'blob'
    if (style === this.style) return
    this.style = style
    this._buildActive()
  }

  setPhase(phase) {
    this.phase = phase
  }

  /** Live state for on-screen diagnostics. */
  stats() {
    const m = this._active && this._active.uniforms
    return {
      phase: this.phase,
      s: this.settle,
      scale: this.scaleRef,
      turb: m ? m.uTurbulence.value : 0,
      timeRatio: m ? m.uTimeRatio.value : 0,
      w: this._canvas ? this._canvas.clientWidth : 0,
      h: this._canvas ? this._canvas.clientHeight : 0,
    }
  }

  setPalette(name, dark) {
    const nextDark = dark === true
    if (this.paletteName === name && this.dark === nextDark) return
    this.paletteName = name
    this.dark = nextDark
    this._buildActive()
  }

  dispose() {
    cancelAnimationFrame(this._raf)
    if (this._resizeObserver) { this._resizeObserver.disconnect(); this._resizeObserver = null }
    if (this._active) {
      if (this.scene) this.scene.remove(this._active.group)
      try { this._active.dispose() } catch { /* ignore */ }
      this._active = null
    }
    if (this.scene) { this.scene.clear(); this.scene = null }
    if (this._canvas) { this._canvas.remove(); this._canvas = null }
    if (this.renderer) { this.renderer.dispose(); this.renderer = null }
  }
}

// Register on globalThis so the bundled chunk can be consumed by the
// plugin's `client.js` factory via the client module table.
if (typeof globalThis !== 'undefined') {
  globalThis.THINK3D = { Think3D, THINK3D_STYLES, PALETTES }
}
