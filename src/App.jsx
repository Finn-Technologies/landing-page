import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Cancel01Icon, Menu01Icon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { ArrowUpRight } from 'lucide-react'
import LightRaysCanvas from './components/LightRaysCanvas'
import CountdownDisplay from './components/Countdown'
import LiveHome, { Heading, Reveal } from './components/LiveHome'
import { useFinnOSCountdown } from './hooks/useFinnOSCountdown'

const links = {
  github: 'https://github.com/Finn-Technologies',
  x: 'https://x.com/finn_org',
  finnaiPlay: 'https://play.google.com/store/apps/details?id=com.abhiflex.finnai&hl=en&gl=US',
  finnCode: 'https://github.com/Finn-Technologies/Finn-Code',
  finnos: 'https://github.com/finn-technologies/finnos',
  email: 'mailto:finn_org@proton.me',
}

const pageTitles = {
  '/': 'Finn — Welcome to FinnOS',
  '/finnos': 'Finn — Welcome to FinnOS',
  '/contact': 'Contact — Finn',
  '/support': 'Contact — Finn',
}

const pageDescriptions = {
  '/': 'The wait is over. Welcome to FinnOS — open, local-first software built from the foundations up.',
  '/finnos': 'FinnOS is a new operating system growing from zero in the open.',
  '/contact': 'Contact Finn by email or on X.',
  '/support': 'Contact Finn by email or on X.',
}

const routeAliases = {
  '/privacy': '/',
  '/terms': '/',
  '/support': '/contact',
  '/team': '/contact',
  '/flux': '/finnos',
  '/finnai': '/finnos',
  '/finn-code': '/finnos',
}

function canonicalPathname(pathname) {
  return routeAliases[pathname] ?? pathname
}

