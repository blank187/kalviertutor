import { describe, expect, it } from 'vitest'
import { existsSync } from 'node:fs'
import { dateiname, erkenne, hatSamples, lade, mitRauschen, SAMPLE_DIR, stille, verbinde } from './hilfen'
import { Stabilisator, type Empfindlichkeit } from '../src/musik/tonerkennung'
import { midiName } from '../src/musik/noten'

// Echte Klavieraufnahmen von F2 bis C6 (der Bereich, den die Lektionen benutzen, plus Reserve)
const BEREICH: number[] = []
for (let m = 41; m <= 84; m++) BEREICH.push(m)

describe.runIf(hatSamples)('Tonerkennung mit echten Klavieraufnahmen', { timeout: 60000 }, () => {
  const vorhanden = BEREICH.filter((m) => existsSync(`${SAMPLE_DIR}/${dateiname(m)}.f32`))

  it('hat genug Aufnahmen zum Testen', () => {
    expect(vorhanden.length).toBeGreaterThan(20)
  })

  // laut, mittel, leise (Handy weit weg vom Klavier) und leise mit lautem Raumrauschen
  // Pegel = Lautstärke am Handymikrofon (1 = sehr laut, 0.01 = sehr leise gespielt / Handy weit weg)
  const faelle: { pegel: number; rauschen: number; e?: Empfindlichkeit }[] = [
    { pegel: 1, rauschen: 0.002 },
    { pegel: 0.15, rauschen: 0.002 },
    { pegel: 0.05, rauschen: 0.001 },
    { pegel: 0.02, rauschen: 0.0005 },
    { pegel: 0.01, rauschen: 0.0003 },
    { pegel: 0.15, rauschen: 0.004 },
    { pegel: 0.1, rauschen: 0.004 },
    { pegel: 0.2, rauschen: 0.004, e: 'normal' },
    { pegel: 0.006, rauschen: 0.0002, e: 'sehr-hoch' },
  ]
  for (const { pegel, rauschen, e = 'hoch' } of faelle) {
    it(`erkennt jeden Ton genau einmal (Pegel ${pegel}, Rauschen ${rauschen}, Empfindlichkeit ${e})`, () => {
      const fehler: string[] = []
      for (const midi of vorhanden) {
        // 1,5 s Raumgeräusch vorweg, damit sich die App auf den Raum einstellen kann
        const audio = mitRauschen(verbinde(stille(1.5, rauschen), lade(dateiname(midi), 2.5, pegel), stille(0.5, rauschen)), rauschen)
        const toene = erkenne(audio, new Stabilisator(e))
        const ok = toene.length === 1 && toene[0].midi === midi
        if (!ok) fehler.push(`${dateiname(midi)}: ${toene.map((t) => `${t.midi}@${t.zeit.toFixed(2)}s`).join(', ') || 'nichts'}`)
      }
      expect(fehler).toEqual([])
    })
  }

  for (const pegel of [0.3, 0.02]) {
    it(`reagiert schnell (Pegel ${pegel}: im Schnitt unter 0,15 s, nie über 0,25 s)`, () => {
      const langsam: string[] = []
      const zeiten: number[] = []
      for (const midi of vorhanden) {
        const toene = erkenne(mitRauschen(verbinde(stille(0.5, 0.0005), lade(dateiname(midi), 2.5, pegel)), 0.0005))
        const t = (toene[0]?.zeit ?? 99) - 0.5
        zeiten.push(t)
        if (t > 0.25) langsam.push(`${dateiname(midi)}: ${t.toFixed(2)}s`)
      }
      expect(langsam).toEqual([])
      expect(zeiten.reduce((a, b) => a + b, 0) / zeiten.length).toBeLessThan(0.15)
    })
  }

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
  for (const e of ['normal', 'hoch', 'sehr-hoch'] as const) {
    it(`meldet bei Rauschen nichts (Empfindlichkeit ${e})`, () => {
      for (const r of [0.0003, 0.002, 0.01]) expect(erkenne(stille(5, r), new Stabilisator(e))).toEqual([])
    })
    it(`meldet bei Brummen (50 Hz) mit Rauschen nichts (Empfindlichkeit ${e})`, () => {
      const brumm = stille(5, 0.001).map((v, i) => v + 0.003 * Math.sin((2 * Math.PI * 50 * i) / 48000))
      expect(erkenne(brumm, new Stabilisator(e))).toEqual([])
    })
    it(`meldet bei schwankendem Rauschen nichts (Empfindlichkeit ${e})`, () => {
      // Rauschen, das alle 0,5 s lauter und leiser wird (z. B. Lüfter, Verkehr)
      const x = stille(6, 1).map((v, i) => v * 0.001 * (1 + 0.8 * Math.sin((2 * Math.PI * i) / 24000)))
      expect(erkenne(x, new Stabilisator(e))).toEqual([])
    })
  }
})
