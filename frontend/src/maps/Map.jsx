import { Suspense, lazy, useState } from 'react'
import { Map as MapIcon } from 'lucide-react'
import { useTheme } from '../theme/ThemeProvider'

// The map library is large, so it is downloaded only when a page really shows a map
const LiveMap = lazy(() => import('./LiveMap'))

export default function Map({ className = '', ...props }) {
  const { display } = useTheme()
  const [wanted, setWanted] = useState(false)
  // Less data: the map waits for a tap
  if (display.lite && !wanted) {
    return (
      <div className={`grid place-items-center bg-surface-2 ${className}`}>
        <button type="button" onClick={() => setWanted(true)} className="inline-flex items-center gap-2 rounded-2xl bg-surface px-5 py-3 font-semibold ring-1 ring-inset ring-line hover:bg-bg"><MapIcon className="h-5 w-5" /> <span>Show the map</span></button>
      </div>
    )
  }
  return (
    <Suspense fallback={<div className={`animate-pulse bg-surface-2 ${className}`} />}>
      <LiveMap className={className} {...props} />
    </Suspense>
  )
}