function usePathname() {
  const [pathname, setPathname] = useState(() => window.location.pathname)

  useEffect(() => {
    const onPopState = () => setPathname(window.location.pathname)
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  return pathname
}

function Link({ to, onClick, children, ...props }) {
  const handleClick = (event) => {
    onClick?.(event)
    if (
      event.defaultPrevented
      || event.button !== 0
      || event.metaKey
      || event.ctrlKey
      || event.shiftKey
      || event.altKey
    ) return
    event.preventDefault()
    if (window.location.pathname !== to) {
      window.history.pushState({}, '', to)
      window.dispatchEvent(new PopStateEvent('popstate'))
    }
  }

  return <a href={to} onClick={handleClick} {...props}>{children}</a>
}

function NavLink({ to, currentPath, children, onClick }) {
  const active = currentPath === to
  return (
    <Link
      to={to}
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={`nav-link${active ? ' active' : ''}`}
    >
      {children}
    </Link>
  )
}

function SiteHeader({ pathname }) {
  const { isLive } = useFinnOSCountdown()
  const canonical = canonicalPathname(pathname)
  // After release, Home and FinnOS are the same page and FinnOS is the highlighted tab (as in Figma).
  const currentPath = isLive && canonical === '/' ? '/finnos' : canonical
  const [menuOpen, setMenuOpen] = useState(false)
  const [indicator, setIndicator] = useState(null)
  const navLinksRef = useRef(null)

  useLayoutEffect(() => {
    const container = navLinksRef.current
    if (!container) return undefined

    const measure = () => {
      const active = container.querySelector('[aria-current="page"]')
      if (!active) {
        setIndicator(null)
        return
      }
      const containerRect = container.getBoundingClientRect()
      const activeRect = active.getBoundingClientRect()
      setIndicator({
        x: activeRect.left - containerRect.left,
        width: activeRect.width,
      })
    }

    measure()
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null
    observer?.observe(container)
    window.addEventListener('resize', measure)
    document.fonts?.ready.then(measure)

    return () => {
      observer?.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [currentPath])

  const closeMenu = () => setMenuOpen(false)

  return (
    <header className="site-header">
      <nav
        id="primary-navigation"
        className={`nav-pill${menuOpen ? ' is-open' : ''}`}
        aria-label="Primary navigation"
      >
        <Link className="brand" to="/" onClick={closeMenu} aria-label="Finn home">
          Finn
        </Link>

        <div className="nav-links" ref={navLinksRef}>
          <span
            className="nav-links__indicator"
            data-visible={indicator ? 'true' : 'false'}
            style={indicator ? {
              '--nav-indicator-x': `${indicator.x}px`,
              '--nav-indicator-width': `${indicator.width}px`,
            } : undefined}
            aria-hidden="true"
          />
          <NavLink to="/" currentPath={currentPath} onClick={closeMenu}>Home</NavLink>
          <NavLink to="/finnos" currentPath={currentPath} onClick={closeMenu}>FinnOS</NavLink>
          <NavLink to="/contact" currentPath={currentPath} onClick={closeMenu}>Contact</NavLink>
        </div>

        <button
          className={`menu-toggle${menuOpen ? ' is-open' : ''}`}
          type="button"
          aria-expanded={menuOpen}
          aria-label={menuOpen ? 'Close menu' : 'Open menu'}
          aria-controls="primary-navigation"
          onClick={() => setMenuOpen((open) => !open)}
        >
          <span className="menu-toggle__icon menu-toggle__icon--menu" aria-hidden="true">
            <HugeiconsIcon icon={Menu01Icon} size={20} />
          </span>
          <span className="menu-toggle__icon menu-toggle__icon--close" aria-hidden="true">
            <HugeiconsIcon icon={Cancel01Icon} size={20} />
          </span>
        </button>
      </nav>
    </header>
  )
}

function HomeCountdownPage() {
  const { isLive } = useFinnOSCountdown()

  return (
    <section className="countdown-stage" aria-label="FinnOS release countdown">
      <div className="timing-stack">
        <h1 className="timing-heading">
          <span className="timing-heading__primary">The wait is over.</span>
          <span className="timing-heading__secondary">Welcome to FinnOS.</span>
        </h1>

        <p className="timing-label">{isLive ? 'Available now:' : 'In:'}</p>

        <CountdownDisplay />

      </div>
    </section>
  )
}

function ContactPage() {
  return (
    <div className="info page-view">
      <div className="info-block">
        <Heading title="Get in touch." sub="Reach us by email or follow along on X." />
      </div>
      <Reveal className="info-cards">
        <a className="info-card" href={links.email}>
          <p>Email<span>finn_org@proton.me</span></p>
          <span className="info-card__go">Write to us <ArrowUpRight size={18} strokeWidth={1.6} aria-hidden="true" /></span>
        </a>
        <a className="info-card" href={links.x} target="_blank" rel="noreferrer">
          <p>X<span>@finn_org</span></p>
          <span className="info-card__go">Follow on X <ArrowUpRight size={18} strokeWidth={1.6} aria-hidden="true" /></span>
        </a>
      </Reveal>
    </div>
  )
}

function usePrefersDark() {
  const [dark, setDark] = useState(() => window.matchMedia('(prefers-color-scheme: dark)').matches)
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const on = (e) => setDark(e.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  return dark
}

function useScrollProgress() {
  useEffect(() => {
    let raf = 0
    const update = () => {
      raf = 0
      const max = document.documentElement.scrollHeight - window.innerHeight
      document.documentElement.style.setProperty('--progress', max > 0 ? String(Math.min(1, window.scrollY / max)) : '0')
    }
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update) }
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll, { passive: true })
    update()
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
      if (raf) cancelAnimationFrame(raf)
    }
  }, [])
}

function App() {
  const pathname = usePathname()
  const canonical = canonicalPathname(pathname)
  const { isLive } = useFinnOSCountdown()
  const isHomeView = canonical === '/' || canonical === '/finnos'
  const isCountdownView = isHomeView && !isLive
  useScrollProgress()
  const prefersDark = usePrefersDark()
  const theme = isCountdownView || prefersDark ? 'dark' : 'light'

  useLayoutEffect(() => {
    if (pathname === '/privacy' || pathname === '/terms') window.history.replaceState({}, '', '/')
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' })
    document.title = pageTitles[canonical] ?? pageTitles['/']
    const meta = document.querySelector('meta[name="description"]')
    if (meta) meta.content = pageDescriptions[canonical] ?? pageDescriptions['/']
  }, [canonical, pathname])

  const renderPage = () => {
    switch (canonical) {
      case '/contact':
        return <ContactPage />
      case '/finnos':
      default:
        return isLive ? <LiveHome /> : <HomeCountdownPage />
    }
  }

  return (
    <div className="site-shell" data-route={canonical} data-theme={theme}>
      <div className="scroll-progress" aria-hidden="true" />
      {isCountdownView && <LightRaysCanvas intensityScale={1} />}
      <SiteHeader pathname={pathname} />

      <main className="site-main" key={isHomeView ? (isLive ? 'live' : 'countdown') : canonical}>
        {renderPage()}
      </main>
    </div>
  )
}

export default App
