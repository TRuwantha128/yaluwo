import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Smartphone } from 'lucide-react'
import { install, installState, onInstall } from '../lib/install'
import { btn } from './ui'

export function useInstall() {
  const [state, setState] = useState(installState)
  useEffect(() => onInstall(setState), [])
  return state
}

// One press where the browser allows it, otherwise the page that shows how
export default function InstallButton({ className = btn.ghost }) {
  const state = useInstall()
  if (state === 'open') return null
  const inside = <><Smartphone className="h-4 w-4" /> <span>Get the app</span></>
  return state === 'ready' ? <button type="button" onClick={install} className={className}>{inside}</button> : <Link to="/app" className={className}>{inside}</Link>
}
