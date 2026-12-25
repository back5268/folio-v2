import { fold } from './practice'

export const kinds = {
  all: 'Tất cả',
  word: 'Từ vựng',
  phrase: 'Cụm từ',
}

export function inScope(item, { level, contentType }) {
  return (
    (level === 'all' || item.level === level) &&
    (contentType === 'all' || item.contentType === contentType)
  )
}

export function matchesQuery(item, query, note = '') {
  if (!query) return true
  const fields = [item.en, item.meaning, item.topic, ...(item.wordFamily ?? []), note]
  if (fields.some((value) => fold(value).includes(query))) return true
  const formula = (value) => fold(value).replace(/\s*\+\s*/g, ' ')
  return !!item.formula && formula(item.formula).includes(formula(query))
}

export function scopeOf(items) {
  const common = (key) =>
    items.length && items.every((t) => t[key] === items[0][key]) ? items[0][key] : 'all'
  return { level: common('level'), contentType: common('contentType') }
}

export function selectedTopics(topics, ids) {
  const selected = new Set(ids)
  return topics.filter((t) => selected.has(t.id))
}

export function sessionScope(session, lib) {
  return scopeOf(
    session.plan
      ? selectedTopics(lib.topics, session.plan.topicIds)
      : session.ids.map((id) => lib.byId[id]),
  )
}

export function sessionFits(session, lib, filter) {
  const scope = sessionScope(session, lib)
  return (
    (filter.level === 'all' ||
      filter.level === scope.level ||
      (session.plan && scope.level === 'all')) &&
    (filter.contentType === 'all' || filter.contentType === scope.contentType)
  )
}

// Reserve the exact V2 keys for old and new A1 Oxford sessions.
export function scopeSuffix({ level, contentType }) {
  return level === 'A1' && contentType === 'word' ? '' : '-' + level + '-' + contentType
}
export function unit(type) {
  return type === 'word' ? 'từ' : type === 'phrase' ? 'cụm từ' : 'mục'
}

export function totals(topics) {
  const count = (type) => topics.reduce((n, t) => n + (t.contentType === type ? t.count : 0), 0)
  const words = count('word'),
    phrases = count('phrase')
  return (
    [words && words + ' từ', phrases && phrases + ' cụm từ'].filter(Boolean).join(' · ') || '0 mục'
  )
}

// The original list still determines the saved session key on backup/restore.
export function activeTopicIds(plan) {
  return plan.topicIds.filter((id) => !id.includes('-pattern-'))
}
