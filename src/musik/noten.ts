// Grundlagen: Notennamen, Tonhöhen und Positionen im Notensystem.
//
// Eine Note ohne Vorzeichen wird über ihre "Stufe" beschrieben:
// stufe = oktave * 7 + buchstabe (C=0, D=1, E=2, F=3, G=4, A=5, H=6).
// Das Mittel-C (C4) hat die Stufe 28.

export const BUCHSTABEN = ['C', 'D', 'E', 'F', 'G', 'A', 'H'] as const
const HALBTOENE = [0, 2, 4, 5, 7, 9, 11]
// Für Vexflow (internationale Schreibweise: H heißt dort B)
const INTERNATIONAL = ['c', 'd', 'e', 'f', 'g', 'a', 'b']

export type Schluessel = 'violin' | 'bass'

export const MITTEL_C = 28

/** Stufe aus Kurzschreibweise wie "C4", "H3" */
export function stufe(name: string): number {
  const b = BUCHSTABEN.indexOf(name[0].toUpperCase() as (typeof BUCHSTABEN)[number])
  const oktave = Number(name.slice(1))
  if (b < 0 || Number.isNaN(oktave)) throw new Error(`Unbekannte Note: ${name}`)
  return oktave * 7 + b
}

export function buchstabe(s: number): string {
  return BUCHSTABEN[((s % 7) + 7) % 7]
}

export function oktave(s: number): number {
  return Math.floor(s / 7)
}

export function stufeZuMidi(s: number): number {
  return 12 * (oktave(s) + 1) + HALBTOENE[((s % 7) + 7) % 7]
}

/** Gibt die Stufe zurück, wenn der Midi-Ton eine weiße Taste ist, sonst null */
export function midiZuStufe(midi: number): number | null {
  const okt = Math.floor(midi / 12) - 1
  const i = HALBTOENE.indexOf(midi - 12 * (okt + 1))
  return i < 0 ? null : okt * 7 + i
}

export function istSchwarzeTaste(midi: number): boolean {
  return midiZuStufe(midi) === null
}

const MIDI_NAMEN = ['C', 'Cis', 'D', 'Dis', 'E', 'F', 'Fis', 'G', 'Gis', 'A', 'B', 'H']

/** Deutscher Name eines beliebigen Tons (auch schwarze Tasten), ohne Oktave */
export function midiName(midi: number): string {
  return MIDI_NAMEN[((midi % 12) + 12) % 12]
}

export function frequenzZuMidi(f: number): { midi: number; cent: number } {
  const genau = 69 + 12 * Math.log2(f / 440)
  const midi = Math.round(genau)
  return { midi, cent: Math.round((genau - midi) * 100) }
}

export function midiZuFrequenz(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12)
}

export function vexflowKey(s: number): string {
  return `${INTERNATIONAL[((s % 7) + 7) % 7]}/${oktave(s)}`
}

/** Unterste Linie des Notensystems: E4 im Violinschlüssel, G2 im Bassschlüssel */
export function untersteLinie(schluessel: Schluessel): number {
  return schluessel === 'violin' ? stufe('E4') : stufe('G2')
}

/** Beschreibt, wo eine Note im Notensystem liegt, in Worten. */
export function lageBeschreibung(s: number, schluessel: Schluessel): string {
  const abstand = s - untersteLinie(schluessel) // 0 = unterste Linie, 8 = oberste Linie
  if (abstand >= 0 && abstand <= 8) {
    const nr = Math.floor(abstand / 2) + 1
    if (abstand % 2 === 0) {
      const linie = ['auf der untersten Linie', 'auf der 2. Linie von unten', 'auf der mittleren Linie', 'auf der 4. Linie von unten', 'auf der obersten Linie']
      return linie[nr - 1]
    }
    return `im ${nr}. Zwischenraum von unten`
  }
  if (abstand === -1) return 'direkt unter der untersten Linie'
  if (abstand === 9) return 'direkt über der obersten Linie'
  const unten = abstand < 0
  const weg = unten ? -abstand : abstand - 8
  const hilfslinien = Math.floor(weg / 2)
  const wort = hilfslinien === 1 ? 'einer Hilfslinie' : `${hilfslinien} Hilfslinien`
  return weg % 2 === 0
    ? `auf ${wort} ${unten ? 'unter' : 'über'} dem System`
    : `${unten ? 'unter' : 'über'} ${wort} ${unten ? 'unter' : 'über'} dem System`
}

/** Freundliche Erklärung, wie weit der gespielte Ton vom gesuchten entfernt ist. */
export function abstandText(gespieltMidi: number, gesuchtStufe: number): string {
  const ziel = stufeZuMidi(gesuchtStufe)
  const diff = gespieltMidi - ziel
  if (diff === 0) return ''
  if (diff % 12 === 0) {
    const n = Math.abs(diff / 12)
    return `Richtiger Ton, aber ${n === 1 ? 'eine Oktave' : `${n} Oktaven`} zu ${diff > 0 ? 'hoch' : 'tief'}.`
  }
  const gespieltStufe = midiZuStufe(gespieltMidi)
  if (gespieltStufe === null) {
    return `Das war eine schwarze Taste. Gesucht ist eine weiße Taste${diff > 0 ? ' etwas tiefer' : ' etwas höher'}.`
  }
  const schritte = gesuchtStufe - gespieltStufe
  const n = Math.abs(schritte)
  const weite = n === 1 ? 'eine Taste' : `${n} weiße Tasten`
  return `Die gesuchte Taste liegt ${weite} weiter ${schritte > 0 ? 'rechts (höher)' : 'links (tiefer)'}.`
}
