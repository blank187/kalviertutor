import { useEffect, useRef, useState } from 'react'
import { Annotation, AnnotationVerticalJustify, Barline, Beam, Dot, Formatter, Renderer, Stave, StaveNote, Voice } from 'vexflow/bravura'
import { zaehlzeit, type Muster } from '../musik/rhythmus'

export type RhythmusFarbe = 'genau' | 'frueh' | 'spaet' | 'fehlt'

interface Props {
  muster: Muster
  /** Zählzeiten unter die Noten schreiben */
  zaehlen?: boolean
  /** Farbe je Ereignis (Pausen werden ignoriert) */
  farben?: (RhythmusFarbe | undefined)[]
  /** Position der Abspielmarke in Schlägen (null = keine) */
  marke?: number | null
  /** Gespielte Anschläge in Schlägen (werden als Punkte unter der Linie gezeigt) */
  treffer?: number[]
  label?: string
}

const FARBEN: Record<RhythmusFarbe, string> = { genau: '#15803d', frueh: '#c2410c', spaet: '#c2410c', fehlt: '#dc2626' }

let schriftBereit: Promise<unknown> | null = null
function schriftLaden() {
  schriftBereit ??= document.fonts ? document.fonts.load('30px Bravura') : Promise.resolve()
  return schriftBereit
}

/** Eine Zeile Rhythmus (alle Noten auf der Mittellinie), mit Taktart, Balken, Punkten und Zählzeiten. */
export function RhythmusZeile({ muster, zaehlen = true, farben, marke = null, treffer, label }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const [bereit, setBereit] = useState(false)
  // x-Position (in Prozent der Breite) zu jeder Schlagposition, für die Abspielmarke
  const [stuetzen, setStuetzen] = useState<[number, number][]>([])

  useEffect(() => {
    let aktiv = true
    void schriftLaden().then(() => aktiv && setBereit(true))
    return () => {
      aktiv = false
    }
  }, [])

  const key = JSON.stringify({ e: muster.ereignisse, t: muster.taktart, zaehlen, farben })

  useEffect(() => {
    const el = ref.current
    if (!el || !bereit) return
    el.innerHTML = ''
    const [oben, unten] = muster.taktart
    // Breite je Takt nach Anzahl der Noten darin
    const taktBreiten = muster.takte.map((t, i) => (i === 0 ? 70 : 20) + Math.max(4, t.length) * 38)
    const breite = 20 + taktBreiten.reduce((a, b) => a + b, 0)
    const hoehe = 150
    const renderer = new Renderer(el, Renderer.Backends.SVG)
    renderer.resize(breite, hoehe)
    const ctx = renderer.getContext()

    const punkte: [number, number][] = []
    let x = 10
    let index = 0
    muster.takte.forEach((takt, ti) => {
      const stave = new Stave(x, 10, taktBreiten[ti])
      if (ti === 0) stave.addTimeSignature(`${oben}/${unten}`)
      if (ti === muster.takte.length - 1) stave.setEndBarType(Barline.type.END)
      stave.setContext(ctx).draw()

      const noten = takt.map((e) => {
        const dauer = e.dauer.replace('d', '')
        const punktiert = e.dauer.endsWith('d')
        // Alle Noten auf der Mittellinie: nur die Länge zählt
        const n = new StaveNote({
          keys: ['b/4'],
          duration: dauer + (e.pause ? 'r' : ''),
          dots: punktiert ? 1 : 0,
          stemDirection: 1,
          alignCenter: e.pause && e.dauer === 'w' && takt.length === 1,
        })
        if (punktiert) Dot.buildAndAttach([n], { all: true })
        const f = farben?.[index]
        if (f && !e.pause) n.setStyle({ fillStyle: FARBEN[f], strokeStyle: FARBEN[f] })
        if (zaehlen) {
          const a = new Annotation(zaehlzeit(e, oben)).setVerticalJustification(AnnotationVerticalJustify.BOTTOM)
          a.setFont('Academico', 16, e.pause ? 'normal' : 'bold')
          if (e.pause) a.setStyle({ fillStyle: '#9ca3af' })
          n.addModifier(a, 0)
        }
        index++
        return n
      })
      const voice = new Voice({ numBeats: oben, beatValue: unten })
      voice.addTickables(noten)
      const balken = Beam.generateBeams(noten.filter((n) => !n.isRest()), { stemDirection: 1 })
      new Formatter().joinVoices([voice]).formatToStave([voice], stave)
      voice.draw(ctx, stave)
      balken.forEach((b) => b.setContext(ctx).draw())

      takt.forEach((e, i) => {
        const nx = noten[i].getAbsoluteX() + noten[i].getGlyphWidth() / 2
        punkte.push([e.start, nx])
      })
      x += taktBreiten[ti]
      // Taktende als Stützpunkt für die Abspielmarke
      punkte.push([takt.length ? takt[0].start + oben : 0, x - 8])
    })

    el.style.width = ''
    el.style.height = ''
    const svg = el.querySelector('svg')
    if (svg) {
      svg.setAttribute('viewBox', `0 0 ${breite} ${hoehe}`)
      svg.removeAttribute('width')
      svg.removeAttribute('height')
      svg.style.width = '100%'
      svg.style.height = 'auto'
    }
    // Stützpunkte nach Schlagposition sortieren (Taktende = Anfang des nächsten Takts, das spätere gewinnt nicht)
    const sortiert = punkte
      .sort((a, b) => a[0] - b[0] || a[1] - b[1])
      .filter((p, i, alle) => i === alle.length - 1 || alle[i + 1][0] !== p[0])
      .map(([s, px]) => [s, (px / breite) * 100] as [number, number])
    setStuetzen(sortiert)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bereit, key])

  /** Schlagposition -> x in Prozent (zwischen den Noten linear) */
  const xVon = (pos: number): number | null => {
    const st = stuetzen
    if (st.length < 2) return null
    if (pos <= st[0][0]) return st[0][1] + Math.max(-6, (pos - st[0][0]) * (st[1][1] - st[0][1]) / (st[1][0] - st[0][0]))
    if (pos >= st[st.length - 1][0]) return st[st.length - 1][1]
    for (let i = 1; i < st.length; i++) {
      if (pos <= st[i][0]) {
        const [a, ax] = st[i - 1]
        const [b, bx] = st[i]
        return ax + ((pos - a) / (b - a)) * (bx - ax)
      }
    }
    return null
  }
  const markeX = marke === null ? null : xVon(marke)
  return (
    <div className="rhythmuszeile-rahmen">
      <div className="rhythmuszeile" ref={ref} role="img" aria-label={label ?? 'Rhythmus'} />
      {markeX !== null && <div className="abspielmarke" style={{ left: `${markeX}%` }} />}
      {treffer?.map((t, i) => {
        const x = xVon(t)
        return x === null ? null : <span key={i} className="treffer" style={{ left: `${x}%` }} />
      })}
    </div>
  )
}
