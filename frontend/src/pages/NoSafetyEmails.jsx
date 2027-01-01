import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { post } from '../api/client'
import { Notice, useAction } from '../components/form'
import { btn } from '../components/ui'

// A family contact who does not want the emails. They have no account, so one button is all they need.
export default function NoSafetyEmails() {
  const { token } = useParams()
  const [done, setDone] = useState(false)
  const a = useAction()
  return (
    <div className="mx-auto max-w-xl px-5 pb-24 pt-36">
      <h1 className="text-3xl">{done ? 'The emails are stopped' : 'Stop the safety emails?'}</h1>
      <p className="mt-3 text-lg text-muted">{done ? 'Nobody on Yaluwo can choose this email address as a safety contact any more. Please tell your friend, so they can choose someone else.' : 'Yaluwo will not write to you any more when a friend does not check in on a trip. This counts for everyone who chose you.'}</p>
      {a.error && <Notice tone="danger" className="mt-5">{a.error}</Notice>}
      {!done && <button disabled={a.busy} onClick={() => a.run(async () => { await post('/safety/stop', { token }); setDone(true) })} className={`${btn.primary} mt-6`}>Stop the emails</button>}
    </div>
  )
}
