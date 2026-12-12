# GUI-Handbuch

Das Bedienkonzept der App: **wie** die Oberfläche gebaut ist, damit jeder neue Bereich sich so
anfühlt wie die alten. Die [README](../README.md) sagt, *was* die App kann; das
[Domänenmodell](domain-model.md) sagt, wie es fachlich im Modell aussieht. Dieses Handbuch sagt, aus
welchen Bausteinen die Oberfläche besteht, nach welchen Regeln man sie zusammensetzt und wie ihre
Teile heißen ([Begriffe der Oberfläche](#begriffe-der-oberfläche)).

**Neue oder geänderte Oberfläche folgt diesem Handbuch.** Braucht etwas ein Muster, das hier nicht
steht, kommt es zuerst hier hinein und wird mit dem Owner abgestimmt, dann gebaut (siehe
[AGENTS.md](../AGENTS.md)).

---

## Begriffe der Oberfläche

Die gemeinsame Sprache für die Oberfläche, wie die Tabelle „Begriffe“ im
[Domänenmodell](domain-model.md) für die Fachlichkeit. Neue Begriffe der Oberfläche kommen zuerst
hierher. In der Spalte *Code* steht, wo es ihn gibt, der Zustand im Controller oder die Komponente.
Jeder Baustein hat genau einen Namen; „Blatt“, „Reihe“, „Leiste“ oder „Fenster“ allein meinen nichts
Bestimmtes und werden nicht als Name benutzt (bis 26. November 2026 hießen die Bausteine Reiter,
Umschalter, Reihe, großes und kleines Blatt, Würfelfenster und Hinweis).

| Deutsch | Code | Was |
|---|---|---|
| Grundkarte | (View) | Was auf dem Handy wie im Desktop-Modus unter allem liegt: der Globus der offenen Welt, beim Start der des Aufenthaltsorts (sobald seine Oberflächenkarte entstanden ist); mit ✕ oder ganz herausgezoomt der Sektor, in dem ein Tippen auf eine Welt deren Globus öffnet |
| Ziehblatt | `Tray` (Smartphone; Stufe `TrayStop`) | Das Blatt unten über der Grundkarte, wie in einer Karten-App. Es rastet beim Loslassen immer auf einer von vier **Stufen** ein: versteckt (nur der Griff, mit Abstand zum Rand; Aktionsleiste und Navigationsleiste rutschen hinaus), eingeklappt (Kopf, Aktionsleiste und Navigationsleiste, bei einem offenen Feld auch dessen Feldkopf), halb und voll; nach einem Wisch eine Stufe weiter in seine Richtung. Ziehen lässt es sich am Griff, an Aktions- und Navigationsleiste und im Inhalt nach unten, wenn der ganz oben steht. Das Gerät merkt sich die Stufe, nicht die Höhe. Von oben nach unten: Griff, der gewählte Bereich oder das angetippte Feld (dafür fährt es mindestens auf halbe Höhe, und die Karte holt das Feld über das Blatt), die Aktionsleiste, ganz unten die Navigationsleiste |
| Desktop-Modus | (View, media query) | Das Layout ab 1024 px Bildschirmbreite: links die **Seitenspalte** mit der Navigationsleiste oben, darunter das Log; ein Bereich (oder ein angetipptes Feld) steht an der Stelle des Logs in derselben Spalte, ✕ führt zurück; unten die Aktionsleiste des Logs, auch unter Bereichen mit eigener (Schiff), nur unter dem Kampf nicht; den Rest füllt die Grundkarte. Gleiche Screens, gleiche Komponenten wie auf dem Smartphone |
| Navigationsleiste | (View, `nav` „Bereiche“) | Die Leiste mit den fünf Bereichen, ganz unten im Ziehblatt bzw. oben in der Seitenspalte. Ein Tipp darauf öffnet den Bereich, bricht einen laufenden Ablauf ab (NSC platzieren, Ort wählen) und schließt eine offene Detailseite, wie ✕ (2026-12-06) |
| Bereich | `Screen` | Einer der fünf Teile der App: **Log, Begegnung, Charaktere, Schiff, Missionen** (Missionen seit 2026-11-18). Begegnung und Charaktere haben Unterreiter |
| Unterreiter | `SubTabs` | Die Wahl oben in einem Bereich, welcher Teil zu sehen ist: im Bereich Begegnung *Begegnung · Kampf*, im Bereich Charaktere *SC · Kasse · NSC*, im Bereich Schiff *Deckplan · Crew · Computer · Beiboote* (Beiboote seit 2026-11-28c). Die Weltkarte hat seit 2026-12-07 keine Unterreiter mehr (vorher *Welt · System*) |
| Aktionsleiste | `…Dock` (`OracleDock`, `EncounterDock`, `FieldDock`) | Die drei bis fünf gleich breiten Knöpfe zum Handeln über der Navigationsleiste, im Daumenbereich. Im Log *Notiz, Tag, 2W6, Karte*, auf der Detailseite Probe *2W6, Leicht, Mittel, Schwer*, am angetippten Feld *Hierhin reisen, Gruppe setzen, NSC platzieren, Einkaufen* |
| Charakterleiste | `CharacterStrip` | Oben im Kampf ohne Begegnung und im Shop (im Log nicht mehr, 2026-11-27): die Karte des Charakters oben (Name, Credits und UPP bzw. Waffen), Wischen wechselt ihn, ein Tipp auf den Namen klappt sie ein |
| Detailseite | (View; `DetailPage`, `FieldDock`, `WorldSheet`) | Ein Inhalt, der an die Stelle des Bereichs tritt, ohne die App abzudunkeln: oben Titel und ✕, unten seine Aktionsleiste. Das Feld ist eine, ebenso Charakter- und Missions-Editor, die Probe (2026-11-27) und im Bereich Schiff Treibstoff, Bearbeiten, Werft, Posten und Programm (2026-11-26) |
| Feld | (View; `FieldDock`, `WorldSheet`) | Die Detailseite des angetippten Felds des Globus bzw. des gewählten Felds im Sektor; oben sein **Feldkopf** (Name und Werte), der auch eingeklappt stehen bleibt. Eine Orbitalstadt (etwa der Highport, 2026-11-28b) steht, in der Liste *Orte* angetippt, ebenso als Feld da. Unter dem Feldkopf eines Felds auf dem Globus die Unterreiter *Details · Log* (2026-11-29): *Details* hat alles, was dort ist (Städte, NSC, Missionen, Route), *Log* ist der Log selbst, gefiltert auf dieses Feld, mit denselben Zusammenfassungen, Deuten und Löschen (Owner: „das genau unser Log ist, aber gefiltert auf dieses Feld“). Führt eine Reise oder Fahrt nur durch das Feld, steht ihr Teil hier als eine Zeile „Durchreise · Fahrt“, rechts „Ziel Ora“, darunter Begegnungen, Kämpfe und Tote hier; ein Tipp klappt sie auf. Jede Reise hat ihre eigene Zeile |
| Dialog | `Sheet` mit ✕ (`overlay`) | Groß, für vieles zum Ausfüllen: oben Titel und ✕, unten die Hauptaktion. Charakter-Editor, Erschaffung, Kauf … |
| Kurzdialog | `Sheet` ohne ✕ (`overlay`) | Klein, für eine kurze Eingabe oder Entscheidung: unten „Abbrechen“ und die Hauptaktion. Notiz, Beute, Wahl der Begegnungsart … |
| Würfelbühne | `DiceRoll`, `encounterRoll` | Jeder Wurf groß und kurz animiert: Zielwert, Würfel, DMs, Urteil. Nach einem Begegnungswurf zeigt sie den Würfel des Tests, was herauskam und was danach geht („Als NSC“, Rettungswürfe); kam es zur Begegnung, folgt ihre Übersicht. Ohne Würfel nur ein Satz, etwa dass der Test schon gemacht ist |
| Startbühne | `LiftoffStage`, `liftoff` | (2026-12-07j) Die kurze Animation, wenn die Gruppe den Planeten verlässt: Das Schiff steigt vor der Kugel der Welt auf. Siehe *Startbühne* |
| Meldung | `NoticeToast` (`notice-toast`) | Oben, wenn nach einem Tipp etwas nicht ging, mit dem Grund; ✕ nimmt sie weg |
| Markt | (View, Detailseite) | (2026-11-27) die Detailseite für den spekulativen Handel, geöffnet mit „Markt“ am Feld einer Stadt auf dem Globus; oben der Kapazitätskopf, darunter *Zu kaufen* und *Zu verkaufen* |
| Aufträge | (View, Detailseite) | (2026-11-27) die Detailseiten **Fracht**, **Passagiere** und **Post** zu einer Zielwelt, geöffnet an der Welt im Sektor; oben der Kapazitätskopf, darunter die Ankreuzliste der Lose |
| Kapazitätskopf | (View) | (2026-11-27) die Kacheln oben auf Markt und Aufträgen mit dem, was noch frei ist (Kasse, Laderaum, Kabinen, Niedrigbetten); sie rechnen sofort mit, was gerade angekreuzt oder als Menge eingestellt ist |
| Werft | (View, Detailseite `YardSheet`) | (2026-11-28) die Detailseite im Bereich Schiff zum Umrüsten, Reparieren, Kaufen und Verkaufen: oben der Kapazitätskopf mit der Kasse, darunter die Unterreiter *Mein Schiff · Schiffe · Small Craft · Verkauf* (Verkauf seit 2026-11-28c) |
| Hardpoint-Karte | (View) | (2026-11-28) eine Karte je Hardpoint in der Werft: Kopf mit Nummer, Belegung und Turmart als Chip, darunter je Waffe ein goldener Chip und je freiem Platz ein gestrichelter „+ Waffe“; ein Tipp öffnet den passenden Kurzdialog |
| Sperrhinweis | (View) | (2026-11-28) der eine Satz oben in einem Reiter, warum dort gerade nichts geht (keine Werft, kein Ort); was er sperrt, bleibt stehen und ist auf 35 % gedimmt |
| Ankreuzliste | (View) | (2026-11-27) eine scrollende, gruppierte Liste mit einem Kästchen je Zeile, um mehrere Dinge auf einmal zu wählen; übernommen wird mit dem Knopf in der Aktionsleiste |
| Wartenscheibe | `NpcRunDisc` | Die kleine Scheibe in der Mitte, solange die App ohne Animation rechnet |
| Weltsymbol | (View, aus `Hex`) | Das kleine 3D-Bild einer fertigen Welt aus Größe, Atmosphäre, Wasser, Bevölkerung, TL, Temperatur und Leben; auf der Sektorkarte, im Feldkopf und oben auf dem Globus; auf der Weltkarte nicht, dort steht es schon auf der Karte daneben. Nur Darstellung, nichts davon wird gespeichert |
| Globus | (View, aus `SurfaceMap`) | Die drehbare Kugel mit der Oberflächenkarte; nur Darstellung |
| Raumkarte | (View) | (Entfallen am 7. Dezember 2026, 2026-12-07d.) Der Raum um eine Welt in 2D: die Welt als Himmelskörper, die Einheiten mit Bahnen und die Sprunggrenzen (2026-11-18c, über den Knopf „Raum“). Heute zeigt das alles die **Systemkarte** im linearen Maßstab, sobald man nah genug an der Welt ist; eine eigene Karte oder einen Wechsel gibt es nicht mehr |
| Zoomstufe | (View) | (2026-12-07) Eine der drei Grundkarten **Sektor**, **System**, **Globus**; gewechselt nur mit den Knöpfen der Zoomstufen, nie mit Gesten (Owner). Siehe *Zoomstufen und Systemkarte* |
| Knöpfe der Zoomstufen | (View) | (2026-12-07) Die drei runden Knöpfe rechts auf der Grundkarte, an der Stelle von + und −; der Knopf der offenen Stufe gold umrandet |
| Systemkarte | (View, Grundkarte) | (2026-12-07) Ein Sternsystem in 2D: Stern, bewohnbare Zone, Bahnen, jede Welt und jeder Mond an ihrem heutigen Ort. Seit 2026-12-07d überall **linear** in km: ganz herausgezoomt das ganze System, stufenlos hineingezoomt bis an eine Welt (Owner: „wie im alten Elite 3, nur in 2D“). Ein Systemflug steht als Schiff darin, mit allem, was er zeigt |
| Stift-Betrieb | (View, `penSeen`) | Alles, was per Stift geht: erkannt durch irgendeinen Zeigerkontakt mit `pointerType: pen`, je Gerät gemerkt; ohne ihn bleibt alles beim Tippweg (2026-12-03) |
| Stift-Schalter | (View, `PenToggle`) | Knopf „Stift“ im Kopf von Notiz und Deutung: legt den Stift-Betrieb dauerhaft an oder aus, gleich ob ein Stift erkannt ist (2026-12-04) |
| Schreibfläche | (View, `InkPad`) | Die linierte Fläche, auf der Notiz und Deutung per Stift geschrieben werden; schreibt nur mit der Stiftspitze, radiert mit Radierer-Ende oder Radierer-Knopf (2026-12-03) |
| Radierer-Knopf | (View) | Kleiner Knopf rechts oben an der Schreibfläche: an, und die nächsten Züge radieren; für Stifte ohne physisches Radierer-Ende (2026-12-03) |
| Knopf „Raum“ | (View) | (Entfallen am 7. Dezember 2026: Hineinzoomen auf der Systemkarte.) Öffnet die Raumkarte einer Welt, am Globus und an der Welt im Sektor; ein Tippen auf eine Welt öffnet weiter ihren Globus (2026-11-18c). In der Aktionsleiste an der Welt fehlt er, solange die Raumkarte offen ist (2026-12-06) |
| Schubkreis | (View) | Der Kreis um eine eigene Einheit, so groß wie ihr höchster Schub; jedes Tippen oder Ziehen darin setzt den Schubvektor vom Schiff zum Finger, ohne die Einheit auszuwählen (2026-11-18c) |
| Einrasten | (View) | Der Schubvektor springt auf eine Marke am Schubkreis, wenn er ihr auf etwa 5° nahekommt: prograd, retrograd, aufs Ziel, vom Ziel weg, angleichen (2026-11-18c) |
| Ankunftsdialog | (View; `JourneySheet`, `SystemJourneySheet`) | (2026-12-05) Der Dialog, der eine Ankunft zeigt: oben *Angekommen*, darunter die Begegnungsprüfung der Ankunft und erst danach, was bei der Ankunft wirkt — eine Entscheidung, keine Dialogreihe |
| Rand des Sprungbereichs | (View, aus dem Snapshot) | (2026-12-05) Auf der Sektorkarte die goldene Linie um den *Sprungbereich* (Begriff im Domänenmodell); nur der **Rand** entlang der Feldkanten, nicht die Fläche; die Reise mit Passagen (Sprung 2) zeichnet nichts |

---

## Grundsätze

1. **Smartphone zuerst, im Hochformat.** Alles muss mit einem Daumen gehen. Der Desktop-Modus ist
   dieselbe App mit denselben Komponenten, nur anders angeordnet.
2. **Die Karte führt.** Unter allem liegt die Grundkarte; alles andere liegt im Ziehblatt darüber
   und lässt die Karte sichtbar.
3. **Unten wird gehandelt, oben wird gewählt.** Die Knöpfe zum Handeln stehen unten im
   Daumenbereich, die Wahl, *was* man sieht (Unterreiter, Charakterleiste), steht oben.
4. **Nichts passiert still.** Was gerade nicht geht, ist ausgegraut und sagt, warum. Geht nach einem
   Tippen etwas nicht, steht oben eine Meldung.
5. **Ein Tippen für das Übliche, lange drücken für die zweite Absicht.** Nie zwei gleichrangige
   Knöpfe, wo einer mit langem Druck reicht.
6. **Würfe sind ein Ereignis.** Ergebnisse erscheinen groß und kurz animiert, im Stil von Baldur's
   Gate 3; ein Tippen springt immer gleich zum Ergebnis.
7. **Eine Wahl, ein Bedienelement.** Derselbe Wert wird an einer Stelle gewählt, nicht in einem
   Auswahlfeld *und* in Knöpfen daneben.

---

## Aufbau des Bildschirms

```
Smartphone                          Desktop-Modus (ab 1024 px)
┌──────────────────────────┐        ┌────────────┬─────────────────────────┐
│ ☰                 Welt ▾ │        │ Navigation │                         │
│                          │        │────────────│                         │
│      Grundkarte          │        │ Unterreiter│                         │
│ (Sektor / System /    │        │ Bereich    │      Grundkarte         │
│  Globus)                 │        │            │                         │
│                          │        │ (oder Log) │                         │
│ ╭──────── ▬ ───────────╮ │        │            │                         │
│ │ Unterreiter          │ │        │────────────│                         │
│ │ Bereich              │ │        │ Aktions-   │                         │
│ │──────────────────────│ │        │ leiste     │                         │
│ │ Aktionsleiste        │ │        └────────────┴─────────────────────────┘
│ │ Navigationsleiste    │ │
│ ╰──────────────────────╯ │
└──────────────────────────┘
```

### Grundkarte

- Drei **Zoomstufen** (2026-12-07): **Sektor**, **Systemkarte** und **Globus**; gewechselt mit
  den Knöpfen der Zoomstufen, siehe *Zoomstufen und Systemkarte*. Eine eigene Raumkarte gibt es nicht
  mehr (2026-12-07d): Ein Systemflug steht als Schiff in der Systemkarte; solange er läuft, steht im
  Ziehblatt der Bereich Schiff.
- Der **Sektor** (2026-12-11) hat 32 × 40 Felder. Er öffnet auf dem Subsektor der Gruppe (sonst des
  gewählten Felds, sonst links oben), so groß, dass ein Subsektor die Fläche füllt; wechselt die
  Gruppe in einen anderen Subsektor, folgt die Karte. Herauszoomen geht bis zum ganzen Sektor,
  hineinzoomen bis zum Vierfachen eines Subsektors. Weit herausgezoomt fallen die Schrift und die
  Weltsymbole weg: Jede Welt steht dort als Punkt wie auf TAS Form 6 (gefüllt mit Wasser, hohl
  ohne); ebenso, bis ihr Symbol gerechnet ist. Gezeichnet werden nur die Felder im Ausschnitt mit
  einem Rand; Leistungstests in `e2e/perf-sector.spec.ts` halten Tippen, Verschieben und Zoomen
  über einem vollen Sektor flüssig.
- **Subsektoren** (2026-12-12; Regeln in [`modell/sektor.md`](modell/sektor.md#namen-und-dichte)):
  Dünne Grenzen entlang der Feldkanten trennen sie. Weit herausgezoomt (sobald die Welten zu Punkten
  werden) steht blass in ihrer Mitte Buchstabe und Name, groß über dem Sektor sein Name (oben in
  der Leiste kürzt ihn das Handy, und neben „Zum Schiff“ fehlt er dort ganz), und **ein Tipp auf den Subsektor** öffnet
  seinen Kurzdialog statt eines Feldes (Owner: „wenn ich rauszoome und der Subsektorname kommt,
  könnte doch einfach der Subsektor klickbar werden“); Felder tippt man wieder an, wenn man
  hineinzoomt. Beim Wählen einer Welt für die Erschaffung bleibt es beim Feld. Einen eigenen Chip
  oben gibt es nicht, die Leiste ist auf dem Handy voll. Der **Kurzdialog** zeigt „n Welten · m
  offen“ und daneben **Sektor Name ✎** (öffnet den Kurzdialog zum Namen des Sektors), darunter Name
  des Subsektors, Dichte als Radio-Zeilen (dünn 5+, normal 4+, dicht 3+) und **Subsektor würfeln ·
  n Felder**, das in einem eigenen Kurzdialog nachfragt (es lässt sich nicht zurücknehmen) und dabei
  Name und Dichte aus dem Dialog übernimmt. Die Überschrift des Sektors (im Desktop-Modus) ist sein
  Name. Am gewählten Feld steht neben „Feld 0911“ sein Subsektor („· F · Avery · dünn“), am Würfel
  der Zielwert seiner Dichte.
- Rechts am Globus über den Knöpfen der Zoomstufen untereinander: **Zur Gruppe** (blaues Fadenkreuz) und, solange das Schiff
  der Gruppe auf dieser Welt woanders steht als sie, **Zum Schiff** (gelb wie das Abzeichen des Schiffs).
  „Zum Schiff“ dreht die Karte hin, tippt das Feld des Schiffs an und plant gleich die Fahrt dorthin
  (QoL 2026-11-29, Owner: „Dann kann ich es auch nicht finden, ohne zu wissen, wo es ist“).
- Steht das Schiff auf einer **anderen Welt** (Owner: „Wie finde ich mein Schiff jetzt?“): Im
  Sektor trägt sein Feld ein gelbes Schiffsabzeichen, wenn es ein anderes System ist, und oben
  neben dem Fadenkreuz steht der gelbe Knopf **Zum Schiff**. Im Bereich Schiff steht statt des
  Grunds zum Starten „Erst zum Schiff: Lookout steht auf Kessra.“ mit **Zum Schiff** daneben. Der
  Knopf öffnet die Welt des Schiffs mit ihrer Weltkarte im Blatt (dort „Hierher reisen“); hat sie
  einen Globus, dreht er sich zum Schiff.
- Oben links ✕ bzw. Zurück, oben rechts das **Menü ☰**. Die Knöpfe der Zoomstufen nur, solange das
  Ziehblatt nicht über halb steht.
- Ist die Gruppe auf der Welt, steht unter Geländeart und Lage des angetippten Felds in ihrer
  Farbe, wie weit es von ihr ist („≈ 750 km von der Gruppe“, QoL 2026-11-29).
- Am angetippten Feld steht neben der Überschrift der **Stift**: auf einer Stadt benennt er die Stadt
  um, auf einem Feld ohne Stadt gibt er dem Feld einen Namen (leer nimmt ihn weg, 2026-11-29c). Der
  Globus zeigt Feldnamen wie Städtenamen, nur dezenter: kleiner Ring, kursiv, blasser, ab dem Zoom
  der Nebenstädte; die Liste *Orte* führt sie auch.
- Die Weltkarte hat keinen Reiter *System* mehr (2026-12-07): Die anderen Welten des Systems zeigt
  die Systemkarte; ein Tipp dort öffnet ihre Weltkarte im Blatt, „Globus“ dann ihren Globus.
- Was man auf der Karte antippt (ein Feld, eine Welt), öffnet sich als **Feld im Ziehblatt**,
  nicht in einem eigenen Dialog. Die Karte schiebt das Angetippte über das Ziehblatt, damit es sichtbar bleibt.
- **Sprungbereich** (2026-12-05; Regeln in [`modell/reise.md`](modell/reise.md#sprungbereich)). Hat die
  Gruppe ein Schiff, das springen kann, steht im Sektor eine **goldene Linie** (`--gold`,
  durchgezogen, so dünn wie das Gitter der Felder – dicker ist sie aufdringlich, Owner 5. Dezember
  2026) um die Felder, die das Schiff von hier aus erreicht – entlang der Kanten der
  Felder, damit sie genau dort liegt, wo ein Feld endet. Die Fläche bleibt frei: Die Felder sind voll
  besetzt, und ein dunkles Feld heißt auf dieser Karte „nicht erzeugt”. Zwei goldene Sechsecke, das
  kleine *hier* und das große *so weit das Schiff kommt*, gehören zusammen. Senkt ein `jump`-Treffer
  im Raumkampf die Sprungzahl, zieht die Linie enger zusammen; steht das Schiff nicht
  mehr an der Gruppe oder kann es nicht springen, fällt sie weg. In der Legende steht ein Satz dazu.
  Eine **Zahl** in der Mitte fehlt absichtlich (Owner, 5. Dezember 2026): die Linie heißt *so weit*,
  nicht *wie weit*; die Sprungzahl steht im Reisedialog, wo gerechnet wird. Sie bleibt **Gold** auch
  daneben (Owner, 5. Dezember 2026): das gewählte Feld hebt sich in Rot und in einer anderen Form ab,
  eine eigene Farbe für die Sprungweite braucht es nicht.

### Ziehblatt (Smartphone)

- Liegt unten über der Grundkarte wie in einer Karten-App und rastet beim Loslassen immer auf einer
  von **vier Stufen** ein: **versteckt** (nur der Griff), **eingeklappt** (Kopf, Aktionsleiste, Navigationsleiste),
  **halb**, **voll**. Ein Wisch bringt es eine Stufe weiter in seine Richtung.
- Ziehen geht am Griff, an Aktions- und Navigationsleiste und im Inhalt nach unten, wenn er ganz oben steht. Ein
  Tippen auf den Griff wechselt zwischen eingeklappt und halb.
- Das Gerät merkt sich die **Stufe**, nicht die Höhe.
- Ein neuer Bereich muss auf **halber Höhe** brauchbar sein.

### Desktop-Modus

- Links die Seitenspalte: oben die Navigationsleiste, darunter der Bereich an der Stelle des Logs,
  unten die Aktionsleiste.
  Den Rest füllt die Grundkarte.
- Gleiche Screens, gleiche Komponenten; ein zweiter Klick auf den Bereich oder ✕ führt zum Log
  zurück. Unter der Maus heben sich Knöpfe und Felder hervor.

---

## Bausteine

### Navigationsleiste (unten)

- Genau fünf Bereiche: **Log, Begegnung, Charaktere, Schiff, Missionen**. Die Navigationsleiste steht
  ganz unten im Ziehblatt, im Desktop-Modus oben in der Seitenspalte.
- Ein Tipp darauf schließt jede offene **Detailseite** am Platz des Bereichs – das angetippte Feld, die
  offene Weltkarte im Sektor, Charakter- und Missions-Editor, die Probe, Markt und Aufträge –, damit
  dort steht, was man gerade gewählt hat, und nicht, was vorher offen war (Owner, 6. Dezember 2026:
  „offene Detailseiten immer geschlossen“). Ausnahme: der Missions-Editor behält seine Eingabe, bis man
  ihn speichert oder verwirft; er steht beim Zurückkommen in *Missionen* wieder da.
- Etwas Neues wird kein sechster Bereich, sondern ein Teil eines bestehenden (Unterreiter) oder ein
  Dialog, den man von dort öffnet.

### Unterreiter (oben im Bereich)

- Hat ein Bereich mehrere Teile, stehen oben Unterreiter (`SubTabs`): im Bereich Begegnung
  *Begegnung · Kampf*, im Bereich Charaktere *SC · Kasse · NSC*, im Bereich Schiff
  *Deckplan · Crew · Computer · Beiboote*.
- Ein Unterreiter wählt nur, was man sieht; er löst nie etwas aus.
- **Beiboote** im Bereich Schiff (Owner, 28. November 2026: „eigener Abschnitt wie Deckplan, Crew
  etc.“): je Beiboot eine Zeile mit Name, Entwurf (G, Bewaffnung) und wo es ist (an Bord, im
  Laderaum, in der Umlaufbahn, auf einer Welt), darunter der Hinweis zu Aussetzen, Andocken und
  Sprung. Ohne Beiboote steht dort, dass sie in der Werft im Reiter *Small Craft* zu haben sind.
  Bisher stand die Liste nur im Blatt *Bearbeiten*; dort entfällt sie.

### Aktionsleiste (unten, zum Handeln)

- Über der Navigationsleiste, im Daumenbereich: **drei bis fünf gleich breite Knöpfe mit Symbol und kurzem
  Wort**. Unterwegs steht unter „Weiterfahren“ und „Weiterreisen“ klein, wie lange es noch dauert
  („noch 3 Tage“), auch im Bereich Begegnung (Owner, 28. November 2026). Im Log *Notiz, Tag, 2W6, Karte*: „2W6“ öffnet die Detailseite Probe, lange gedrückt würfelt
  es gleich 2W6 (2026-11-27); am
  angetippten Feld *Hierhin reisen, Gruppe setzen, NSC platzieren, Einkaufen*; an der Weltkarte
  *Hierher reisen, Gruppe platzieren, NSC platzieren, Öffnen bzw. Globus erzeugen, Raum* (NSC platzieren
  dort für die ganze Welt, 2026-11-27).
- Hat ein Bereich zwei Arten von Handlungen, bekommt er **zwei Aktionsleisten** übereinander, nie eine mit
  mehr als fünf Knöpfen: im Bereich Begegnung oben die Würfe *Zufall, Tiere, Patron, Gerücht,
  Polizei*, darunter die Zeit *Tage vergehen, Woche beenden* (auf einer Fahrt *Weiterfahren*).
  Weiterfahren würfelt keine Begegnung; auf der Fahrt würfelt man *Zufall* und *Tiere*, so oft man
  will, ohne langes Drücken (Owner, 29. November 2026).
- Auf der **Detailseite Probe** (2026-11-27) links **2W6**, daneben die drei Schwierigkeiten **Leicht,
  Mittel, Schwer**, je mit Zielwert darunter (6+, 8+, 10+); jeder Knopf würfelt und schließt die Seite.
  Darüber steht die Probe (Charakter, Fertigkeit, DM) mit dem nötigen Wurf je Schwierigkeit, ohne Prozent
  (siehe *Texte*). Solange keine
  Fertigkeit gewählt ist, sind die Stufen ausgegraut, und die Zeile darüber sagt es.
- In der **Kampfsimulation** ist die Aktionsleiste der Zug (2026-11-26): links **Beenden** und
  **Ausweichen** im Stil der Knöpfe des Logs, rechts im Daumenbereich die Angriffe (je Waffe ein Knopf
  mit nötigem Wurf; Primär gefüllt, Sekundär umrandet, oben die Munition bzw. die übrigen
  Combat-Schläge; beim Automatic Rifle Feuerstoß und Einzeln als zwei Knöpfe). Umschalter für die
  Feuerart oder einen geschwächten Schlag gibt es nicht (2026-11-26). Lange drücken auf Ausweichen setzt aus
  (kein Angriff, aber die Parade bleibt); wer gelaufen ist oder festgehalten wird, kann nicht ausweichen,
  dann heißt der Knopf **Aussetzen**. Beenden geht nur lange gedrückt, ein Tippen sagt das. Wer am Zug
  ist und wen er angreift, zeigen die Karten (▶ und Pfeil), nicht die Aktionsleiste.
- **Deuten** sitzt nicht in der Aktionsleiste, sondern am Ergebnis im Log (am neuesten immer, ein älteres
  klappt man auf).
- Jeder Bereich mit eigenen Handlungen bringt seine eigene Aktionsleiste mit; wo er keine hat,
  bleibt die des Logs. Im Desktop-Modus steht die des Logs zusätzlich darunter (etwa unter Schiff:
  1 Tag und 2W6 auch dort), nur unter dem Kampf nicht; dort wird nicht nebenbei gewürfelt
  (Owner, 26. November 2026).
- **Während eines Ablaufs** (Route planen, NSC wählen, Ort wählen) ersetzt die Aktionsleiste ihre Knöpfe durch
  **„Abbrechen“** links und die Bestätigung rechts (**„OK“**, „Losfahren“).
- Ein Knopf, der gerade nicht geht, bleibt stehen, ist ausgegraut und sagt im Titel oder in einer
  Zeile darüber, warum.
  Gibt es einen Weg, es zu beheben, steht er als kleiner Knopf rechts in dieser Zeile: Ist die
  Gruppe von ihrem Schiff weg, heißt es „Erst zum Schiff: Kestrel steht in Edgerton.“ mit
  **Zum Schiff** daneben (QoL 2026-11-29). Hat die Gruppe ein Schiff, nennt die Zeile zuerst, was
  das Schiff hindert, nicht, warum eine Passage nicht geht. Der Titel allein reicht nicht: Auf dem
  Smartphone sieht man ihn nicht. Das gilt auch für Umschalter: Ist im Reisedialog eine Art
  ausgegraut (*Eigenes Schiff*, *Passage*, ein Beiboot), steht darunter „Eigenes Schiff: 2 Parsec
  sind zu weit …“.
- Zählt ein Knopf etwas mit, steht das klein darunter („heute 1×“, „diese Woche 1×“).

### Detailseite

- Was zu einem Bereich gehört und mehr Platz braucht (ein angetipptes Feld, der Charakter- oder
  Missions-Editor, die Probe, Treibstoff, die Werft, ein Posten der Crew), tritt als **Detailseite** an die Stelle des Bereichs –
  an die Stelle dessen, was gerade offen ist, auch wenn sie aus einem anderen Bereich kommt (der
  Editor etwa vom Stift in der Charakterleiste oder von einer Mission): im Ziehblatt bzw. in der
  Seitenspalte, ohne die App abzudunkeln; die Karte bleibt sichtbar.
- Oben Titel und **✕**, unten ihre eigene Aktionsleiste mit der Handlung („Kaufen“, „Speichern“).
  Zurück geht es mit ✕ oder Esc; ein „Abbrechen“ daneben gibt es nicht. Innerhalb einer Detailseite
  führt ein Schritt zurück mit „←“ und dem Ziel („← Werft“).
- Ein Tipp in die Navigationsleiste verlässt sie, wie ✕; Ausnahme der Missions-Editor, der seine
  Eingabe behält (siehe *Navigationsleiste*).
- Ein **Editor** (Charakter, Mission) als Detailseite zieht das Ziehblatt beim Öffnen ganz hoch und
  beim Schließen zurück auf die Stufe von vorher, ebenso, solange man für ihn einen Ort auf dem
  Globus wählt; ein Feld und die Probe ziehen es nur auf halbe Höhe, damit die Karte daneben sichtbar bleibt.
- Die **Probe** (2026-11-27, hinter „2W6“ im Log): alle lebenden Charaktere untereinander, kompakt wie die
  Karte der Charakterleiste (Name, UPP als Zeile, Fertigkeiten). Eine Fertigkeit antippen beginnt die
  Probe, bei einem anderen Charakter holt es ihn zugleich nach oben; danach werden seine Attribute
  Kästchen zum Dazuwählen, und seine Karte ist golden gerahmt. Ohne Charaktere stehen dort
  „+ Charakter anlegen“ und „+ Nach Regeln erschaffen“.

### Dialog und Kurzdialog

Für alles, was man ausfüllt oder wählt, im Vordergrund (`Sheet`). Er dunkelt die App ab (`overlay`);
die Felder sind `label.field`, eine Auswahl ist ein `select`. Es gibt **zwei Bauarten**, nach Größe:

```
Dialog                               Kurzdialog
┌──────────────────────────────┐     ┌──────────────────────────────┐
│ Charakter bearbeiten       ✕ │     │ Notiz                        │
│ Name  [______________]       │     │ [__________________________] │
│ UPP   [______________]       │     │                              │
│ …  (scrollt)                 │     │ [ Abbrechen ]   [ Notieren ] │
│                [ Speichern ] │     └──────────────────────────────┘
└──────────────────────────────┘
```

- **Dialog** (viele Felder, scrollt): oben Titel und **✕**, unten die eine Hauptaktion
  (`primary`). Das ✕ bleibt erreichbar, auch wenn unten weggescrollt ist. So gebaut:
  Erschaffung, Neuer NSC, Kampagnen, Heilung, Kaufen und Verkaufen, Reise, Systemflug,
  Inspirationskarte, Ortswahl im Sektor.
- **Reisedialoge** (Sprung, Reise im System; QoL 2026-11-29): oben die Art zu reisen als Umschalter,
  vorgewählt das **eigene Schiff**, wenn es kann (bei der Reise im System danach ein Beiboot, sonst
  Ticket bzw. Passage). Darunter die Eckdaten als **Kacheln**, zwei nebeneinander: Sprung bzw. Flug
  und Ankunft, dazu Schiff, Treibstoff, Kabinen und Lebenserhaltung bzw. Strecke und Kosten; Regeln
  und Formeln nur klein darunter. Ist die Gruppe unterwegs, ist die Hauptaktion **Weiterreisen**
  (darunter klein „noch 3 Tage“); ✕ schließt, weiter geht es dann unter dem Log.
- **Ankunftsdialog** (Sprung, Reise im System; Vorschlag 2026-12-05, vom Owner am selben Tag
  freigegeben): Kommt eine Reise an, stehen **Ankunft und die Begegnungsprüfung der Ankunft in einem
  Dialog**, nicht hintereinander in zwei. Oben der Kopf *Angekommen: Regina* mit den Eckdaten der Reise
  (Sprung, Tage, Treibstoff) und den Kabinen; **darunter zuerst die Prüfung**, wie der Dialog der
  Begegnungsprüfung (`ShipCheckBody`): Spalte, DMs und Zielwert mit **Würfeln** und langem Druck zum
  Auslassen, danach Würfel und Urteil im selben Dialog, bei einer Sichtung die Antwort („Zum Flug“
  oder „Weiter“) hier. Erst **nach der Entscheidung** steht darunter, was bei der Ankunft wirkt:
  Kälteschlaf mit Aufwachwurf und Lotterie, Liegegebühr ab dem Ankunftstag, Einnahmen am Ziel. Bei
  der Reise im System wirkt im Dialog nichts weiter; dort endet er mit der Prüfung.
  Unten **Weiter**, und danach kommt die Seite Landeplatz, wenn eine nötig ist (siehe *Seite
  Landeplatz*). Solange
  die Prüfung offen ist — auch solange zur Sichtung geantwortet werden muss —, hat der Dialog **kein ✕**
  und *Weiter* ist **vergraut** (Owner, 5. Dezember
  2026): erst der Wurf, dann ✕ und *Weiter*; ein Versehen soll den Wurf nicht kosten. Geht die App zu,
  bevor entschieden ist, gilt der Wurf als auslassen — die Reise ist angekommen, die Gruppe steht am
  Ziel, und kein Wurf steht an ihr ([`modell/schiffe.md`](modell/schiffe.md#schiffsbegegnungen-bei-abreise-und-ankunft)).
  Die Reihenfolge ist nur die **Anzeige**: Im Modell endet die Reise und wirkt die Ankunft, danach
  folgt die Prüfung; der Dialog zeigt sie umgekehrt, damit der Wurf gleich da ist (Owner, 5. Dezember
  2026). Der Grund: Bis dahin hieß der Weg *Angekommen* → Weiter → Prüfung → Weiter → Landeplatz,
  drei Blätter für einen Schritt. Die Prüfung der **Abreise** hängt weiterhin allein vor der Reise
  (2026-11-22b); sie entscheidet über den Start und steht nicht in einem Dialog.
- **Kurzdialog** (eine kurze Eingabe oder Entscheidung): kein ✕, unten **„Abbrechen“** (`ghost`) links
  und die Hauptaktion (`primary`) rechts, beide im Daumenbereich. So gebaut: Notiz und Deutung, Name
  von der Karte, Beute, Wahl der Begegnungsart, Würfelbühne beim Patron, Notiz zum Feld (2026-12-09,
  mit „Karte ziehen“ unter dem Text wie im Charakter-Editor), wen Prüfen bzw. Training an der
  Zweigstelle betrifft (Psionik, 2026-12-10b), Awareness im Kampf (Tätigkeit und Punkte; über der
  Zugleiste steht dafür eine schmale blaue Zeile „Awareness · noch n Punkte“, Assault ist ein blauer
  Angriffsknopf neben den Waffen). Der Trainingsdialog ist ein Dialog mit ✕; während
  die Würfelbühne einen Talentwurf zeigt, bleibt er darunter stehen.
- In beiden schließt **Esc** wie ✕ bzw. „Abbrechen“: Der Knopf trägt `data-escape`.
- Ein Dialog öffnet höchstens einen weiteren (die Karte über dem Editor); tiefer wird nicht gestapelt.
- Ein Dialog, den man nur entscheiden kann (Wunden verteilen), hat weder ✕ noch „Abbrechen“; Esc
  springt dort nur zum Ergebnis.

### Stift und Handschrift

Für Notizen und Deutungen per Stift (2026-12-03). Stift-Betrieb gilt als erkannt, sobald
irgendwo ein Zeigerkontakt mit `pointerType: pen` stattfand; das Gerät merkt sich das. Ohne
Stift-Erkennung bleibt alles, wie es ist: Notiz und Deutung sind der bisherige Kurzdialog mit
Tippfeldern – nur eine Notiz, die schon Handschrift oder einen Körper hat, ändert auch ohne Stift
die Detailseite, damit nichts davon verloren geht; ihre leeren Felder stehen dann auf Tippen
(2026-12-04). Zum Anschauen auf Geräten ohne Stift schaltet `?stift=1` in der Adresse den
Stift-Betrieb an (2026-12-03).

- Der **Stift-Schalter** (2026-12-04) steht rechts im Kopf von Notiz und Deutung, im Tippdialog wie
  auf der Detailseite: ein Knopf „Stift“ mit Stiftzeichen, gedrückt (hell gefüllt) im
  Stift-Betrieb. Er legt den Betrieb **dauerhaft** fest und geht der Erkennung vor: aus, auch wenn
  ein Stift da ist, an, auch ohne Stift; das Gerät merkt sich die Wahl. Er wechselt sofort und
  nimmt mit, was getippt ist (der getippte Text wird der Kurztext und umgekehrt). Steht auf der
  Detailseite schon Handschrift oder ein Körper, bleibt sie beim Ausschalten offen, bis sie
  geschlossen wird – nur ihre leeren Felder wechseln aufs Tippen; verloren geht nichts.

- Im Stift-Betrieb sind Notiz und Deutung eine **Detailseite**: oben Titel und ✕, unten die
  Aktionsleiste mit der einen Handlung („Notieren“, „Deuten“, „Speichern“) – kein „Abbrechen“.
  Die Seite füllt den Raum, damit die Schreibfläche weiß, wie viel Raum sie hat (2026-12-04).
  Bei der Deutung steht darüber die Verweiszeile „zu …“.
- **Jedes Feld steht im Stift-Betrieb von vornherein auf Handschrift** (2026-12-04), auch der
  Kurztext und die Kartenfrage. Der Knopf rechts daneben schaltet auf Tippfeld um; Getipptes von
  früher bleibt getippt, wenn man die Notiz wieder öffnet.
- Oben liegt das **Kurztextfeld** (`Note.head`, der Kopf) – die Zeile im Log; ein kleiner grauer
  Strich daneben kennzeichnet es als Handschrift. Eine kurze Notiz ist nur dieser Kopf. Das Feld
  trägt **Ober- und Grundlinie** (2026-12-03): ohne Linie fehlt die Vorgabe, und die Schrift ragt
  über das Feld hinaus. Die Zeile ist so hoch wie eine Zeile des Körpers, darum schreiben Kopf und
  Körper gleich groß. Dasselbe gilt für die handschriftliche **Kartenfrage**.
- Darunter die **Schreibfläche** (`InkPad`) für den Körper (`Note.body`): liniert, unbegrenzt
  scrollbar, bleibt sie leer, gibt es keinen Körper. Auf ihr schreibt nur die Stiftspitze
  (`touch-action: none`, Handballen und Finger schreiben nie). Ihre **Höhe folgt ihrer Breite**: die
  Fläche zeigt ihr Format (Höhe in Punkten × aktuelle Breite), damit Höhe und Breite dieselbe
  Skalierung haben – sonst schreibt man unter das Format hinaus, und diese Zeilen fehlen überall, wo
  die Spur kleiner gezeigt wird, im Log etwa (2026-12-03).
- Die Körperfläche **füllt den Raum nach unten** und **wächst mit**, was darunter geschrieben wird
  (2026-12-04): unter ihr steht kein Feld, auf dem man nicht schreiben kann, gescrollt wird in ihrer
  eigenen Bauvorgabe (siehe „Scrollen“). Das Format der Fläche wächst mit dem Raum und mit jeder Zeile,
  die über ihren Rand hinweg gesetzt wird.
- **Hovern mit dem Stift** zeigt die Spitze als Punkt auf der Fläche, der Radierer als Kreis, was er
  wegnimmt – kein Fadenkreuz (2026-12-04). Der Finger zeigt nichts.
- **Scrollen betrifft allein den Fließtext** (2026-12-04): Titel, Kurztext und Aktionsleiste bleiben
  stehen, nur das Körperfeld gehört in die scrollende Bauvorgabe. Auf der Schreibfläche scrollt der
  **Finger**: die Fläche darf dem Stift beim Schreiben weder das Scrollen wegnehmen noch ihn scrollen
  lassen, darum schiebt der Finger die Bauvorgabe von der Handbewegung aus – geschrieben wird nie mit
  dem Finger. Nahe am untern Rand rückt die Bauvorgabe beim Schreiben von selbst nach, bis die neue
  Zeile zu sehen ist.
- Der **Radierer-Knopf** klein rechts oben an der Schreibfläche: an, und die nächsten Züge radieren;
  ein Stift mit physischem Radierer-Ende radiert auch ohne ihn. Getroffen wird der **ganze Zug**, nicht
  das Strichstückchen unter dem Radierer – und was mit ihm zusammenhängt, geht mit: der Punkt über dem
  i, der Bogen eines Buchstabens, ein quer gesetzter Strich (2026-12-04). Was nichts angehort, bleibt
  stehen.
- Im **Log** zeigt die Zeile den Kopf als kleine Schreibspur; „Stift“ unterscheidet sie von
  getippten Notizen, „lang ▾“ zeigt den Körper an. Aufgeklappt stehen die ersten drei Zeilen des
  Körpers da, darunter **„ganze Notiz ▸“**, das die Detailseite mit dem ganzen Körper öffnet.
- Eine Schreibspur wird **immer ganz gezeigt** (2026-12-03): Bild ist die Umrandung dessen, was
  geschrieben ist, nicht das leere Papier der Fläche – die Schrift füllt die Breite aus, statt darin
  zu versinken, und die Zeile im Log trägt sie rund zwei Textzeilen hoch. Der **Streifen des
  Körpers** endet in der Lücke *zwischen* zwei Zeilen: ganze Zeilen oder keine, nie eine
  angeschnittene. Gezeigt wird durch Skalieren, nie durch Beschneiden.
- **Größer als geschrieben steht die Schrift nirgends** (2026-12-04): die Breite des Geschriebenen ist
  die Obergrenze im Log. Die Lücke zwischen zwei Zeilen bemißt sich an der Schreibgröße, nicht an der
  Höhe der Fläche – sonst verschmelzen die Zeilen einer hohen Fläche zu einer.
- Kurztext wie Körper sind **Schreibspur oder getippter Text**, nie beides und nie beide leer.
  Wer die Detailseite zum Ändern öffnet, schreibt an der betroffenen Stelle weiter oder radiert.

### Würfelbühne

- Würfe mit Zielwert (Probe, Angriff, Erschaffung) laufen **groß auf der Würfelbühne**: erst der Zielwert, dann
  rollen die Würfel, dann jeder DM einzeln mit Namen, zuletzt das **Urteil** (Erfolg golden,
  Fehlschlag rot).
- Ein Tippen springt zum Urteil, noch ein Tippen bzw. **„Weiter“** schließt. Das Ergebnis steht dann
  schon im Log. Esc wirkt genauso: Solange der Wurf rollt, springt es zum Ergebnis, danach schließt es
  (der Knopf trägt `data-escape` erst, wenn der Wurf steht).
- Dieselbe Würfelbühne zeigt die Tests von Begegnungen: Würfel, was herauskam, was
  danach geht („Als NSC“, „Zur Begegnung“).

### Startbühne

(Owner, 7. Dezember 2026: „eine Startanimation für den Systemflug und für immer, wenn man den Planeten
verlassen muss“, 2026-12-07j.) Verlässt die Gruppe den Planeten, deckt die **Startbühne** kurz den
ganzen Bildschirm: Sternenhimmel, unten die Kugel der Welt, die beim Steigen zurückweicht, darüber steigt
das Schiff (Gold, mit rotem Antrieb) auf und verschwindet nach oben; oben „Kestrel startet von Kessra“
und darunter in Gold, wohin es geht („Systemflug“, „Sprung nach Regina“, „Reise nach Kaskad 2“). Ohne
eigenes Schiff heißt es „Abflug von Kessra“.

- **Wann**: bei *Starten*, bei einer Begegnung beim Start, die einen Systemflug öffnet, und bei jeder
  Reise, die vom Planeten aufbricht (Sprung oder Reise im System, mit Schiff, Beiboot, Passage oder
  Ticket). Nicht, wer schon im Systemflug ist (Springen oder Weiterreisen aus dem Flug), und nicht bei
  einer Begegnung bei der Ankunft.
- **Dauer** 1,8 Sekunden, dann schließt sie von selbst; ein Tipp oder Esc überspringt sie. Mit
  „Bewegung reduzieren“ erscheint sie nicht. Was danach kommt (Systemkarte, Reisedialog), steht schon
  darunter bereit.

### Moral und Flucht im Kampf

*Regel: [modell/kampf.md](modell/kampf.md#moral) (2026-11-27e).* Die App würfelt von selbst, sobald
eine Partei bei 25 % oder mehr Verlusten liegt. Keiner davon ist ein Knopf: Es sind Würfel, Badges
und ein Satz.

- **Moralwurf** (Würfelbühne): zu Beginn jeder neuen Runde, in der eine Partei auf 25 % Verluste
  oder mehr kommt. Dieselbe Bühne wie die Überraschung: zwei Würfel (SC weiß, NSC schwarz), je
  Partei ihre DMs einzeln mit Namen, zuletzt das Urteil **je Partei** – „stehen“ golden, „flieht“
  rot. Ein Tippen springt zum Urteil, „Weiter“ schließt. Liegt keine Partei bei 25 %, würfelt die
  App nicht und sagt nichts.
- **Rückzug empfohlen** (Badge an der SC-Seite, Familie `--danger`): solange die verlorene
  Moralprobe der SC-Seite aus der laufenden Runde ist. Nicht ausblendbar – es ist Zustand, keine
  Erklärung. Die Aktionsleiste bleibt, wie sie ist: Zurückziehen ist Bewegung, kein eigener Knopf.
- **Flieht** (Badge **⇉** an der NSC-Gruppe): solange die NSC-Partei flieht. Ihre Kämpfer behalten
  kein ▶ – sie sind in jeder Runde von selbst fertig, ohne Wurf. Mit jeder neuen Runde rückt die
  NSC-Gruppe auf der Entfernungsleiste zwei Bands nach „weg“; verfolgt und beschossen werden kann
  sie, solange sie in Reichweite ist.
- **Entkommen** (Satz statt der Angriffsknöpfe): ist die fliehende Gruppe über 20 Bands weg, steht
  im Kampf „Die NSC sind entkommen“, wo sonst die Angriffe stehen; **Beenden** bleibt. Ein
  Logeintrag kommt nicht dazu – die Würfe stehen an der Begegnung, nicht im Verlauf.

### Wartenscheibe

- Rechnet die App ohne Animation eine Weile (der Lauf eines NSC), steht eine kleine Scheibe in der
  Mitte und zählt mit; sie sperrt die App darunter. Ist das Ergebnis da, bleibt sie kurz stehen.

### Charakterleiste

- Oben im Kampf und im Shop die Karte eines SC, des **Charakters oben**: Name, das UPP als eine Zeile (bei
  einem trainierten Psioniker mit der blauen siebten Stelle, siehe *Farben*) und
  die Waffen bzw. Credits; im Log gibt es sie nicht mehr, Proben würfelt man auf der Detailseite Probe
  (2026-11-27). Im Kampf nur die Waffen (ohne UPP; verwundet steht der Zustand mit STR, DEX und END da)
  (2026-11-26).
  **Wischen** wechselt den Charakter, ein Tippen auf den Namen klappt sie ein.
- Wer oben steht, gilt für alles darunter (Kauf, Waffentabelle).

### Karten, Kacheln und Listen

- **Karten** für Personen und Dinge (Charakter, NSC, Kämpfer, Posten der Crew), mit dem **Stift**
  zum Bearbeiten im Kopf.
- **Kacheln** für Werte auf einen Blick (Treibstoff, Fracht …), zwei nebeneinander.
- Listen sind **gruppiert** (nach Rolle, Welt, Zustand); Erledigtes und Totes steht **eingeklappt**
  darunter.
- **Im Log zusammengefasst** (nur Anzeige; Owner, 28. November 2026: „Der Log ist überschwemmt mit den
  Kämpfen“): Aufeinanderfolgende Einträge derselben Art stehen als **eine Zeile**, standardmäßig
  eingeklappt; ein Tipp klappt sie auf, darüber steht dann „Zusammenfassung zuklappen“. So gefaltet
  werden einfache 2W6-Würfe am selben Tag („2W6 × 3“), eine Fahrt („Fahrt · 4 Reisetage“), ein
  **Kampf** („Kampf · 7 Angriffe“, rechts die Treffer oder das Ende des Raumkampfs; das neueste
  Ergebnis bleibt groß darunter stehen) und **vergangene Zeit** („6 Tage vergangen“ statt sechsmal
  „1 Tag vergangen“, auch wenn der letzte Eintrag dazugehört). Ein Eintrag mit Deutung oder ein
  aufgeklappter steht immer für sich. Eine **Reise** von Abflug bis Ankunft und eine **Fahrt** stehen
  ganz als eine Zeile, auch mit allem, was unterwegs geschah („Reise · Kessra → Regina“, darunter
  „3 Begegnungen · 1 Kampf · 1 NSC gestorben“); aufgeklappt darüber „Reise zuklappen“, darin wieder
  die Zusammenfassungen (2026-11-29b). **Begegnungen** stehen mit Beginn und Ende kurz im Log, am Ende
  der Ausgang („SC gewonnen“, „NSC gewonnen“, „beendet“; 2026-11-29).
- **Chips** für kurze Verweise mit Etikett („Treffpunkt · Startown“); ein Tippen führt zum Ziel.
- **Anlegen am Ende der Liste**: Neues legt ein breiter Knopf unter der Liste an (`add-character`):
  „+ Neuer Charakter“, „+ Nach Regeln erschaffen“, „+ Neuer NSC“, „+ Neue Mission“. Er gehört zur
  Liste, nicht in die Aktionsleiste.

### Gepäck: Zurücklassen und Abholen

Vom Owner am 10. Dezember 2026 so gewählt („1 und die Info, was am Ort ist, im Detailbild des Feldes
+ ein Icon, dass da was liegt“). Regeln in [`modell/shop.md`](modell/shop.md#zurücklassen).

```
Gepäck (Bereich Charaktere)
┌────────────────────────────────────────┐
│ Magazin (Auto Rifle)   × 4    3,2 kg   │  ← antippen: Kurzdialog
│ Air/Raft               × 1             │  ← ziehen: auf eine Ablage
├──────────────────┬─────────────────────┤
│ ⤓ Hier lassen    │ ⤓ Ins Schiff        │  ← Ablagen, nur wenn möglich
│   Halveks Pass   │   Lookout  12/40 t  │
├──────────────────┴─────────────────────┤
│ ▸ Zurückgelassen (3)                   │  ← eingeklappt
│   Halveks Pass · hier                  │
│     Fell × 20 kg            [Abholen]  │
│   Lookout · Schiff                     │
│     Air/Raft × 1            [Abholen]  │
│   Startown, Regina                     │  ← nicht erreichbar: ohne Knopf
│     Ground Car × 1                     │
└────────────────────────────────────────┘
```

- **Antippen** eines Stücks im Gepäck öffnet einen **Kurzdialog** *Zurücklassen*: oben, was es ist,
  darunter die **Anzahl** (Plus/Minus, vorbelegt alles; bei Jagdbeute in kg), dann die Ziele als
  Umschalter: *Hier* (Name des Felds bzw. der Stadt) und *Ins Schiff* (je eigenes Schiff, bei dem
  die Gruppe ist, mit seinem Namen). Unten „Abbrechen“ und **Zurücklassen**. Ein Ziel, das nicht
  geht, steht vergraut mit dem Grund darunter („Die Gruppe steht nicht auf einem Feld.“,
  „Lookout steht nicht hier.“).
- **Ziehen** wie beim Ausrüsten (Finger kurz halten, Maus gleich): Unter der Liste stehen die
  **Ablagen** *Hier lassen* und *Ins Schiff* (je erreichbares Schiff eine), nur die, die gehen. Losgelassen
  darauf bleibt das ganze Stück dort; für einen Teil nimmt man den Kurzdialog. Was ein SC ausgerüstet
  hat, lässt sich nicht direkt zurücklassen, erst ablegen.
- Die Ablage *Ins Schiff* zeigt den **Platz im Laderaum** („12/40 t“); ist er überzogen, steht die
  Zahl rot (`--danger`), die Ablage nimmt trotzdem an (nur Warnung).
- **Zurückgelassen** steht darunter als eingeklappte Liste mit der Anzahl, gruppiert nach Ort bzw.
  Schiff; zuerst, was erreichbar ist (mit „hier“ bzw. „Schiff“), dann der Rest mit Welt und Ort.
  Erreichbares hat rechts **Abholen** (ein Tipp holt alles; langes Drücken fragt die Anzahl im
  selben Kurzdialog). Nicht Erreichbares hat keinen Knopf.
- **Am angetippten Feld** (Unterreiter *Details*) steht ein Abschnitt **Zurückgelassen** mit allem,
  was auf diesem Feld bzw. in seiner Stadt liegt, und wie im Gepäck **Abholen**, wenn die Gruppe dort
  ist. Ein eigenes Schiff, das dort steht, nennt darunter, was darin liegt.
- **Auf dem Globus** trägt ein Feld, auf dem Gegenstände zurückgelassen sind, ein **Abzeichen „K“**
  (Kiste) unten links, in der Farbe des Fahrzeugabzeichens „F“ (`weltFahrzeug`, beides Eigenes der
  Gruppe); mit Anzahl der Stücke statt „K“, wenn es mehr als eins sind (bis „9+“). Abgestellte
  Fahrzeuge behalten ihr „F“ unten rechts.
- **Im Bereich Schiff**, Unterreiter Laderaum: eine Zeile *Gepäck und Zurückgelassenes* mit den
  Tonnen über dem Freibetrag von 0,5 t, darunter klein, was im Schiff liegt. Der freie Laderaum
  rechnet sie ab; überzogen wird er rot.

### Handel: Markt und Aufträge

*Vorschlag des Owners, freigegeben am 27. November 2026.* Regeln in
[`modell/handel.md`](modell/handel.md). Zwei getrennte Oberflächen: der **spekulative Handel** am
Ort (Stadt auf dem Globus) und die **Aufträge zu einem Ziel** (Welt im Sektor).

**Kapazitätskopf** (neu): oben auf beiden Detailseiten, unter Titel und ✕, eine Reihe Kacheln mit
dem, was noch frei ist – auf dem Markt *Kasse* und *Laderaum*, bei den Aufträgen *Laderaum*,
*Kabinen*, *Niedrigbetten*. Die Kacheln rechnen sofort mit, was gerade angekreuzt oder als Menge
eingestellt ist (vorher → nachher, wird es knapp, steht die Zahl rot). Reicht etwas nicht, ist der
Knopf zum Übernehmen ausgegraut und sagt, was fehlt.

**Ankreuzliste** (neu): eine gruppierte Liste mit einem Kästchen vorne in jeder Zeile; ein Tipp auf
die Zeile setzt oder löscht das Häkchen. Angenommenes steht schon angekreuzt da; solange das Schiff
die Welt nicht verlassen hat, lässt es sich wieder abwählen. Übernommen wird erst mit dem Knopf
rechts in der Aktionsleiste.

**Markt** (Detailseite): „Markt“ in der Aktionsleiste am Feld einer Stadt mit Raumhafen A–E, wenn die
Gruppe mit ihrem Schiff dort ist (sonst ausgegraut mit Grund).

```
┌──────────────────────────────┐
│ Markt · Startown           ✕ │
│ [Kasse Cr412k] [Laderaum 41 t]│  ← Kapazitätskopf
│ Zu kaufen                    │
│ ▸ Steel · Kira    Cr500  4D×10│  Grundpreis, Menge als Ausdruck
│     Kauf DM −1 · Verkauf In −2, P +3
│ ▸ Spices · Jon   Cr6.000 1D×5 │
│   ✓ 15 t · 80 % = Cr4.800/t  │  ← nach Menge und Preis
│ Zu verkaufen                 │
│ ▸ Textiles 30 t (Kauf 90 %)  │
│     Verkauf DM +1 (R +3, A −6 …)
├──────────────────────────────┤
│ [−]  [ 15 t ]  [+]  [Kaufen] │  ← Aktionsleiste
└──────────────────────────────┘
```

- **Warenkarten** (Owner, 27. November 2026): je Ware eine Karte mit Name und Grundpreis oben, darunter
  wer sie fand und die Menge, dann die DMs je Handelscode als **Chips**: Die Codes, die an dieser
  Welt gelten, sind gold gefüllt, dahinter die Summe (beim Kauf ist ein Minus gut, beim Verkauf ein
  Plus). Oben auf dem Markt stehen die Handelscodes der Welt als gefüllte Chips. Nach dem Preiswurf
  ein Preisfeld: das Prozent groß, der Preis je Tonne bzw. Stück, die Restmenge, klein der Wurf; beim
  Verkauf der Erlös für alles und Gewinn oder Verlust gegenüber dem Einkauf.
- Beim ersten Öffnen in der Woche würfelt die App alle Warenwürfe der Gruppe (⚑ im Code noch ohne
  Würfelbühne: die Ergebnisse stehen gleich in der Liste und im Log). Jede Zeile *Zu kaufen*: Ware, wer sie gefunden hat,
  Grundpreis, Menge als Würfelausdruck und die DMs für Kauf an dieser Welt und für Verkauf (je
  Handelscode).
- **Antippen einer Ware** würfelt erst die Menge, dann den Kaufpreis, beides auf der Würfelbühne;
  wer in der Charakterleiste oben steht, hilft mit Admin oder Bribery. Danach zeigt die Zeile Menge,
  Prozent und Preis je Tonne bzw. Stück, und die Aktionsleiste wird **[−] Menge [+] · Kaufen**
  (Menge vorbelegt mit dem, was Kasse und Laderaum erlauben).
- *Zu verkaufen* zeigt die eigene Ware an Bord mit den Verkaufs-DMs dieser Welt. Antippen würfelt
  den Verkaufspreis; der **Makler** (kein, +1 … +4) wird vorher in einem Kurzdialog gewählt (mit
  Provision), der Helfer ist der Charakter oben. Dann **[−] Menge [+] · Verkaufen**.
- Gesperrt steht da, was nicht geht („Diese Woche schon gewürfelt“, „Hier gekauft – erst nächste
  Woche“).

**Aufträge** (Detailseiten Fracht, Passagiere, Post): an der Welt im Sektor, wenn sie in
Sprungweite des Schiffs liegt und die Gruppe mit dem Schiff an einer Welt mit Raumhafen ist; drei
Knöpfe **Fracht · Passagiere · Post** in der Aktionsleiste der Welt (sind es mit den vorhandenen mehr
als fünf, als zweite Aktionsleiste darüber). Auf der eigenen Welt und bei Welten im eigenen System
fehlen sie ganz, denn Aufträge gibt es nur zu anderen Systemen; so bleibt die Weltkarte auf halber
Höhe lesbar (QoL 2026-11-29).

```
┌──────────────────────────────┐
│ Fracht nach Regina         ✕ │
│ [Laderaum 41 → 21 t]         │  ← rechnet mit
│ Hauptladungen                │
│ ☑ 20 t           Cr20.000    │
│ ☐ 40 t           Cr40.000    │
│ Nebenladungen                │
│ ☐ 15 t           Cr15.000    │
│ Gelegenheitsladungen         │
│ ☐ 3 t            Cr3.000     │
├──────────────────────────────┤
│                  [Annehmen 1]│
└──────────────────────────────┘
```

- Beim ersten Öffnen für dieses Ziel in der Woche würfelt die App alle Lose (Würfelbühne mit den
  DMs der Zielwelt); danach stehen sie fest bis zum Wochenende.
- **Passagiere**: gruppiert nach High, Middle, Low, eine Zeile je Passagier mit Preis;
  Kapazitätskopf *Kabinen* und *Niedrigbetten*.
- **Post**: die private Botschaft dorthin, wenn es eine gibt (Honorar), sonst „Keine Botschaft
  diese Woche“; darunter ein Hinweis auf den **Postvertrag**, den man im Bereich Schiff schließt.
- Bezahlt wird bei Ankunft am Ziel; jede Zeile sagt den Betrag.
- **Rückmeldung** (Owner, 27. November 2026): Was nicht geht, steht als Meldung oben; der
  Kapazitätskopf bleibt beim Scrollen stehen; „Annehmen“ ist gesperrt, solange etwas nicht passt,
  und führt danach zurück zur Welt. Angenommenes verschwindet aus der Auswahl, die Häkchen beginnen
  leer. Auf dem Markt steht nach dem Preiswurf links **Abbrechen** (kein Zwang zu kaufen oder zu
  verkaufen); der Makler ist eine Wahl mit − und +.
- **Bereich Schiff** (Owner, 27. November 2026): Ein Tipp auf die Kachel *Kabinen* öffnet die
  Detailseite **Kabinen** (Gruppe, Fahrgäste je Ziel und Klasse), ein Tipp auf *Fracht* die Detailseite
  **Laderaum** (Ladungen mit Herkunft und Ziel, „Über Bord“, Postvertrag).
- **Abrechnung** (Owner, 27. November 2026): Nach der **Landung** im Zielsystem erscheint der Dialog
  „Abrechnung in …“ mit Fracht, Passagen, Botschaften, Postvertrag des Sprungs, ausgezahltem Topf der
  Low Lottery und nicht aufgewachten Low-Fahrgästen, darunter die Summe, und „Weiter“. Braucht die Welt
  keinen Landeplatz, steht derselbe Abschnitt im Ergebnis der Reise.

### Werft

*Freigegeben vom Owner am 28. November 2026* (Kennzeichen 2026-11-28): Unterreiter und Sperren nach SR 29
(eine Kredit-Kachel braucht der Owner nicht). **Gebaut am 28. November 2026:** die Detailseite
`view/ship/YardSheet.tsx` mit dem Kapazitätskopf `view/Capacity.tsx`, die Kaufsperre als
`purchaseBlocker` in `model/armament.ts`. Bauanleitung mit allen Texten:
[`konzept-werft.md`](konzept-werft.md), Entwurf: [`mock/werft.html`](mock/werft.html). Regeln zum
Kauf in [`modell/schiffe.md`](modell/schiffe.md) unter *Erwerb*.

```
┌──────────────────────────────────────────┐
│ Werft            Kessra · Raumhafen A  ✕ │
│ ┌ KASSE ──────────┐                      │  ← Kapazitätskopf
│ │ MCr 1,05        │                      │
│ └─────────────────┘                      │
│ [Mein Schiff|Schiffe|Small Craft|Verkauf]│  ← Unterreiter
│ ▌Hier gibt es keine Werft. …             │  ← Sperrhinweis, nur wenn gesperrt
│ Schaden · 2 Treffer                  ›   │
│ BEWAFFNUNG VON KESTREL · 1 HARDPOINT     │
│ ┌ Hardpoint 1  1/2  [Double Turret ▾] ┐  │  ← Hardpoint-Karte
│ │ (Beam Laser ✕)  (+ Waffe)           │  │
│ └─────────────────────────────────────┘  │
│ Einbauen bucht den Preis …           ✕   │  ← Hinweis mit ✕
└──────────────────────────────────────────┘
```

- **Kapazitätskopf** mit einer Kachel **Kasse**, in allen Reitern gleich; rot, wenn im Reiter nichts
  bezahlbar ist. Er rechnet nicht vorher → nachher wie im Handel, weil hier jeder Kauf sofort gilt.
- **Unterreiter** wie bei Crew und Computer: *Mein Schiff* (Standard mit Schiff), *Schiffe*,
  *Small Craft* (Standard ohne Schiff *Schiffe*), *Verkauf* (Owner, 28. November 2026: „Der Verkauf
  geht über die Werft, wir fügen einen Abschnitt Verkauf ein“; Regeln in
  [`modell/schiffe.md`](modell/schiffe.md) unter *Schiff verkaufen*).
- **Reiter *Verkauf*** (2026-11-28c): eine Zeile je verkäuflichem Schiff wie in den Listen der
  Werft – das eigene Schiff (mit seinen Beibooten), darunter jedes einzeln gekaufte Beiboot. Links
  Name, darunter Entwurf, Alter und Wiederverkaufswert, bei Kredit die Ablöse; rechts der Knopf mit
  dem Betrag, der in die Kasse geht („+ Cr 3.708.000“, bei mehr Ablöse als Erlös „− Cr …“). Ein
  Dienstschiff hat stattdessen *Zurückgeben*. Ein Tipp öffnet einen **Kurzdialog** mit der
  Rechnung (Erlös, Beiboote, Ablöse, in die Kasse) und der roten Hauptaktion *Verkaufen · Cr …*
  bzw. *Zurückgeben*; ein Fehltipp verkauft nichts. Die Beiboote des Entwurfs stehen in der Zeile
  ihres Schiffs („mit Beiboot 1“), nicht als eigene Zeile. Ohne Werft, im Systemflug oder ohne
  Schiff steht der Grund als Sperrhinweis oben. Am Ende ein Hinweis mit ✕ zur Rechnung (10 % und
  1 % je Jahr, Ablöse 40 % der Restschuld).
- **Kauf mit vorhandenem Schiff** (2026-11-28c): Ersetzt ein Entwurf das eigene Schiff, steht
  unter ihm „ersetzt Kestrel · + Cr …“ (der Betrag des Verkaufs); die Kasse reicht, wenn sie mit
  diesem Betrag reicht. Der Bestelldialog nennt den Verkauf als eigene Zeile.
- **Hardpoint-Karte** statt Auswahlfeldern: In der Werft gibt es kein `select` mehr. Eingebaut,
  getauscht und ausgebaut wird in **Kurzdialogen** nach dem Muster oben: erst eine Radio-Zeile wählen,
  dann rechts die Hauptaktion mit dem Preis darauf („Einbauen · Cr 500.000“); Ausbauen fragt in einem
  eigenen Kurzdialog nach (Hauptaktion rot). Ein Fehltipp kostet nie Geld.
- **Regelbanner** (2026-11-30, Owner): Geht ein Kauf nach den Regeln eigentlich nicht (keine Werft,
  im Systemflug, Raumhafen B für ein Schiff mit Jump Drive), wird trotzdem gekauft; oben im Reiter
  bzw. in der Software-Werft steht dann ein **kleines Banner** „Eigentlich nicht erlaubt: … Kaufen geht
  trotzdem.“ (13 px, Strich links in `--status-warnung`). Nichts wird gedimmt oder gesperrt. Betrifft
  der Grund nur einzelne Zeilen, steht er unter der Zeile. Gilt für Schiffe, Small Craft, Software,
  Umrüsten, Munition und die Reparatur durch die Werft (auf der Detailseite Schaden steht der Knopf
  „Werft · …“ dann immer, außerhalb einer Werft als Nebenknopf). Den Sperrhinweis gibt es nur noch für
  echte Sperren (kein Schiff, Verkauf).
- **Sperrhinweis**: Geht in einem Reiter gerade nichts, steht der Grund einmal oben in voller
  Schriftgröße (Fläche `--panel`, links ein Strich in `--accent`), nicht klein und grau und nicht in
  jeder Zeile. Alles darunter bleibt stehen, ist auf **35 %** gedimmt und gesperrt. Das ergänzt
  „Ausgegraut mit Grund“ (*Zustände und Sicherheit*) für einen ganzen Reiter.
- **Gesperrte Preise** in der Werft grau, **nicht durchgestrichen**; der Grund steht als Zeile unter
  dem Entwurf („Anzahlung MCr 5,89 · Kasse zu klein“).
- Erklärtexte (Kauf über die Bank, Ausbauen ohne Erlös) als **Hinweis mit ✕** am Ende des Reiters.
- **Munition** (2026-11-30): Hat das Schiff Racks, Sandcaster oder Vorrat, steht unter den
  Hardpoint-Karten der Abschnitt *Munition*: je Art eine Zeile „Raketen: 3 schussbereit · 2 im Vorrat ·
  Cr 5.000 je Stück“ und darunter zwei goldene Chips „+1 · Cr 5.000“ und „+3 · Cr 15.000“; ein Tipp
  kauft sofort (Munition ist billig, ein Fehltipp kostet wenig). Geht der Kauf nicht, steht der Grund
  als Zeile darunter.
- **Small Craft** (2026-11-30): Ist das eigene Schiff ein Small Craft, zeigt der Reiter *Mein Schiff*
  seine Bewaffnung als eine Hardpoint-Karte „Bewaffnung · 1/3“ mit fester Small Craft Weaponry (kein
  Chip für die Turmart). Jedes Beiboot an Bord bekommt unter dem Schiff eine eigene Karte „Bewaffnung von
  Beiboot 1 · Ship's Boat“ samt Munition. Im Kurzdialog stehen Waffen, die das Small Craft nicht tragen
  darf, ausgegraut mit dem Grund („trägt höchstens 1 Laser“, „nur eine Waffenart“).

### Zoomstufen und Systemkarte

*Freigegeben und gebaut am 7. Dezember 2026* ([Konzept](konzept-zoomstufen.md), Prototyp
[`mock/zoomstufen.html`](mock/zoomstufen.html); Regeln in [`modell/sektor.md`](modell/sektor.md#systemkarte-lage-der-welten-im-system),
[`modell/raum.md`](modell/raum.md#raumkarte-in-der-systemkarte) und
[`modell/reise.md`](modell/reise.md#reise-im-system-in-der-ebene)). Gebaut als SVG in
`SystemScreen.tsx` (jede Welt ein Knopf mit ihrem Namen), die Knöpfe in `ZoomLevels.tsx`.

**Knöpfe der Zoomstufen.** Rechts auf der Grundkarte untereinander drei runde Knöpfe (52 px, wie
`globe-round`) an der Stelle von + und −: **Sektor** (Sechseck), **System** (Stern mit Bahnen),
**Globus** (Kugel). Der Knopf der offenen Stufe ist gold umrandet (`--gold`). Auf allen drei Karten
dieselben, an derselben Stelle; sie verschwinden, wenn das Ziehblatt über halb steht. Darüber
bleiben *Zur Gruppe* und *Zum Schiff*.

| Knopf | Öffnet | Ausgegraut, mit Grund im Tooltip |
|---|---|---|
| Sektor | den Sektor, das zuletzt gewählte System rot umrandet | nie |
| System | die Systemkarte des gewählten Systems, sonst die der Gruppe | Feld ohne System („Hier gibt es kein Sternsystem“) |
| Globus | den Globus der gewählten Welt, sonst den der Gruppe | Gasriese, Gürtel, Ring („Ein Gasriese hat keine Oberfläche“) |

- **Antippen wählt, die Knöpfe wechseln** (Owner, 7. Dezember 2026): Zwei Finger und Mausrad zoomen
  nur innerhalb einer Stufe und halten an ihren Grenzen an. Im Sektor öffnet ein Tipp auf ein System
  die Weltkarte seiner Hauptwelt im Ziehblatt (wie heute), in der Systemkarte ein Tipp auf eine Welt
  ihre Weltkarte.
- **Während eines Systemflugs** ist *Globus* gesperrt („Erst landen“, 2026-12-07e). Ein Tipp auf den
  gesperrten Knopf sagt oben, warum („Erst landen: Kestrel fliegt noch um Kessra. „Landen“ steht im
  Bereich Schiff unter Flug.“). *Sektor* bleibt offen (2026-12-07f): Der Flug läuft weiter, im Sektor
  wählt man das Ziel eines Sprungs und springt mit „Hierher reisen“ aus dem Flug (im Reisedialog ist
  nur das eigene Schiff wählbar, ohne Wurf beim Start); *System* führt zum Flug zurück. Öffnet man eine
  Kampagne mit laufendem Flug, steht sie bei ihm: Systemkarte an seiner Welt, Bereich Schiff.

**Systemkarte.** Beim Öffnen passt das ganze System in einen Bildschirm, im Hochformat über dem
eingeklappten Ziehblatt. Von innen nach außen:

- der **Hauptstern** in seiner Farbe mit Typ in Mono („G2 V“); nahe Begleiter dicht daneben,
  Begleiter mit Bahn als kleiner Stern auf ihrer Bahn, ferne als Pfeil am Rand mit „1.400 AU“;
- die **bewohnbare Zone** als zarter grüner Ring (neue Variable, keine feste Farbe);
- die **Bahnen** dünn in `--welt-orbit` mit geringer Deckkraft, leere gestrichelt; die Bahnnummer
  klein in Mono, wo die Bahnen weit genug auseinander liegen;
- jede **Welt** mit dem **Weltsymbol** an ihrem heutigen Ort, Gasriesen gebändert, Gürtel als
  Punktwolke; **Monde** auf ihren Bahnen um ihre Welt, Ringe als Band;
- **Namen** rechts neben der Welt (am rechten Rand links davon), die Hauptwelt in Großbuchstaben;
  darunter UWP und Basen in Mono, sobald Platz ist. **Bewohnte
  Welten** (Bevölkerung über 0) schreiben ihren Namen in Gold (`--gold`) und zeigen ihn **immer**
  (Owner, 7. Dezember 2026); überdeckt er sich, weicht er erst auf die andere Seite aus. Sonst gilt
  die Rangfolge *gewählt, Gruppe, Hauptwelt, bewohnte Welt, Gasriese, Welt, Mond*: Die ersten vier
  stehen immer, was sonst nicht passt, erscheint beim Hineinzoomen;
- die **gewählte Welt** gold umringt, die **Gruppe** als blaues ⌖ (`--welt-gruppe`), das **Schiff**
  gelb (`--welt-schiff`), wenn es woanders steht;
- eine **Reise im System** als gerade gestrichelte Linie in Gelb vom Start zum Ziel, das Schiff mit
  der Gruppe an seinem heutigen Ort;
- oben unter dem Titel („System Kessra · 0304“) der Maßstab in einer Zeile: „80 px ≈ 210 Mio. km“
  bzw. „80 px ≈ 58.000 km“.

**Orte** (Owner, 7. Dezember 2026: „oben sollte man mit Orte alle Planeten wie damals in der
Systemsicht sehen können“). Rechts neben dem Titel steht der Knopf **Orte ▾** wie am Globus
(`globe-chip`); er klappt darunter die Liste aller Welten des Systems auf, wie der frühere Reiter
*System*: oben der Hauptstern und seine Begleiter, dann je Bahn die Bahnnummer mit Abstand und Zone
in Mono und die Welt mit Weltsymbol, Name, UWP, Art und Basen; ihre Monde eingerückt darunter;
leere Bahnen und Begleitsterne als blasse Zeile ohne Knopf. Die Gruppe steht als „· Gruppe“, das
Schiff als „· Schiff“ dabei, ein Punkt sagt „hat einen Globus“, bewohnte Welten stehen in Gold wie
auf der Karte, die gewählte Welt ist hinterlegt. Ein Tipp
auf eine Welt schließt die Liste, fährt die Karte zu ihr (so nah, dass ihre Monde getrennt liegen)
und öffnet ihre Weltkarte im Ziehblatt.

**Gesten.** Zwei Finger halten den Punkt der Karte unter ihrer Mitte fest: Spreizen zoomt, Ziehen
schiebt, beides zugleich. Hebt man einen Finger, schiebt der andere weiter. Das Mausrad zoomt um den
Mauszeiger, je Raste höchstens um einen festen Schritt.

**Maßstab** (Owner, 7. Dezember 2026: „auf die nichtlineare Darstellung verzichten und vor allem mit
Zoom arbeiten“, wie im alten Elite 3, nur in 2D; ersetzt „jede Bahnnummer gleich weit“, 2026-12-07d).
Die Karte ist überall **linear** in km. Ganz herausgezoomt steht das ganze System im Bild; hineinzoomen
geht stufenlos bis etwa 400 km je 80 px. Damit nichts verschwindet, sind Welten mindestens 4 px groß,
Gasriesen 6 px, Monde 2,5 px; liegt ein Mond auf seiner Welt, steht nur die Welt da, bis man nah genug
ist. Mondbahnen, Ringe und die Sprunggrenzen (10 und 100 Durchmesser, mit Beschriftung) erscheinen,
sobald sie groß genug sind; Bahnen um den Stern bleiben, wie groß sie auch werden. **Springen statt
zoomen**: Ein Tipp in *Orte* fährt zu einer Welt, ⌖ rechts über den Zoomstufen zur Gruppe (im
Systemflug zum Schiff, so nah wie früher die Raumkarte); die Fahrt ist kurz animiert, mit
reduzierter Bewegung springt sie.

**Systemflug in der Systemkarte** (Owner, 7. Dezember 2026: „wenn ich einen Systemflug mache, wird
einfach das Raumschiff auf der Karte platziert, und das war's“, 2026-12-07d). Es gibt keine zweite
Karte und keinen Wechsel. **Starten** (an der Weltkarte der Welt, auf der Gruppe und Schiff sind, und
im Bereich Schiff) beginnt den Systemflug: Die Karte fährt an die Welt heran, das Schiff steht auf
seiner Kreisbahn mit Spur, Bahnvorschau, Zielkreis, Marken und Raumbändern, wie unter *Systemflug*
beschrieben, und im Ziehblatt steht der Bereich Schiff mit *Flug*, *Kampf* und *Schiff*. Ein Zug im
Zielkreis setzt den Schub, außerhalb verschiebt er die Karte; zwei Finger zoomen wie immer.
Herauszoomen geht jederzeit: Der Zielkreis steht immer in **echter Größe** (2026-12-07f), so weit wie
der höchste Schub den Endpunkt verschiebt; nur der Finger trifft ihn auch knapp daneben (34 px um die
Mitte). Wird er zu klein (unter 6 px), blenden Zielkreis, Vorschau und Raumbänder aus, und das Schiff
bleibt als Abzeichen an seiner Welt; ⌖ fährt zurück. Ragt der Zielkreis nach einer Raumrunde aus dem
Bild, fährt die Karte so, dass Schiff und Zielkreis hineinpassen (hineingezoomt wird dabei nie). Taucht
ein fremdes Schiff auf, fährt sie auf Schiff, Zielkreis und fremde Schiffe, ohne die Welt
(2026-12-07g): Sonst wäre der Kreis der Runde zu 1.000 s oft zu klein, um ihn zu sehen. Fremde Schiffe, Raketen,
Sand und Schüsse stehen ebenso in der Karte; taucht ein fremdes Schiff auf, fährt die Karte so, dass
es mit im Bild ist. Solange der Flug läuft, gehört das Blatt ihm: Ein Tipp auf eine Welt (oder ihre
Zeile unter *Orte*, oder auf ihren Namen, 2026-12-07h) öffnet ihre Weltkarte über dem Flug (✕ führt
zurück zum Flug, 2026-12-07g). An den
Welten um den Flug, der Welt in der Mitte und ihren Monden, zeigt sie nur **Landen** (am Gasriesen
gesperrt); weiter entfernte Welten zeigen im Flug keine Aktionen. Liegt die Welt im Zielkreis, zählt
ein Tipp ohne Zug (weniger als 6 px) als Tipp auf die Welt, nicht als Schub; wer zieht, setzt den Schub
wie immer. Setzt ein zweiter Finger auf, zoomen beide, auch im Zielkreis: Der angefangene Schub fällt, der
alte bleibt (2026-12-07g).

**Starten und Landen** (Owner, 7. Dezember 2026, 2026-12-07e: „Wir beginnen keinen Systemflug mehr
oder beenden ihn, wir starten und landen“). Es gibt kein „Systemflug beginnen“ und kein „beenden“
mehr. **Landen** steht an der Weltkarte jeder Welt um den Flug und im Teil *Flug* des Bereichs Schiff,
dort, wo „Systemflug beenden“ stand, als Knopf mit langem Druck (`HoldButton`); im Bereich Schiff mit
der Welt, auf der er landet („Landen auf Kessra“: die am schnellsten erreichbare, 2026-12-07g). Ein Tipp
landet, wenn das Schiff nah genug ist (binnen 10 Raumrunden Schub der laufenden Länge, siehe Modell); sonst sagt der Tipp, wie viele
Raumrunden es bräuchte und dass lange drücken trotzdem landet. **Lange drücken landet immer**, auch
im Raumkampf. Danach ist die Gruppe auf der Welt wie beim Aufsetzen: der Globus der Welt, und wo sie
einen Landeplatz braucht, fragt die Seite *Landeplatz* danach.

**Schnelle Raumrunde.** Ohne fremdes Schiff dauert eine Raumrunde 10.000 Sekunden statt 1.000; der
Kopf des Flugs sagt es („Systemflug · Raumrunde 4 · schnell“, darunter „Runde 10.000 s“), und der Zielkreis ist entsprechend
100-mal so groß, die Karte fährt beim Start so weit heraus, dass er hineinpasst. Taucht ein fremdes
Schiff auf, ist die Runde wieder 1.000 Sekunden lang und der Kopf sagt nichts mehr dazu.

**Weltkarte im Ziehblatt.** Ohne Unterreiter. Zur gewählten Welt Art und Lage („Mond von Kaskad ·
8 Radien“ bzw. „Bahn 2 · 105 Mio. km vom Stern“), UWP, Einrichtungen und Temperatur wie bisher, und
an einer anderen Welt des Systems „Hierher reisen“ mit Weg und Dauer **von heute**; an der Welt, auf
der Gruppe und Schiff sind, **Starten** (der Systemflug, 2026-12-07d); während des Flugs an
dessen Welt **Landen** (2026-12-07e). Unterwegs zeigt sie das Ziel
mit „noch 3 Tage“ und *Weiterreisen* in der Aktionsleiste.

### Systemflug: Flug, Kampf, Schiff

(Owner, 30. November 2026) Läuft ein Systemflug, zeigt der Bereich Schiff oben einen **Unterreiter** mit
**Flug**, **Kampf** (nur im Raumkampf) und **Schiff**; unten bleibt die Aktionsleiste des Systemflugs
(Launch bzw. Andocken, **Schub steuern**, **Schnell**, Bewegen bzw. End Turn) in allen drei Teilen.

- **Schub steuern** (Owner, 7. Dezember 2026, 2026-12-07h) ist ein Schalter (`aria-pressed`, darunter
  „an“ bzw. „aus“) an der Stelle der früheren Platzhalter *Anlanden* und *Entern*; die kommen später
  ans jeweilige Ziel. **An** (so beginnt jeder Flug) setzt ein Finger im Zielkreis den Schub wie
  unter *Systemflug* beschrieben. **Aus** gehört der Zielkreis der Karte: Er ist blasser, ein Tipp wählt
  Welten, ein Zug verschiebt, zwei Finger zoomen; der gesetzte Schub bleibt. So wählt man bequem
  Welten aus und schaltet zum Steuern wieder ein.
- **Schnell** (Owner, 7. Dezember 2026, 2026-12-07i) ist ebenso ein Schalter, darunter die Länge der
  Raumrunde („10.000 s“ bzw. „1.000 s“): an die schnelle Raumrunde ohne Begegnung, aus die normale. Die
  Wahl wird gespeichert (`SystemFlight.slow`). In einer Begegnung ist er gesperrt, darunter steht
  „Begegnung“, und der Titel sagt, warum (die Runde ist dann immer 1.000 s).

- **Flug**: Kopf mit Raumrunde und Dauer, die Warnungen (Aufschlag, Landung, Schöpfen), das Schiff mit
  seinen Kennzahlen, „Kein Schub“, Beiboote aussetzen und andocken, Highport, die Weiterreise und
  **Landen** (lange drücken landet immer, 2026-12-07e). Die Erklärung zur Zieleingabe steht als **Hinweis mit ✕** am Ende.
- **Kampf**: Schiffskarten, Waffen, Schadenskontrolle und der Computer.
  Taucht ein fremdes Schiff auf, springt der Unterreiter auf *Kampf*; endet der Raumkampf, zurück auf
  *Flug*. Der Teil muss auf **halber Höhe** zum Feuern reichen: **kein Kopf** (Owner, 30. November
  2026) – Raumrunde und Phase stehen im Reiter („Kampf · R1 Schub“ bzw. „· R1 Feuer“), Ort und Dauer im
  Teil *Flug*; **eingeklappt** zeigt das Blatt Reiter und Schiffskarten.
  Die Schiffskarten sind schlank – Name, eine
  Zeile Kennzahlen (eigenes Schiff: Tempo und G; Ziel: Absicht, Laser, Raumbänder, „verdeckt“ nur wenn),
  Treffer nur, wenn es welche gibt, und erst auf der Stufe **voll** des Ziehblatts (im Desktop-Modus
  immer). Mein Schiff blau, das Ziel rot umrandet; der Entwurf steht im Tooltip.
  - **Ziel** wählt man nur an der Zielkarte: ▲/▼ blättert durch alle Ziele, erst die fremden Schiffe,
    dann die fremden Raketen, dazwischen „2/4“. Sonst gibt es keine Knöpfe zur Zielwahl.
  - **Waffen** (Owner, 30. November 2026): eine Reihe **verbundener Knopfgruppen** wie ein
    Segmentschalter, eine Gruppe je Hardpoint, vorn in einem Kästchen die **Ziffer des Schiffs**, das
    feuert (wie „M1“ auf der Karte); keine Einteilung nach Schiffen und kein Wort „Hardpoint“ im Blatt.
    In der Gruppe die Waffen: der Laser mit dem nötigen Wurf („Beam Laser 8+“, ✓ wenn gefeuert),
    **Rakete** und **Sand** mit der Zahl schussbereit. Tippen feuert bzw. startet sofort; ist ein Rack
    oder Sandcaster leer, zeigt er ⟳ und Tippen lädt nach; **lange drücken** lädt immer nach (es gibt
    keinen eigenen Knopf dafür). Ist eine Gruppe ganz gesperrt, wird ihr Rahmen gestrichelt.
  - Darunter je Grund **eine Zeile**, was ein ganzes Schiff aufhält (etwa „Ohne Launch und Target in der
    CPU startet nichts“, „Beiboot 1 hat keinen Computer“); was nur eine Gruppe betrifft (gefeuert, leer,
    ausgefallen) und die DMs stehen im Tooltip des Knopfs. Dann der Vorrat und eine Zeile mit dem, was
    fliegt („⚠ 3 Raketen im Anflug auf Kestrel · 1 eigene Rakete unterwegs · Sand hält noch 2 Runden“).
- **Schiff**: der Bereich Schiff wie sonst (Deckplan, Crew, Computer, Beiboote mit seinen Ansichten), damit
  man im Flug und im Kampf nichts verlassen muss.
- **Schiffsbegegnungen** (würfeln auf der Starship Encounter Table, „Von Hand …“) stehen nicht mehr im
  Systemflug, sondern im **Bereich Begegnung**, Teil *Begegnung*, als Abschnitt *Raumbegegnung*, solange
  ein Systemflug läuft.

### Raumkampf: Raketen und Sand

(2026-11-30, umgebaut am selben Tag) Racks und Sandcaster stehen im Kampfblatt nicht mehr in einem
eigenen Abschnitt, sondern als **Rakete** und **Sand** in der Knopfgruppe ihres Hardpoints unter
*Waffen* (siehe *Systemflug*). Raketen gehen auf das Ziel der Zielkarte. Auf der Karte ist eine
Rakete eine kleine Raute mit Namen, eine Sandwolke ein
zarter gestrichelter Kreis in echter Größe; eigene in Gold, fremde in Rot. Ein Raketentreffer rollt
auf der Würfelbühne wie ein Laserschuss (ECM, Sand oder der 1W der Treffer) und blitzt im Ziel auf,
ohne Strahl.

Ganz unten im Kampfblatt steht der **Computer** (2026-11-30), derselbe Baustein wie im Unterreiter
Computer des Bereichs Schiff (Ablagen CPU, Speicher, Archiv; Umstecken durch Ziehen oder Antippen; auf ein Programm einer anderen
Ablage gezogen, tauschen beide, der Geist zeigt „⇄ Name“, 2026-11-30),
ohne die Zeile zur Werft. Umstecken ist immer frei, auch aus dem Archiv. Ein angetipptes Programm
öffnet seine Detailseite an der Stelle des Blatts.

### Highport

*Gebaut am 28. November 2026* (Kennzeichen 2026-11-28b; Regeln in
[`modell/oberflaeche.md`](modell/oberflaeche.md#highport)). Keine neuen Bausteine, nur bestehende:

- **Liste *Orte*** neben dem Globus: Orbitalstädte sind antippbar wie Städte (vorher nur Text); der
  Highport steht als „Highport“ in der Zeile. Ein Tipp öffnet sie als **Feld** mit Feldkopf „Highport ·
  im Orbit“ und der Aktionsleiste des Felds: *Hierhin reisen* (Route mit dem Shuttle oder einem
  eigenen Grav-Fahrzeug), *Gruppe setzen*, *Einkaufen*, *Markt*. *NSC platzieren* ist dort gesperrt
  (nur auf der Oberfläche). Steht die Gruppe dort, zeigt die Zeile „G“ statt „○“.
- **Auf dem Globus** steht der Highport als Abzeichen **„H“** über dem Feld am Äquator, über dem er
  geostationär steht (auf der Länge des Downports; ohne Stadt am Boden auf einer festen Länge). Ein
  Tipp darauf öffnet ihn wie die Liste *Orte*; steht die Gruppe dort, daneben „G“.
- **Seite Landeplatz** (2026-12-06, kein Dialog mehr): Kommt die Gruppe auf eine Welt mit Globus an
  und hat sie weder Feld noch Stadt, wählt sie ihren Landeplatz **auf der Kugel**. Der Globus bleibt
  offen, das Blatt der Weltkarte steht darüber, und **unten im Ziehblatt** steht die Liste der
  Landeplätze mit dem Hinweis darunter (halbes Ziehblatt, kein ✕, nichts zu verwerfen: ein Landeplatz
  muss gewählt werden; [`modell/reise.md`](modell/reise.md#reise)).
  - **Die Auswahl auf der Kugel**: Ein Tipp auf ein **Hafen-Abzeichen** (A–H wie der Highport,
    [`docs/mock/landeplatz-globus.html`](mock/landeplatz-globus.html)) wählt die Stadt; ein Tipp auf
    ein freies Feld wählt es (nur mit eigenem Schiff, [`#landung`](modell/reise.md#reise)); ein
    Feld in einer Stadt mit Hafen wählt die Stadt. Ohne eigenes Schiff bleibt ein Tipp auf ein freies
    Feld ohne Wirkung, eine schon gewählte Stadt bleibt stehen. Gewählt steht auf der Kugel ein
    **fetter Ring** um das Abzeichen des Hafens bzw. des Highports, beim freien Feld um das Feld, und
    in der Liste die **pinnte erste Zeile** (fetter Rand, fetter Name, `landing-picked`) — die Stadt
    kommt in der Liste nicht doppelt vor. Ein zweiter Tipp auf dasselbe Feld oder dieselbe Stadt
    hebt die Wahl auf.
  - **Ein Klick in der Liste landet sofort**, ohne Bestätigung; es gibt keinen Weg zurück.
  - **Jeder Hafen trägt auf der Kugel seinen Namen dabei** (Owner, 6. Dezember 2026): Beim Auswählen
    rät man nicht, welcher Buchstabe welcher Hafen ist. Der Name steht am Abzeichen, nicht am Ort
    selbst, damit er den Städtenamen nicht verdeckt.
  - **Die Reihenfolge der Liste** bleibt wie am 29.11.: Oben die Raumhäfen A–E am Boden, dann der
    Highport („Andocken · Raumhafen C“); die Landeplätze F–H stehen eingeklappt darunter
    („Weitere Landeplätze (20) ▾“). Gibt es keinen Raumhafen, stehen die ersten fünf Landeplätze da,
    der Rest eingeklappt (QoL 2026-11-29).
  - Hat die Welt **keinen** Globus (Asteroidengürtel), gibt es nichts zu wählen: Die Gruppe ist
    einfach auf der Welt, eine Seite oder einen Dialog Landeplatz gibt es dort nicht.
- **Systemflug**: Der Highport kreist auf der Systemkarte als kleiner Körper auf seiner Bahn. Im Blatt
  steht der Chip **„Am … andocken“** (wie „… andocken“ bei den Beibooten), gesperrt mit Grund
  darunter („Zu weit weg: 5,6 G bis …“); läuft der Andockflug, „Andockflug zum … ✓“, ein Tipp hebt ihn auf.

### Versionsnummer

Unten im Menü (☰) steht klein in Mono „Version 0.2.0 · Commit · Datum des Builds“, unter „Über die
App“ unter dem Namen der App noch einmal. So liest man beim Melden eines Fehlers ab, welcher Stand
läuft. Regel für die Nummer: [`ARCHITECTURE.md`](../ARCHITECTURE.md), *Versionsnummer*.

### Meldung und Hinweis

- Ging etwas nach einem Tippen nicht, erscheint oben eine **Meldung** (`notice-toast`) mit dem Grund;
  ✕ nimmt sie weg.
- Dauerhafte Erklärungen in einem Bereich stehen als kurzer Hinweis darüber, mit ✕ zum Ausblenden;
  das merkt sich das Gerät.

---

## Gesten und Eingabe

| Geste | Bedeutung |
|---|---|
| **Tippen** | Das Übliche: wählen, auslösen, öffnen |
| **Lange drücken** | Die zweite Absicht (`HoldButton`, 0,9 s): Der Knopf füllt sich von links, erst wenn er voll ist, löst es aus. Beispiele: 2W6 im Log gleich würfeln statt die Probe zu öffnen (das Tippen öffnet sie hier, statt den langen Druck zu erklären); trotzdem würfeln, obwohl der Test schon gemacht ist; die Erschaffung durchlaufen lassen; nach dem Vorkommen „Welt erschaffen“ bis zum Namen durchwürfeln (der Name ist dann schon vorgeschlagen, 2026-11-30); ohne Begegnung weiter; NSC hier platzieren; eine ganze Garbe löschen; aussetzen statt ausweichen; die Begegnung beenden; Rakete oder Sand im Raumkampf nachladen; Landen, auch wenn das Schiff zu weit weg ist (2026-12-07e). Ein kurzes Tippen sagt, dass es einen langen Druck gibt |
| **Wischen** | In der Charakterleiste zum nächsten Charakter; das Ziehblatt eine Stufe weiter |
| **Ziehen** | Das Ziehblatt; Gegenstände im Gepäck, Personen auf Posten und Programme im Computer (mit dem Finger kurz halten – 250 ms, es vibriert –, dann ziehen; gleich wischen scrollt; solange gezogen wird, scrollt nichts und das Ziehblatt bleibt stehen; mit der Maus gleich ziehen) |
| **Zwei Finger / Mausrad** | Zoomen auf der Karte |
| **Stiftspitze / Radierer-Ende** | Auf der Schreibfläche: schreiben / radieren (2026-12-03) |

**Tastatur** (Desktop): K Karte, W 2W6 würfeln, N Notiz, T ein Tag,
Ziffern für die Bereiche, Esc schließt den obersten Dialog bzw. die Würfelbühne (der Knopf mit `data-escape`). Ein Kürzel steht
im Titel des Knopfs („Notiz (N)“). Solange man in ein Feld tippt, gehören die Tasten dem
Feld.

---

## Zustände und Sicherheit

- **Ausgegraut mit Grund**, nie ausgeblendet ohne Grund: Der Spieler soll sehen, dass es den Knopf
  gibt, und erfahren, was fehlt.
- **Löschen fragt nach** (Behalten / Löschen?). Was im Log vorkommt, wird nicht gelöscht, sondern
  ausgeblendet.
- **Buchungen bleiben stehen**; einen Fehler bucht man zurück.
- **Was sich wer merkt:** die Kampagne merkt sich, was zum Spiel gehört (Charakter oben, Waffe in der
  Hand); das Gerät merkt sich die Bedienung (Stufe des Ziehblatts, eingeklappte Charakterleiste, ausgeblendete
  Hinweise).

---

## Farben, Schrift und Zeichen

- **Schwarzes Thema, freundlich zu OLED** (Owner, 10. Dezember 2026): Der Grund ist echtes Schwarz
  (`--bg`, `--deep`, `--void` und die `theme-color` von Seite und Manifest `#000000`), damit die Pixel
  eines OLED-Bildschirms ausgehen. Flächen darüber heben sich nur knapp ab (`--card` `#050505`,
  `--panel` `#0a0a0a`, `--raised` `#121212`, `--highlight` `#1a1a1a`); die Ebenen tragen vor allem
  Linien (`--rule`, `--sheen-*`). **Schatten tragen auf Schwarz nicht**: Was über dem schwarzen Grund
  schwimmt und sich abheben muss, bekommt einen hellen Saum an der Kante, so wie das Ziehblatt oben
  (`inset 0 1px 0 var(--sheen-12)`). Helle Schrift (`--text`), gedämpft `--muted`, `--dim`.
- **Gold** (`--gold`) für die eigene Seite und das Gewählte: SC, Auswahl, Erfolg, die Waffe in der
  Hand, wer am Zug ist.
- **Rot** (`--accent`) für die andere Seite und Gefahr: NSC im Kampf, Ziel, Fehlschlag,
  Zufallsereignis, Missionen auf der Karte.
- **Blau** (`--psi`) für Psionik (Owner, 10. Dezember 2026; Änderung 2026-12-10b, gebaut in Stufe 1):
  die **Psi-Punkte, die heute noch übrig sind, als siebte Stelle
  des UPP**, überall, wo das UPP steht (SC-Karte als Kästchen *PSI*, Charakterleiste, Probe, NSC-Karte).
  Nur ein trainierter Charakter hat sie. Dazu das kleine Zeichen **Ψ** auf dem Feld der Zweigstelle des
  Psionic Institute auf dem Globus. Sonst trägt Blau nichts; das Fadenkreuz *Zur Gruppe* auf dem
  Globus ist Weltfarbe (`--welt-globus`), nicht Psionik.
- **Hauptaktion** (`primary`) hell gefüllt, Nebenaktion (`ghost`) ohne Füllung.
- **Zwei Größen von Knöpfen:** Knöpfe zum Handeln sind groß (Aktionsleiste 54–56 px, `primary` und `ghost`
  48–52 px). Kompakte Bedienelemente in Listen und Karten sind kleiner: Chips, Unterreiter und Zellen
  der Waffentabelle 40 px, `ghost compact` 30–36 px. Kleiner als 30 px wird nichts, was man antippt.
- **Farben nur über die Variablen** in `:root` von `styles.css`, keine festen Werte in den Regeln und
  keine im Markup. Einzige Ausnahme: die schwarzen Haltepunkte der Log-Maske (`mask-image`) sind
  Maskensteuerung und keine Farbe.
- **Der Canvas malt nach der Farbtafel** (`src/view/farbtafel.ts`). Im Canvas greift `var()` nicht,
  darum führt `FARBTAFEL` dieselben Namen noch einmal – `--welt-globus` wird `FARBTAFEL.weltGlobus`,
  derselbe Wert. Ein Test rechnet jede Tafel gegen `:root`; sobald beides auseinanderläuft, fällt er
  durch. Zeichen, die nur der Canvas kennt (Sprunggrenze, Schusstrahl, das kleine Haus einer
  Kleinstadt), tragen keinen Namen im Stylesheet und sagen das im Kommentar. **Deckkraftstufen
  bekommen nie einen eigenen Namen**: `mitDeckkraft(FARBTAFEL.weltGlobus, .35)` rechnet sie aus der
  Grundfarbe, so wie im Stylesheet `rgba(79, 209, 255, .35)` dieselbe Farbe ist. **Ausnahme: Tafeln,
  die das Model selbst wählt** – die 16 Atmosphären mit ihren Wolkenfarben, die 19 Gelände- und die
  5 Klima-Töne in `src/view/sector/world-icon.ts` – bleiben Tabellen im Rendering; der Owner will sie
  am 26. November 2026 nicht einzeln benannt haben. Die Farbe des Atmosphären-Glühens führt trotzdem
  nur eine Tabelle (`ATMOSPHERE_GLOW` in `globe-render.ts`), Weltsymbol und Globus teilen sie sich.
- **Inline-SVG malt mit `var()` im Attribut** (`fill="var(--accent)"`): das tragen alle gängigen
  Browser, und die Töne bleiben in `:root`. Im Markup steht nur, *welche* Farbe ein Teil hat; Form
  und Breite bleiben Attribute.
- **`style={{ … }}` trägt nie Gestaltung.** Farbe, Größe, Schrift und Abstand stehen in Klassen,
  auch die nackten Eigenschaften `left`, `top`, `width`, `transform` und `grid-template-columns`.
  Zahlen aus dem Model – Position des Zuggeists, Füllstand einer Anzeige, Fortschritt, Anzahl der
  Felder – kommen als eigene Variable herein (`--ghost-x`, `--share`, `--progress`, `--seg-cols`,
  `--face`, `--deal`, `--hold-ms`); die Eigenschaft, die sie benutzt, steht in der Klasse.
- **Wirkungen haben eigene Familien** in `:root`, die Zahl ist die Deckkraft in Prozent:
  `--shadow-*` Erhöhung, `--scrim-*` dunkle Fläche, `--sheen-*` heller Saum und Reflex,
  `--on-fill*` Schrift auf gefülltem Grund, `--gold-edge-*` und `--gold-glow-*` für Gold,
  `--accent-glow-*`, `--accent-fill-*` und `--accent-edge-*` für Rot, `--danger` für Gefahren.
  Ein neuer Wert bekommt eine neue Variable, nie eine feste Zahl in der Regel.
- **Stoff und Status haben eigene Familien**: `--kern-*` das warme Dunkle der Würfel und Wurfplätze,
  `--material-*` deren Kunststoff, Augen, der Kartenrücken und das Landefährt, `--papier-*` Kartenblatt
  und Staub, `--welt-*` Gruppenstand, Schiffe und Markierungen auf Globus, Karte und Reiseroute,
  `--status-*` Absicht, Gefahr und Schaden auf dem Kampfbildschirm, `--strahl-*` Triebwerk, Schuss
  und Aufschlag, `--emblem-feld` das Feld im Emblem der App.
- **Schrift**: IBM Plex Sans, Werte und Codes (UPP, UWP) in IBM Plex Mono; zählende Zahlen mit
  festen Ziffernbreiten, damit nichts springt.
- **Zeichen**: ✕ schließen, ☰ Menü, Stift bearbeiten, ⌖ Ziel bzw. Aufenthaltsort, ▶ am Zug, ★ Anführer,
  ↯ weicht aus, ⇉ flieht.

---

## Animation und Rückmeldung

- Animationen sind kurz (**unter zwei Sekunden**) und lassen sich immer mit einem Tippen überspringen.
- Mit „Bewegung reduzieren“ im System erscheint gleich das Ergebnis.
- Würfe und Karten **vibrieren**, wo das Gerät es kann.

---

## Texte

- Deutsch, kurz, mit den Begriffen aus der Tabelle „Begriffe“ im Domänenmodell; Regelbegriffe aus
  dem Buch dürfen englisch bleiben (Range Bands, Low Passage).
- Knöpfe sagen, was passiert, als Verb oder Ziel: „Angreifen“, „Würfeln“, „Zur Begegnung“,
  „Hierhin reisen“.
- Gründe stehen als ein Satz da („Die Gruppe ist hier“, „Zu weit weg: 9,2 G bis Kestrel“).
- **Würfe nennen Zielwert und DM, nie Prozent** (Owner, 10. Dezember 2026). Wo die App einen Wurf
  anbietet oder vorbereitet (Knopf, Zeile über der Probe, Waffentabelle, Dialog, Würfelbühne), stehen
  Zielwert und DM („9+ · DM +2“), wo es hilft auch der nötige Wurf, also Zielwert minus DM („braucht
  7+“); geht es immer gut oder nie, steht es als Wort („sicher“, „unmöglich“). Eine Chance in
  Prozent zeigt die App nirgends, auch nicht im Vorlesetext für Screenreader. Beim Orakel (W100) ist
  der Zielwert die Grenze für Ja („Ja bis 50“). Prozente, die keine Chance sind, bleiben (Kaufpreis
  90 %, 50 % Verluste, Wasseranteil).

---

## Prüfliste für einen neuen Bereich

- [ ] Hängt an einem bestehenden Bereich (Unterreiter, Detailseite oder Dialog), kein neuer Bereich.
- [ ] Handlungen in der Aktionsleiste unten (höchstens fünf Knöpfe, sonst zwei Aktionsleisten), Wahl oben; im
      Ablauf „Abbrechen“ und Bestätigung; Anlegen am Ende der Liste.
- [ ] Dialog (groß, ✕ oben) oder Kurzdialog (klein, „Abbrechen“ unten).
- [ ] Geht auf halber Höhe des Ziehblatts und im Desktop-Modus in der Spalte.
- [ ] Jeder gesperrte Knopf sagt, warum; jeder Fehler steht als Meldung da.
- [ ] Jede Wahl hat genau ein Bedienelement.
- [ ] Würfe auf der Würfelbühne, überspringbar; Ergebnis im Log.
- [ ] Würfe nennen Zielwert und DM, nie eine Chance in Prozent.
- [ ] Gold für die eigene Seite, Rot für die andere, Farben nur über Variablen; auf schwarzem Grund ein Saum statt nur Schatten; Begriffe aus dem
      Domänenmodell.
- [ ] Esc schließt, Tastatur stört nicht beim Tippen.
