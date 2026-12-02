import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, Download, Disc3 } from 'lucide-react'

export const RELEASES_URL = 'https://github.com/finn-technologies/finnos/releases/latest'
const ALL_RELEASES_URL = 'https://github.com/finn-technologies/finnos/releases'
const API_URL = 'https://api.github.com/repos/finn-technologies/finnos/releases/latest'

function formatSize(bytes) {
  if (!bytes) return ''
  const gb = bytes / 1024 ** 3
  return gb >= 1 ? `${gb.toFixed(1)} GB` : `${Math.round(bytes / 1024 ** 2)} MB`
}

function useLatestRelease() {
  const [release, setRelease] = useState(() => {
    try { return JSON.parse(sessionStorage.getItem('finnos-release')) } catch { return null }
  })

  useEffect(() => {
    let cancelled = false
    fetch(API_URL, { headers: { Accept: 'application/vnd.github+json' } })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.status))))
      .then((data) => {
        if (cancelled) return
        const isos = (data.assets ?? [])
          .filter((a) => /\.iso$/i.test(a.name))
          .map((a) => ({ name: a.name, size: a.size, url: a.browser_download_url }))
        const next = { tag: data.tag_name, name: data.name, isos }
        setRelease(next)
        try { sessionStorage.setItem('finnos-release', JSON.stringify(next)) } catch { /* ignore */ }
      })
      .catch(() => { /* graceful fallback: button still goes to releases */ })

    return () => { cancelled = true }
  }, [])

  return release
}

export function Reveal({ as: Tag = 'div', delay = 0, className = '', children, ...rest }) {
  const ref = useRef(null)
  const [shown, setShown] = useState(false)

  useEffect(() => {
    const node = ref.current
    if (!node) return undefined
    if (typeof IntersectionObserver !== 'function') return undefined
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setShown(true); io.disconnect() }
    }, { threshold: 0.15, rootMargin: '0px 0px -6% 0px' })
    io.observe(node)
    return () => io.disconnect()
  }, [])

  return (
    <Tag
      ref={ref}
      className={`reveal${shown || typeof IntersectionObserver !== 'function' ? ' is-in' : ''} ${className}`}
      style={{ '--reveal-delay': `${delay}ms` }}
      {...rest}
    >
      {children}
    </Tag>
  )
}

export function Heading({ title, sub, delay }) {
  return (
    <Reveal as="h2" className="live-heading" delay={delay}>
      <span>{title}</span>
      {sub && <span className="live-heading__sub">{sub}</span>}
    </Reveal>
  )
}

/** Card with a soft pointer-follow tilt + glare. */
function TiltCard({ className = '', children, ...rest }) {
  const ref = useRef(null)

  const onMove = (event) => {
    const node = ref.current
    if (!node || event.pointerType === 'touch') return
    const rect = node.getBoundingClientRect()
    const px = (event.clientX - rect.left) / rect.width
    const py = (event.clientY - rect.top) / rect.height
    node.style.setProperty('--rx', `${((0.5 - py) * 5).toFixed(2)}deg`)
    node.style.setProperty('--ry', `${((px - 0.5) * 6).toFixed(2)}deg`)
    node.style.setProperty('--gx', `${(px * 100).toFixed(1)}%`)
    node.style.setProperty('--gy', `${(py * 100).toFixed(1)}%`)
  }
  const onLeave = () => {
    const node = ref.current
    if (!node) return
    node.style.setProperty('--rx', '0deg')
    node.style.setProperty('--ry', '0deg')
  }

  return (
    <div ref={ref} className={`tilt ${className}`} onPointerMove={onMove} onPointerLeave={onLeave} {...rest}>
      {children}
    </div>
  )
}

export function DownloadButton({ size = 'md' }) {
  const release = useLatestRelease()
  const iso = release?.isos?.[0]
  const meta = release?.tag
    ? `${release.tag}${iso ? ` · ISO · ${formatSize(iso.size)}` : ''}`.trim()
    : 'Latest release · ISO'

  return (
    <div className={`dl dl--${size}`}>
      <a
        className="dl__button"
        href={RELEASES_URL}
        target="_blank"
        rel="noreferrer"
        aria-label="Download FinnOS from the latest GitHub release"
      >
        <span className="dl__icon" aria-hidden="true">
          <Download className="dl__icon-a" size={size === 'lg' ? 24 : 20} strokeWidth={1.8} />
          <Download className="dl__icon-b" size={size === 'lg' ? 24 : 20} strokeWidth={1.8} />
        </span>
        <span className="dl__text">
          <span className="dl__label">Download FinnOS</span>
          <span className="dl__meta">{meta}</span>
        </span>
        <span className="dl__shine" aria-hidden="true" />
      </a>
      <a className="dl__secondary" href={ALL_RELEASES_URL} target="_blank" rel="noreferrer">
        All releases <ArrowUpRight size={15} strokeWidth={1.8} aria-hidden="true" />
      </a>
    </div>
  )
}

