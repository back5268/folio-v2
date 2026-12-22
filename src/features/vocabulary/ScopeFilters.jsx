import { kinds } from '../../services/library'

export function ScopeFilters({ value, onChange, combined = false }) {
  return (
    <div className="scope-filters">
      <label>
        Trình độ
        <select
          aria-label="Trình độ"
          value={value.level}
          onChange={(e) => onChange({ ...value, level: e.target.value })}
        >
          <option value="all">{combined ? 'Cả A1 và A2' : 'Tất cả'}</option>
          <option>A1</option>
          <option>A2</option>
        </select>
      </label>
      <label>
        Loại nội dung
        <select
          aria-label="Loại nội dung"
          value={value.contentType}
          onChange={(e) => onChange({ ...value, contentType: e.target.value })}
        >
          {Object.entries(kinds).map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
      </label>
    </div>
  )
}
