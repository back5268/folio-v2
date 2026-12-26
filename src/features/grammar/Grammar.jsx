import { memo, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { ChevronDown, List } from 'lucide-react'
import { Dialog, Search } from '../../components/UI'
import { filterVerbs, indexReference, lookup, oldTarget } from '../../services/reference'
import reference from '../../../Folio_Grammar_Reference.json'
import './grammar.css'

const groups = indexReference(reference)
const url = (id) => '/grammar?to=' + id
const symbols = reference.symbols.flatMap((line) => line.split(' • ').map((s) => s.split(' = ')))

function Contents({ active, close }) {
  const [expanded, toggle] = useState(null)
  const links = useRef(null)
  useEffect(() => {
    const container = links.current.closest('aside, dialog')
    const selected = links.current.querySelector('[aria-current]')
    if (!selected || !container.clientHeight) return
    const { top, bottom } = selected.getBoundingClientRect()
    const bounds = container.getBoundingClientRect()
    if (top < bounds.top || bottom > bounds.bottom)
      container.scrollTop += top - bounds.top - container.clientHeight / 2
  }, [active])
  return (
    <div className="ref-links" ref={links}>
      {groups.map((group) => {
        const open = expanded === group.id
        const selected = group.id === active || group.topics.some((t) => t.id === active)
        return (
          <div key={group.id}>
            <div className="ref-link" data-current={selected}>
              <Link
                to={url(group.id)}
                onClick={close}
                aria-current={selected && (!open || active === group.id) ? 'location' : undefined}
              >
                <span>{String(group.number).padStart(2, '0')}</span>
                {group.title}
              </Link>
              {!group.rows && group.topics.length > 1 && (
                <button
                  className="ref-expand"
                  type="button"
                  aria-expanded={open}
                  aria-label={'Chủ điểm trong nhóm ' + group.number}
                  onClick={() => toggle(open ? null : group.id)}
                >
                  <ChevronDown size={16} />
                </button>
              )}
            </div>
            {open && (
              <div className="ref-sub">
                {group.topics.map((t) => (
                  <Link
                    key={t.id}
                    to={url(t.id)}
                    onClick={close}
                    aria-current={active === t.id ? 'location' : undefined}
                  >
                    {t.title}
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

function Table({ columns, rows, title, verbs = false }) {
  return (
    <div className="ref-scroll">
      <table className="ref-table" data-columns={columns.length} aria-label={title}>
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column} scope="col">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ id, cells, topic }) => (
            <tr key={id} id={id} data-topic={topic} tabIndex={-1}>
              {cells.map((cell, i) => {
                const Cell = i ? 'td' : 'th'
                const formula =
                  !verbs &&
                  (columns[i] === 'Công thức' || (cell.includes(' + ') && cell.length < 85))
                return (
                  <Cell
                    key={i}
                    scope={i ? undefined : 'row'}
                    data-label={columns[i]}
                    className={formula ? 'ref-formula' : undefined}
                  >
                    {cell}
                  </Cell>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function Verbs({ group }) {
  const [query, setQuery] = useState('')
  const rows = filterVerbs(group.rows, query)
  return (
    <div className="ref-verbs">
      <Search value={query} setValue={setQuery} placeholder="Tìm V1, V2, V3 hoặc nghĩa…" />
      <Table {...group} rows={rows} verbs />
      {!rows.length && <p role="status">Không tìm thấy động từ</p>}
    </div>
  )
}

function Section({ section, single, rules }) {
  const Heading = single ? 'h2' : 'h3'
  const { id, title, number, blocks } = section
  return (
    <section className="ref-section" id={id} tabIndex={-1} data-topic={number} data-rule={rules}>
      <Heading>{title}</Heading>
      {blocks.map((block) =>
        block.columns ? (
          <Table key={block.id} {...block} title={title} />
        ) : (
          <p
            key={block.id}
            id={block.id}
            tabIndex={-1}
            className={block.text.startsWith('S + ') ? 'ref-formula' : undefined}
          >
            {block.text}
          </p>
        ),
      )}
    </section>
  )
}

const Book = memo(function Book({ pageKey }) {
  return (
    <article className="paper ref-book" aria-label="Sổ tay ngữ pháp">
      {groups.map((group) => {
        const { single } = group
        return (
          <section
            key={group.id}
            className={'ref-group' + (single ? ' ref-single' : '')}
            id={group.id}
            tabIndex={-1}
            aria-label={group.title}
          >
            {!single && <h2>{group.title}</h2>}
            {group.number === 1 && (
              <dl className="ref-key">
                {symbols.map(([term, value]) => (
                  <div key={term}>
                    <dt>{term}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
            )}
            {group.rows && <Verbs key={pageKey} group={group} />}
            {group.rules && <p className="ref-caption">{group.rules}</p>}
            {group.sections.map((section) => (
              <Section
                key={section.id}
                section={section}
                single={single}
                rules={group.rules ? true : undefined}
              />
            ))}
          </section>
        )
      })}
    </article>
  )
})

export default function Grammar() {
  const { level, lessonId } = useParams()
  const { search, key } = useLocation()
  const target = new URLSearchParams(search).get('to') || oldTarget(level?.toUpperCase(), lessonId)
  const [modal, show] = useState(false)
  const [active, setActive] = useState(groups[0].id)
  const tools = useRef(null)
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
    const sections = toolbar.parentElement.querySelectorAll('.ref-group, [data-topic], [data-rule]')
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
