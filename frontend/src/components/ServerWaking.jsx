import { useEffect, useState } from 'react'
import { onWaking } from '../api/client'

// Shown while the website waits for a sleeping server, so nobody thinks it is broken
export default function ServerWaking() {
  const [on, setOn] = useState(false)
  useEffect(() => onWaking(setOn), [])
  return (
    <div role="status" className="pointer-events-none fixed inset-x-4 bottom-24 z-[85] flex justify-center">
      {on && <p className="rounded-2xl bg-ink px-5 py-3 text-sm font-semibold text-bg shadow-lg">Waking up the server. This can take up to a minute.</p>}
    </div>
  )
}
