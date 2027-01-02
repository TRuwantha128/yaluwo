import { Component } from 'react'
import { Link } from 'react-router-dom'
import { RotateCw, WifiOff } from 'lucide-react'
import { readCard } from '../lib/medicalCard'
import { savedPasses } from '../lib/pass'
import { btn } from './ui'

const KEY = 'yaluwo.reloaded'
const notLoaded = (e) => /dynamically imported|preload CSS|Importing a module|module script|Failed to fetch|ChunkLoad/i.test(String(e?.message))

// A page that cannot be loaded or shown must never be a white screen.
// Without internet: what is saved on this phone. After a new version of the website: load it again once.
export default class PageGuard extends Component {
  state = { error: null }
  static getDerivedStateFromError(error) { return { error } }
  componentDidCatch(error) {
    if (!notLoaded(error) || navigator.onLine === false) return
    try {
      if (Date.now() - Number(sessionStorage.getItem(KEY) ?? 0) < 60000) return
      sessionStorage.setItem(KEY, String(Date.now()))
      window.location.reload()
    } catch { /* no storage: the button below */ }
  }
  componentDidUpdate(before) { if (this.state.error && before.at !== this.props.at) this.setState({ error: null }) }
  render() {
    const { error } = this.state
    if (!error) return this.props.children
    const net = notLoaded(error)
    const passes = savedPasses()
    return (
      <div className="mx-auto max-w-xl px-5 pb-24 pt-32">
        {net && <WifiOff className="h-10 w-10 text-muted" aria-hidden="true" />}
        <h1 className="mt-4 text-4xl">{net ? 'No internet' : 'This page has a problem'}</h1>
        <p className="mt-3 text-lg text-muted">{net ? 'This page is not on your phone yet. What you saved still opens:' : 'It is our mistake, not yours. Load the page again. If it comes back, tell us in the help centre.'}</p>
        {net && <ul className="mt-5 space-y-3 text-lg">{readCard() && <li><Link to="/card" className="font-semibold text-brand underline underline-offset-4">My emergency card</Link></li>}{passes.map((p) => <li key={p.code}><Link to={`/trips/${p.code}/pass`} translate="no" className="font-semibold text-brand underline underline-offset-4">{p.title}</Link></li>)}<li><a href="tel:119" className="font-semibold text-brand underline underline-offset-4">Police 119</a>, <a href="tel:1990" className="font-semibold text-brand underline underline-offset-4">Ambulance 1990 (free)</a></li></ul>}
        <button type="button" onClick={() => window.location.reload()} className={`${btn.primary} mt-7`}><RotateCw className="h-4 w-4" /> <span>Try again</span></button>
      </div>
    )
  }
}
