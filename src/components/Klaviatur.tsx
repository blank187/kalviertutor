import { buchstabe, stufeZuMidi } from '../musik/noten'

export type Markierung = 'richtig' | 'falsch' | 'hinweis' | 'info'

interface Props {
  von: number // Stufe der ersten weißen Taste
  bis: number // Stufe der letzten weißen Taste
  markiert?: Map<number, Markierung> // Midi-Ton -> Farbe
  beschriften?: 'alle' | 'c' | 'keine'
  /** Wenn gesetzt, sind die Tasten antippbar */
  beiTaste?: (midi: number) => void
  hoehe?: number
  label?: string
}

const SCHWARZ_NACH = new Set(['C', 'D', 'F', 'G', 'A'])

export function Klaviatur({ von, bis, markiert, beschriften = 'alle', beiTaste, hoehe = 140, label }: Props) {
  const weisse: number[] = []
  for (let s = von; s <= bis; s++) weisse.push(s)
  const breite = 100 / weisse.length
  const klick = beiTaste
    ? (midi: number) => (e: React.PointerEvent) => {
        e.preventDefault()
        beiTaste(midi)
      }
    : undefined

  return (
    <div
      className={`klaviatur${beiTaste ? ' spielbar' : ''}`}
      style={{ height: hoehe }}
      role={beiTaste ? 'group' : 'img'}
      aria-label={label ?? 'Klaviatur'}
    >
      {weisse.map((s) => {
        const midi = stufeZuMidi(s)
        const name = buchstabe(s)
        const m = markiert?.get(midi)
        const zeigen = beschriften === 'alle' || (beschriften === 'c' && name === 'C') || m === 'hinweis'
        return (
          <button
            key={s}
            type="button"
            tabIndex={beiTaste ? 0 : -1}
            className={`taste weiss${m ? ` m-${m}` : ''}${s === 28 ? ' mittel-c' : ''}`}
            data-midi={midi}
            style={{ width: `${breite}%` }}
            onPointerDown={klick?.(midi)}
            aria-label={name}
            disabled={!beiTaste}
          >
            {zeigen && <span>{name}</span>}
          </button>
        )
      })}
      {weisse.map((s, i) => {
        if (s === bis || !SCHWARZ_NACH.has(buchstabe(s))) return null
        const midi = stufeZuMidi(s) + 1
        const m = markiert?.get(midi)
        return (
          <button
            key={`s${s}`}
            type="button"
            tabIndex={-1}
            className={`taste schwarz${m ? ` m-${m}` : ''}`}
            data-midi={midi}
            style={{ left: `${(i + 1) * breite - breite * 0.3}%`, width: `${breite * 0.6}%` }}
            onPointerDown={klick?.(midi)}
            aria-label={`schwarze Taste nach ${buchstabe(s)}`}
            disabled={!beiTaste}
          />
        )
      })}
    </div>
  )
}

/** Hilfsfunktion: Markierungen für mehrere Stufen */
export function markiere(stufen: number[], art: Markierung): Map<number, Markierung> {
  return new Map(stufen.map((s) => [stufeZuMidi(s), art]))
}

