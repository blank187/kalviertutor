import { useEffect, useRef, useState } from 'react'
import { Annotation, AnnotationVerticalJustify, Formatter, Renderer, Stave, StaveConnector, StaveNote, Voice } from 'vexflow/bravura'
import { buchstabe, vexflowKey, type Schluessel } from '../musik/noten'

export interface NotenAnzeige {
  stufe: number
  farbe?: 'richtig' | 'falsch' | 'hinweis'
  beschriftung?: string
}

interface Props {
  schluessel: Schluessel | 'beide'
  noten: NotenAnzeige[]
  /** Bei 'beide': in welchem System die Noten stehen */
  notenIn?: Schluessel
  /** Notennamen unter die Noten schreiben */
  beschriften?: boolean
  label?: string
  /** Maximale Höhe in Pixeln */
  maxHoehe?: number
}

const FARBEN = { richtig: '#15803d', falsch: '#dc2626', hinweis: '#b45309' }

// Schrift laden, bevor das erste Mal gezeichnet wird
let schriftBereit: Promise<unknown> | null = null
function schriftLaden() {
  schriftBereit ??= document.fonts ? document.fonts.load('30px Bravura') : Promise.resolve()
  return schriftBereit
}

export function Notenzeile({ schluessel, noten, notenIn, beschriften = false, label, maxHoehe }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const [bereit, setBereit] = useState(false)

  useEffect(() => {
    let aktiv = true
    void schriftLaden().then(() => aktiv && setBereit(true))
    return () => {
      aktiv = false
    }
  }, [])

  const schluesselKey = JSON.stringify({ schluessel, noten, notenIn, beschriften, maxHoehe })

  useEffect(() => {
    const el = ref.current
    if (!el || !bereit) return
    el.innerHTML = ''
    const beide = schluessel === 'beide'
    const breite = 110 + Math.max(noten.length, 2) * 36
    const hoehe = beide ? 240 : 150
    const renderer = new Renderer(el, Renderer.Backends.SVG)
    renderer.resize(breite, hoehe)
    const ctx = renderer.getContext()

    const systemOben = new Stave(10, beide ? 10 : 25, breite - 20)
    // Sichtbarer Bereich, wird beim Zeichnen erweitert (Textglyphen haben unbrauchbar große Boxen)
    let oben = Infinity
    let unten = -Infinity
    const zeichne = (stave: Stave, clef: Schluessel, mitNoten: boolean) => {
      oben = Math.min(oben, stave.getYForLine(0) - 18)
      unten = Math.max(unten, stave.getYForLine(4) + 18)
      stave.addClef(clef === 'violin' ? 'treble' : 'bass')
      stave.setContext(ctx).draw()
      if (!mitNoten || noten.length === 0) return
      const vfNoten = noten.map((n) => {
        const note = new StaveNote({ keys: [vexflowKey(n.stufe)], duration: 'w', clef: clef === 'violin' ? 'treble' : 'bass', alignCenter: noten.length === 1 })
        if (n.farbe) note.setStyle({ fillStyle: FARBEN[n.farbe], strokeStyle: FARBEN[n.farbe] })
        const text = n.beschriftung ?? (beschriften ? buchstabe(n.stufe) : undefined)
        if (text) {
          const a = new Annotation(text).setVerticalJustification(AnnotationVerticalJustify.BOTTOM)
          a.setFont('Academico', 15, 'bold')
          note.addModifier(a, 0)
        }
        return note
      })
      const voice = new Voice({ numBeats: noten.length * 4, beatValue: 4 }).setStrict(false)
      voice.addTickables(vfNoten)
      new Formatter().joinVoices([voice]).formatToStave([voice], stave)
      voice.draw(ctx, stave)
      for (const n of vfNoten) {
        const ys = n.getYs()
        oben = Math.min(oben, ...ys.map((y) => y - 10))
        const mitText = n.getModifiers().some((m) => m instanceof Annotation)
        unten = Math.max(unten, ...ys.map((y) => y + (mitText ? 40 : 10)))
        // Beschriftungen stehen immer unter dem System, auch bei hohen Noten
        if (mitText) unten = Math.max(unten, stave.getYForLine(4) + 38)
      }
    }

    if (beide) {
      const systemUnten = new Stave(10, 105, breite - 20)
      zeichne(systemOben, 'violin', notenIn !== 'bass')
      zeichne(systemUnten, 'bass', notenIn === 'bass')
      new StaveConnector(systemOben, systemUnten).setType('brace').setContext(ctx).draw()
      new StaveConnector(systemOben, systemUnten).setType('singleLeft').setContext(ctx).draw()
    } else {
      zeichne(systemOben, schluessel, true)
    }

    // Vexflow setzt eine feste Größe auf den Container, die wir nicht wollen
    el.style.width = ''
    el.style.height = ''
    const svg = el.querySelector('svg')
    if (svg) {
      // Auf den tatsächlich gezeichneten Bereich zuschneiden, damit die Noten groß erscheinen
      const rand = 8
      svg.setAttribute('viewBox', `0 ${oben - rand} ${breite} ${unten - oben + 2 * rand}`)
      svg.removeAttribute('width')
      svg.removeAttribute('height')
      svg.style.width = '100%'
      svg.style.height = 'auto'
      svg.style.maxHeight = `${maxHoehe ?? (beide ? 320 : 190)}px`
      svg.style.margin = '0 auto'
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bereit, schluesselKey])

  return <div className="notenzeile" ref={ref} role="img" aria-label={label ?? 'Notenzeile'} />
}
