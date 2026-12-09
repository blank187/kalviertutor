import { it } from 'vitest'
import { writeFileSync } from 'fs'
import { lade, RATE, dateiname, hatSamples } from './hilfen'
import { analysiereAkkord, AKKORD_FENSTER } from '../src/musik/akkorde'

function mische(midis: number[], pegel: number[]) {
  const teile = midis.map((m, i) => lade(dateiname(m), 1, pegel[i]))
  const out = new Float32Array(teile[0].length)
  for (const t of teile) for (let i = 0; i < out.length; i++) out[i] += t[i]
  return out
}
it.runIf(hatSamples && process.env.EXPERIMENT)('experiment', () => {
  let rnd = 12345
  const zufall = () => ((rnd = (rnd * 1103515245 + 12345) % 2147483648) / 2147483648)
  const zeilen: string[] = []
  let exakt = 0, tp = 0, fp = 0, fn = 0, n = 0
  for (let v = 0; v < 300; v++) {
    const anzahl = 1 + Math.floor(zufall() * 4)
    const set = new Set<number>()
    while (set.size < anzahl) set.add(48 + Math.floor(zufall() * 32)) // C3..G5
    const midis = [...set].sort((a, b) => a - b)
    const pegel = midis.map(() => 0.1 * 2 ** (zufall() * 2 - 1))
    const x = mische(midis, pegel)
    const start = Math.round(0.08 * RATE)
    const a = analysiereAkkord(x.subarray(start, start + AKKORD_FENSTER), RATE)
    const d = a.toene
    const t = d.filter((m) => midis.includes(m)).length
    tp += t; fp += d.length - t; fn += midis.length - t; n++
    if (t === midis.length && d.length === midis.length) exakt++
    else zeilen.push(`soll ${midis.join(',')} ist ${d.join(',')}`)
  }
  writeFileSync('/tmp/exp.txt', `exakt ${exakt}/${n} tp ${tp} fp ${fp} fn ${fn}\n` + zeilen.slice(0, 40).join('\n'))
}, 300000)

it.runIf(hatSamples && process.env.EXPERIMENT)('musikalisch', () => {
  let rnd = 777
  const zufall = () => ((rnd = (rnd * 1103515245 + 12345) % 2147483648) / 2147483648)
  const formen = [[0, 4, 7], [0, 3, 7], [0, 4, 7, 12].slice(0, 3), [0, 3, 8], [0, 5, 9], [0, 4], [0, 3], [0, 7], [0, 5], [0, 9], [0, 2], [0, 4, 7, 10]]
  const zeilen: string[] = []
  let exakt = 0, n = 0
  for (let v = 0; v < 300; v++) {
    const f = formen[Math.floor(zufall() * formen.length)]
    const grund = 48 + Math.floor(zufall() * 24)
    const midis = f.map((x) => grund + x)
    const pegel = midis.map(() => 0.1 * 2 ** (zufall() - 0.5))
    const x = mische(midis, pegel)
    const start = Math.round((0.06 + zufall() * 0.1) * RATE)
    const d = analysiereAkkord(x.subarray(start, start + AKKORD_FENSTER), RATE).toene
    n++
    if (d.join() === midis.join()) exakt++
    else zeilen.push(`soll ${midis.join(',')} ist ${d.join(',')}`)
  }
  writeFileSync('/tmp/exp2.txt', `exakt ${exakt}/${n}\n` + zeilen.slice(0, 40).join('\n'))
}, 300000)

it.runIf(hatSamples && process.env.EXPERIMENT)('einzeltoene', () => {
  const rows: string[] = []
  for (let m = 40; m <= 84; m++) {
    const x = lade(dateiname(m), 1, 0.1)
    for (const t of [0.06, 0.12, 0.25]) {
      const st = Math.round(t * RATE)
      const d = analysiereAkkord(x.subarray(st, st + AKKORD_FENSTER), RATE).toene
      if (d.join() !== String(m)) rows.push(`${m}@${t}: ${d}`)
    }
  }
  writeFileSync('/tmp/exp3.txt', rows.length + ' Fehler\n' + rows.join('\n'))
}, 300000)
