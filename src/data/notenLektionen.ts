// Lektionen des Moduls "Noten lesen".
// Jede Lektion besteht aus kurzen Erklärungsseiten und einer Übung.
import { ton, type Schluessel, type Ton } from '../musik/noten'

export interface Bild {
  schluessel: Schluessel | 'beide'
  /** z. B. ['C4', 'Fis4'] oder für Akkorde ['C4+E4+G4'] */
  noten: string[]
  notenIn?: Schluessel
  beschriften?: boolean
  /** Knopf zum Anhören: Töne nacheinander oder (bei Akkorden) zusammen */
  anhoeren?: boolean
}

export interface TastenBild {
  von: string
  bis: string
  markiert?: string[]
  beschriften?: 'alle' | 'c' | 'keine'
}

export interface Erklaerung {
  titel: string
  text: string[]
  bild?: Bild
  tasten?: TastenBild
  tipp?: string
}

export interface Aufgabe {
  toene: Ton[] // ein Ton oder mehrere gleichzeitig (Akkord)
  schluessel: Schluessel
  name?: string // z. B. "C-Dur"
}

export interface Uebung {
  /**
   * 'note': Note im Notensystem lesen; 'name': Notennamen auf der Klaviatur finden;
   * 'akkord': mehrere Töne gleichzeitig spielen (Einträge wie "C-Dur=C4+E4+G4" oder "C4+E4")
   */
  art: 'note' | 'name' | 'akkord'
  noten: { schluessel: Schluessel; noten: string[] }[]
  anzeige: Schluessel | 'beide'
  tastenVon: string
  tastenBis: string
  anzahl: number
}

export interface Lektion {
  nr: number
  titel: string
  ziel: string
  erklaerungen: Erklaerung[]
  uebung: Uebung
}

const VIOLIN_ALLE = ['C4', 'D4', 'E4', 'F4', 'G4', 'A4', 'H4', 'C5', 'D5', 'E5', 'F5', 'G5']
const BASS_ALLE = ['G2', 'A2', 'H2', 'C3', 'D3', 'E3', 'F3', 'G3', 'A3', 'H3', 'C4']

