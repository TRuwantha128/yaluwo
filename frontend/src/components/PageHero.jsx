import Rays from './Rays'

// The top of a page: night sky, a big title, a line of help, and the page's main control under it.
// `bleed` is for pages inside a frame: give the same width as the frame, and the title lines up with the text below.
export default function PageHero({ title, text, children, className = '', bleed = false, width = '' }) {
  return (
    <section className={`sky relative isolate mb-10 ${bleed ? 'hero-bleed' : ''} ${className}`}>
      <Rays seed={typeof title === 'string' ? title : ''} className="absolute inset-y-0 end-0 -z-10 h-full w-full opacity-45 md:w-[70%] md:opacity-100 rtl:-scale-x-100" />
      <span aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-r from-[var(--sky)] from-30% to-transparent to-75% rtl:bg-gradient-to-l" />
      <div className={`wrap flex min-h-[19rem] flex-col justify-end pb-10 pt-[calc(var(--nav)+3rem)] md:min-h-[23rem] md:pb-14 ${width}`}>
        <h1 className="max-w-[18ch] text-[clamp(2.3rem,5.4vw,4.4rem)]">{title}</h1>
        {text && <p className="mt-4 max-w-[50ch] text-lg text-muted">{text}</p>}
        {children && <div className="mt-8">{children}</div>}
      </div>
    </section>
  )
}
