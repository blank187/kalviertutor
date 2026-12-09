// Mikrofon für Rhythmus-Übungen: meldet die Zeitpunkte von Anschlägen auf der Audio-Uhr.
import { audioKontext } from './klang'
import { RHYTHMUS_PEGEL_FENSTER, RHYTHMUS_TIEFPASS, RHYTHMUS_TIEFPASS_STUFEN, RhythmusAnschlag } from './rhythmus'

export class RhythmusMikrofon {
  private stream: MediaStream | null = null
  private knoten: AudioNode[] = []
  private timer: number | null = null
  private anschlag = new RhythmusAnschlag()
  /** Geschätzte Verzögerung vom Klang im Raum bis zur Messung (Sekunden) */
  eingangsVerzoegerung = 0

  async starten(beiAnschlag: (zeit: number) => void, beiPegel?: (rms: number, schwelle: number) => void) {
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 },
    })
    // Gleicher Audio-Kontext wie das Metronom: so passen die Zeiten zusammen
    const c = audioKontext()
    await c.resume()
    const quelle = c.createMediaStreamSource(this.stream)
    const roh = c.createAnalyser()
    roh.fftSize = 8192
    quelle.connect(roh)
    let letzter: AudioNode = quelle
    const filter: AudioNode[] = []
    for (let i = 0; i < RHYTHMUS_TIEFPASS_STUFEN; i++) {
      const f = c.createBiquadFilter()
      f.type = 'lowpass'
      f.frequency.value = RHYTHMUS_TIEFPASS
      f.Q.value = Math.SQRT1_2
      letzter.connect(f)
      letzter = f
      filter.push(f)
    }
    const tief = c.createAnalyser()
    tief.fftSize = RHYTHMUS_PEGEL_FENSTER
    letzter.connect(tief)
    this.knoten = [quelle, roh, ...filter, tief]

    const einstellung = this.stream.getAudioTracks()[0]?.getSettings() as MediaTrackSettings & { latency?: number }
    this.eingangsVerzoegerung = typeof einstellung?.latency === 'number' ? einstellung.latency : 0

    const rohPuffer = new Float32Array(roh.fftSize)
    const tiefPuffer = new Float32Array(tief.fftSize)
    const rate = c.sampleRate
    const schritt = () => {
      const zeit = c.currentTime
      tief.getFloatTimeDomainData(tiefPuffer)
      let s = 0
      for (let i = 0; i < tiefPuffer.length; i++) s += tiefPuffer[i] * tiefPuffer[i]
      const rms = Math.sqrt(s / tiefPuffer.length)
      beiPegel?.(rms, this.anschlag.schwelle)
      const t = this.anschlag.verarbeite(rms, zeit, () => {
        roh.getFloatTimeDomainData(rohPuffer)
        return rohPuffer
      }, rate)
      if (t !== null) beiAnschlag(t - this.eingangsVerzoegerung)
    }
    this.timer = window.setInterval(schritt, 10)
  }

  zuruecksetzen() {
    this.anschlag.zuruecksetzen()
  }

  stoppen() {
    if (this.timer !== null) clearInterval(this.timer)
    this.timer = null
    this.knoten.forEach((k) => k.disconnect())
    this.knoten = []
    this.stream?.getTracks().forEach((t) => t.stop())
    this.stream = null
  }
}
