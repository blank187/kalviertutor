import { describe, expect, it } from 'vitest'
import { dateiname, hatSamples, lade, mitRauschen, RATE, stille, verbinde } from './hilfen'
import { AkkordSammler, analysiereAkkord, AKKORD_FENSTER, vergleicheAkkord } from '../src/musik/akkorde'
import { aufgabenPool, lektionen } from '../src/data/notenLektionen'
import { tonMidi } from '../src/musik/noten'

const HOP = Math.round(RATE * 0.025)

/** Mischt Töne zu einem Akkord; versatz = Verzögerung je Finger in Sekunden */
function akkord(midis: number[], pegel = 0.1, dauer = 1.2, versatz: number[] = []) {
  const n = Math.round(dauer * RATE)
  const out = new Float32Array(n)
  midis.forEach((m, j) => {
    const v = Math.round((versatz[j] ?? 0) * RATE)
    const t = lade(dateiname(m), dauer, pegel * (0.8 + 0.4 * ((j * 37) % 10) / 10))
    for (let i = 0; i + v < n && i < t.length; i++) out[i + v] += t[i]
  })
  return out
}

function erkenneAkkorde(audio: Float32Array) {
  const s = new AkkordSammler()
  const out: { toene: number[]; zeit: number }[] = []
  for (let start = 0; start + AKKORD_FENSTER <= audio.length; start += HOP) {
    const f = audio.subarray(start, start + AKKORD_FENSTER)
    const kurz = f.subarray(AKKORD_FENSTER - 4096)
    let sum = 0
    for (let i = 0; i < kurz.length; i++) sum += kurz[i] * kurz[i]
    const r = s.verarbeite(Math.sqrt(sum / kurz.length), () => analysiereAkkord(f, RATE).toene)
    if (r) out.push({ toene: r, zeit: (start + AKKORD_FENSTER) / RATE })
  }
  return out
}

// Alle Klänge aus den Akkord-Übungen der Lektionen, plus ein paar zusätzliche
const AUS_LEKTIONEN: [string, number[]][] = lektionen
  .filter((l) => l.uebung.art === 'akkord')
  .flatMap((l) => aufgabenPool(l.uebung).map((a) => [`L${l.nr} ${a.name ?? ''}`, a.toene.map(tonMidi).sort((x, y) => x - y)] as [string, number[]]))
const LEKTIONS_AKKORDE: [string, number[]][] = [
  ...AUS_LEKTIONEN,
  ['C-Dur', [60, 64, 67]], ['F-Dur', [65, 69, 72]], ['G-Dur', [67, 71, 74]], ['G-Dur (Umkehrung)', [62, 67, 71]],
  ['a-Moll', [69, 72, 76]], ['d-Moll', [62, 65, 69]], ['e-Moll', [64, 67, 71]], ['C-Dur tief', [48, 52, 55]],
  ['F-Dur tief', [53, 57, 60]], ['G-Dur tief', [43, 47, 50]], ['Terz C-E', [60, 64]], ['Quinte C-G', [60, 67]],
  ['Terz D-F', [62, 65]], ['Sexte E-C', [64, 72]], ['Quarte G-C', [67, 72]], ['Sekunde E-F', [64, 65]],
  ['C-Dur mit Bass', [48, 64, 67, 72].filter((x) => x !== 72)], ['G7', [67, 71, 74, 77]],
]

