# Klaviertutor

Eine App, die Anfängern und Fortgeschrittenen Klavierspielen beibringt: Noten lesen, Takt und Rhythmus, Fingerübungen und ganze Notenblätter. Gespielt wird auf einem echten Klavier, das Handy hört über das Mikrofon zu.

## Plan

1. **Grundgerüst als Web-App** (installierbar am Handy, veröffentlicht über GitHub Pages)
2. **Noten lesen** mit Tonerkennung über das Mikrofon
3. **Takt und Rhythmus** mit Metronom und Rhythmusübungen
4. **Später:** Handy-App für iPhone und Android (Capacitor) und Videoanalyse

## Lokal starten

Du brauchst [Node.js](https://nodejs.org) (Version 22 oder neuer).

```bash
npm install
npm run dev
```

Dann die angezeigte Adresse im Browser öffnen.

## Tests

```bash
npm test          # alle Tests (Tonerkennungs-Tests mit Aufnahmen werden übersprungen, wenn keine da sind)
npm run test:audio  # lädt echte Klavieraufnahmen (braucht ffmpeg) und testet die Tonerkennung damit
```

## Aufbau

- `src/data/module.ts` – Liste aller Lernmodule
- `src/data/notenLektionen.ts` – Inhalte der Lektionen „Noten lesen“ (Texte, Bilder, Übungen)
- `src/data/rhythmusLektionen.ts` – Inhalte der Lektionen „Takt und Rhythmus“ (Muster wie `q q h | w`)
- `src/musik/tonerkennung.ts` – erkennt gespielte Töne über das Mikrofon
- `src/musik/akkorde.ts` – erkennt mehrere gleichzeitig gespielte Töne (Akkorde, Intervalle)
- `src/musik/rhythmus.ts` – Rhythmus-Muster, Auswertung und Anschlagserkennung (ignoriert den Metronom-Klick)
- `src/musik/metronom.ts` – spielt Rhythmen mit Vorzählen und Metronom ab
- `src/musik/noten.ts` – Notennamen, Tonhöhen, Lage im Notensystem
- `src/components/Uebung.tsx` – Ablauf einer Übung mit Rückmeldung und Ergebnis
- `src/pages/` – die einzelnen Seiten
- `src/components/` – wiederverwendbare Bausteine wie die Klaviatur
- `src/index.css` – Farben und Gestaltung
- `.github/workflows/deploy.yml` – veröffentlicht die App bei jedem Push automatisch
