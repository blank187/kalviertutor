// Alle Lernmodule der App. Neue Module hier eintragen.
export type ModulStatus = 'verfuegbar' | 'bald' | 'geplant'

export interface Modul {
  id: string
  titel: string
  symbol: string
  kurz: string
  beschreibung: string
  status: ModulStatus
  inhalte: string[]
}

export const module: Modul[] = [
  {
    id: 'noten',
    titel: 'Noten lesen',
    symbol: '𝄞',
    kurz: '8 Lektionen von der ersten Taste bis zum Bassschlüssel',
    beschreibung:
      'Du siehst eine Note, spielst sie auf deinem Klavier, und das Handy hört zu, ob sie richtig war.',
    status: 'verfuegbar',
    inhalte: [
      'Notensystem und Violinschlüssel',
      'Die Töne von C bis C',
      'Bassschlüssel',
      'Vorzeichen: Kreuz und B',
    ],
  },
  {
    id: 'rhythmus',
    titel: 'Takt und Rhythmus',
    symbol: '♩',
    kurz: 'Notenwerte, Taktarten und Metronom',
    beschreibung:
      'Du lernst ganze, halbe und Viertelnoten, Pausen und Taktarten und übst mit dem Metronom im Takt zu bleiben.',
    status: 'bald',
    inhalte: ['Metronom', 'Notenwerte und Pausen', 'Taktarten (4/4, 3/4, 2/4)', 'Rhythmus klatschen'],
  },
  {
    id: 'finger',
    titel: 'Fingerübungen',
    symbol: '✋',
    kurz: 'Fingersatz und Beweglichkeit',
    beschreibung: 'Kurze Übungen für Fingersatz, Daumenuntersatz und Übergreifen.',
    status: 'geplant',
    inhalte: ['Fünftonübungen', 'Daumenuntersatz', 'Übergreifen', 'Tonleitern'],
  },
  {
    id: 'stuecke',
    titel: 'Erste Stücke',
    symbol: '🎼',
    kurz: 'Ganze Notenblätter spielen',
    beschreibung: 'Einfache Stücke, zuerst mit einer Hand, später mit beiden Händen.',
    status: 'geplant',
    inhalte: ['Stücke für die rechte Hand', 'Stücke für die linke Hand', 'Beide Hände zusammen'],
  },
  {
    id: 'video',
    titel: 'Videoanalyse',
    symbol: '🎥',
    kurz: 'Persönliche Tipps zu deinem Spiel',
    beschreibung:
      'Du nimmst dich beim Spielen auf und bekommst Tipps zu Haltung, Fingern und Rhythmus.',
    status: 'geplant',
    inhalte: ['Handhaltung', 'Fingersatz', 'Gleichmäßiger Rhythmus'],
  },
]
