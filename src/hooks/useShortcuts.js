import { useLayoutEffect } from 'react'

export function useShortcuts(handler, onControl) {
  // The visible card and its shortcut handler must change in the same commit.
  useLayoutEffect(() => {
    function onKey(event) {
      if (
        event.defaultPrevented ||
        event.isComposing ||
        event.altKey ||
        event.metaKey ||
        document.querySelector('dialog[open]')
      )
        return
      const target = event.target
      if (event.ctrlKey) {
        if (!event.shiftKey) onControl?.(event)
        return
      }
      if (event.repeat || target.closest('input, textarea, select, [contenteditable=true]')) return
      if (
        [' ', 'Enter'].includes(event.key) &&
        target.closest('button:focus-visible, a:focus-visible')
      )
        return
      if (handler(event.key)) event.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [handler, onControl])
}
