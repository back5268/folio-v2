import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ChevronDown, List } from 'lucide-react'
import { Dialog, Search } from '../../components/UI'
import { indexReference, lookup, oldTarget } from '../../services/reference'
import reference from '../../../Folio_Grammar_Reference.json'
import './grammar.css'

const index = indexReference(reference)
const parts = Object.fromEntries(
  reference.parts.map((part) => [part.level, part.heading.split(' — ')[1].replace(': ', ' · ')]),
)
const symbols = reference.symbols
  .split(': ')[1]
  .split('; ')
  .map((s) => s.split(' = '))

function jump(id) {
  const node = document.getElementById(id)
  if (!node) return
  node.focus({ preventScroll: true })
  node.scrollIntoView({ block: 'start' })
}

function Contents({ groups, active, go, searching }) {
  const [expanded, toggle] = useState(null)
  return (
    <div className="ref-links">
      {groups.map((group, i) => {
        const open = searching || expanded === group.id
        return (
          <div key={group.id}>
            {groups[i - 1]?.level !== group.level && (
              <p className="ref-part">{parts[group.level]}</p>
            )}
            <div className="ref-link" data-current={active === group.id}>
              <button
                type="button"
                aria-current={active === group.id ? 'location' : undefined}
                onClick={() => go(group.id)}
              >
                <span>{String(group.number).padStart(2, '0')}</span>
                {group.title}
              </button>
              {!searching && (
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
                  <button type="button" key={t.id} onClick={() => go(t.id)}>
                    {t.title}
                  </button>
                ))}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}

function Key() {
  return (
    <>
      <dl className="ref-key">
        {symbols.map(([term, value]) => (
          <div key={term}>
            <dt>{term}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <h3>{reference.title}</h3>
      <p>{reference.intro}</p>
      <p className="mt-2">
        {reference.scope.split(/(Folio – Ngữ pháp|British Council – A1–A2 grammar)/).map((s, i) =>
          reference.references[s] ? (
            <a
              key={i}
              href={reference.references[s]}
              className="text-link"
              target="_blank"
              rel="noreferrer"
            >
              {s}
            </a>
          ) : (
            s
          ),
        )}
      </p>
    </>
  )
}

function Formula({ topic }) {
  const lines = topic.formula.split('; ')
  // Preserve a single reading order, including punctuation, in side-by-side comparisons.
  if (
    lines.length > 1 &&
    lines.every((line) => /^[^+;]{1,22} \+ /.test(line)) &&
    !topic.id.startsWith('topic-13-')
  ) {
    return (
      <table className="ref-compare ref-formula" aria-label={topic.title}>
        <tbody>
          {lines.map((line, i) => {
            const split = line.indexOf(' + ')
            return (
              <tr key={line}>
                <th scope="row">{line.slice(0, split)} </th>
                <td>
                  {line.slice(split + 1)}
                  {i < lines.length - 1 ? '; ' : ''}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    )
  }
  return <div className="ref-formula">{topic.formula}</div>
}

function Entry({ topic }) {
  return (
    <>
      <Formula topic={topic} />
      {topic.usage && <p className="ref-use">{topic.usage}</p>}
      {topic.example && (
        <p className="ref-example">
          <span>VD</span>
          <i lang="en">{topic.example}</i>
        </p>
      )}
    </>
  )
}

function Section({ group }) {
  return (
    <section
      className="ref-group"
      id={group.id}
      tabIndex={-1}
      aria-labelledby={'heading-' + group.id}
    >
      <h2 id={'heading-' + group.id}>
        <span>{String(group.number).padStart(2, '0')}</span>
        {group.title}
      </h2>
      {group.level === 'appendix' ? (
        <table className="ref-table" aria-labelledby={'heading-' + group.id}>
          <thead>
            <tr>
              {reference.columns.map((title) => (
                <th scope="col" key={title}>
                  {title}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {group.topics.map((t) => (
              <tr key={t.id} className="ref-topic" id={t.id} tabIndex={-1}>
                <th scope="row">{t.title}</th>
                <td>
                  <Entry topic={t} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        group.topics.map((t) => (
          <section className="ref-topic" key={t.id} id={t.id} tabIndex={-1}>
            <h3>{t.title}</h3>
            <Entry topic={t} />
          </section>
        ))
      )}
    </section>
  )
}

export default function Grammar() {
  const { level: route, lessonId } = useParams()
  const level = route?.toUpperCase() === 'A2' ? 'A2' : 'A1'
  const [query, setQuery] = useState('')
  const [modal, show] = useState('')
  const [active, setActive] = useState('')
  const tools = useRef(null)
  const book = useRef(null)
  const groups = lookup(index, level, query)
  const searching = !!query.trim()
  function search(value) {
    setQuery(value)
    if (tools.current.getBoundingClientRect().top <= 0)
      window.scrollTo(
        0,
        window.scrollY + book.current.getBoundingClientRect().top - tools.current.offsetHeight - 12,
      )
  }
  function go(id) {
    if (modal) {
      show('')
      requestAnimationFrame(() => jump(id))
    } else jump(id)
  }
  useEffect(() => {
    const target = oldTarget(level, lessonId)
    if (!target) return
    const frame = requestAnimationFrame(() => jump(target))
    return () => cancelAnimationFrame(frame)
  }, [level, lessonId])
  useLayoutEffect(() => {
    const toolbar = tools.current
    const sections = book.current.querySelectorAll('.ref-group')
    function track() {
      const top = toolbar.offsetHeight + 58
      let id = sections[0]?.id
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
  }, [query, level])
  const contents = <Contents {...{ groups, active, go, searching }} />
  const legend = (
    <button type="button" className="text-link" onClick={() => show('symbols')}>
      Ký hiệu
    </button>
  )
  return (
    <div className="reference">
      <div className="ref-tools" ref={tools}>
        <h1>Ngữ pháp</h1>
        <div className="tabs" role="group" aria-label="Trình độ ngữ pháp">
          {['A1', 'A2'].map((l) => (
            <Link
              key={l}
              to={'/grammar/' + l}
              className={level === l ? 'active' : ''}
              aria-current={level === l ? 'page' : undefined}
            >
              {l}
            </Link>
          ))}
        </div>
        <Search value={query} setValue={search} placeholder="Tìm ngữ pháp…" />
        <button type="button" className="ref-menu" onClick={() => show('toc')}>
          <List size={18} />
          Mục lục
        </button>
      </div>
      <div className="ref-layout">
        <aside className="ref-index" aria-label="Mục lục">
          <div className="between">
            <h2>Mục lục</h2>
            {legend}
          </div>
          {contents}
        </aside>
        <article ref={book} className="paper ref-book" aria-label={reference.title}>
          {searching && (
            <div className="between ref-results">
              <p role="status">
                {groups.length
                  ? groups.reduce((n, g) => n + g.topics.length, 0) + ' chủ điểm phù hợp'
                  : 'Không tìm thấy chủ điểm'}
              </p>
              <button type="button" className="text-link" onClick={() => search('')}>
                Xóa tìm kiếm
              </button>
            </div>
          )}
          {groups.map((group, i) => (
            <div key={group.id}>
              {group.level === 'appendix' && groups[i - 1]?.level !== 'appendix' && (
                <div className="ref-divider">{parts.appendix}</div>
              )}
              <Section group={group} />
            </div>
          ))}
          {!searching && <p className="ref-closing">{reference.closing}</p>}
        </article>
      </div>
      {modal && (
        <Dialog
          title={modal === 'toc' ? 'Mục lục' : 'Ký hiệu'}
          onClose={() => show('')}
          className="ref-dialog"
        >
          {modal === 'toc' ? (
            <>
              {legend}
              {contents}
            </>
          ) : (
            <Key />
          )}
        </Dialog>
      )}
    </div>
  )
}
