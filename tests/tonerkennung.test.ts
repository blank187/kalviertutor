import { describe, expect, it } from 'vitest'
import { existsSync } from 'node:fs'
import { dateiname, erkenne, hatSamples, lade, mitRauschen, SAMPLE_DIR, stille, verbinde } from './hilfen'
import { Stabilisator } from '../src/musik/tonerkennung'
import { midiName } from '../src/musik/noten'

// Echte Klavieraufnahmen von F2 bis C6 (der Bereich, den die Lektionen benutzen, plus Reserve)
const BEREICH: number[] = []
for (let m = 41; m <= 84; m++) BEREICH.push(m)

describe.runIf(hatSamples)('Tonerkennung mit echten Klavieraufnahmen', () => {
  const vorhanden = BEREICH.filter((m) => existsSync(`${SAMPLE_DIR}/${dateiname(m)}.f32`))

  it('hat genug Aufnahmen zum Testen', () => {
    expect(vorhanden.length).toBeGreaterThan(20)
  })

  // laut, mittel, leise (Handy weit weg vom Klavier) und leise mit lautem Raumrauschen
  const faelle = [
    { pegel: 1, rauschen: 0.002 },
    { pegel: 0.15, rauschen: 0.002 },
    { pegel: 0.05, rauschen: 0.001 },
    { pegel: 0.15, rauschen: 0.004 },
  ]
  for (const { pegel, rauschen } of faelle) {
    it(`erkennt jeden Ton genau einmal (Pegel ${pegel}, Rauschen ${rauschen})`, () => {
      const fehler: string[] = []
      for (const midi of vorhanden) {
        const audio = mitRauschen(verbinde(stille(0.5), lade(dateiname(midi), 2.5, pegel), stille(0.5)), rauschen)
        const toene = erkenne(audio)
        const ok = toene.length === 1 && toene[0].midi === midi
        if (!ok) fehler.push(`${dateiname(midi)}: ${toene.map((t) => `${t.midi}@${t.zeit.toFixed(2)}s`).join(', ') || 'nichts'}`)
      }
      expect(fehler).toEqual([])
    })
  }

  it('reagiert schnell (unter 0,3 s nach dem Anschlag)', () => {
    const langsam: string[] = []
    for (const midi of vorhanden) {
      const toene = erkenne(verbinde(stille(0.5), lade(dateiname(midi))))
      const t = toene[0]?.zeit ?? 99
      if (t - 0.5 > 0.3) langsam.push(`${dateiname(midi)}: ${(t - 0.5).toFixed(2)}s`)
    }
    expect(langsam).toEqual([])
  })

  it('erkennt eine schnelle Tonfolge C D E F G', () => {
    const folge = [60, 62, 64, 65, 67].map((m) => lade(dateiname(m), 0.6))
    const toene = erkenne(mitRauschen(verbinde(stille(0.3), ...folge)))
    expect(toene.map((t) => midiName(t.midi))).toEqual(['C', 'D', 'E', 'F', 'G'])
  })

  it('erkennt eine Tonfolge im Bassschlüssel G2 C3 E3 G3 C4', () => {
    const folge = [43, 48, 52, 55, 60].map((m) => lade(dateiname(m), 0.7))
    const toene = erkenne(mitRauschen(verbinde(stille(0.3), ...folge)))
    expect(toene.map((t) => t.midi)).toEqual([43, 48, 52, 55, 60])
  })

  it('erkennt denselben Ton zweimal hintereinander als zwei Anschläge', () => {
    const e = lade(dateiname(64), 0.8)
    const toene = erkenne(verbinde(stille(0.3), e, e))
    expect(toene.map((t) => t.midi)).toEqual([64, 64])
  })

  it('meldet nach dem Zurücksetzen den Nachklang nicht noch einmal', () => {
    const stabil = new Stabilisator()
    const ton = lade(dateiname(67), 2.5)
    const vorher = erkenne(verbinde(stille(0.3), ton.subarray(0, 24000)), stabil)
    expect(vorher.map((t) => t.midi)).toEqual([67])
    stabil.zuruecksetzen()
    const nachklang = erkenne(ton.subarray(24000), stabil)
    expect(nachklang).toEqual([])
  })
})

describe('Tonerkennung ohne Ton', () => {
  it('meldet bei Stille und Rauschen nichts', () => {
    expect(erkenne(stille(3, 0.004))).toEqual([])
  })
})
