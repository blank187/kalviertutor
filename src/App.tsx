import { Startseite } from './pages/Startseite'
import { ModulSeite } from './pages/ModulSeite'
import { module } from './data/module'
import { useRoute } from './useRoute'

export default function App() {
  const route = useRoute()
  const modul = module.find((m) => m.id === route)

  return (
    <div className="app">
      <header className="kopf">
        <a href="#/" className="logo">
          <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" width={32} height={32} />
          <span>Klaviertutor</span>
        </a>
      </header>
      <main className="inhalt">{modul ? <ModulSeite modul={modul} /> : <Startseite />}</main>
    </div>
  )
}
