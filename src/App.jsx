import { lazy, Suspense, useLayoutEffect } from 'react'
import { Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { LazyMotion, domAnimation, m } from 'motion/react'
import { Header, sections } from './components/Header'
import { Toast, Loading } from './components/UI'
import { useFolio } from './stores/useFolio'
import { armFeedback } from './services/feedback'
import { stopSpeech } from './services/speech'
import { useMini } from './features/listening/miniStore'
import { track, route } from './features/dashboard/tracking'
const Vocabulary = lazy(() => import('./features/vocabulary/Vocabulary'))
const Dashboard = lazy(() => import('./features/dashboard/Dashboard'))
const MiniPlayer = lazy(() => import('./features/listening/MiniPlayer'))
const Speaking = lazy(() => import('./features/speaking/Speaking'))
const Listening = lazy(() => import('./features/listening/Listening'))
const Grammar = lazy(() => import('./features/grammar/Grammar'))
const Notebook = lazy(() => import('./features/notebook/Notebook'))
const Study = lazy(() => import('./features/vocabulary/Study'))
export default function App() {
  useLayoutEffect(track, [])
  const hasPlaylist = useMini((s) => !!s.track)
  const { pathname } = useLocation()
  const { theme, scale, reduce, speed } = useFolio((s) => s.preferences)
  useLayoutEffect(() => {
    const arm = (e) => armFeedback(e, useFolio.getState().preferences)
    window.addEventListener('pointerdown', arm, true)
    window.addEventListener('keydown', arm, true)
    return () => {
      window.removeEventListener('pointerdown', arm, true)
      window.removeEventListener('keydown', arm, true)
    }
  }, [])
  useLayoutEffect(() => {
    const root = document.documentElement
    root.dataset.theme = theme
    root.dataset.motion = reduce ? 'reduce' : 'normal'
    root.style.fontSize = scale + '%'
    root.style.setProperty('--flip-time', speed + 'ms')
  }, [theme, scale, reduce, speed])
  useLayoutEffect(() => {
    route(pathname)
    document.title =
      'Folio · ' +
      (sections.find((s) => pathname.startsWith(s.to) && s.to !== '/')?.name ?? 'Trang chủ')
    window.scrollTo(0, 0)
    return stopSpeech
  }, [pathname])
  return (
    <LazyMotion features={domAnimation}>
      <button className="skip-link" onClick={() => document.querySelector('main').focus()}>
        Đến nội dung học
      </button>
      <Header />
      <main tabIndex={-1} className="container-folio">
        <Suspense fallback={<Loading />}>
          <m.div
            key={pathname}
            initial={
              reduce || matchMedia('(prefers-reduced-motion: reduce)').matches
                ? false
                : { opacity: 0.5, y: 4 }
            }
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18 }}
          >
            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="vocabulary/:topicId?" element={<Vocabulary />} />
              <Route path="vocabulary/:topicId/:mode" element={<Study />} />
              <Route path="speaking/:kind?/:id?" element={<Speaking />} />
              <Route path="listening/:lessonId?/:mode?" element={<Listening />} />
              <Route path="grammar/:level?/:lessonId?" element={<Grammar />} />
              <Route path="notebook" element={<Notebook />} />
              <Route path="*" element={<Navigate to="/vocabulary" replace />} />
            </Routes>
          </m.div>
        </Suspense>
      </main>
      {hasPlaylist && (
        <Suspense fallback={null}>
          <MiniPlayer />
        </Suspense>
      )}
      <Toast />
    </LazyMotion>
  )
}
