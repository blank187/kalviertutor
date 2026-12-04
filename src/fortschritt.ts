// Speichert den Lernfortschritt auf dem Gerät (localStorage).
import { useCallback, useEffect, useState } from 'react'

export interface LektionsErgebnis {
  bestanden: boolean
  beste: number // Anteil richtig beim ersten Versuch, 0..1
}

type Fortschritt = Record<string, LektionsErgebnis>
const SCHLUESSEL = 'klaviertutor.fortschritt.v1'

function lesen(): Fortschritt {
  try {
    return JSON.parse(localStorage.getItem(SCHLUESSEL) ?? '{}') as Fortschritt
  } catch {
    return {}
  }
}

export function useFortschritt() {
  const [daten, setDaten] = useState<Fortschritt>(lesen)
  useEffect(() => {
    const neu = () => setDaten(lesen())
    window.addEventListener('storage', neu)
    return () => window.removeEventListener('storage', neu)
  }, [])

  const speichern = useCallback((id: string, anteil: number, bestanden: boolean) => {
    const alt = lesen()
    const vorher = alt[id]
    alt[id] = {
      bestanden: bestanden || (vorher?.bestanden ?? false),
      beste: Math.max(anteil, vorher?.beste ?? 0),
    }
    localStorage.setItem(SCHLUESSEL, JSON.stringify(alt))
    setDaten(alt)
  }, [])

  return { daten, speichern }
}
