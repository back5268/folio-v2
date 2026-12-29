import { useMini } from './miniStore'
import { Play, Pause, SkipForward, Square } from 'lucide-react'
import { IconButton } from '../../components/UI'

export default function MiniPlayer() {
  const track = useMini((s) => s.track)
  if (!track) return null
  return (
    <aside className="ear-mini paper" aria-label="Playlist">
      <div>
        <strong>{track.title}</strong>
        <small>{track.position}</small>
      </div>
      <IconButton
        label={track.paused ? 'Tiếp tục playlist' : 'Tạm dừng playlist'}
        onClick={track.toggle}
      >
        {track.paused ? <Play /> : <Pause />}
      </IconButton>
      <IconButton label="Bài kế tiếp" onClick={track.next}>
        <SkipForward />
      </IconButton>
      <IconButton label="Dừng playlist" onClick={track.stop}>
        <Square />
      </IconButton>
    </aside>
  )
}
