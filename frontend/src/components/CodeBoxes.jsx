import { useRef } from 'react'

// Six boxes for the 6-digit code: typing moves on, pasting fills them all
export default function CodeBoxes({ value, onChange, onComplete, label, autoFocus = false }) {
  const refs = useRef([])
  const set = (digits) => {
    const next = digits.replace(/\D/g, '').slice(0, 6)
    onChange(next)
    if (next.length === 6) onComplete(next)
    else refs.current[next.length]?.focus()
  }
  return (
    <div className="flex gap-2" role="group" aria-label={label}>
      {Array.from({ length: 6 }, (_, i) => (
        <input
          key={i}
          ref={(el) => (refs.current[i] = el)}
          autoFocus={autoFocus && i === 0}
          inputMode="numeric"
          autoComplete={i === 0 ? 'one-time-code' : 'off'}
          maxLength={6}
          value={value[i] ?? ''}
          aria-label={`Digit ${i + 1}`}
          onChange={(e) => set(value.slice(0, i) + e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Backspace' && !value[i]) {
              e.preventDefault()
              onChange(value.slice(0, Math.max(0, i - 1)))
              refs.current[Math.max(0, i - 1)]?.focus()
            }
          }}
          onFocus={(e) => e.target.select()}
          className="font-display h-13 w-full min-w-0 rounded-2xl bg-surface text-center text-xl font-semibold ring-1 ring-line outline-none focus:ring-2 focus:ring-brand"
        />
      ))}
    </div>
  )
}

// Where the code went. On a developer's own computer nothing is sent: it says where to look.
export function CodeSent({ sent, target, onUse }) {
  return (
    <>
      <p className="text-sm text-muted">
        {sent.local ? <>This computer has no {sent.channel === 'SMS' ? 'SMS' : 'email'} service set up, so nothing was sent. The code is in the API terminal and in Admin, Dev outbox.</> : sent.delivered === false ? <>The {sent.channel === 'SMS' ? 'SMS' : 'email'} could not be sent.</> : <>Enter the code we sent to <b className="text-ink">{target}</b>. It lasts {sent.minutes ?? 5} minutes.</>}
      </p>
      {sent.demoCode && (
        <p className="mt-3 rounded-xl bg-accent-soft px-3 py-2 text-sm"><b>Demo site.</b> The code is also shown here:{' '}
          <button type="button" onClick={() => onUse(sent.demoCode)} className="font-display rounded-lg bg-accent px-2 py-0.5 font-semibold tracking-widest text-on-accent">{sent.demoCode}</button>
        </p>
      )}
    </>
  )
}
