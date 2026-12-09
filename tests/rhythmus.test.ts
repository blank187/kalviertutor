import { describe, expect, it } from 'vitest'
import { bewerteRhythmus, verzoegerung, leseMuster, RHYTHMUS_PEGEL_FENSTER, RHYTHMUS_TIEFPASS, RHYTHMUS_TIEFPASS_STUFEN, RhythmusAnschlag, zaehlzeit } from '../src/musik/rhythmus'
import { dateiname, hatSamples, lade, RATE } from './hilfen'
import { rhythmusLektionen } from '../src/data/rhythmusLektionen'

describe('Rhythmus-Muster', () => {
  it('liest Notenwerte, Pausen und Takte', () => {
    const m = leseMuster('q q h | rq 8 8 h', [4, 4])
    expect(m.ereignisse.map((e) => e.start)).toEqual([0, 1, 2, 4, 5, 5.5, 6])
    expect(m.ereignisse[3].pause).toBe(true)
    expect(m.laenge).toBe(8)
    expect(m.ereignisse.map((e) => zaehlzeit(e, 4))).toEqual(['1', '2', '3', '1', '2', '+', '3'])
  })
  it('meldet falsche Taktlängen', () => {
    expect(() => leseMuster('q q q', [4, 4])).toThrow()
  })
  it('alle Muster der Lektionen sind gültig', () => {
    for (const l of rhythmusLektionen) {
      for (const e of l.erklaerungen) if (e.muster) expect(() => leseMuster(e.muster!, e.taktart ?? l.taktart)).not.toThrow()
      for (const m of l.uebung.muster) expect(() => leseMuster(m, l.taktart), `${l.nr}: ${m}`).not.toThrow()
    }
  })
})

describe('Rhythmus-Auswertung', () => {
  const schlag = 60 / 70
  const soll = [0, 1, 2, 3].map((i) => 1 + i * schlag)
  it('genau gespielt', () => {
    const r = bewerteRhythmus(soll, soll.map((t, i) => t + [0.03, -0.05, 0.08, 0][i]), schlag)
    expect(r.richtig).toBe(true)
  })
  it('rechnet eine gleichbleibende Verzögerung heraus', () => {
    const spaet = soll.map((t, i) => t + 0.15 + [0.02, -0.01, 0, 0.01][i])
    const v = verzoegerung(soll, spaet, schlag, 0.25)
    expect(v).toBeCloseTo(0.155, 2)
    expect(bewerteRhythmus(soll, spaet.map((t) => t - v), schlag).richtig).toBe(true)
    // nie mehr als das Maximum, nie verfrüht
    expect(verzoegerung(soll, soll.map((t) => t + 0.25), schlag, 0.1)).toBe(0.1)
    expect(verzoegerung(soll, soll.map((t) => t - 0.1), schlag, 0.25)).toBe(0)
    expect(verzoegerung(soll, [soll[0] + 0.1, soll[1] + 0.1], schlag, 0.25)).toBe(0)
  })
  it('zu früh, zu spät, fehlt, zu viel', () => {
    const r = bewerteRhythmus(soll, [soll[0] - 0.2, soll[1] + 0.22, soll[3], soll[3] + 0.45], schlag)
    expect(r.noten.map((n) => n.status)).toEqual(['frueh', 'spaet', 'fehlt', 'genau'])
    expect(r.zuviel).toHaveLength(1)
    expect(r.richtig).toBe(false)
  })
})

/** Biquad-Tiefpass wie BiquadFilterNode (Q = 0,707). */
function tiefpass(x: Float32Array, f: number) {
  const w = (2 * Math.PI * f) / RATE, al = Math.sin(w) / (2 * Math.SQRT1_2), c = Math.cos(w)
  const a0 = 1 + al
  const b0 = (1 - c) / 2 / a0, b1 = (1 - c) / a0, b2 = b0, a1 = (-2 * c) / a0, a2 = (1 - al) / a0
  const y = new Float32Array(x.length)
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0
  for (let i = 0; i < x.length; i++) {
    const v = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2
    x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v
  }
  return y
}

