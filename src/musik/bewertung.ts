// Bewertet einen gespielten Ton und formuliert eine verständliche Rückmeldung.
import { abstandText, buchstabe, lageBeschreibung, midiName, stufeZuMidi, type Schluessel } from './noten'

export type Ergebnis = 'richtig' | 'oktave' | 'falsch'

export interface Bewertung {
  ergebnis: Ergebnis
  titel: string
  text: string
}

export function bewerte(
  art: 'note' | 'name',
  ziel: { stufe: number; schluessel: Schluessel },
  gespielt: number,
): Bewertung {
  const zielMidi = stufeZuMidi(ziel.stufe)
  const name = buchstabe(ziel.stufe)
  const gespieltName = midiName(gespielt)
  const lage = lageBeschreibung(ziel.stufe, ziel.schluessel)

  if (gespielt === zielMidi || (art === 'name' && gespieltName === name)) {
    return {
      ergebnis: 'richtig',
      titel: `Richtig, das ist ein ${name}!`,
      text: art === 'note' ? `Das ${name} liegt ${lage}.` : '',
    }
  }
  if ((gespielt - zielMidi) % 12 === 0) {
    return {
      ergebnis: 'oktave',
      titel: `Richtig, ein ${name}!`,
      text: `${abstandText(gespielt, ziel.stufe)} Achte darauf, welches ${name} gemeint ist.`,
    }
  }
  const tipp =
    art === 'name'
      ? ortTipp(name)
      : abstandText(gespielt, ziel.stufe)
  return {
    ergebnis: 'falsch',
    titel: `Das war ein ${gespieltName}.`,
    text: tipp,
  }
}

/** Wo findet man einen Ton auf der Klaviatur? */
export function ortTipp(name: string): string {
  const tipps: Record<string, string> = {
    C: 'Das C liegt direkt links neben den zwei schwarzen Tasten.',
    D: 'Das D liegt zwischen den zwei schwarzen Tasten.',
    E: 'Das E liegt direkt rechts neben den zwei schwarzen Tasten.',
    F: 'Das F liegt direkt links neben den drei schwarzen Tasten.',
    G: 'Das G liegt zwischen der ersten und zweiten der drei schwarzen Tasten.',
    A: 'Das A liegt zwischen der zweiten und dritten der drei schwarzen Tasten.',
    H: 'Das H liegt direkt rechts neben den drei schwarzen Tasten.',
  }
  return tipps[name] ?? ''
}
