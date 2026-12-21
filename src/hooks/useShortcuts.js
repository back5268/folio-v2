import { useLayoutEffect } from 'react'

export function useShortcuts(handler) {
  // The visible card and its shortcut handler must change in the same commit.
  useLayoutEffect(() => {
    function onKey(event) {
      if (
        event.defaultPrevented ||
        event.repeat ||
        event.isComposing ||
        event.altKey ||
        event.metaKey ||
        event.ctrlKey ||
        document.querySelector('dialog[open]')
      )
        return
      const target = event.target
      if (target.closest('input, textarea, select, [contenteditable=true]')) return
      if (
        [' ', 'Enter'].includes(event.key) &&
        target.closest('button:focus-visible, a:focus-visible')
      )
        return
      if (handler(event.key)) event.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [handler])
}
