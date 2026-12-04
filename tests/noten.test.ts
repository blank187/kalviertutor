import { describe, expect, it } from 'vitest'
import { abstandText, frequenzZuMidi, lageBeschreibung, midiZuStufe, stufe, stufeZuMidi } from '../src/musik/noten'
import { bewerte } from '../src/musik/bewertung'
import { aufgabenPool, aufgabenReihe, lektionen } from '../src/data/notenLektionen'

describe('Notengrundlagen', () => {
  it('rechnet Stufen und Midi richtig um', () => {
    expect(stufeZuMidi(stufe('C4'))).toBe(60)
    expect(stufeZuMidi(stufe('A4'))).toBe(69)
    expect(stufeZuMidi(stufe('H3'))).toBe(59)
    expect(stufeZuMidi(stufe('G2'))).toBe(43)
    expect(midiZuStufe(61)).toBeNull()
    for (let m = 36; m <= 96; m++) {
      const s = midiZuStufe(m)
      if (s !== null) expect(stufeZuMidi(s)).toBe(m)
    }
  })

  it('erkennt Frequenzen', () => {
    expect(frequenzZuMidi(440).midi).toBe(69)
    expect(frequenzZuMidi(261.63).midi).toBe(60)
    expect(frequenzZuMidi(98).midi).toBe(43)
  })

  it('beschreibt die Lage im Violinschlüssel richtig', () => {
    const v = (n: string) => lageBeschreibung(stufe(n), 'violin')
    expect(v('C4')).toBe('auf einer Hilfslinie unter dem System')
    expect(v('D4')).toBe('direkt unter der untersten Linie')
    expect(v('E4')).toBe('auf der untersten Linie')
    expect(v('F4')).toBe('im 1. Zwischenraum von unten')
    expect(v('G4')).toBe('auf der 2. Linie von unten')
    expect(v('H4')).toBe('auf der mittleren Linie')
    expect(v('C5')).toBe('im 3. Zwischenraum von unten')
    expect(v('F5')).toBe('auf der obersten Linie')
    expect(v('G5')).toBe('direkt über der obersten Linie')
    expect(v('A5')).toBe('auf einer Hilfslinie über dem System')
  })

  it('beschreibt die Lage im Bassschlüssel richtig', () => {
    const b = (n: string) => lageBeschreibung(stufe(n), 'bass')
    expect(b('G2')).toBe('auf der untersten Linie')
    expect(b('C3')).toBe('im 2. Zwischenraum von unten')
    expect(b('F3')).toBe('auf der 4. Linie von unten')
    expect(b('A3')).toBe('auf der obersten Linie')
    expect(b('H3')).toBe('direkt über der obersten Linie')
    expect(b('C4')).toBe('auf einer Hilfslinie über dem System')
  })

  it('erklärt den Abstand zum gesuchten Ton', () => {
    expect(abstandText(62, stufe('C4'))).toBe('Die gesuchte Taste liegt eine Taste weiter links (tiefer).')
    expect(abstandText(64, stufe('G4'))).toBe('Die gesuchte Taste liegt 2 weiße Tasten weiter rechts (höher).')
    expect(abstandText(72, stufe('C4'))).toBe('Richtiger Ton, aber eine Oktave zu hoch.')
    expect(abstandText(61, stufe('C4'))).toContain('schwarze Taste')
  })
})

describe('Bewertung', () => {
  const e4 = { stufe: stufe('E4'), schluessel: 'violin' as const }
  it('richtig', () => expect(bewerte('note', e4, 64).ergebnis).toBe('richtig'))
  it('falsche Oktave zählt mit Hinweis', () => {
    const b = bewerte('note', e4, 76)
    expect(b.ergebnis).toBe('oktave')
    expect(b.text).toContain('Oktave zu hoch')
  })
  it('falsch', () => expect(bewerte('note', e4, 65).ergebnis).toBe('falsch'))
  it('bei Notennamen ist die Oktave egal', () => expect(bewerte('name', e4, 52).ergebnis).toBe('richtig'))
})

describe('Lektionen', () => {
  it('jede Übung lässt sich mit der Klaviatur der Übung spielen', () => {
    for (const l of lektionen) {
      const von = stufe(l.uebung.tastenVon)
      const bis = stufe(l.uebung.tastenBis)
      for (const a of aufgabenPool(l.uebung)) {
        expect(a.stufe, `Lektion ${l.nr}`).toBeGreaterThanOrEqual(von)
        expect(a.stufe, `Lektion ${l.nr}`).toBeLessThanOrEqual(bis)
      }
    }
  })
  it('Aufgabenreihen haben die richtige Länge, keine direkten Wiederholungen und alle Noten', () => {
    for (const l of lektionen) {
      for (let i = 0; i < 50; i++) {
        const r = aufgabenReihe(l.uebung)
        expect(r).toHaveLength(l.uebung.anzahl)
        for (let k = 1; k < r.length; k++) expect(r[k].stufe === r[k - 1].stufe && r[k].schluessel === r[k - 1].schluessel).toBe(false)
        const pool = aufgabenPool(l.uebung)
        if (l.uebung.anzahl >= pool.length) expect(new Set(r.map((a) => `${a.schluessel}${a.stufe}`)).size).toBe(pool.length)
      }
    }
  })
  it('alle Noten in Lektionen sind gültig', () => {
    for (const l of lektionen) for (const e of l.erklaerungen) for (const n of e.bild?.noten ?? []) expect(() => stufe(n)).not.toThrow()
  })
})
