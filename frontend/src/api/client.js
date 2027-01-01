import { DEMO_USER, demoOn } from '../demo/flag'

// One place that talks to the Yaluwo API (backend/).
// The short-lived access token lives only in memory; the refresh token is an
// httpOnly cookie the browser sends to /api/v1/auth, so scripts can't read it.
// VITE_API_URL is the API's address when it runs on its own domain
// (e.g. https://api.tharinduruwantha.dev). Empty in development: Vite forwards /api.
export const API_ORIGIN = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '')
const BASE = `${API_ORIGIN}/api/v1`

let accessToken = null
let refreshing = null
const listeners = new Set()

export const auth = {
  get token() {
    return accessToken
  },
  set(token) {
    accessToken = token
    listeners.forEach((l) => l(token))
  },
  onChange(fn) {
    listeners.add(fn)
    return () => listeners.delete(fn)
  },
}

export class ApiError extends Error {
  constructor(status, body) {
    super(body?.error?.message ?? `Request failed (${status})`)
    this.status = status
    this.code = body?.error?.code
    this.fields = body?.error?.fields ?? {}
  }
}

// The free server sleeps when nobody visits, and for about a minute its host may refuse the
// first requests. Then the website waits for the server and tries again by itself.
const WAIT_MS = 75000
const IDLE_MS = 10 * 60000 // after this long without an answer, the server may be asleep
const pause = (ms) => new Promise((done) => setTimeout(done, ms))
const wakeListeners = new Set()
let waking = null
let lastAnswer = Date.now()
export const onWaking = (fn) => {
  wakeListeners.add(fn)
  return () => wakeListeners.delete(fn)
}
// An answer from the host, not from Yaluwo (Yaluwo's own errors are JSON)
const hostRefused = (res) => [429, 502, 503, 504].includes(res.status) && !(res.headers.get('content-type') ?? '').includes('application/json')

// true when the server answers, false when it can't be reached
export function wake() {
  waking ??= (async () => {
    if (globalThis.navigator?.onLine === false) return false
    const end = Date.now() + WAIT_MS
    const show = setTimeout(() => wakeListeners.forEach((l) => l(true)), 2500)
    try {
      while (Date.now() < end) {
        try {
          const res = await fetch(`${BASE}/health`, { cache: 'no-store', signal: AbortSignal.timeout(40000) })
          if (res.ok && (await res.json()).ok) {
            lastAnswer = Date.now()
            return true
          }
        } catch {
          // still asleep
        }
        if (globalThis.navigator?.onLine === false) return false
        await pause(6000)
      }
      return false
    } finally {
      clearTimeout(show)
      wakeListeners.forEach((l) => l(false))
    }
  })().finally(() => {
    waking = null
  })
  return waking
}

// Ask for a new access token with the refresh cookie (one request at a time)
const askRefresh = () => fetch(`${BASE}/auth/refresh`, { method: 'POST', credentials: 'include' })
async function patientRefresh() {
  let res = null
  try {
    res = await askRefresh()
  } catch {
    // no answer
  }
  if (res && !hostRefused(res)) return res
  if (!(await wake())) throw new Error('No answer from the server')
  return askRefresh()
}
export function refresh() {
  refreshing ??= patientRefresh()
    .then(async (res) => {
      lastAnswer = Date.now()
      if (!res.ok || res.status === 204) {
        auth.set(null)
        return null
      }
      const body = await res.json()
      auth.set(body.accessToken)
      return body
    })
    .catch(() => null)
    .finally(() => {
      refreshing = null
    })
  return refreshing
}

// Restore the session as soon as the app loads (before any page asks for data)
const boot = demoOn() ? Promise.resolve({ user: DEMO_USER }) : refresh()
export const restoreSession = () => boot

// Sensitive actions: the step-up dialog sets this for 5 minutes
let stepUpToken = null
let stepUpUntil = 0
export const stepUp = {
  set(token, seconds = 300) {
    stepUpToken = token
    stepUpUntil = Date.now() + seconds * 1000 - 5000
  },
  get: () => (Date.now() < stepUpUntil ? stepUpToken : null),
}
let stepUpHandler = null
export const onStepUpNeeded = (fn) => {
  stepUpHandler = fn
}

export async function api(path, { method = 'GET', body, form, query, retry = true } = {}) {
  // Demo mode answers from this browser tab. Only public pages (help, guides) may still ask the server.
  if (demoOn()) {
    const { answer } = await import('../demo/server')
    try {
      const reply = await answer(method, path, form ?? body, query)
      if (reply !== undefined) return reply
    } catch (e) {
      throw new ApiError(400, { error: { code: 'DEMO', message: e.message } })
    }
  }
  // On page load the session is restored from the cookie first, so the first
  // requests go out as the logged-in person (not as a visitor)
  if (refreshing && !path.startsWith('/auth/')) await refreshing
  const url = new URL(`${BASE}${path}`, window.location.origin)
  if (query) for (const [k, v] of Object.entries(query)) if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, v)
  const headers = {}
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`
  const step = stepUp.get()
  if (step) headers['X-Step-Up'] = step
  let payload
  if (form) {
    payload = new FormData()
    for (const [k, v] of Object.entries(form)) {
      if (v === undefined || v === null) continue
      if (Array.isArray(v)) v.forEach((x) => payload.append(k, x))
      else payload.append(k, v)
    }
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json'
    payload = JSON.stringify(body)
  }
  const send = () => fetch(url, { method, headers, body: payload, credentials: 'include' })
  // Reading again is harmless, so a read that got no answer is repeated once the server is awake.
  // Anything that changes data is sent only once: after a quiet time, the server is woken first.
  if (method !== 'GET' && Date.now() - lastAnswer > IDLE_MS) await wake()
  let res = null
  try {
    res = await send()
  } catch {
    // no answer: offline, or the server is asleep
  }
  if (method === 'GET' && (!res || hostRefused(res)) && (await wake())) res = await send().catch(() => null)
  if (res && !hostRefused(res)) lastAnswer = Date.now()
  else {
    throw new ApiError(0, { error: { code: 'NETWORK', message: "Can't reach the Yaluwo server. It may be waking up: wait a moment and try again." } })
  }
  if (res.status === 401 && retry && !path.startsWith('/auth/')) {
    const ok = await refresh()
    if (ok) return api(path, { method, body, form, query, retry: false })
  }
  const type = res.headers.get('content-type') ?? ''
  // A web page where JSON was expected means the website is not pointed at the API (VITE_API_URL)
  if (type.includes('text/html')) throw new ApiError(res.status, { error: { code: 'NO_API', message: 'The website is not connected to the Yaluwo server. (Hosting: check VITE_API_URL.)' } })
  const data = type.includes('application/json') ? await res.json() : await res.blob()
  if (!res.ok) {
    const err = new ApiError(res.status, data)
    // Ask for the password + code, then try once more
    if (err.code === 'STEP_UP_REQUIRED' && stepUpHandler && retry) {
      const done = await stepUpHandler()
      if (done) return api(path, { method, body, form, query, retry: false })
    }
    throw err
  }
  return data
}

export const get = (path, query) => api(path, { query })
export const post = (path, body) => api(path, { method: 'POST', body })
export const put = (path, body) => api(path, { method: 'PUT', body })
export const del = (path) => api(path, { method: 'DELETE' })
export const upload = (path, form, method = 'POST') => api(path, { method, form })

// Files (receipts, bank files) that need the login header
export async function download(path, filename) {
  const blob = await api(path)
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 10000)
}
export async function openFile(path) {
  const blob = await api(path)
  window.open(URL.createObjectURL(blob), '_blank')
}
