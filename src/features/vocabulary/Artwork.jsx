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
// Phrase decks have independent numbering. Pick an existing illustration by subject.
const phraseArt = {
  'Chào hỏi và làm quen': 9,
  'Gia đình và con người': 2,
  'Thời gian và tần suất': 3,
  'Sinh hoạt và nhà cửa': 4,
  'Ăn uống': 5,
  'Sức khỏe và vận động': 6,
  'Du lịch và chỉ đường': 7,
  'Mua sắm và tiền bạc': 8,
  'Học tập và giao tiếp': 9,
  'Công việc và công nghệ': 10,
  'Sở thích và cảm xúc': 11,
  'Cấu trúc ghép câu thông dụng': 1,
  'Hội thoại và giao tiếp': 9,
  'Hành động và thói quen': 4,
  'Thời gian và tổ chức': 3,
  'Gia đình và quan hệ': 2,
  'Du lịch và dịch vụ': 7,
  'Ăn uống, mua sắm và sức khỏe': 13,
  'Học tập và phản xạ': 1,
  'Thiên nhiên và sở thích': 12,
  'Cảm xúc và cách diễn đạt': 14,
  'Liên kết và ngữ pháp theo cụm': 1,
}
export function Artwork({ topic: { number, contentType, title } }) {
  const illustration =
    contentType === 'pattern'
      ? [16, 7, 1, 14, 9, 3][Number(number) - 1]
      : contentType === 'phrase'
        ? phraseArt[title]
        : Number(number)
  const name = covers[illustration - 1] ?? 'office'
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
