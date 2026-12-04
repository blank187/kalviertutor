import { useEffect, useState } from 'react'

// Einfache Navigation über den Teil nach dem # in der Adresse.
// Funktioniert ohne Server-Konfiguration auf GitHub Pages und später in der Handy-App.
function lesen(): string {
  return window.location.hash.replace(/^#\/?/, '')
}

export function useRoute(): string {
  const [route, setRoute] = useState(lesen)
  useEffect(() => {
    const onChange = () => {
      setRoute(lesen())
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  return route
}
