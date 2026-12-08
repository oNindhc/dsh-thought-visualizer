/**
 * Authored tail of the client bundle (appended after the inlined Three.js IIFE
 * by build-client.ps1). Mirrors the oNin Hermes-Web-UI Home page layout:
 *
 *  - the 3D stage is a BACKGROUND layer: a fixed div at z-index:-1 inserted as
 *    the body's first child, under every piece of app content, so it can never
 *    cover text. The page background moves to <html> and the app surface tokens
 *    become translucent so the stage shows through;
 *  - the display phase machine is the reference's: wait MIN_THINKING_MS then
 *    `thinking`; after it stops, `settling` for SETTLING_DURATION, then `idle`;
 *  - the four reference palettes are written as CSS variables.
 */
window.__ModuleLoader__.load({
  id: '@local/dsh-think-3d',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useState, useEffect } = React

    const BUNDLE = globalThis.THINK3D || {}
    const Think3D = BUNDLE.Think3D
    // Only these two styles are exposed in the picker: `lattice` and
    // `particles` are still implemented in the engine but their effects are not
    // right yet, so they stay hidden until fixed (add them back here).
    const STYLES = ['blob', 'metamorph']
    const DEFAULT_STYLE = 'blob'
    const normalizeStyle = (value) => (STYLES.indexOf(value) >= 0 ? value : DEFAULT_STYLE)

    const NS = 'dsh-think-3d'
    const LS_THEME = 'dsh-think-3d:theme'
    const LS_STYLE = 'dsh-think-3d:style'
    const MIN_THINKING_MS = 700
    // Reference value: the settling phase lasts 1500ms before returning to idle.
    const SETTLING_DURATION = 1500
    // Reference values, verbatim: density 1.4, turbulence 0.8.
    const DENSITY = 1.4
    const TURBULENCE = 0.8
    const HUE_SHIFT = 0

    // Verbatim copy of the reference project's src/types/theme.ts THEMES.
    const THEMES = [
      { name: 'glacier', label: 'GL', color1: '#3AA8D8', color2: '#7DD3F0', color3: '#FFFFFF',
        panelDark: '#0D1B24', panelMid: '#1A3A4D', panelLight: '#A0D4EC', textMuted: '#5A8FA8' },
      { name: 'mint', label: 'MT', color1: '#38B88A', color2: '#7EE0B8', color3: '#FFFFFF',
        panelDark: '#0D2018', panelMid: '#1A4535', panelLight: '#A0E0C8', textMuted: '#5A9C7A' },
      { name: 'sunny', label: 'SN', color1: '#D89430', color2: '#F0C070', color3: '#FFFFFF',
        panelDark: '#1C180D', panelMid: '#4A3D1A', panelLight: '#E8D0A0', textMuted: '#A08850' },
      { name: 'sakura', label: 'SK', color1: '#D07090', color2: '#E8A0B8', color3: '#FFFFFF',
        panelDark: '#1C1018', panelMid: '#4A2538', panelLight: '#E8C0D0', textMuted: '#A07088' },
    ]

    const DICT = {
      en: {
        label: '3D thinking', theme: 'Palette', style: '3D style',
        'style.blob': 'Blob', 'style.lattice': 'Lattice',
        'style.metamorph': 'Metamorph', 'style.particles': 'Particles',
        noWebgl: 'WebGL unavailable',
      },
      zh: {
        label: '3D 思考', theme: '主题配色', style: '3D 风格',
        'style.blob': '液滴', 'style.lattice': '晶格',
        'style.metamorph': '形变', 'style.particles': '粒子',
        noWebgl: 'WebGL 不可用',
      },
    }

    function readLS(key, fallback) {
      try { return localStorage.getItem(key) || fallback } catch { return fallback }
    }
    function writeLS(key, value) {
      try { localStorage.setItem(key, value) } catch { /* ignore */ }
    }
    const themeByName = (name) => THEMES.find((x) => x.name === name) || THEMES[0]

    function rgba(hex, alpha) {
      const m = /^#?([0-9a-f]{6})$/i.exec(hex)
      if (!m) return hex
      const n = parseInt(m[1], 16)
      return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + alpha + ')'
    }

    // ───────────────────────── shared preference store ─────────────────────────
    const prefs = {
      theme: readLS(LS_THEME, 'glacier'),
      // A previously stored style may be one the picker no longer offers.
      style: normalizeStyle(readLS(LS_STYLE, DEFAULT_STYLE)),
    }
    const prefListeners = new Set()
    function setPrefs(patch) {
      if (patch.style !== undefined) patch.style = normalizeStyle(patch.style)
      Object.assign(prefs, patch)
      writeLS(LS_THEME, prefs.theme)
      writeLS(LS_STYLE, prefs.style)
      for (const fn of prefListeners) { try { fn() } catch { /* ignore */ } }
    }
    function usePrefs() {
      const [, bump] = useState(0)
      useEffect(() => {
        const fn = () => bump((n) => n + 1)
        prefListeners.add(fn)
        return () => { prefListeners.delete(fn) }
      }, [])
      return prefs
    }

    // ───────────────────────── palette → page CSS variables ─────────────────────────
    // The reference writes six variables on documentElement. We write the same six,
    // plus the DSH tokens. The app's base surface becomes transparent (the page
    // colour lives on <html>) so the background stage is visible under content;
    // raised surfaces stay translucent, as the reference's panels do.
    // Only the reference's own six variables are published, and only the 3D
    // stage reads them. DSH's own surface/label tokens are deliberately NOT
    // touched: the page keeps whatever theme the user configured.
    function themeStyleTag(theme) {
      const decls = {
        '--panel-dark': theme.panelDark,
        '--panel-mid': theme.panelMid,
        '--panel-light': theme.panelLight,
        '--accent': theme.color1,
        '--accent-soft': theme.color2,
        '--text-muted': theme.textMuted,
      }
      return ':root{' + Object.keys(decls).map((k) => k + ':' + decls[k] + ';').join('') + '}'
    }

    // ───────────────────────── inline stage under the view tabs ─────────────────────────
    // Anchored just below the conversation / trajectory tab strip, sized as a
    // small panel so it occupies the empty band above the message flow instead
    // of covering text.
    //
    // The reference model, scaled down: identical geometry (96 segments),
    // density, turbulence and camera FOV. Only the stage and the camera distance
    // shrink, so the ball spans ~150px here instead of the reference's ~335px
    // while every shape parameter stays the same.
    function startStage() {
      const SIZE = 280
      // Nudge right of the tab strip's centre line, as requested.
      const OFFSET_X = 28
      const host = document.createElement('div')
      host.className = 'dsh-think-3d-stage'
      host.setAttribute('aria-hidden', 'true')
      host.style.cssText = 'position:fixed;width:' + SIZE + 'px;height:' + SIZE + 'px;'
        + 'z-index:2;pointer-events:none;opacity:0;'
        + 'transition:opacity 900ms ease-out,filter 400ms ease-out;'
        + 'will-change:left,top,filter;'
      document.body.appendChild(host)

      let engine = null
      try {
        engine = new Think3D(host, {
          style: prefs.style, paletteName: prefs.theme,
          density: DENSITY, turbulence: TURBULENCE, hueShift: HUE_SHIFT,
          // Camera distance chosen so the ball spans ~147px of the 280px stage
          // (~3.1px of geometry per band at 96 segments). Geometric detail only
          // reads as smooth once each band has a few pixels behind it, so this
          // is the lever that matters — not the segment count.
          cameraZ: 5.98,
          // The on-screen banner reads engine.stats() directly, so the console
          // stream stays off; flip this to true when digging into the engine.
          debug: false,
        })
        engine.mount()
        engine.setPhase('idle')
      } catch (err) {
        globalThis.console && console.error('[dsh-think-3d] WebGL init failed:', err)
        engine = null
      }

      // The reference keeps its canvas on screen at all times; only its
      // liveliness changes with the phase.
      const PRESENCE = { idle: 0.85, thinking: 1, settling: 0.85 }
      const DURATION = { idle: SETTLING_DURATION, thinking: MIN_THINKING_MS, settling: SETTLING_DURATION }

      let phase = 'idle'
      let pending = null
      let settling = null
      let leaving = null
      let scheduled = false

      // ── anchor: the conversation/trajectory tab strip ──
      // The sphere only exists inside a conversation that renders that strip; a
      // blank New Session has no anchor, so the stage stays hidden there.
      const tabsEl = () => document.querySelector('[data-conversation-tabs]')
        || document.querySelector('[role="tablist"]')
        || document.querySelector('[data-chat-flow]')

      let shown = false
      const setShown = (on) => {
        if (shown === on) return
        shown = on
        host.style.transition = 'opacity 700ms ease-out'
        host.style.opacity = on ? String(PRESENCE[phase]) : '0'
      }

      const place = () => {
        const el = tabsEl()
        if (el) {
          const r = el.getBoundingClientRect()
          if (r.width !== 0 || r.height !== 0) {
            const left = r.left + r.width / 2 - SIZE / 2 + OFFSET_X
            host.style.left = Math.round(Math.max(4, left)) + 'px'
            host.style.top = Math.round(Math.max(4, r.bottom + 10)) + 'px'
            setShown(true)
            return true
          }
        }
        // No strip (blank New Session): hide, and keep polling for the strip.
        setShown(false)
        return false
      }
      place()

      const commit = (next) => {
        if (phase === next) return
        phase = next
        if (engine) engine.setPhase(next)
        if (!shown) return
        host.style.transition = 'opacity ' + DURATION[next] + 'ms ease-out'
        host.style.opacity = String(PRESENCE[next])
      }

      // ── "is this session generating right now?" ──
      // NOT the process header: DSH keeps every past turn's process group in the
      // flow, and its data-process-activity keeps the last activity it had. A
      // historical turn that ended on "thinking" therefore leaves that attribute
      // in the DOM forever, which made the sphere think forever.
      // The composer is the authoritative source:
      //   data-sending   → input phase is "sending"
      //   stop glyph     → the primary action rendered the stop square
      // Both exist only while the current turn is in flight.
      const composerCard = () => document.querySelector('[data-composer-card]')
      const isGenerating = () => {
        if (document.querySelector('[data-sending]')) return true
        const card = composerCard()
        return !!(card && card.querySelector('button svg rect'))
      }

      const evaluate = () => {
        scheduled = false
        if (isGenerating()) {
          if (leaving) { clearTimeout(leaving); leaving = null }
          if (settling) { clearTimeout(settling); settling = null }
          if (phase === 'settling') { commit('thinking'); return }
          if (phase === 'idle' && !pending) {
            pending = setTimeout(() => {
              pending = null
              if (isGenerating()) commit('thinking')
            }, MIN_THINKING_MS)
          }
          return
        }
        if (pending) { clearTimeout(pending); pending = null }
        if (phase === 'thinking' && !leaving && !settling) {
          // DSH dips out of "thinking" between tool steps. Reacting to every dip
          // would drag the sphere back to the middle before it ever reaches the
          // active look, so leaving the phase is held briefly.
          leaving = setTimeout(() => {
            leaving = null
            if (isGenerating()) return
            commit('settling')
            settling = setTimeout(() => { settling = null; commit('idle') }, SETTLING_DURATION)
          }, 260)
        }
      }
      const schedule = () => {
        if (scheduled) return
        scheduled = true
        setTimeout(evaluate, 60)
      }

      const sync = () => {
        if (!engine) return
        engine.setStyle(prefs.style)
        engine.setPalette(prefs.theme, false)
      }
      prefListeners.add(sync)

      evaluate()
      const mo = new MutationObserver(schedule)
      mo.observe(document, {
        subtree: true, childList: true, attributes: true,
        attributeFilter: ['data-process-activity'],
      })

      // The tab strip is mounted asynchronously and is rebuilt when the active
      // view changes, so reposition (and toggle visibility) on layout changes
      // plus a light poll. Visibility follows the anchor: no strip → hidden.
      let placeQueued = false
      const queuePlace = () => {
        if (placeQueued) return
        placeQueued = true
        setTimeout(() => { placeQueued = false; place() }, 100)
      }
      window.addEventListener('resize', queuePlace, { passive: true })
      window.addEventListener('scroll', queuePlace, { passive: true, capture: true })
      const poll = setInterval(place, 1200)

      return () => {
        clearInterval(poll)
        prefListeners.delete(sync)
        mo.disconnect()
        window.removeEventListener('resize', queuePlace)
        window.removeEventListener('scroll', queuePlace, true)
        if (pending) clearTimeout(pending)
        if (settling) clearTimeout(settling)
        if (leaving) clearTimeout(leaving)
        if (engine) { try { engine.dispose() } catch { /* ignore */ } }
        host.remove()
      }
    }

    // ───────────────────────── sidebar control ─────────────────────────
    function SidebarEntry(props) {
      const { theme, style } = usePrefs()
      const t = props.t
      const wide = props.wide !== false
      const current = themeByName(theme)

      const swatch = (th) => h('button', {
        key: th.name,
        type: 'button',
        title: th.name,
        onClick: () => setPrefs({ theme: th.name }),
        style: {
          width: 22, height: 22, padding: 0, borderRadius: 5, cursor: 'pointer',
          border: theme === th.name ? '2px solid ' + th.panelLight : '1px solid rgba(255,255,255,.25)',
          background: 'linear-gradient(135deg,' + th.color1 + ',' + th.color2 + ')',
        },
      })

      const chip = (name) => h('button', {
        key: name,
        type: 'button',
        title: t('style.' + name),
        onClick: () => setPrefs({ style: name }),
        style: {
          padding: '4px 14px', fontSize: 12.5, lineHeight: '18px', borderRadius: 999,
          cursor: 'pointer', whiteSpace: 'nowrap',
          border: '1px solid ' + (style === name ? current.color1 : 'rgba(255,255,255,.22)'),
          background: style === name ? current.color1 : 'transparent',
          color: style === name ? '#fff' : current.textMuted,
        },
      }, t('style.' + name))

      return h('div', {
        className: 'dsh-think-3d-sidebar',
        title: t('label'),
        style: { display: 'flex', flexDirection: 'column', gap: 6, padding: '4px 6px', minWidth: 0 },
      },
        h('div', {
          style: {
            display: 'flex', gap: 5, alignItems: 'center',
            justifyContent: wide ? 'flex-start' : 'center',
          },
        }, THEMES.map(swatch)),
        wide ? h('div', { style: { display: 'flex', gap: 4, flexWrap: 'wrap' } },
          STYLES.map(chip)) : null,
      )
    }

    // ───────────────────────── plugin ─────────────────────────
    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        let t = (k) => k
        try {
          ctx.effect(() => ctx.locale.register(NS, DICT), NS + ': dictionaries')
          const bound = ctx.locale.bind(NS)
          t = (k) => { try { return bound(k) } catch { return k } }
        } catch (err) {
          globalThis.console && console.error('[dsh-think-3d] locale setup failed:', err)
        }

        ctx.effect(() => {
          const styleEl = document.createElement('style')
          styleEl.setAttribute('data-plugin', '@local/dsh-think-3d')
          styleEl.setAttribute('data-plugin-css', NS + ':palette')
          document.head.appendChild(styleEl)
          const sync = () => { styleEl.textContent = themeStyleTag(themeByName(prefs.theme)) }
          sync()
          prefListeners.add(sync)
          return () => { prefListeners.delete(sync); styleEl.remove() }
        }, NS + ': palette')

        // Background stage under all content.
        ctx.effect(() => startStage(), NS + ': stage')

        // Palette + style control at the sidebar foot.
        try {
          ctx.slots.inject('sidebar.footer.action', () => ctx.slots.register({
            name: 'sidebar.footer.action',
            id: 'dsh-think-3d',
            order: 90,
            label: () => t('label'),
          }, (props) => h(SidebarEntry, Object.assign({}, props, { t }))))
        } catch (err) {
          globalThis.console && console.error('[dsh-think-3d] sidebar register failed:', err)
        }

        globalThis.console && console.info('[dsh-think-3d] applied')
      },
    }
  },
})