describe.runIf(hatSamples)('Anschläge am Klavier für Rhythmus', { timeout: 60000 }, () => {
  function simuliere(noten: { zeit: number; midi: number }[], klicks: number[], pegel = 0.1, dauer = 6, geraeusche: number[] = []) {
    const x = new Float32Array(Math.round(dauer * RATE))
    for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * 0.001
    // Klatschen/Klopfen: kurzes, lautes Rauschen
    for (const g of geraeusche) {
      const o = Math.round(g * RATE)
      for (let i = 0; i < 0.05 * RATE; i++) x[o + i] += (Math.random() * 2 - 1) * 0.2 * Math.exp(-i / (0.01 * RATE))
    }
    noten.forEach((n, k) => {
      // Wird dieselbe Taste wieder angeschlagen, endet der alte Ton dort (wie beim echten Klavier).
      const naechste = noten.slice(k + 1).find((m) => m.midi === n.midi)
      const t = lade(dateiname(n.midi), Math.min(1.5, naechste ? naechste.zeit - n.zeit : 1.5), pegel)
      const aus = Math.round(0.03 * RATE)
      for (let i = 0; i < aus && i < t.length; i++) t[t.length - 1 - i] *= i / aus
      const o = Math.round(n.zeit * RATE)
      for (let i = 0; i < t.length && o + i < x.length; i++) x[o + i] += t[i]
    })
    // Metronom-Klick, wie ihn das Handy-Mikrofon vom eigenen Lautsprecher hört
    klicks.forEach((k, j) => {
      const o = Math.round(k * RATE)
      const f = j % 4 === 0 ? 5000 : 4000 // betonter Klick auf der Eins
      // Hüllkurve wie klick() in klang.ts: 3 ms weicher Einsatz, dann Abklingen
      for (let i = 0; i < 0.045 * RATE; i++) {
        const t = i / RATE
        const h = t < 0.003 ? t / 0.003 : Math.exp(-(t - 0.003) / 0.008)
        x[o + i] += 0.08 * Math.sin(2 * Math.PI * f * t) * h
      }
    })
    // Wie in der App: Pegel nach vier Tiefpässen (1,5 kHz), damit der Klick kaum zählt
    let y = x
    for (let i = 0; i < RHYTHMUS_TIEFPASS_STUFEN; i++) y = tiefpass(y, RHYTHMUS_TIEFPASS)
    const a = new RhythmusAnschlag()
    const hop = Math.round(0.01 * RATE)
    const gefunden: number[] = []
    for (let e = 8192; e <= x.length; e += hop) {
      const kurz = y.subarray(e - RHYTHMUS_PEGEL_FENSTER, e)
      let s = 0
      for (let i = 0; i < kurz.length; i++) s += kurz[i] * kurz[i]
      const t = a.verarbeite(Math.sqrt(s / kurz.length), e / RATE, () => x.subarray(e - 8192, e), RATE)
      if (t !== null) gefunden.push(t)
    }
    return gefunden
  }

  it('findet jeden Anschlag (Abweichung unter 40 ms) und ignoriert den Metronom-Klick', () => {
    const schlag = 60 / 80
    const zeiten = [1, 1 + schlag, 1 + 2 * schlag, 1 + 2.5 * schlag, 1 + 3 * schlag, 1 + 5 * schlag]
    const klicks = Array.from({ length: 7 }, (_, i) => 1 + i * schlag)
    for (const midis of [[60, 64, 67, 65, 62, 48], [72, 76, 79, 84, 81, 77], [41, 45, 48, 43, 40, 52]]) {
      for (const pegel of [0.1, 0.02, 0.008]) {
        const g = simuliere(zeiten.map((zeit, i) => ({ zeit, midi: midis[i] })), klicks, pegel)
        const info = `Töne ${midis}, Pegel ${pegel}: ${g.map((x) => x.toFixed(3))}`
        expect(g.length, info).toBe(zeiten.length)
        g.forEach((t, i) => expect(Math.abs(t - zeiten[i]), `${info} Anschlag ${i}`).toBeLessThan(0.04))
      }
    }
  })

  it('meldet bei Klicks und Geräuschen ohne Klavier nichts', () => {
    expect(simuliere([], Array.from({ length: 8 }, (_, i) => 0.5 + i * 0.6))).toEqual([])
    for (let i = 0; i < 5; i++) expect(simuliere([], [], 0.1, 6, [0.7, 1.9, 3.1, 4.4, 5.3])).toEqual([])
  })

  it('zählt ein Geräusch im Nachklang nicht als Anschlag', () => {
    for (const [a, b] of [[60, 64], [43, 48], [72, 79]]) {
      const g = simuliere([{ zeit: 1, midi: a }, { zeit: 2.5, midi: b }], [], 0.1, 4, [1.6, 3.2])
      expect(g.length, `${a},${b}: ${g.map((x) => x.toFixed(3)).join()}`).toBe(2)
    }
  })

  it('erkennt schnell wiederholte Töne (Achtel bei 100 und 120 Schlägen pro Minute)', () => {
    for (const [bpm, midi, pegel] of [[100, 60, 0.1], [120, 60, 0.1], [120, 67, 0.02], [100, 45, 0.05]]) {
      const zeiten = Array.from({ length: 8 }, (_, i) => 1 + (i * 30) / bpm)
      const g = simuliere(zeiten.map((zeit) => ({ zeit, midi })), [], pegel)
      const info = `${bpm} bpm, Ton ${midi}, Pegel ${pegel}: ${g.map((x) => x.toFixed(3))}`
      expect(g.length, info).toBe(8)
      g.forEach((t, i) => expect(Math.abs(t - zeiten[i]), info).toBeLessThan(0.04))
    }
  })

  it('zählt einen Akkord als einen Anschlag', () => {
    const noten = [1, 2, 3].flatMap((zeit) => [48, 52, 55, 60].map((midi) => ({ zeit, midi })))
    const g = simuliere(noten, [1, 2, 3], 0.05, 4)
    expect(g.length, g.map((x) => x.toFixed(3)).join()).toBe(3)
  })
})
