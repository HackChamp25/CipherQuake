import { useEffect, useRef } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router'
import { Credit } from './Credit.tsx'
import { HeroCopy } from './HeroCopy.tsx'
import { pages } from '../routes.ts'
import { Recorder } from '../seismo/Recorder.tsx'

export function Layout() {
  const { pathname } = useLocation()
  const path = pathname.replace(/\/+$/, '') || '/'
  const main = useRef<HTMLElement>(null)
  const previous = useRef(path)

  useEffect(() => {
    document.title = pages.find((p) => p.path === path)?.title ?? 'Page not found | CipherQuake'
    // On navigation (not first load), start the new page at the top and tell screen readers.
    if (previous.current !== path) {
      previous.current = path
      window.scrollTo(0, 0)
      main.current?.focus({ preventScroll: true })
    }
  }, [path])

  return (
    <>
      <a className="skip-link" href="#content">Skip to content</a>
      <header className="site-header">
        <Link to="/" className="wordmark" aria-label="CipherQuake home">
          <svg viewBox="0 0 44 24" aria-hidden="true"><path d="M0 13h10l3-5 4 14 5-21 5 17 3-5h14" /></svg>
          CipherQuake
        </Link>
        <nav aria-label="Main">
          <NavLink to="/start">Start here</NavLink>
          <NavLink to="/epicentre">Epicentre</NavLink>
          <NavLink to="/museum">Museum</NavLink>
          <NavLink to="/arena">Arena</NavLink>
          <NavLink to="/workbench">Workbench</NavLink>
          <NavLink to="/simulator">Simulator</NavLink>
          <NavLink to="/shaker">Shaker</NavLink>
          <NavLink to="/bunker">Bunker</NavLink>
          <NavLink to="/words">Words</NavLink>
        </nav>
        <Credit />
      </header>
      <main id="content" ref={main} tabIndex={-1}>
        <Recorder tall={path === '/'} label={path === '/bunker' ? 'Experimental: not reviewed' : 'Toy parameters: not real security'}>{path === '/' && <HeroCopy />}</Recorder>
        <Outlet />
      </main>
      <footer className="site-footer">
        <p>CipherQuake is open source under the MIT licence. It has no accounts, no tracking and no server.</p>
        <p>Anyone can help build it. <a href="https://github.com/HackChamp25/CipherQuake">Get the source on GitHub</a>, or <a href="https://github.com/HackChamp25/CipherQuake/issues/new/choose">suggest an idea or report a mistake</a>.</p>
        <p>Every attack here is against small or deliberately broken teaching versions of the algorithms. None of it works on real keys. The Bunker is the only tool that uses real ones.</p>
      </footer>
    </>
  )
}
