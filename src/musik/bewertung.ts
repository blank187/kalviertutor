// Bewertet einen gespielten Ton und formuliert eine verständliche Rückmeldung.
import { abstandText, buchstabe, lageBeschreibung, midiName, tonMidi, tonName, type Schluessel, type Ton } from './noten'
import { vergleicheAkkord } from './akkorde'

export type Ergebnis = 'richtig' | 'oktave' | 'falsch'

export interface Bewertung {
  ergebnis: Ergebnis
  titel: string
  text: string
}

export function bewerte(
  art: 'note' | 'name',
  ziel: { ton: Ton; schluessel: Schluessel },
  gespielt: number,
): Bewertung {
  const zielMidi = tonMidi(ziel.ton)
  const name = tonName(ziel.ton)
  const gespieltName = midiName(gespielt)
  const lage = lageBeschreibung(ziel.ton.stufe, ziel.schluessel)
  const stamm = buchstabe(ziel.ton.stufe)
  const erklaerung =
    ziel.ton.vz === 0
      ? `Das ${name} liegt ${lage}.`
      : `Das ${name} steht ${lage}, wie das ${stamm}. ${ziel.ton.vz === 1 ? 'Das Kreuz davor heißt: die Taste rechts daneben.' : 'Das B davor heißt: die Taste links daneben.'}`

  if (gespielt === zielMidi || (art === 'name' && (gespielt - zielMidi) % 12 === 0)) {
    return {
      ergebnis: 'richtig',
      titel: `Richtig, das ist ein ${name}!`,
      text: art === 'note' ? erklaerung : '',
    }
  }
  if ((gespielt - zielMidi) % 12 === 0) {
    return {
      ergebnis: 'oktave',
      titel: `Richtig, ein ${name}!`,
      text: `${abstandText(gespielt, ziel.ton)} Achte darauf, welches ${name} gemeint ist.`,
    }
  }
  const tipp = art === 'name' ? ortTipp(name) : abstandText(gespielt, ziel.ton)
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

export interface AkkordBewertung extends Bewertung {
  fehlend: number[]
  zuviel: number[]
}

/** Bewertet einen gespielten Akkord (alle gleichzeitig gespielten Töne) */
export function bewerteAkkord(
  ziel: { toene: Ton[]; name?: string },
  gespielt: number[],
  quelle: 'mikrofon' | 'tasten' = 'mikrofon',
): AkkordBewertung {
  const erwartet = ziel.toene.map(tonMidi)
  const v = vergleicheAkkord(erwartet, gespielt)
  const namen = ziel.toene.map(tonName).join(', ')
  const was = ziel.name ? `${ziel.name} (${namen})` : namen
  if (v.richtig) {
    return { ergebnis: 'richtig', titel: `Richtig, das ist ${was}!`, text: '', fehlend: [], zuviel: [] }
  }
  const nameVon = (m: number) => {
    const t = ziel.toene.find((x) => tonMidi(x) === m)
    return t ? tonName(t) : midiName(m)
  }
  const teile: string[] = []
  if (v.fehlend.length) teile.push(`Es fehlt: ${v.fehlend.map(nameVon).join(', ')}.`)
  if (v.zuviel.length) teile.push(`Nicht dazu gehört: ${v.zuviel.map(nameVon).join(', ')}.`)
  const liste = gespielt.map(midiName).join(', ')
  const gehoert = quelle === 'tasten' ? `Du hast ${liste} angetippt.` : gespielt.length ? `Ich habe ${liste} gehört.` : 'Ich habe keinen Akkord gehört.'
  return {
    ergebnis: 'falsch',
    titel: v.fehlend.length && !v.zuviel.length ? 'Fast!' : 'Noch nicht ganz.',
    text: `${gehoert} ${teile.join(' ')}`,
    fehlend: v.fehlend,
    zuviel: v.zuviel,
  }
}