describe.runIf(hatSamples)('Akkorderkennung mit echten Klavieraufnahmen', { timeout: 120000 }, () => {
  for (const [pegel, rauschen] of [[0.1, 0.001], [0.03, 0.0005], [0.01, 0.0003], [0.1, 0.004]] as const) {
    it(`erkennt jeden Lektions-Akkord genau einmal (Pegel ${pegel}, Rauschen ${rauschen})`, () => {
      const fehler: string[] = []
      for (const [name, midis] of LEKTIONS_AKKORDE) {
        for (const versatz of [[], [0, 0.02, 0.04], [0.03, 0, 0.015]]) {
          const audio = mitRauschen(verbinde(stille(1.5, rauschen), akkord(midis, pegel, 1.2, versatz), stille(0.5, rauschen)), rauschen)
          const r = erkenneAkkorde(audio)
          if (r.length !== 1 || !vergleicheAkkord(midis, r[0].toene).richtig) {
            fehler.push(`${name} ${versatz.join('/')}: ${r.map((x) => `[${x.toene}]@${x.zeit.toFixed(2)}`).join(' ') || 'nichts'}`)
          }
        }
      }
      expect(fehler).toEqual([])
    })
  }

  it('erkennt falsch gegriffene Akkorde als falsch und nennt die Fehler', () => {
    // [erwartet, gespielt, fehlend, zuviel]
    const faelle: [number[], number[], number[], number[]][] = [
      [[60, 64, 67], [60, 65, 69], [64, 67], [65, 69]], // F-Dur statt C-Dur
      [[60, 64, 67], [60, 63, 67], [64], [63]], // c-Moll statt C-Dur
      [[60, 64, 67], [60, 64], [67], []], // G vergessen
      [[60, 64, 67], [60, 64, 69], [67], [69]], // A statt G
      [[65, 69, 72], [64, 69, 72], [65], [64]], // E statt F
      [[67, 71, 74], [67, 72, 74], [71], [72]], // C statt H
      [[62, 65, 69], [62, 66, 69], [65], [66]], // Fis statt F (D-Dur statt d-Moll)
      [[48, 52, 55], [48, 53, 55], [52], [53]], // im Bass: F statt E
      [[60, 64], [60, 65], [64], [65]], // Zweiklang: Quarte statt Terz
      [[60, 67], [60], [67], []], // Quinte: oberer Ton fehlt
    ]
    const fehler: string[] = []
    for (const [soll, gespielt, fehlend, zuviel] of faelle) {
      const r = erkenneAkkorde(mitRauschen(verbinde(stille(1.5), akkord(gespielt), stille(0.3))))
      const v = r.length === 1 ? vergleicheAkkord(soll, r[0].toene) : null
      if (!v || v.richtig || v.fehlend.join() !== fehlend.join() || v.zuviel.join() !== zuviel.join()) {
        fehler.push(`soll ${soll} gespielt ${gespielt}: erkannt ${r.map((x) => x.toene).join(' | ')} -> ${JSON.stringify(v)}`)
      }
    }
    expect(fehler).toEqual([])
  })

  it('erkennt einzelne Töne im Akkord-Modus als einen Ton', () => {
    const fehler: string[] = []
    for (let m = 43; m <= 79; m++) {
      const r = erkenneAkkorde(mitRauschen(verbinde(stille(1.5), lade(dateiname(m), 1.2, 0.1), stille(0.3))))
      if (r.length !== 1 || r[0].toene.join() !== String(m)) fehler.push(`${m}: ${r.map((x) => x.toene).join(' | ') || 'nichts'}`)
    }
    expect(fehler).toEqual([])
  })

  it('erkennt eine Akkordfolge C F G C', () => {
    const folge = [[60, 64, 67], [65, 69, 72], [67, 71, 74], [60, 64, 67]]
    const audio = mitRauschen(verbinde(stille(1.5), ...folge.map((a) => akkord(a, 0.1, 0.9))))
    const r = erkenneAkkorde(audio)
    expect(r).toHaveLength(4)
    r.forEach((x, i) => expect(vergleicheAkkord(folge[i], x.toene).richtig, `${x.toene}`).toBe(true))
  })

  it('reagiert in unter 0,5 s', () => {
    const r = erkenneAkkorde(verbinde(stille(1.5), akkord([60, 64, 67])))
    expect(r[0].zeit - 1.5).toBeLessThan(0.5)
  })
})

describe('Akkorderkennung ohne Ton', () => {
  it('meldet bei Rauschen und Brummen nichts', () => {
    expect(erkenneAkkorde(stille(5, 0.002))).toEqual([])
    const brumm = stille(5, 0.001).map((v, i) => v + 0.003 * Math.sin((2 * Math.PI * 50 * i) / 48000))
    expect(erkenneAkkorde(brumm)).toEqual([])
  })
})
