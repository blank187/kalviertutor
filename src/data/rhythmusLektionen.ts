// Lektionen des Moduls "Takt und Rhythmus".
// Muster-Schreibweise: w (ganze), hd (punktierte halbe), h (halbe), qd (punktierte Viertel),
// q (Viertel), 8 (Achtel); Pausen mit r davor (rw, rh, rq, r8); Takte mit | getrennt.

export interface RhythmusErklaerung {
  titel: string
  text: string[]
  muster?: string
  taktart?: [number, number]
  tipp?: string
}

export interface RhythmusLektion {
  nr: number
  titel: string
  ziel: string
  taktart: [number, number]
  tempo: number // Schläge pro Minute
  erklaerungen: RhythmusErklaerung[]
  uebung: { muster: string[]; anzahl: number }
}

export const rhythmusLektionen: RhythmusLektion[] = [
  {
    nr: 1,
    titel: 'Der Puls',
    ziel: 'Du spielst gleichmäßig im Takt des Metronoms.',
    taktart: [4, 4],
    tempo: 70,
    erklaerungen: [
      {
        titel: 'Musik hat einen Herzschlag',
        text: [
          'Unter jeder Musik liegt ein gleichmäßiger Schlag, wie ein Herzschlag. Man nennt ihn Puls oder einfach Schlag.',
          'Wie schnell die Schläge kommen, ist das Tempo. Es wird in Schlägen pro Minute gemessen. Ein Metronom tickt dir genau diesen Puls vor.',
        ],
      },
      {
        titel: 'Die Viertelnote',
        text: [
          'Eine Viertelnote hat einen ausgefüllten Kopf und einen Hals. Sie dauert genau einen Schlag.',
          'Hör dir an, wie vier Viertelnoten im Takt des Metronoms klingen. Zähl leise mit: 1, 2, 3, 4.',
        ],
        muster: 'q q q q | q q q q',
      },
      {
        titel: 'Takt und Taktstrich',
        text: [
          'Die Schläge werden in Gruppen geordnet, den Takten. Ein senkrechter Strich, der Taktstrich, trennt die Takte.',
          'Die 4/4 am Anfang heißt: Jeder Takt hat vier Viertel-Schläge. Der erste Schlag jedes Takts ist ein bisschen betont, darum klickt das Metronom dort höher.',
        ],
        muster: 'q q q q | q q q q',
        tipp: 'In der Übung zählt dir die App zuerst einen Takt vor (1, 2, 3, 4). Danach geht es los. Spiel auf deinem Klavier irgendeine Taste oder tippe auf den großen Knopf.',
      },
    ],
    uebung: { muster: ['q q q q | q q q q'], anzahl: 3 },
  },
  {
    nr: 2,
    titel: 'Halbe und ganze Noten',
    ziel: 'Du hältst Noten über mehrere Schläge.',
    taktart: [4, 4],
    tempo: 72,
    erklaerungen: [
      {
        titel: 'Die halbe Note',
        text: [
          'Eine halbe Note hat einen hohlen Kopf mit Hals. Sie dauert zwei Schläge.',
          'Du schlägst die Taste auf „1“ an und hältst sie, während du „2“ zählst.',
        ],
        muster: 'h h | h h',
      },
      {
        titel: 'Die ganze Note',
        text: [
          'Eine ganze Note hat einen hohlen Kopf ohne Hals. Sie dauert vier Schläge, also einen ganzen 4/4-Takt.',
          'Anschlagen auf „1“, dann halten und weiterzählen: 2, 3, 4.',
        ],
        muster: 'w | w',
      },
      {
        titel: 'Alles zusammen',
        text: [
          'Viertel, halbe und ganze Noten kommen oft gemischt vor. Der Puls läuft dabei immer gleichmäßig weiter.',
          'Wichtig ist der Anfang jeder Note: genau auf dem richtigen Schlag.',
        ],
        muster: 'q q h | w',
        tipp: 'Zähl in Gedanken immer mit, auch während du eine Note hältst. So kommt die nächste Note genau richtig.',
      },
    ],
    uebung: {
      muster: ['h h | q q h', 'q q h | w', 'w | h h', 'h q q | q q h', 'q q q q | w', 'h h | q q q q'],
      anzahl: 6,
    },
  },
  {
    nr: 3,
    titel: 'Pausen',
    ziel: 'Du zählst auch in der Stille richtig weiter.',
    taktart: [4, 4],
    tempo: 72,
    erklaerungen: [
      {
        titel: 'Musik braucht Pausen',
        text: [
          'Eine Pause bedeutet: nicht spielen, aber weiterzählen. Jede Note hat eine Pause mit gleicher Länge.',
          'Die Viertelpause sieht aus wie ein kleiner Blitz und dauert einen Schlag.',
        ],
        muster: 'q rq q rq | q rq q rq',
      },
      {
        titel: 'Halbe und ganze Pause',
        text: [
          'Die halbe Pause ist ein kleiner Balken, der auf der Linie sitzt (wie ein Hut). Sie dauert zwei Schläge.',
          'Die ganze Pause hängt unter der Linie und dauert einen ganzen Takt.',
        ],
        muster: 'h rh | rw',
        tipp: 'Merkhilfe: Die ganze Pause ist schwerer, darum hängt sie nach unten. Die halbe Pause ist leichter und sitzt oben drauf.',
      },
    ],
    uebung: {
      muster: ['q rq q rq | q q h', 'q q rh | h rh', 'rq q q q | h rq q', 'q rq h | rw', 'h rq q | q rq h', 'rq q rq q | w'],
      anzahl: 6,
    },
  },
  {
    nr: 4,
    titel: 'Achtelnoten',
    ziel: 'Du spielst zwei Noten auf einen Schlag.',
    taktart: [4, 4],
    tempo: 66,
    erklaerungen: [
      {
        titel: 'Zwei auf einen Schlag',
        text: [
          'Eine Achtelnote dauert einen halben Schlag. Zwei Achtel passen genau auf einen Schlag.',
          'Stehen sie nebeneinander, werden sie mit einem Balken verbunden.',
        ],
        muster: '8 8 8 8 8 8 8 8 | 8 8 8 8 8 8 8 8',
      },
      {
        titel: 'Zählen mit „und“',
        text: [
          'Achtel zählt man so: „1 und 2 und 3 und 4 und“. Die Zahl ist auf dem Schlag, das „und“ genau dazwischen.',
          'In den Noten steht für „und“ ein Plus-Zeichen.',
        ],
        muster: 'q 8 8 q 8 8 | 8 8 q h',
        tipp: 'Sprich beim Üben laut mit: „1, 2 und, 3, 4 und“. Das hilft enorm.',
      },
    ],
    uebung: {
      muster: [
        'q 8 8 q q | q 8 8 h',
        '8 8 q 8 8 q | w',
        'q q 8 8 8 8 | h h',
        '8 8 8 8 q q | q 8 8 q rq',
        'q 8 8 8 8 q | 8 8 q h',
        'h 8 8 8 8 | q q h',
      ],
      anzahl: 6,
    },
  },
  {
    nr: 5,
    titel: 'Der 3/4-Takt',
    ziel: 'Du spielst im Walzertakt und kennst die punktierte halbe Note.',
    taktart: [3, 4],
    tempo: 84,
    erklaerungen: [
      {
        titel: 'Taktarten',
        text: [
          'Die Zahlen am Anfang heißen Taktart. Die obere Zahl sagt, wie viele Schläge ein Takt hat. Die untere 4 heißt: gezählt wird in Vierteln.',
          'Im 3/4-Takt zählst du „1, 2, 3“. So klingt ein Walzer. Den 2/4-Takt („1, 2“) hörst du oft bei Märschen.',
        ],
        muster: 'q q q | q q q',
        taktart: [3, 4],
      },
      {
        titel: 'Der Punkt',
        text: [
          'Ein Punkt hinter einer Note verlängert sie um die Hälfte ihres Werts.',
          'Eine halbe Note (2 Schläge) mit Punkt dauert also 3 Schläge. Sie füllt einen ganzen 3/4-Takt.',
        ],
        muster: 'h q | hd',
        taktart: [3, 4],
      },
    ],
    uebung: {
      muster: ['q q q | hd', 'h q | q q q', 'hd | h q', 'q h | hd', 'q q q | h rq', '8 8 q q | hd'],
      anzahl: 6,
    },
  },
  {
    nr: 6,
    titel: 'Punktierte Viertel',
    ziel: 'Du spielst den typischen Rhythmus „lang – kurz“.',
    taktart: [4, 4],
    tempo: 66,
    erklaerungen: [
      {
        titel: 'Eineinhalb Schläge',
        text: [
          'Eine punktierte Viertelnote dauert einen Schlag plus einen halben, also eineinhalb Schläge.',
          'Meistens folgt ihr eine Achtelnote. Zusammen ergeben sie zwei Schläge: „1 – (2) und“.',
        ],
        muster: 'qd 8 q q | qd 8 h',
      },
      {
        titel: 'So zählst du',
        text: [
          'Schlag die punktierte Viertel auf „1“ an und halte sie über die „2“. Die Achtel kommt genau auf das „und“ nach der 2.',
          'Diesen Rhythmus findest du in vielen bekannten Liedern.',
        ],
        muster: 'q qd 8 q | w',
        tipp: 'Übe zuerst langsam und zähl die Achtel laut mit: „1 und 2 und“. Die punktierte Viertel beginnt auf „1“, die Achtel kommt auf das zweite „und“.',
      },
    ],
    uebung: {
      muster: ['qd 8 q q | w', 'q qd 8 q | h h', 'qd 8 qd 8 | h h', 'h qd 8 | q q h', 'qd 8 h | qd 8 q q', 'q q qd 8 | w'],
      anzahl: 6,
    },
  },
]
