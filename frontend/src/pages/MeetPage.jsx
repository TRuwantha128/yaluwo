import { useSearchParams } from 'react-router-dom'
import MeetPlanner from '../components/home/MeetPlanner'
import { readFrom } from '../lib/meet'

// The planner on its own page, so a link opens it with the friends of the sender
export default function MeetPage() {
  const [params, setParams] = useSearchParams()
  const sent = readFrom(params.get('from'))
  return (
    <>
      <div className="pb-16 pt-28 md:pt-32"><div className="wrap"><MeetPlanner as="h1" start={sent.length ? sent : undefined} onChange={(list) => setParams(list.length ? { from: list.join(',') } : {}, { replace: true, preventScrollReset: true })} /></div></div>
      <div className="wrap grid gap-x-12 gap-y-8 border-t border-line py-14 md:grid-cols-3">
        {[['How we choose', 'We look for the country where the longest flight of the group is as short as possible. So one friend does not travel all day while another is there in an hour.'],
          ['What is not in it', 'We do not know ticket prices or visa rules. Look at both before you decide, and check them with the official page of the country.'],
          ['Safe countries first', 'Countries where many governments advise against travel are not suggested here. Read the advice of your own government too.']].map(([title, text]) => <div key={title}><h2 className="text-xl font-bold">{title}</h2><p className="mt-2 leading-relaxed text-muted">{text}</p></div>)}
      </div>
    </>
  )
}
