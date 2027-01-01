import { useEffect, useRef, useState } from 'react'
import maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { LocateFixed } from 'lucide-react'
import { tr } from '../i18n/runtime.js'
import { useTheme } from '../theme/ThemeProvider'

// A real, zoomable map of Sri Lanka with no API key: OpenStreetMap data drawn by MapLibre,
// tiles from OpenFreeMap. It shows numbered stops, the road line between them, and a
// round photo pin for each place.
//
// stops:  [{ name, lat, lng }]            numbered in order
// line:   [[lng, lat], ...]               the road to draw (see lib/polyline.js)
// people: [{ id, name, lat, lng }]       who is sharing their place now; `me` is my own id
// places: [{ id, name, lat, lng, photo }] photo pins; picked ones get a coloured ring
const STYLE = import.meta.env.VITE_MAP_STYLE ?? 'https://tiles.openfreemap.org/styles/liberty'
const SRI_LANKA = [[79.45, 5.85], [82.0, 9.9]]

const HIDE_WITHIN = 46 // photos closer than this on the screen: the less known one becomes a dot

const emptyLine = { type: 'Feature', geometry: { type: 'LineString', coordinates: [] }, properties: {} }

export default function LiveMap({ stops = [], line = null, places = [], people = [], me = null, picked = [], onPlaceClick, padding = 60, pitch = 0, intro = false, cooperative = true, zoom = 11, world = false, className = '', label = 'Map of the places' }) {
  const box = useRef(null)
  const map = useRef(null)
  const stopMarkers = useRef([])
  const placeMarkers = useRef(new Map())
  const peopleMarkers = useRef(new Map())
  const click = useRef(onPlaceClick)
  click.current = onPlaceClick
  const { theme } = useTheme()
  const colour = useRef(theme.line)
  colour.current = theme.line
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(false)
  const moved = useRef(false) // the visitor moved the map: a resize must not take it back
  const [away, setAway] = useState(false)
  const fit = useRef(() => null)

  // ----- create the map once -----
  useEffect(() => {
    let m
    try {
      m = new maplibregl.Map({
        container: box.current,
        style: STYLE,
        ...(world ? { center: stops[0] ? [stops[0].lng, stops[0].lat] : [20, 20], zoom: stops[0] ? 5 : 1.2 } : { bounds: SRI_LANKA, fitBoundsOptions: { padding: 30 } }),
        pitch: intro ? 0 : pitch,
        maxPitch: 60,
        ...(world ? {} : { minZoom: 5.5, maxBounds: [[76.5, 3.5], [85, 12]] }),
        cooperativeGestures: cooperative,
        attributionControl: { compact: true },
        locale: {
          'CooperativeGesturesHandler.WindowsHelpText': tr('Hold Ctrl and scroll to zoom the map'),
          'CooperativeGesturesHandler.MacHelpText': tr('Hold ⌘ and scroll to zoom the map'),
          'CooperativeGesturesHandler.MobileHelpText': tr('Use two fingers to move the map'),
          'NavigationControl.ZoomIn': tr('Zoom in'), 'NavigationControl.ZoomOut': tr('Zoom out'), 'NavigationControl.ResetBearing': tr('North up'),
        },
      })
    } catch {
      setFailed(true)
      return
    }
    map.current = m
    m.getCanvas().setAttribute('aria-label', tr(label)) // two maps on one page need two names
    m.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right')
    m.on('movestart', (e) => { if (e.originalEvent) { moved.current = true; setAway(true) } })
    // Photos never sit on top of each other: the best known one stays, the rest wait as dots
    const tidy = () => {
      const kept = []
      const rank = [...placeMarkers.current.values()].sort((a, b) => (b.getElement().classList.contains('is-picked') - a.getElement().classList.contains('is-picked')) || a.rank - b.rank)
      for (const x of rank) {
        const at = m.project(x.getLngLat())
        const dot = kept.some((k) => Math.hypot(k.x - at.x, k.y - at.y) < HIDE_WITHIN)
        x.getElement().classList.toggle('is-dot', dot)
        x.at = at
        if (!dot) kept.push(at)
      }
      // A dot under a photo or on another dot adds nothing: it appears once there is room
      const dots = []
      for (const x of rank) {
        const el = x.getElement()
        const gone = el.classList.contains('is-dot') && (kept.some((k) => Math.hypot(k.x - x.at.x, k.y - x.at.y) < 30) || dots.some((k) => Math.hypot(k.x - x.at.x, k.y - x.at.y) < 18))
        el.classList.toggle('is-gone', gone)
        if (el.classList.contains('is-dot') && !gone) dots.push(x.at)
      }
    }
    m.tidy = tidy
    m.on('moveend', tidy)
    m.on('zoom', tidy)
    m.on('load', () => {
      m.addSource('route', { type: 'geojson', data: emptyLine })
      m.addLayer({ id: 'route-casing', type: 'line', source: 'route', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#ffffff', 'line-width': 9, 'line-opacity': 0.9 } })
      m.addLayer({ id: 'route', type: 'line', source: 'route', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': colour.current, 'line-width': 5 } })
      setReady(true)
    })
    const ro = new ResizeObserver(() => {
      m.resize()
      if (!moved.current) fit.current(0)
    })
    ro.observe(box.current)
    return () => {
      ro.disconnect()
      m.remove()
      map.current = null
    }
    // the map is created once; later changes go through the effects below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // ----- the road follows the chosen colours -----
  useEffect(() => {
    if (ready) map.current?.setPaintProperty('route', 'line-color', theme.line)
  }, [theme.line, ready])

  // ----- photo pins -----
  useEffect(() => {
    const m = map.current
    if (!m || !ready) return
    const wanted = new Set(places.map((p) => p.id ?? `${p.lat},${p.lng}`))
    for (const [id, marker] of placeMarkers.current) {
      if (!wanted.has(id)) {
        marker.remove()
        placeMarkers.current.delete(id)
      }
    }
    for (const p of places) {
      const id = p.id ?? `${p.lat},${p.lng}`
      let marker = placeMarkers.current.get(id)
      if (!marker) {
        const el = document.createElement('button')
        el.type = 'button'
        el.className = 'ylw-pin'
        // The list next to the map has the same places for keyboards and screen readers
        el.tabIndex = -1
        el.dataset.name = tr(p.name)
        el.setAttribute('aria-label', tr(p.name))
        if (p.photo) el.style.backgroundImage = `url("${p.photo}")`
        el.addEventListener('click', (e) => {
          e.stopPropagation()
          click.current?.(p)
        })
        marker = new maplibregl.Marker({ element: el }).setLngLat([p.lng, p.lat]).addTo(m)
        marker.rank = places.indexOf(p)
        placeMarkers.current.set(id, marker)
      }
      marker.getElement().classList.toggle('is-picked', picked.includes(id))
    }
    m.tidy()
  }, [places, picked, ready])

  // ----- the people of the group, who move -----
  useEffect(() => {
    const m = map.current
    if (!m || !ready) return
    const first = peopleMarkers.current.size === 0 && people.length > 0
    const here = new Set(people.map((p) => p.id))
    for (const [id, marker] of peopleMarkers.current) {
      if (!here.has(id)) {
        marker.remove()
        peopleMarkers.current.delete(id)
      }
    }
    for (const p of people) {
      const marker = peopleMarkers.current.get(p.id)
      if (marker) marker.setLngLat([p.lng, p.lat])
      else {
        const el = document.createElement('div')
        el.className = `ylw-person${p.id === me ? ' is-me' : p.warn ? ' is-warn' : p.driver ? ' is-driver' : ''}`
        el.textContent = p.id === me ? tr('You') : tr(p.name)
        const made = new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat([p.lng, p.lat]).addTo(m)
        el.setAttribute('aria-label', p.id === me ? tr('You') : tr(p.name))
        el.setAttribute('role', 'img')
        peopleMarkers.current.set(p.id, made)
      }
    }
    if (first) setTimeout(() => !moved.current && fit.current(0), 0)
  }, [people, me, ready])

  // ----- stops, the road line, and the camera -----
  useEffect(() => {
    const m = map.current
    if (!m || !ready) return
    stopMarkers.current.forEach((x) => x.remove())
    stopMarkers.current = stops.map((s, i) => {
      const el = document.createElement('div')
      el.className = 'ylw-stop'
      el.textContent = String(i + 1)
      el.title = tr(s.name)
      const marker = new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat([Number(s.lng), Number(s.lat)]).addTo(m)
      el.setAttribute('aria-label', `${i + 1}. ${tr(s.name)}`) // after addTo: the map writes its own "Map marker"
      return marker
    })
    const coords = line?.length > 1 ? line : stops.map((s) => [Number(s.lng), Number(s.lat)])
    m.getSource('route')?.setData(coords.length > 1 ? { ...emptyLine, geometry: { type: 'LineString', coordinates: coords } } : emptyLine)

    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.hasAttribute('data-calm')
    const pad = typeof padding === 'number' ? padding : { top: 60, bottom: 60, left: 60, right: 60, ...padding }
    fit.current = (ms) => {
      const time = (n) => (still ? 0 : ms ?? n)
      // People on the map matter more than the whole route
      const who = [...peopleMarkers.current.values()].map((x) => x.getLngLat())
      if (who.length) return m.fitBounds(who.reduce((acc, c) => acc.extend(c), new maplibregl.LngLatBounds(who[0], who[0])), { padding: pad, pitch, maxZoom: 13, duration: time(900) })
    if (coords.length > 1) {
      const b = coords.reduce((acc, c) => acc.extend(c), new maplibregl.LngLatBounds(coords[0], coords[0]))
      m.fitBounds(b, { padding: pad, pitch, maxZoom: 12.5, duration: time(1400) })
    } else if (stops.length === 1) {
      m.easeTo({ center: [Number(stops[0].lng), Number(stops[0].lat)], zoom, pitch, padding: pad, duration: time(1200) })
    } else if (places.length === 1) {
      m.easeTo({ center: [places[0].lng, places[0].lat], zoom, pitch, duration: 0 })
    } else if (places.length > 1 && !intro) {
      const b = places.reduce((acc, p) => acc.extend([p.lng, p.lat]), new maplibregl.LngLatBounds([places[0].lng, places[0].lat], [places[0].lng, places[0].lat]))
      m.fitBounds(b, { padding: pad, pitch, maxZoom: 12, duration: 0 })
    } else {
      // Nothing chosen yet: the whole island, tilted. On the home page this is the opening move.
      m.fitBounds(SRI_LANKA, { padding: pad, pitch, bearing: 0, duration: time(700) })
    }
    }
    moved.current = false
    setAway(false)
    fit.current()
    // stops and line are compared by content
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(stops.map((s) => [s.lat, s.lng])), line?.length, ready, JSON.stringify(padding), places.length])

  return (
    <div className={`relative overflow-hidden bg-[#dbe9ee] ${className}`}>
      {/* inline style: the map library sets position: relative on its container */}
      <div ref={box} style={{ position: "absolute", inset: 0 }} />
      {intro && away && <button type="button" onClick={() => { moved.current = false; setAway(false); fit.current() }} className="absolute left-3 top-3 z-10 inline-flex items-center gap-2 rounded-2xl bg-surface px-3.5 py-2.5 text-sm font-semibold text-ink shadow-md hover:bg-surface-2"><LocateFixed className="h-4 w-4" /> {stops.length ? 'Back to my route' : 'Whole island'}</button>}
      {failed && <p className="absolute inset-0 grid place-items-center p-6 text-center text-sm text-muted">The map can't be drawn on this device (it needs WebGL). The route and prices still work.</p>}
    </div>
  )
}
