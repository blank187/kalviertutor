import type { Modul } from '../data/module'

export function ModulSeite({ modul }: { modul: Modul }) {
  return (
    <article className="modul">
      <a href="#/" className="zurueck">← Alle Module</a>
      <div className="symbol gross" aria-hidden>{modul.symbol}</div>
      <h1>{modul.titel}</h1>
      <p>{modul.beschreibung}</p>
      <h2 className="abschnitt">Das lernst du hier</h2>
      <ol className="lektionen">
        {modul.inhalte.map((i) => (
          <li key={i}>{i}</li>
        ))}
      </ol>
      <p className="hinweis">Dieses Modul ist noch in Arbeit. Schau bald wieder vorbei!</p>
    </article>
  )
}
