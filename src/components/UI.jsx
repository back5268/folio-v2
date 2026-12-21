import { createPortal } from 'react-dom'
import { useEffect, useId, useRef } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, AudioLines, Search as SearchIcon, Volume2, X } from 'lucide-react'
import { useFolio, speak } from '../stores/useFolio'
import { stopSpeech } from '../services/speech'

export function IconButton({ label, children, className = '', ...props }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      className={'icon-btn ' + className}
      {...props}
    >
      {children}
    </button>
  )
}
export function AudioButton({ text, sentence = false }) {
  const playing = useFolio((s) => s.speaking === text)
  return (
    <IconButton
      label={playing ? 'Dừng đọc' : sentence ? 'Nghe câu ví dụ' : 'Nghe phát âm · ' + text}
      className={'audio-btn ' + (playing ? 'playing' : '')}
      onClick={() => (playing ? stopSpeech() : speak(text))}
    >
      {playing ? <AudioLines /> : <Volume2 />}
    </IconButton>
  )
}
export function BackLink({ to, children }) {
  return (
    <Link to={to} className="back-link">
      <ArrowLeft size={17} />
      {children}
    </Link>
  )
}
export function Dialog({ title, children, onClose, className = '' }) {
  const ref = useRef(null),
    id = useId()
  useEffect(() => {
    const dialog = ref.current
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return createPortal(
    <dialog
      onSubmit={(e) => e.stopPropagation()}
      ref={ref}
      aria-labelledby={id}
      className={'popup ' + className}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose()
      }}
    >
      <div className="popup-inner">
        <div className="flex items-center justify-between gap-3 mb-5">
          <h2 id={id}>{title}</h2>
          <IconButton label="Đóng" onClick={onClose}>
            <X />
          </IconButton>
        </div>
        {children}
        <Toast />
      </div>
    </dialog>,
    document.body,
  )
}
export function Progress({ value, total, label }) {
  return (
    <div
      className="progress"
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={value}
    >
      <span style={{ width: (100 * value) / total + '%' }} />
    </div>
  )
}
export function Empty({ title, children }) {
  return (
    <div className="empty paper">
      <h2>{title}</h2>
      {children}
    </div>
  )
}
export function Toast() {
  const message = useFolio((s) => s.toast)
  return (
    <div className="toast" role="status">
      {message}
    </div>
  )
}
export function Search({ value, setValue, placeholder }) {
  return (
    <label className="search">
      <SearchIcon size={19} />
      <input
        type="search"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        aria-label={placeholder}
        placeholder={placeholder}
      />
    </label>
  )
}
export function Loading() {
  return (
    <p className="py-6" role="status">
      Đang mở bài học…
    </p>
  )
}