const shots = [
  { src: '/assets/os/s1.jpg', alt: 'The FinnOS desktop with its dock and a wallpaper of white dunes' },
  { src: '/assets/os/s2.jpg', alt: 'FinnOS launcher showing recommendations and recent apps' },
  { src: '/assets/os/s3.jpg', alt: 'FinnOS system settings window' },
]

function ScreenStrip() {
  const ref = useRef(null)
  const drag = useRef(null)

  const onDown = (e) => {
    if (e.pointerType !== 'mouse') return
    drag.current = { x: e.clientX, left: ref.current.scrollLeft }
    ref.current.classList.add('is-dragging')
  }
  const onMove = (e) => {
    if (!drag.current) return
    ref.current.scrollLeft = drag.current.left - (e.clientX - drag.current.x)
  }
  const onUp = () => {
    drag.current = null
    ref.current?.classList.remove('is-dragging')
  }

  return (
    <div
      className="strip"
      ref={ref}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerLeave={onUp}
      role="group"
      aria-label="FinnOS screenshots"
    >
      {shots.map((shot, i) => (
        <Reveal key={shot.src} delay={i * 110} className="strip__item">
          <TiltCard className="shot">
            <img src={shot.src} alt={shot.alt} width="540" height="384" loading={i === 0 ? 'eager' : 'lazy'} draggable="false" />
            <span className="shot__glare" aria-hidden="true" />
          </TiltCard>
        </Reveal>
      ))}
    </div>
  )
}

export default function LiveHome() {
  return (
    <div className="live page-view">
      <section className="live-section live-intro">
        <Heading title="This is FinnOS." sub="Let’s get to know more about it." />
        <Reveal delay={140} className="live-intro__cta">
          <DownloadButton />
        </Reveal>
        <ScreenStrip />
      </section>

      <section className="live-section live-arch">
        <div className="live-arch__copy">
          <Heading title="Built on Arch Linux." sub="To give you the smoothest and lightest experience." />
        </div>
        <Reveal delay={120} className="live-arch__card-wrap">
          <TiltCard className="arch-card">
            <div className="arch-card__row">
              <img src="/assets/os/finn-mark.svg" alt="FinnOS" width="42" height="42" />
              <span className="arch-card__plus" aria-hidden="true">+</span>
              <img src="/assets/os/arch.svg" alt="Arch Linux" width="42" height="42" />
            </div>
            <span className="shot__glare" aria-hidden="true" />
          </TiltCard>
        </Reveal>
      </section>

      <section className="live-section">
        <Heading
          title="Supports your favorite apps."
          sub="FinnOS comes with Windows and Linux app support to give you the most seamless setup right out of the box."
        />
        <div className="apps">
          <Reveal delay={0}>
            <TiltCard className="app-card">
              <p className="app-card__title">Windows support<span>Wine + Proton</span></p>
              <img src="/assets/os/win.jpg" alt="A Windows app running on FinnOS" width="540" height="351" loading="lazy" />
              <span className="shot__glare" aria-hidden="true" />
            </TiltCard>
          </Reveal>
          <Reveal delay={120}>
            <TiltCard className="app-card">
              <p className="app-card__title">Linux support<span>Native Flatpak + Pre-Installed Homebrew</span></p>
              <img src="/assets/os/linux.jpg" alt="A Linux browser app running on FinnOS" width="540" height="351" loading="lazy" />
              <span className="shot__glare" aria-hidden="true" />
            </TiltCard>
          </Reveal>
        </div>
      </section>

      <section className="live-section live-download" id="download">
        <Heading title="Download FinnOS today." sub="Download and try FinnOS." />
        <Reveal delay={100} className="live-download__cta">
          <DownloadButton size="lg" />
        </Reveal>
        <Reveal delay={180} className="beta-note">
          <Disc3 size={18} strokeWidth={1.6} aria-hidden="true" />
          <p>
            <strong>Disclaimer:</strong> You’re going to use Beta software, please be aware that the software is
            unstable and not everything will work as you expect.
          </p>
        </Reveal>
      </section>
    </div>
  )
}
