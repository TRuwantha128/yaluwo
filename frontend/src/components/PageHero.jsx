// Page header: a big title, a line of help, and the page's main control under it
export default function PageHero({ title, text, children, className = '' }) {
  return (
    <section className={`wrap pt-28 md:pt-32 ${className}`}>
      <h1 className="text-[clamp(2.2rem,5vw,3.8rem)]">{title}</h1>
      {text && <p className="mt-3 max-w-[56ch] text-lg text-muted">{text}</p>}
      {children && <div className="mt-8">{children}</div>}
    </section>
  )
}
