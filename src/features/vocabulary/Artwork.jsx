const assets = import.meta.glob('../../assets/*.webp', { eager: true, import: 'default' })
const covers = [
  0,
  'people',
  1,
  'life',
  'hotel',
  2,
  'travel',
  'finance',
  'communication',
  'technology',
  3,
  'cabin',
  'shopping',
  4,
  5,
  'office',
]
export function Artwork({ number }) {
  const name = covers[Number(number) - 1] ?? 'office'
  const sprite = typeof name === 'number'
  const url = assets['../../assets/' + (sprite ? 'topics' : name) + '.webp']
  return (
    <div className={'art' + (sprite ? ' sprite' : '')} aria-hidden="true">
      <img
        loading={Number(number) > 4 ? 'lazy' : 'eager'}
        src={url}
        alt=""
        style={
          sprite
            ? { left: -(name % 2) * 102 - 1 + '%', top: -Math.floor(name / 2) * 102 - 1 + '%' }
            : undefined
        }
      />
      <span>{number}</span>
    </div>
  )
}