export const lektionen: Lektion[] = [
  {
    nr: 1,
    titel: 'Die Klaviatur kennenlernen',
    ziel: 'Du findest jede weiße Taste auf dem Klavier.',
    erklaerungen: [
      {
        titel: 'Weiße und schwarze Tasten',
        text: [
          'Schau dir die schwarzen Tasten an: Sie liegen abwechselnd in Gruppen zu zwei und zu drei.',
          'Diese Gruppen sind deine Landkarte. Mit ihnen findest du jede Taste, ohne zu zählen.',
        ],
        tasten: { von: 'C4', bis: 'H5', beschriften: 'keine' },
      },
      {
        titel: 'So findest du das C',
        text: [
          'Das C liegt immer direkt links neben einer Zweiergruppe schwarzer Tasten.',
          'Auf dem Klavier gibt es mehrere Cs. Sie klingen alle ähnlich, nur höher oder tiefer.',
        ],
        tasten: { von: 'C4', bis: 'H5', markiert: ['C4', 'C5'], beschriften: 'c' },
      },
      {
        titel: 'Das Mittel-C',
        text: [
          'Das C ungefähr in der Mitte deines Klaviers heißt Mittel-C. Meistens sitzt du genau davor, oft steht der Markenname darüber.',
          'Das Mittel-C ist dein Startpunkt für alles Weitere.',
        ],
        tasten: { von: 'C3', bis: 'H4', markiert: ['C4'], beschriften: 'c' },
      },
      {
        titel: 'Die sieben Stammtöne',
        text: [
          'Die weißen Tasten heißen der Reihe nach C, D, E, F, G, A, H. Danach beginnt es wieder mit C.',
          'Das E liegt rechts neben der Zweiergruppe, das F links neben der Dreiergruppe.',
        ],
        tasten: { von: 'C4', bis: 'C5', beschriften: 'alle' },
        tipp: 'Im Englischen heißt das H „B“. Das begegnet dir manchmal in Apps und Noten aus dem Internet.',
      },
    ],
    uebung: {
      art: 'name',
      noten: [{ schluessel: 'violin', noten: ['C4', 'D4', 'E4', 'F4', 'G4', 'A4', 'H4'] }],
      anzeige: 'violin',
      tastenVon: 'C4',
      tastenBis: 'H4',
      anzahl: 10,
    },
  },
  {
    nr: 2,
    titel: 'Notensystem und Violinschlüssel',
    ziel: 'Du liest C, D und E im Violinschlüssel.',
    erklaerungen: [
      {
        titel: 'Das Notensystem',
        text: [
          'Noten stehen auf fünf Linien. Jede Note sitzt entweder auf einer Linie oder in einem Zwischenraum.',
          'Je höher eine Note steht, desto höher klingt sie, also desto weiter rechts liegt ihre Taste.',
        ],
        bild: { schluessel: 'violin', noten: ['E4', 'F4', 'G4', 'A4', 'H4'] },
      },
      {
        titel: 'Der Violinschlüssel',
        text: [
          'Ganz vorne steht der Violinschlüssel. Er sagt dir, welcher Ton auf welcher Linie liegt.',
          'Er beginnt mit einer Schnecke um die 2. Linie von unten. Dort liegt das G, deshalb heißt er auch G-Schlüssel.',
          'Im Violinschlüssel spielst du meistens mit der rechten Hand.',
        ],
        bild: { schluessel: 'violin', noten: ['G4'], beschriften: true },
      },
      {
        titel: 'Das Mittel-C in Noten',
        text: [
          'Das Mittel-C liegt unter dem Notensystem auf einer kleinen eigenen Linie, einer Hilfslinie.',
          'Man erkennt es sofort: ein kurzer Strich mitten durch die Note.',
        ],
        bild: { schluessel: 'violin', noten: ['C4'], beschriften: true },
        tasten: { von: 'C4', bis: 'H4', markiert: ['C4'], beschriften: 'c' },
      },
      {
        titel: 'D und E',
        text: [
          'Das D hängt direkt unter der untersten Linie.',
          'Das E sitzt auf der untersten Linie.',
          'Jeder Schritt von einer Linie in den nächsten Zwischenraum ist genau eine weiße Taste weiter.',
        ],
        bild: { schluessel: 'violin', noten: ['C4', 'D4', 'E4'], beschriften: true },
        tasten: { von: 'C4', bis: 'H4', markiert: ['C4', 'D4', 'E4'], beschriften: 'alle' },
        tipp: 'Leg den Daumen (Finger 1) auf das C, den Zeigefinger (2) auf das D und den Mittelfinger (3) auf das E.',
      },
    ],
    uebung: {
      art: 'note',
      noten: [{ schluessel: 'violin', noten: ['C4', 'D4', 'E4'] }],
      anzeige: 'violin',
      tastenVon: 'C4',
      tastenBis: 'H4',
      anzahl: 10,
    },
  },
  {
    nr: 3,
    titel: 'F und G: fünf Finger, fünf Töne',
    ziel: 'Du liest die Töne von C bis G.',
    erklaerungen: [
      {
        titel: 'F und G',
        text: [
          'Das F liegt im ersten Zwischenraum von unten.',
          'Das G sitzt auf der 2. Linie, genau dort, wo sich der Violinschlüssel herumwickelt.',
        ],
        bild: { schluessel: 'violin', noten: ['F4', 'G4'], beschriften: true },
      },
      {
        titel: 'Fünf Töne für fünf Finger',
        text: [
          'C, D, E, F und G liegen nebeneinander. Jeder Finger der rechten Hand bekommt eine Taste: Daumen auf C bis kleiner Finger auf G.',
          'So musst du die Hand nicht bewegen und kannst dich ganz aufs Lesen konzentrieren.',
        ],
        bild: { schluessel: 'violin', noten: ['C4', 'D4', 'E4', 'F4', 'G4'], beschriften: true },
        tasten: { von: 'C4', bis: 'H4', markiert: ['C4', 'D4', 'E4', 'F4', 'G4'], beschriften: 'alle' },
        tipp: 'Lies Noten nicht nur einzeln, sondern achte auf den Abstand: Eine Stufe höher heißt eine Taste weiter rechts.',
      },
    ],
    uebung: {
      art: 'note',
      noten: [{ schluessel: 'violin', noten: ['C4', 'D4', 'E4', 'F4', 'G4'] }],
      anzeige: 'violin',
      tastenVon: 'C4',
      tastenBis: 'H4',
      anzahl: 10,
    },
  },
  {
    nr: 4,
    titel: 'A, H und das hohe C',
    ziel: 'Du liest eine ganze Oktave von C bis C.',
    erklaerungen: [
      {
        titel: 'Drei neue Töne',
        text: [
          'Das A liegt im 2. Zwischenraum.',
          'Das H sitzt auf der mittleren Linie.',
          'Das hohe C liegt im 3. Zwischenraum. Es ist genau acht weiße Tasten über dem Mittel-C. Diesen Abstand nennt man Oktave.',
        ],
        bild: { schluessel: 'violin', noten: ['A4', 'H4', 'C5'], beschriften: true },
        tasten: { von: 'C4', bis: 'C5', markiert: ['A4', 'H4', 'C5'], beschriften: 'alle' },
      },
      {
        titel: 'Die ganze Oktave',
        text: [
          'Hier siehst du alle Töne vom Mittel-C bis zum hohen C. Linie und Zwischenraum wechseln sich immer ab.',
        ],
        bild: { schluessel: 'violin', noten: ['C4', 'D4', 'E4', 'F4', 'G4', 'A4', 'H4', 'C5'], beschriften: true },
        tipp: 'Wenn du nicht sicher bist, such dir eine Note, die du sicher kennst (zum Beispiel das G auf der 2. Linie), und zähle von dort aus weiter.',
      },
    ],
    uebung: {
      art: 'note',
      noten: [{ schluessel: 'violin', noten: ['C4', 'D4', 'E4', 'F4', 'G4', 'A4', 'H4', 'C5'] }],
      anzeige: 'violin',
      tastenVon: 'C4',
      tastenBis: 'C5',
      anzahl: 12,
    },
  },
  {
    nr: 5,
    titel: 'Der ganze Violinschlüssel',
    ziel: 'Du liest alle Töne vom Mittel-C bis zum G über dem System.',
    erklaerungen: [
      {
        titel: 'Ganz nach oben',
        text: [
          'Über dem hohen C geht es weiter: D auf der 4. Linie, E im 4. Zwischenraum, F auf der obersten Linie und G direkt über dem System.',
        ],
        bild: { schluessel: 'violin', noten: ['C5', 'D5', 'E5', 'F5', 'G5'], beschriften: true },
      },
      {
        titel: 'Eselsbrücken',
        text: [
          'Die Linien von unten nach oben: E, G, H, D, F. Merksatz: „Es Geht Hurtig Durch Fleiß“.',
          'Die Zwischenräume von unten nach oben: F, A, C, E. Das ergibt das englische Wort FACE.',
        ],
        bild: { schluessel: 'violin', noten: ['E4', 'G4', 'H4', 'D5', 'F5'], beschriften: true },
        tipp: 'Merksätze helfen am Anfang. Mit etwas Übung erkennst du die Noten aber auf einen Blick, ganz ohne nachzudenken.',
      },
    ],
    uebung: {
      art: 'note',
      noten: [{ schluessel: 'violin', noten: VIOLIN_ALLE }],
      anzeige: 'violin',
      tastenVon: 'C4',
      tastenBis: 'G5',
      anzahl: 15,
    },
  },
  {
    nr: 6,
    titel: 'Der Bassschlüssel',
    ziel: 'Du liest die Töne von C bis C für die linke Hand.',
    erklaerungen: [
      {
        titel: 'Ein Schlüssel für die linke Hand',
        text: [
          'Tiefe Töne, meist für die linke Hand, stehen im Bassschlüssel.',
          'Seine zwei Punkte umschließen die 4. Linie von unten. Dort liegt das F unter dem Mittel-C, deshalb heißt er auch F-Schlüssel.',
        ],
        bild: { schluessel: 'bass', noten: ['F3'], beschriften: true },
      },
      {
        titel: 'Achtung, alles ist verschoben',
        text: [
          'Im Bassschlüssel bedeuten die Linien andere Töne als im Violinschlüssel. Das ist am Anfang die größte Hürde.',
          'Das Mittel-C liegt hier auf einer Hilfslinie über dem System.',
        ],
        bild: { schluessel: 'beide', noten: ['C4'], notenIn: 'bass', beschriften: true },
      },
      {
        titel: 'Von C bis C',
        text: [
          'Das tiefe C (eine Oktave unter dem Mittel-C) liegt im 2. Zwischenraum.',
          'Von dort geht es Stufe für Stufe hinauf bis zum Mittel-C auf der Hilfslinie.',
        ],
        bild: { schluessel: 'bass', noten: ['C3', 'D3', 'E3', 'F3', 'G3', 'A3', 'H3', 'C4'], beschriften: true },
        tasten: { von: 'C3', bis: 'C4', markiert: ['C3', 'C4'], beschriften: 'alle' },
        tipp: 'Leg den kleinen Finger der linken Hand (Finger 5) auf das tiefe C und den Daumen (Finger 1) auf das G.',
      },
    ],
    uebung: {
      art: 'note',
      noten: [{ schluessel: 'bass', noten: ['C3', 'D3', 'E3', 'F3', 'G3', 'A3', 'H3', 'C4'] }],
      anzeige: 'bass',
      tastenVon: 'C3',
      tastenBis: 'C4',
      anzahl: 12,
    },
  },
  {
    nr: 7,
    titel: 'Tiefer im Bassschlüssel',
    ziel: 'Du liest alle Töne vom tiefen G bis zum Mittel-C.',
    erklaerungen: [
      {
        titel: 'G, A und H',
        text: [
          'Das G liegt auf der untersten Linie, das A im 1. Zwischenraum und das H auf der 2. Linie.',
        ],
        bild: { schluessel: 'bass', noten: ['G2', 'A2', 'H2', 'C3'], beschriften: true },
        tasten: { von: 'G2', bis: 'C4', markiert: ['G2', 'A2', 'H2'], beschriften: 'alle' },
      },
      {
        titel: 'Eselsbrücken',
        text: [
          'Die Linien von unten nach oben: G, H, D, F, A. Merksatz: „Geh Hin Du Faules Ass“.',
          'Die Zwischenräume von unten nach oben: A, C, E, G. Merksatz: „Alle Cowboys Essen Gern“.',
        ],
        bild: { schluessel: 'bass', noten: ['G2', 'H2', 'D3', 'F3', 'A3'], beschriften: true },
      },
    ],
    uebung: {
      art: 'note',
      noten: [{ schluessel: 'bass', noten: BASS_ALLE }],
      anzeige: 'bass',
      tastenVon: 'G2',
      tastenBis: 'C4',
      anzahl: 15,
    },
  },
  {
    nr: 8,
    titel: 'Beide Schlüssel gemischt',
    ziel: 'Du wechselst sicher zwischen Violin- und Bassschlüssel.',
    erklaerungen: [
      {
        titel: 'So sehen Klaviernoten aus',
        text: [
          'In Klaviernoten stehen zwei Systeme übereinander, verbunden mit einer geschweiften Klammer.',
          'Oben steht der Violinschlüssel für die rechte Hand, unten der Bassschlüssel für die linke Hand.',
          'Bevor du eine Note liest, schau immer zuerst: In welchem System steht sie?',
        ],
        bild: { schluessel: 'beide', noten: ['E4'], notenIn: 'violin' },
      },
    ],
    uebung: {
      art: 'note',
      noten: [
        { schluessel: 'violin', noten: VIOLIN_ALLE },
        { schluessel: 'bass', noten: BASS_ALLE },
      ],
      anzeige: 'beide',
      tastenVon: 'G2',
      tastenBis: 'G5',
      anzahl: 20,
    },
  },
  {
    nr: 9,
    titel: 'Vorzeichen: Kreuz und B',
    ziel: 'Du spielst auch die schwarzen Tasten nach Noten.',
    erklaerungen: [
      {
        titel: 'Halbtonschritte',
        text: [
          'Von einer Taste zur direkten Nachbartaste, egal ob weiß oder schwarz, ist es ein Halbtonschritt.',
          'Die schwarzen Tasten haben keine eigenen Plätze im Notensystem. Man schreibt sie mit einem Vorzeichen vor einer Note.',
        ],
        tasten: { von: 'C4', bis: 'H4', markiert: ['F4', 'Fis4'], beschriften: 'alle' },
      },
      {
        titel: 'Das Kreuz ♯',
        text: [
          'Ein Kreuz vor einer Note macht sie einen Halbton höher: Du spielst die Taste direkt rechts daneben.',
          'Aus dem Namen wird „-is“: aus F wird Fis, aus C wird Cis, aus G wird Gis.',
        ],
        bild: { schluessel: 'violin', noten: ['F4', 'Fis4', 'C4', 'Cis4'], beschriften: true, anhoeren: true },
        tasten: { von: 'C4', bis: 'H4', markiert: ['Fis4', 'Cis4'], beschriften: 'alle' },
      },
      {
        titel: 'Das B ♭',
        text: [
          'Ein B vor einer Note macht sie einen Halbton tiefer: Du spielst die Taste direkt links daneben.',
          'Aus dem Namen wird „-es“: aus E wird Es, aus A wird As, aus D wird Des. Eine Ausnahme: aus H wird einfach B.',
        ],
        bild: { schluessel: 'violin', noten: ['E4', 'Es4', 'H4', 'B4'], beschriften: true, anhoeren: true },
        tasten: { von: 'C4', bis: 'H4', markiert: ['Es4', 'B4'], beschriften: 'alle' },
      },
      {
        titel: 'Wie lange gilt ein Vorzeichen?',
        text: [
          'Ein Vorzeichen vor einer Note gilt bis zum Ende des Takts für alle gleichen Noten.',
          'Das Auflösungszeichen ♮ hebt es wieder auf. Dann spielst du wieder die weiße Taste.',
        ],
        tipp: 'Fis und Ges sind dieselbe schwarze Taste. Welcher Name passt, hängt vom Musikstück ab. Für dich zählt: Kreuz heißt rechts daneben, B heißt links daneben.',
      },
    ],
    uebung: {
      art: 'note',
      noten: [{ schluessel: 'violin', noten: ['Cis4', 'Dis4', 'Fis4', 'Gis4', 'B4', 'Es4', 'As4', 'Des4', 'F4', 'C4', 'H4', 'E4'] }],
      anzeige: 'violin',
      tastenVon: 'C4',
      tastenBis: 'C5',
      anzahl: 12,
    },
  },
  {
    nr: 10,
    titel: 'Zwei Töne gleichzeitig',
    ziel: 'Du liest und spielst Zweiklänge.',
    erklaerungen: [
      {
        titel: 'Übereinander heißt gleichzeitig',
        text: [
          'Stehen zwei Noten genau übereinander, spielst du sie gleichzeitig. Man nennt das einen Zweiklang.',
          'Lies sie von unten nach oben: Die untere Note spielt der tiefere Finger.',
        ],
        bild: { schluessel: 'violin', noten: ['C4+E4', 'C4+G4'], beschriften: true, anhoeren: true },
      },
      {
        titel: 'Die Terz',
        text: [
          'Liegen beide Noten auf zwei Linien direkt übereinander (oder in zwei Zwischenräumen), ist der Abstand eine Terz.',
          'Auf der Klaviatur lässt du genau eine weiße Taste aus, zum Beispiel C und E. Spiel sie mit Finger 1 und 3.',
        ],
        bild: { schluessel: 'violin', noten: ['C4+E4', 'D4+F4', 'E4+G4'], beschriften: true, anhoeren: true },
        tasten: { von: 'C4', bis: 'H4', markiert: ['C4', 'E4'], beschriften: 'alle' },
      },
      {
        titel: 'Die Quinte',
        text: [
          'Bei einer Quinte liegt eine Linie bzw. ein Zwischenraum mehr dazwischen. Du lässt drei weiße Tasten aus, zum Beispiel C und G.',
          'Spiel sie mit Daumen und kleinem Finger (1 und 5).',
        ],
        bild: { schluessel: 'violin', noten: ['C4+G4', 'D4+A4', 'F4+C5'], beschriften: true, anhoeren: true },
        tasten: { von: 'C4', bis: 'H4', markiert: ['C4', 'G4'], beschriften: 'alle' },
        tipp: 'Schlag beide Tasten genau gleichzeitig an. Die App hört dann beide Töne zusammen.',
      },
    ],
    uebung: {
      art: 'akkord',
      noten: [{ schluessel: 'violin', noten: ['C4+E4', 'D4+F4', 'E4+G4', 'F4+A4', 'G4+H4', 'C4+G4', 'D4+A4', 'E4+H4', 'F4+C5'] }],
      anzeige: 'violin',
      tastenVon: 'C4',
      tastenBis: 'C5',
      anzahl: 10,
    },
  },
  {
    nr: 11,
    titel: 'Dur-Akkorde',
    ziel: 'Du spielst C-Dur, F-Dur und G-Dur.',
    erklaerungen: [
      {
        titel: 'Der Dreiklang',
        text: [
          'Ein Akkord aus drei Tönen, die jeweils eine Terz auseinander liegen, heißt Dreiklang.',
          'Im Notensystem sieht er aus wie ein kleiner Schneemann: drei Noten direkt übereinander, alle auf Linien oder alle in Zwischenräumen.',
        ],
        bild: { schluessel: 'violin', noten: ['C4+E4+G4'], beschriften: true, anhoeren: true },
        tasten: { von: 'C4', bis: 'H4', markiert: ['C4', 'E4', 'G4'], beschriften: 'alle' },
        tipp: 'Greif den Akkord mit Finger 1, 3 und 5 der rechten Hand: Daumen, Mittelfinger, kleiner Finger.',
      },
      {
        titel: 'C-Dur, F-Dur und G-Dur',
        text: [
          'Der unterste Ton gibt dem Akkord seinen Namen: C-E-G ist C-Dur, F-A-C ist F-Dur und G-H-D ist G-Dur.',
          'Diese drei Akkorde reichen schon, um hunderte Lieder zu begleiten.',
        ],
        bild: { schluessel: 'violin', noten: ['C4+E4+G4', 'F4+A4+C5', 'G4+H4+D5'], beschriften: true, anhoeren: true },
      },
      {
        titel: 'Die Hand wandert',
        text: [
          'Die Form der Hand bleibt bei allen drei Akkorden gleich. Du verschiebst sie nur: von C nach F sind es drei weiße Tasten nach rechts, von F nach G eine.',
        ],
        tasten: { von: 'C4', bis: 'D5', markiert: ['F4', 'A4', 'C5'], beschriften: 'alle' },
      },
    ],
    uebung: {
      art: 'akkord',
      noten: [{ schluessel: 'violin', noten: ['C-Dur=C4+E4+G4', 'F-Dur=F4+A4+C5', 'G-Dur=G4+H4+D5'] }],
      anzeige: 'violin',
      tastenVon: 'C4',
      tastenBis: 'G5',
      anzahl: 9,
    },
  },
  {
    nr: 12,
    titel: 'Moll-Akkorde',
    ziel: 'Du unterscheidest Dur und Moll und spielst a-Moll, d-Moll und e-Moll.',
    erklaerungen: [
      {
        titel: 'Fröhlich und traurig',
        text: [
          'Dur-Akkorde klingen hell und fröhlich, Moll-Akkorde eher weich und traurig. Hör dir den Unterschied an.',
          'Der einzige Unterschied: Bei Moll liegt der mittlere Ton einen Halbton tiefer. Aus C-E-G (C-Dur) wird C-Es-G (c-Moll).',
        ],
        bild: { schluessel: 'violin', noten: ['C4+E4+G4', 'C4+Es4+G4'], beschriften: true, anhoeren: true },
      },
      {
        titel: 'Moll nur auf weißen Tasten',
        text: [
          'Drei Moll-Akkorde kommen ganz ohne schwarze Tasten aus: a-Moll (A-C-E), d-Moll (D-F-A) und e-Moll (E-G-H).',
          'Moll-Akkorde schreibt man mit kleinem Anfangsbuchstaben: a-Moll, Dur-Akkorde mit großem: A-Dur.',
        ],
        bild: { schluessel: 'violin', noten: ['A4+C5+E5', 'D4+F4+A4', 'E4+G4+H4'], beschriften: true, anhoeren: true },
        tasten: { von: 'C4', bis: 'E5', markiert: ['A4', 'C5', 'E5'], beschriften: 'alle' },
      },
    ],
    uebung: {
      art: 'akkord',
      noten: [
        {
          schluessel: 'violin',
          noten: ['a-Moll=A4+C5+E5', 'd-Moll=D4+F4+A4', 'e-Moll=E4+G4+H4', 'C-Dur=C4+E4+G4', 'F-Dur=F4+A4+C5', 'G-Dur=G4+H4+D5'],
        },
      ],
      anzeige: 'violin',
      tastenVon: 'C4',
      tastenBis: 'G5',
      anzahl: 12,
    },
  },
  {
    nr: 13,
    titel: 'Akkorde für die linke Hand',
    ziel: 'Du liest Akkorde im Bassschlüssel.',
    erklaerungen: [
      {
        titel: 'Begleitung mit links',
        text: [
          'In vielen Klavierstücken spielt die rechte Hand die Melodie und die linke Hand begleitet mit Akkorden.',
          'Die Schneemann-Form ist im Bassschlüssel genau gleich, nur die Namen der Linien sind andere.',
        ],
        bild: { schluessel: 'bass', noten: ['C3+E3+G3', 'F3+A3+C4', 'G2+H2+D3'], beschriften: true, anhoeren: true },
        tasten: { von: 'G2', bis: 'C4', markiert: ['C3', 'E3', 'G3'], beschriften: 'alle' },
        tipp: 'Mit der linken Hand greifst du Dreiklänge mit Finger 5, 3 und 1: kleiner Finger unten, Daumen oben.',
      },
    ],
    uebung: {
      art: 'akkord',
      noten: [{ schluessel: 'bass', noten: ['C-Dur=C3+E3+G3', 'F-Dur=F3+A3+C4', 'G-Dur=G2+H2+D3', 'a-Moll=A2+C3+E3', 'd-Moll=D3+F3+A3'] }],
      anzeige: 'bass',
      tastenVon: 'G2',
      tastenBis: 'C4',
      anzahl: 10,
    },
  },
]

