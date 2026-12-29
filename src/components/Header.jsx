import { useLayoutEffect, useRef, useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { House, Layers, Headphones, BookOpen, NotebookPen, Settings as Gear } from 'lucide-react'
import Settings, { ThemePicker } from '../features/settings/Settings'
import { IconButton } from './UI'

import Clock from '../features/dashboard/Clock'
export const sections = [
  { to: '/', name: 'Trang chủ', icon: House },
  { to: '/vocabulary', name: 'Từ vựng', icon: Layers },
  { to: '/grammar', name: 'Ngữ pháp', icon: BookOpen },
  { to: '/listening', name: 'Listening', icon: Headphones },
  { to: '/notebook', name: 'Sổ tay', icon: NotebookPen },
]
export function Header() {
  const [settings, showSettings] = useState(false)
  const header = useRef(null)
  useLayoutEffect(() => {
    const bar = header.current
    const style = document.documentElement.style
    const measure = () => style.setProperty('--header-height', bar.offsetHeight + 'px')
    const observer = new ResizeObserver(measure)
    measure()
    observer.observe(bar)
    return () => {
      observer.disconnect()
      style.removeProperty('--header-height')
    }
  }, [])
  return (
    <header ref={header} className="header">
      <div className="container-folio head-inner">
        <Link to="/" className="logo" aria-label="Folio · Trang chủ">
          <span className="logo-mark" aria-hidden="true" />
          folio
        </Link>
        <nav aria-label="Điều hướng chính">
          {sections.map(({ icon: Icon, to, name }) => (
            <NavLink to={to} key={to}>
              <Icon />
              {name}
            </NavLink>
          ))}
        </nav>
        <div className="head-tools">
          <Clock />
          <ThemePicker />
          <span className="divider" />
          <IconButton label="Cài đặt" onClick={() => showSettings(true)}>
            <Gear size={22} />
          </IconButton>
        </div>
      </div>
      {settings && <Settings onClose={() => showSettings(false)} />}
    </header>
  )
}
