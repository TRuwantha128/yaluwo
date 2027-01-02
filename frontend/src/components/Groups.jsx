import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Lock } from 'lucide-react'
import { get } from '../api/client'
import { useAuth } from '../auth/AuthProvider'
import { btn } from './ui'

export const KINDS = [['COMPANY', 'Company or office'], ['SCHOOL', 'School or class'], ['CLUB', 'Club or society'], ['FAMILY', 'Family and friends']]
export const kindName = (k) => KINDS.find(([id]) => id === k)?.[1]

export function useGroups() {
  const { user } = useAuth()
  const [list, setList] = useState(null)
  useEffect(() => { if (user && !user.isAdmin) get('/circles').then((r) => setList(r.circles)).catch(() => null) }, [user])
  return list
}

// Somebody has the address of a trip of a group, but is not in the group
export function GroupGate({ code }) {
  const { user } = useAuth()
  return (
    <div className="wrap max-w-2xl pb-24 pt-32">
      <Lock className="h-10 w-10 text-brand" />
      <h1 className="mt-4 text-[clamp(2rem,5vw,3.2rem)]">This trip is for one group</h1>
      <p className="mt-4 text-lg text-muted">Only the people of the group can see it. Ask them to send you the link of the group.</p>
      <div className="mt-6 flex flex-wrap gap-2">
        {!user && <Link to={`/login?next=/trips/${code}`} className={btn.primary}>Log in</Link>}
        <Link to="/trips" className={user ? btn.primary : btn.ghost}>See other trips</Link>
      </div>
    </div>
  )
}
