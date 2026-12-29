import { listeningDB } from '../../database/listening'
import { logEvent } from '../dashboard/tracking'
import { memo, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { ChevronDown, List } from 'lucide-react'
import { Dialog, Search } from '../../components/UI'
import { indexReference, lookup, oldTarget, resolveAnchor } from '../../services/reference'
import reference from '../../../Folio_Grammar_Reference.json'
import GrammarSection from './GrammarSection'
import './grammar.css'

const groups = indexReference(reference)
const url = (id) => '/grammar?to=' + id
function Contents({ active, close }) {
  const current = groups.find((g) => g.id === active || g.sections.some((s) => s.id === active))
  const { key } = useLocation()
  const [expanded, toggle] = useState(current.id)
  const links = useRef(null)
  useLayoutEffect(() => {
    toggle(current.id)
  }, [current, key])
  useLayoutEffect(() => {
    if (expanded !== current.id) return
    const frame = requestAnimationFrame(() => {
      const list = links.current
      if (!list?.isConnected) return
      const container = list.closest('aside') ?? list
      const selected = list.querySelector('[aria-current]')
      if (!selected || !container.clientHeight) return
      const { top, bottom } = selected.getBoundingClientRect()
      const bounds = container.getBoundingClientRect()
      if (top < bounds.top || bottom > bounds.bottom)
        container.scrollTop += top - bounds.top - container.clientHeight / 2
    })
    return () => cancelAnimationFrame(frame)
  }, [active, current, expanded])
  return (
    <div className="ref-links" ref={links}>
      {groups.map((group) => {
        const selected = current === group
        const open = expanded === group.id
        const appendix = group.rows || group.caption
        const expand = () => toggle(open ? null : group.id)
        const location = selected && (!open || active === group.id) ? 'location' : undefined
        return (
          <div key={group.id} className={group.rows ? 'ref-appendix' : undefined}>
            <div className="ref-link" data-current={selected}>
              {appendix ? (
                <>
                  <Link to={url(group.id)} onClick={close} aria-current={location}>
                    {group.title}
                  </Link>
                  {group.caption && (
                    <button
                      type="button"
                      className="ref-expand"
                      aria-label={group.title}
                      aria-expanded={open}
                      onClick={expand}
                    >
                      <ChevronDown size={16} />
                    </button>
                  )}
                </>
              ) : (
                <button
                  type="button"
                  className="ref-expand"
                  aria-expanded={open}
                  aria-current={location}
                  onClick={expand}
                >
                  {group.title}
                  <ChevronDown size={16} />
                </button>
              )}
            </div>
            {group.sections.length > 0 && (
              <div className="ref-sub" hidden={!open}>
                {group.sections.map((section) => (
                  <Link
                    key={section.id}
                    to={url(section.id)}
                    onClick={close}
                    aria-current={open && active === section.id ? 'location' : undefined}
                  >
                    {section.title}
                  </Link>
                ))}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}

function ReferenceSearch() {
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const results = lookup(groups, query)
  return (
    <div
      className="ref-search"
      onFocus={() => setOpen(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false)
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') setOpen(false)
        if (e.key === 'Enter' && e.target.type === 'search')
          e.currentTarget.querySelector('a')?.click()
      }}
    >
      <Search
        value={query}
        setValue={(value) => {
          setQuery(value)
          setOpen(true)
        }}
        placeholder="Tìm ngữ pháp…"
      />
      {open && query.trim() && (
        <div className="ref-results paper">
          <p role="status">
            {results.length ? results.length + ' kết quả' : 'Không tìm thấy kết quả'}
          </p>
          {results.map((result) => (
            <Link key={result.id} to={url(result.id)} onClick={() => setOpen(false)}>
              {result.title}
              {result.detail && <small>{result.detail}</small>}
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}

const Book = memo(function Book({ pageKey }) {
  return (
    <article className="paper ref-book" aria-label="Sổ tay ngữ pháp">
      {groups.map((group, i) => (
        <GrammarSection
          key={group.id}
          group={group}
          symbols={i === 0 ? reference.symbols : undefined}
          pageKey={pageKey}
        />
      ))}
    </article>
  )
})

export default function Grammar() {
  const { level, lessonId } = useParams()
  const { search, key } = useLocation()
  const target =
    resolveAnchor(new URLSearchParams(search).get('to')) ||
    oldTarget(level?.toUpperCase(), lessonId)
  const [modal, show] = useState(false)
  const [active, setActive] = useState(groups[0].id)
  const tools = useRef(null)
  useEffect(() => {
    if (!active.startsWith('topic-')) return
    const t = setTimeout(() => {
      listeningDB.settings.put({ id: 'lastGrammar', topic: active })
      logEvent('grammar', { topic: active })
    }, 700)
    return () => clearTimeout(t)
  }, [active])
  useEffect(() => {
    if (!target) return
    // A cold load can change the height of every preceding table when fonts arrive.
    let cancelled = false
    const frame = requestAnimationFrame(async () => {
      await document.fonts.ready
      if (cancelled) return
      const node = document.getElementById(target)
      if (!node?.closest('.ref-book')) return
      node.focus({ preventScroll: true })
      node.scrollIntoView({ block: 'start' })
    })
    return () => {
      cancelled = true
      cancelAnimationFrame(frame)
    }
  }, [target, key])
  useLayoutEffect(() => {
    const toolbar = tools.current
    const root = toolbar.parentElement
    const sections = root.querySelectorAll('.ref-group, [data-topic], [data-rule]')
    const observer = new ResizeObserver(() => {
      root.style.setProperty('--ref-top', toolbar.offsetHeight + 8 + 'px')
      track()
    })
    observer.observe(toolbar)
    observer.observe(root.querySelector('.ref-book'))
    function track() {
      const top = toolbar.offsetHeight + 58
      let id = sections[0].id
      for (const section of sections) {
        if (section.getBoundingClientRect().top > top) break
        id = section.id
      }
      setActive(id)
    }
    track()
    window.addEventListener('scroll', track, { passive: true })
    window.addEventListener('resize', track)
    return () => {
      observer.disconnect()
      window.removeEventListener('scroll', track)
      window.removeEventListener('resize', track)
    }
  }, [])
  return (
    <div className="reference">
      <div className="ref-tools" ref={tools}>
        <h1>Ngữ pháp</h1>
        <ReferenceSearch />
        <button type="button" className="ref-menu" onClick={() => show(true)}>
          <List size={18} />
          Mục lục
        </button>
      </div>
      <div className="ref-layout">
        <aside className="ref-index" aria-label="Mục lục">
          <h2>Mục lục</h2>
          <Contents active={active} />
        </aside>
        <Book pageKey={key} />
      </div>
      {modal && (
        <Dialog title="Mục lục" onClose={() => show(false)} className="ref-dialog">
          <Contents active={active} close={() => show(false)} />
        </Dialog>
      )}
    </div>
  )
}