/** Liest "C4", "C4+E4+G4" oder "C-Dur=C4+E4+G4" */
export function leseKlang(eintrag: string): { toene: Ton[]; name?: string } {
  const [name, toene] = eintrag.includes('=') ? eintrag.split('=') : [undefined, eintrag]
  return { toene: toene.split('+').map(ton), name }
}

const schluesselVon = (a: Aufgabe) => `${a.schluessel}:${a.toene.map((t) => `${t.stufe}/${t.vz}`).join('+')}`

/** Alle möglichen Aufgaben einer Übung */
export function aufgabenPool(u: Uebung): Aufgabe[] {
  return u.noten.flatMap((g) => g.noten.map((n) => ({ ...leseKlang(n), schluessel: g.schluessel })))
}

/** Zufällige Aufgabenreihe ohne direkte Wiederholung, jede Aufgabe kommt möglichst gleich oft dran */
export function aufgabenReihe(u: Uebung, zufall = Math.random): Aufgabe[] {
  const pool = aufgabenPool(u)
  const reihe: Aufgabe[] = []
  let beutel: Aufgabe[] = []
  while (reihe.length < u.anzahl) {
    if (beutel.length === 0) beutel = [...pool]
    const letzte = reihe[reihe.length - 1]
    const gleich = (a: Aufgabe) => letzte && a.toene.map((t) => t.stufe + t.vz / 10).join() === letzte.toene.map((t) => t.stufe + t.vz / 10).join()
    const moeglich = beutel.filter((a) => !gleich(a) || pool.length === 1)
    const auswahl = moeglich.length ? moeglich : beutel
    const a = auswahl[Math.floor(zufall() * auswahl.length)]
    beutel.splice(beutel.indexOf(a), 1)
    reihe.push(a)
  }
  return reihe
}

export { schluesselVon }
