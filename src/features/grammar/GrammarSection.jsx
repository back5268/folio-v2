import { useState } from 'react'
import { Search } from '../../components/UI'
import { filterVerbs } from '../../services/reference'

function GrammarTable({ block, title }) {
  const { columns, rows, type } = block
  return (
    <div className="ref-scroll" id={block.id} tabIndex={-1}>
      <table className="ref-table" data-columns={columns.length} aria-label={title}>
        <thead>
          <tr>
            {columns.map((column) => (
              <th scope="col" key={column}>
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ id, cells }) => (
            <tr key={id} id={id} tabIndex={-1}>
              {cells.map((cell, i) => {
                const Cell = i ? 'td' : 'th'
                const formula =
                  columns[i] === 'Công thức' || (cell.includes(' + ') && cell.length < 85)
                return (
                  <Cell
                    key={i}
                    scope={i ? undefined : 'row'}
                    data-label={columns[i]}
                    className={formula ? 'ref-formula' : undefined}
                    lang={type === 'forms' && i ? 'en' : undefined}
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

function GrammarFormula({ block }) {
  return (
    <p className="ref-formula" id={block.id} tabIndex={-1}>
      {block.text}
    </p>
  )
}

function GrammarNote({ block }) {
  return (
    <p className="ref-note" id={block.id} tabIndex={-1}>
      {block.text}
    </p>
  )
}

const components = {
  table: GrammarTable,
  forms: GrammarTable,
  formula: GrammarFormula,
  note: GrammarNote,
}

function GrammarTopic({ section }) {
  const { id, title, number, english, blocks } = section
  return (
    <section
      className="ref-section"
      id={id}
      tabIndex={-1}
      data-topic={number}
      data-rule={number ? undefined : true}
      aria-labelledby={id + '-title'}
    >
      <h3 id={id + '-title'}>{title}</h3>
      {english && (
        <div className="ref-english" lang="en">
          {english}
        </div>
      )}
      {blocks.map((block) => {
        const Component = components[block.type]
        return (
          <div className="ref-block" key={block.id}>
            {block.label && <h4>{block.label}</h4>}
            {Component ? (
              <Component block={block} title={block.label || title} />
            ) : (
              <p id={block.id} tabIndex={-1}>
                {block.text}
              </p>
            )}
          </div>
        )
      })}
    </section>
  )
}

function Verbs({ group }) {
  const [query, setQuery] = useState('')
  const rows = filterVerbs(group.rows, query)
  return (
    <div className="ref-verbs">
      <Search value={query} setValue={setQuery} placeholder="Tìm V1, V2, V3 hoặc nghĩa…" />
      <GrammarTable block={{ columns: group.columns, rows }} title={group.title} />
      {!rows.length && <p role="status">Không tìm thấy động từ</p>}
    </div>
  )
}

export default function GrammarSection({ group, symbols, pageKey }) {
  return (
    <section
      className="ref-group"
      id={group.id}
      tabIndex={-1}
      aria-labelledby={group.id + '-title'}
    >
      <h2 id={group.id + '-title'}>{group.title}</h2>
      {symbols && (
        <dl className="ref-key" aria-label="Ký hiệu ngữ pháp">
          {Object.entries(symbols).map(([term, value]) => (
            <div key={term}>
              <dt>{term}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      )}
      {group.rows && <Verbs key={pageKey} group={group} />}
      {group.caption && <p className="ref-caption">{group.caption}</p>}
      {group.sections.map((section) => (
        <GrammarTopic key={section.id} section={section} />
      ))}
    </section>
  )
}
