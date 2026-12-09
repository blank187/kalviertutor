import { Startseite } from './pages/Startseite'
import { ModulSeite } from './pages/ModulSeite'
import { NotenModul } from './pages/NotenModul'
import { RhythmusModul } from './pages/RhythmusModul'
import { rhythmusLektionen } from './data/rhythmusLektionen'
import { module } from './data/module'
import { lektionen } from './data/notenLektionen'
import { useRoute } from './useRoute'
import { lazy, Suspense } from 'react'

// Die Notendarstellung ist groß (Notenschrift), deshalb erst laden, wenn sie gebraucht wird
const LektionSeite = lazy(() => import('./pages/LektionSeite').then((m) => ({ default: m.LektionSeite })))
const RhythmusLektionSeite = lazy(() => import('./pages/RhythmusLektionSeite').then((m) => ({ default: m.RhythmusLektionSeite })))

function Seite({ route }: { route: string }) {
  const [teil1, teil2] = route.split('/')
  if (teil1 === 'noten') {
    const lektion = lektionen.find((l) => String(l.nr) === teil2)
    return lektion ? (
      <Suspense fallback={<p className="laden">Lektion wird geladen …</p>}>
        <LektionSeite key={lektion.nr} lektion={lektion} />
      </Suspense>
    ) : (
      <NotenModul />
    )
  }
  if (teil1 === 'rhythmus') {
    const lektion = rhythmusLektionen.find((l) => String(l.nr) === teil2)
    return lektion ? (
      <Suspense fallback={<p className="laden">Lektion wird geladen …</p>}>
        <RhythmusLektionSeite key={lektion.nr} lektion={lektion} />
      </Suspense>
    ) : (
      <RhythmusModul />
    )
  }
  const modul = module.find((m) => m.id === teil1)
  return modul ? <ModulSeite modul={modul} /> : <Startseite />
}

export default function App() {
  const route = useRoute()
  return (
    <div className="app">
      <header className="kopf">
        <a href="#/" className="logo">
          <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" width={32} height={32} />
          <span>Klaviertutor</span>
        </a>
      </header>
      <main className="inhalt">
        <Seite route={route} />
      </main>
    </div>
  )
}
