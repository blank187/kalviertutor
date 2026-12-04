import { module } from '../data/module'
import { Klaviatur } from '../components/Klaviatur'

const statusText = { bald: 'Kommt als Nächstes', geplant: 'Geplant' } as const

export function Startseite() {
  return (
    <>
      <section className="willkommen">
        <h1>Lerne Klavier, Schritt für Schritt</h1>
        <p>Von der ersten Note bis zum ganzen Notenblatt. Du übst an deinem eigenen Klavier, die App hört zu und hilft dir.</p>
        <Klaviatur />
      </section>

      <h2 className="abschnitt">Lernmodule</h2>
      <ul className="karten">
        {module.map((m) => (
          <li key={m.id}>
            <a className="karte" href={`#/${m.id}`}>
              <span className="symbol" aria-hidden>{m.symbol}</span>
              <span className="text">
                <strong>{m.titel}</strong>
                <span>{m.kurz}</span>
              </span>
              <span className={`status status-${m.status}`}>{statusText[m.status]}</span>
            </a>
          </li>
        ))}
      </ul>
    </>
  )
}
