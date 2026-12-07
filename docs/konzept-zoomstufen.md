# Konzept: Sektor, System, Globus – drei Zoomstufen

*Vom 7. Dezember 2026; die Grundsatzfragen hat der Owner am selben Tag entschieden (siehe
*Entscheidungen*), alle drei Stufen sind freigegeben und gebaut: 2026-12-07 (A), 2026-12-07b (B, ohne
Änderung am Bild), 2026-12-07c (C); siehe [Verlauf](modell/verlauf.md). Am selben Abend vereinfacht
(2026-12-07d): linear statt verdichtet, keine eigene Raumkarte mehr (siehe *Maßstab*). Die Sternmasse ist bis zur
Übertragung aus Book 6 vorläufig ⚑ ([Regeln](regeln-sternsystem.md#bahnen-der-welten-um-den-stern)).* Wunsch des Owners vom selben Tag: die
Navigation über Sektorkarte, System und Planetenoberfläche vereinfachen und die Liste im Reiter
*System* der Weltkarte ablösen. Dazu eine klare Struktur aus **drei Zoomstufen**: außen der
**Sektor**, in der Mitte das **System**, innen der **Globus**. Die Systemansicht ist vollständig,
ersetzt die Raumkarte als Kampfsicht und zeigt die Reisen im System, die damit nicht mehr linear
sind, sondern in der Ebene des Systems stattfinden.

Zum Ausprobieren: [Prototyp `mock/zoomstufen.html`](mock/zoomstufen.html) (eine Datei, im Browser
öffnen; ein erfundenes System, kein App-Code). Hausregeln tragen ⚑. Nichts davon ist im Modell
oder im Code, bevor der Owner es freigibt; jede Stufe unten geht dann als eigene Änderung ins
Domänenmodell (Ausschnitt der Änderung) und ins GUI-Handbuch.

## Heute

| Was | Wo | Was daran stört |
|---|---|---|
| Subsektor | Grundkarte, herausgezoomt; Zoomknöpfe + und − | Die Knöpfe braucht niemand: Zoomen geht mit zwei Fingern und dem Mausrad |
| Globus | Grundkarte, Welt antippen; Zoomknöpfe + und − | dto. |
| Raumkarte | Knopf „Raum“ am Globus und an der Welt; nur der Raum um **eine** Welt (bis einige Mio. km) | Ein vierter Weg neben den drei anderen; die übrigen Welten des Systems fehlen darauf |
| Übersicht des Systems | Weltkarte im Ziehblatt, Reiter *System*: eine **Liste** der Körper | Keine Karte; wo was liegt, sieht man nicht; ein Tipp springt zwischen Globus und Subsektor hin und her |
| Reise im System | Reisedialog; Entfernung = Unterschied der Bahnradien (modell/reise.md) | Die Lage auf der Bahn zählt nicht; man sieht die Reise nirgends |

## 1. Die drei Zoomstufen

**Drei runde Knöpfe** rechts auf der Grundkarte, untereinander, an der Stelle von + und −
(Owner): **Sektor** (Sechseck), **System** (Stern mit Bahnen), **Globus** (Kugel). Der Knopf der
offenen Stufe ist gold umrandet. Sie stehen auf allen drei Karten gleich, damit man nie suchen
muss. Wie die Zoomknöpfe heute verschwinden sie, wenn das Ziehblatt über halb steht.

| Knopf | Zeigt | Gesperrt, wenn … |
|---|---|---|
| **Sektor** | den Subsektor, das zuletzt gewählte System rot umrandet | nie |
| **System** | die Systemkarte des **gewählten** Systems; ist keins gewählt, das System der Gruppe | das gewählte Feld kein System hat (leer, nicht erzeugt, in Erschaffung vor dem Sternsystem) |
| **Globus** | den Globus der **gewählten** Welt; ist keine gewählt, die der Gruppe | die Welt keinen Globus haben kann (Gasriese, Gürtel, Ring; gesperrt mit Grund); „Globus erzeugen“ steht weiter an der Weltkarte |

**Wählen und Wechseln.** Antippen wählt nur, es wechselt nie die Stufe: Im Sektor wählt ein Tipp
ein System (im Ziehblatt seine Hauptwelt wie heute), in der Systemkarte ein Tipp eine Welt (im
Ziehblatt ihre Weltkarte). Die Stufe wechseln **nur die Knöpfe** (Owner, 7. Dezember 2026): Zwei
Finger und Mausrad zoomen innerhalb einer Stufe und halten an ihren Grenzen an.

**Was entfällt**

- die Zoomknöpfe + und − auf Subsektor, Globus und Raumkarte;
- der **Reiter *System*** der Weltkarte samt Liste (Owner: ersatzlos); die Weltkarte hat dann keine
  Unterreiter mehr;
- der **Knopf „Raum“**: Die Raumkarte ist die Systemkarte, ganz an eine Welt herangezoomt
  (Abschnitt 3). Beginnt ein Raumkampf, fährt die Systemkarte von selbst dorthin, wie heute die
  Raumkarte aufgeht.

## 2. Die Systemkarte

Alles, was die Liste heute sagt, steht auf der Karte oder an der Weltkarte im Ziehblatt; das
System passt **ganz in einen Bildschirm** (im Hochformat über dem eingeklappten Ziehblatt).

**Auf einen Blick**

- der **Hauptstern** in der Mitte mit Typ („G2 V“) in seiner Farbe; **Begleiter** nah daneben, mit
  Bahn als Stern auf ihrer Bahn, ferne als Pfeil am Rand mit Abstand in AU;
- die **bewohnbare Zone** als zarter grüner Ring;
- die **Bahnen** als dünne Kreise, leere Bahnen gestrichelt, die Bahnnummer erst, wenn Platz ist;
- jede **Welt** auf ihrer Bahn an ihrem heutigen Ort, mit dem Weltsymbol der App (wie auf Subsektor
  und Globus); Gürtel als Punktwolke, Gasriesen gebändert; **Monde** um ihre Welt mit ihren Bahnen,
  Ringe als Band;
- **Namen** neben jeder Welt, die Hauptwelt in Großbuchstaben (wie auf der Sektorkarte); das
  **UWP** und die Basen darunter, sobald sie lesbar sind. Was sich überdecken würde, bekommt eine
  Rangfolge: gewählt, Gruppe, Hauptwelt, Gasriesen, übrige Welten, Monde. Der Rest erscheint beim
  Hineinzoomen;
- die **Gruppe** (blaues ⌖), das **Schiff** (gelb, wenn es woanders steht) und eine **Reise**
  unterwegs (gestrichelt, mit dem Schiff an seinem heutigen Ort);
- die Weltkarte im Ziehblatt zeigt zu der gewählten Welt, was die Zeile der Liste heute zeigt (Art,
  Bahn, Abstand vom Stern, UWP, Einrichtungen, Temperatur) und dazu „Hierher reisen“ mit Weg und
  Dauer **von heute**.

> **Überholt am 7. Dezember 2026 (2026-12-07d, Owner):** Die Systemkarte ist überall linear, man
> arbeitet mit Zoom und springt über *Orte* und ⌖ („wie im alten Elite 3, nur in 2D“); einen Wechsel
> zur Raumkarte gibt es nicht mehr, ein Systemflug steht als Schiff in der Systemkarte. Geltend ist
> das [GUI-Handbuch](gui-handbuch.md), *Zoomstufen und Systemkarte*. Der Abschnitt bleibt als Verlauf.

**Maßstab: physikalisch sinnvoll, aber auf einen Bildschirm.** Die Bahnen nach Book 6 reichen von
30 Mio. km (Bahn 0) bis über 1,5 Mrd. km (Bahn 7), jede fast doppelt so weit wie die vorige;
linear gezeichnet kleben die inneren Welten am Stern. Monde liegen dagegen nur einige 100.000 km von
ihrer Welt. Ein einziger Maßstab geht daher nicht. Entschieden:

1. **Um den Stern verdichtet**: Jede Bahnnummer bekommt denselben Abstand (Bahn *n* liegt bei
   *n* + 1 Ringen), dazwischen stetig. Weil die Bahnen von Book 6 fast geometrisch wachsen, ist das
   annähernd ein logarithmischer Maßstab: Reihenfolge, Richtungen und Winkel stimmen, Abstände
   wachsen nach außen langsamer als in echt. Eine gerade Bahn im Raum (eine Reise) wird dabei
   leicht gebogen gezeichnet – ehrlich, statt sie gerade zu lügen.
2. **Um jede Welt linear**: Monde, Ringe, Sprunggrenzen und Schiffe in der Nähe einer Welt stehen in
   einem eigenen, echten Maßstab, der mit dem Zoom wächst; ganz herausgezoomt so, dass die größte
   Mondbahn des Systems knapp die Hälfte des Abstands zweier Bahnen füllt. Welten sind mindestens
   ein paar Pixel groß.
3. Oben steht immer, was der Maßstab heißt: „Bahnen verdichtet · Umgebung von Regina: linear,
   58.000 km je 80 px“. Nah an einer Welt (100 Durchmesser füllen den Schirm) heißt es „Raumkarte
   von Regina“.

**Bewegung.** Welten laufen nach Kepler gegen den Uhrzeigersinn um den Stern, Monde um ihre Welt
(wie heute auf der Raumkarte); ihr Ort ergibt sich aus Startwinkel, Umlaufzeit und dem Kampagnentag.
Lässt man Tage vergehen, wandern sie. Dafür braucht jede Welt um den Stern einen **Startwinkel**
und der Stern eine **Masse** (Abschnitt 5).

## 3. Raumkarte und Raumkampf in der Systemkarte

Ein Flug von Welt zu Welt in Raumrunden ginge nicht: 1 AU bei 1 G sind gut 68 Stunden, also rund
245 Raumrunden zu 1.000 Sekunden. Deshalb (entschieden):

- **Der Systemflug bleibt der Raum um eine Welt**, mit derselben Physik wie heute (Welt in der
  Mitte, Raumrunde 1.000 s, Schubvektor, Monde, Landen, Schöpfen, Raumkampf). Er läuft aber nicht
  mehr auf einer eigenen Karte, sondern **in der Systemkarte**, an der Stelle der Welt, im linearen
  Maßstab ihrer Umgebung. Zoomt man heraus, sieht man, wo im System gekämpft wird.
- Der Teil *Flug/Kampf/Schiff* im Bereich Schiff, die Aktionsleiste des Systemflugs und die
  Zieleingabe bleiben, wie sie sind. ⚑ Während eines Systemflugs ist die Systemkarte an seine Welt
  gebunden: herauszoomen geht, „Sektor“ und „Globus“ sind gesperrt, bis er endet (wie heute ✕).
- Zum **Globus** kommt man aus der Systemkarte nur mit dem Knopf; Hineinzoomen hört an der
  Raumkarte auf, so kippt ein Kampf nie versehentlich zum Globus.

## 4. Reise im System in der Ebene

Die Reise im System (`SystemJourney`) bleibt eine Reise mit Tagen und „Weiterreisen“; neu ist,
**wo** sie langführt (entschieden):

- **Entfernung nach Lage** ⚑: der gerade Weg vom heutigen Ort der Abflugwelt zum Ort, an dem die
  Zielwelt **bei der Ankunft** steht (das Schiff zielt vor, wie man einen Mond anfliegt). Die Dauer
  bleibt die Formel der Charts (S. 8): T = 2 · √(D ÷ A), beschleunigen bis zur Mitte, dann bremsen.
  Damit hängt die Dauer vom Tag ab: Im Prototyp dauert Regina (Bahn 2) – Dross (Bahn 3) bei 2 G je
  nach Tag 27 bis 63 Stunden. Die 27 Stunden sind genau der heutige Wert nach Bahnabstand: Die
  bisherige Regel ist der günstigste Fall der neuen. Ein Mond reist mit seiner Welt, zwischen Mond
  und Welt gilt der Bahnabstand wie heute.
- **Verfolgen**: Die Systemkarte zeigt den Weg und das Schiff mit der Gruppe an dem Ort, den es nach
  den vergangenen Reisetagen erreicht hat; jedes „Weiterreisen“ rückt es weiter.
- **Gespeichert wird nichts Neues**: Weg und Ort folgen aus Start- und Zielwelt, Abflugtag und den
  Bahnen. Die Dauer steht wie heute an der Reise (`hours`), damit ein alter Logeintrag nicht kippt.
- ⚑ Der Weg führt gerade, auch nah am Stern vorbei; die Schwerkraft des Sterns zählt nicht (wie in
  den Charts), auch durch den Stern (sehr selten, Welten genau gegenüber; Owner).
- **Sprung** zu einem anderen System bleibt, wie er ist (Sektor, eine Woche).
- *Später*, eigene Änderung: Raumbegegnungen **unterwegs** im leeren Raum, als Systemflug ohne Welt
  in der Mitte am Ort des Schiffs.

## 5. Was ins Domänenmodell käme (Skizze)

Wenig Gespeichertes, viel Abgeleitetes:

| Was | Art | Bemerkung |
|---|---|---|
| `World.angle` für jede Welt um den Stern | gespeichert (gewürfelt) | heute nur bei Monden; bestehende Systeme bekommen ihn beim Öffnen aus Kampagnenschlüssel und Feld nachgewürfelt, wie die Nebenwelten |
| Masse des Hauptsterns | Referenzdaten (B6 42–46, `regeln-sternsystem.md` nennt die Sterndaten noch als offen) | für die Umlaufzeit der Welten; Begleiter folgen später |
| Ort einer Welt im System | abgeleitet (Startwinkel, Umlaufzeit, Tag) | wie heute bei Monden |
| `SystemJourney./distance` | Regel geändert | nach Lage statt nach Bahnabstand (Abschnitt 4) |
| Ort der Reise unterwegs | abgeleitet | aus Reise, Abflugtag, `Voyage.days` |
| `SystemFlight` | unverändert | nur anders dargestellt |

**Begriffe** (Vorschlag): **Systemkarte** (die Karte eines Sternsystems) neu in die Tabelle
*Begriffe* des Domänenmodells; **Raumkarte** bleibt als Name für die Systemkarte nah an einer Welt.
**Zoomstufe** und die drei Knöpfe kommen ins GUI-Handbuch unter *Begriffe der Oberfläche*.

## 6. Stufenplan

| Stufe | Inhalt | Ergebnis |
|---|---|---|
| **A** | Knöpfe der Zoomstufen statt + und −; **Systemkarte** mit Stern, Zone, Bahnen, Welten und Monden an ihrem Ort, Beschriftung mit Rangfolge, Weltkarte im Ziehblatt; Reiter *System* entfällt. Modell: Startwinkel aller Welten, Sternmasse | Man findet jede Welt auf einer Karte und kommt mit einem Tipp auf ihren Globus |
| **B** | **Raumkarte in der Systemkarte**: Systemflug und Raumkampf an der Stelle der Welt, linearer Maßstab der Umgebung; Knopf „Raum“ entfällt | Eine Karte für Kampf und Überblick |
| **C** | **Reise im System in der Ebene**: Entfernung nach Lage, Weg und Schiff auf der Systemkarte, Tag für Tag | Systemreisen sieht und verfolgt man |
| später | Raumbegegnungen unterwegs; Begleitsterne mit eigenen Bahnen und Welten | |

Jede Stufe: zuerst Diagramm und Ausschnitt der Änderung bzw. GUI-Handbuch, Freigabe, dann Code
mit Tests und Vorschau.

## Entscheidungen

Vom Owner am 7. Dezember 2026, je auf den Vorschlag dieses Entwurfs, wo nicht anders gesagt.

| Frage | Entscheidung |
|---|---|
| Maßstab um den Stern | verdichtet nach Bahnnummer; um jede Welt linear (Abschnitt 2) |
| Entfernung im System | ⚑ nach der Lage auf den Bahnen, Ziel bei Ankunft (Abschnitt 4) |
| Gesten über die Stufen | **nein**, nur die Knöpfe wechseln die Stufe (abweichend vom Vorschlag) |
| Systemflug | bleibt um eine Welt, gezeigt in der Systemkarte (Abschnitt 3) |
| Globus-Knopf bei Gasriese, Gürtel, Ring | gesperrt, mit Grund |
| Weg durch den Stern | ⚑ erlaubt, gerade, ohne Schwerkraft des Sterns |
| Begleitsterne | nahe neben dem Hauptstern, mit Bahn als Stern auf ihrer Bahn, ferne als Pfeil am Rand mit Abstand in AU |

## Offene Fragen

Keine Grundsatzfragen mehr. Einzelheiten (etwa die Masse der Sterne nach B6 42–46, die Hausregeln
mit ⚑) kommen mit dem Ausschnitt der Änderung je Stufe.
