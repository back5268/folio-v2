import { Link } from 'react-router-dom'
import { stats } from '../../services/listening/progress'
export function Results({ lesson, study }) {
  const { session, retry, restart, back } = study
  const result = stats(lesson, session)
  const pct = (n) => Math.round(n) + '%'
  const seconds = Math.floor(session.elapsed / 1000)
  const metrics = [
    ['Tổng số câu', result.total],
    ['Đúng ngay lần đầu', result.first],
    ['Chép đúng độc lập', result.independent],
    ['Chính xác lần đầu', pct(result.firstAccuracy)],
    ['Sau khi sửa', pct(result.latest)],
    ['Lượt nghe trung bình', result.listens.toFixed(1)],
    ['Dùng gợi ý', result.hints],
    ['Xem đáp án', result.revealed],
    ['Cần ôn lại', result.review.length],
    ['Thời gian luyện', Math.floor(seconds / 60) + ' phút ' + (seconds % 60) + ' giây'],
  ]
  return (
    <section className="paper ear-panel ear-stack">
      <h2>Kết quả Dictation</h2>
      <dl className="ear-metrics">
        {metrics.map(([key, value]) => (
          <div key={key}>
            <dt>{key}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <small>
        Điểm trung bình tính trên cả bài. Câu chưa chép tính 0%. Lượt ôn giữ nguyên điểm lượt chính.
      </small>
      {result.mistakes.length > 0 && (
        <>
          <h3>Các câu sai lần đầu</h3>
          <ol>
            {result.mistakes.map((s) => (
              <li key={s.id}>
                {lesson.sentences.indexOf(s) + 1}. {session.records[s.id].firstAnswer} ·{' '}
                {pct(session.records[s.id].firstAttemptAccuracy)}
              </li>
            ))}
          </ol>
        </>
      )}
      <div className="ear-row">
        {result.review.length > 0 && (
          <button className="btn" onClick={() => retry(result.review)}>
            Luyện lại câu sai ({result.review.length})
          </button>
        )}
        {result.done < result.total && (
          <button className="btn" onClick={back}>
            Tiếp tục chép
          </button>
        )}
        <button className="btn secondary" onClick={restart}>
          Làm lại toàn bộ bài
        </button>
        {!lesson.reviewMode && (
          <>
            <Link
              className="btn secondary"
              to={'/listening/' + (lesson.originalId ?? lesson.id) + '/listen'}
            >
              Nghe toàn bộ bài
            </Link>
            <Link
              className="btn secondary"
              to={'/listening/' + (lesson.originalId ?? lesson.id) + '/shadowing'}
            >
              Shadowing
            </Link>
          </>
        )}
        <Link className="text-link" to="/listening">
          Quay lại danh sách
        </Link>
      </div>
    </section>
  )
}
