# Regeln für Psionik

Dieses Dokument ersetzt beim Entwickeln das Nachschlagen in den PDFs. Es fasst **alle Regeln und
Tabellen zur Psionik** aus der *Traveller Starter Edition* zusammen, jede mit Quelle und Seite, und
sagt je Regel, wie weit die App sie schon umsetzt. Es ist ein Nachschlagewerk, kein Modell: Was die
App davon baut, kommt wie immer zuerst ins Domänenmodell ([`domain-model.md`](domain-model.md)). Wie
die App Psionik bauen soll, steht im [Konzept Psionik](konzept-psionik.md).

## Quellen und Schreibweise

| Kürzel | Buch | Seitenangaben |
|---|---|---|
| **SR** | *Traveller Starter Edition*, Teil 1: *Rules Booklet* (GDW 1983), Kapitel *Psionics* (S. 57–61), dazu S. 48–49 (Tiere) und S. 53 (Psi-Schild) | gedruckte Seitenzahl; im PDF ist es die Seite + 2 |
| **SE** | *Traveller Starter Edition*, Teil 2: *Charts and Tables* (GDW 1983), *Psionics* (S. 24), *TAS Form 2* (Innenseite vorn), Ausrüstung (S. 23) | gedruckte Seitenzahl; im PDF ist es die Seite + 2 |

- SE 24 hat die Tabellen, SR 57–61 den Regeltext dazu. Wo sich beide widersprechen, ist es
  vermerkt (**Widerspruch**).
- Regeltexte sind auf Deutsch zusammengefasst, Tabellen vollständig übernommen. Namen aus den
  Tabellen (Talente, Fähigkeiten, Drogen, Reichweiten) bleiben englisch, wie in der App.
- „2D“ heißt 2W6; „8+“ heißt „8 oder mehr auf 2W6“; „DM“ ist ein Würfelmodifikator.
- **PSR** (*Psionic Strength Rating*) ist die Psi-Stärke eines Charakters, **Punkte** sind seine
  Psi-Punkte (*psionic strength points*).

**Stand in der App** je Regel:

| Zeichen | Bedeutung |
|---|---|
| ✔ | umgesetzt |
| ◐ | teilweise umgesetzt |
| ○ | nicht umgesetzt |
| – | bewusst weggelassen (Owner) |

## Übersicht

| Regel | Quelle | Stand |
|---|---|---|
| [Psionik und Gesellschaft](#psionik-und-gesellschaft) | SR 57, 61; SE 24 | – (Strafen bei Entdeckung) |
| [Das Psionik-Institut](#das-psionik-institut) | SR 57; SE 24 | ○ |
| [Die Prüfung und die Psi-Stärke](#die-prüfung-und-die-psi-stärke) | SR 57; SE 24 | ○ |
| [Altern und Verfall](#altern-und-verfall) | SR 57; SE 24 | ○ |
| [Training und Talente](#training-und-talente) | SR 57–58; SE 24 | ○ |
| [Reichweiten](#reichweiten) | SR 58; SE 24 | ○ |
| [Telepathy](#telepathy) | SR 58–59; SE 24 | ○ |
| [Clairvoyance](#clairvoyance) | SR 59; SE 24 | ○ |
| [Telekinesis](#telekinesis) | SR 59; SE 24 | ○ |
| [Awareness](#awareness) | SR 59; SE 24 | ○ |
| [Teleportation](#teleportation) | SR 59–60; SE 24 | ○ |
| [Special](#special) | SR 60 | ○ |
| [Erfahrung](#erfahrung) | SR 60; SE 24 | ○ |
| [Erholung](#erholung) | SR 60 | ○ |
| [Psi-Drogen](#psi-drogen) | SR 60–61 | ○ |
| [Psi-Schild (Ausrüstung)](#psi-schild-ausrüstung) | SR 53, 59; SE 23 | ◐ (im Shop zu kaufen, ohne Wirkung) |
| [Psionik bei NSC](#psionik-bei-nsc) | SR 61 | ○ |
| [Psionik bei Tieren](#psionik-bei-tieren) | SR 48–49 | ◐ (Ereignis *Psionic Assaulters* im Log, ohne Angriff) |
| [Charakterbogen](#charakterbogen) | SE, *TAS Form 2* | ○ |

## Psionik und Gesellschaft

*SR 57, „Psionics“, und SR 61, „Psionics in Human Society“; SE 24, „Penalties for Psionics“.*

Psionische Kräfte stecken in vielen, aber die Öffentlichkeit fürchtet sie; die meisten wissen nie
von ihrer Begabung. Wer Psionik hat, gibt es nicht zu, solange er sich nicht sicher fühlt – und
das heißt meist, er verrät sich selbst durch ein Talent. Die Gesellschaft duldet keine offene
Psionik: Man darf sich beim Institut testen lassen, aber nicht öffentlich damit werben oder die
Kräfte öffentlich gebrauchen.

**Strafen bei Entdeckung** (SE 24, SR 61). Wird ein Charakter mit psionischer Kraft *und Training*
von der Öffentlichkeit oder den Behörden entdeckt, 2D:

| Wurf | Folge |
|---|---|
| 12+ | Lobotomie (*lobotomy*) |
| 10–11 | Lynchmord (*lynching*) |
| 8–9 | Teeren und Federn (*tarring and feathering*) |
| 6–7 | Haft (*imprisonment*) |
| 4–5 | Ausweisung (*deportation*) |
| 2–3 | nichts (nicht genannt) |

*An die Spielleitung* (SR 61): Hätten alle Psionik, könnten SC ständig gelesen werden, Wände und
Schlösser wären nutzlos. Psionik bleibt deshalb unter Kontrolle und in wenigen Händen.

**Stand in der App:** – Die Strafen bei Entdeckung würfelt die App nicht (Owner, 10. Dezember 2026:
„Entdeckt lassen wir einfach weg“); wer will, würfelt sie mit *2W6* und liest sie hier nach.

## Das Psionik-Institut

*SR 57, „The Psionic Institute“; SE 24.*

Wissen und Training gibt es nur bei den Zweigstellen des **Psionic Institute**, das sich wegen der
Vorurteile bedeckt hält.

- **Gibt es eine Zweigstelle?** Nur auf Welten mit Bevölkerung 9 oder mehr: 11+, DM +1 je Stufe
  der Bevölkerung über 9 (also Bevölkerung A: DM +1).
- **Finden** (der Charakter sucht die Zweigstelle oder Hinweise auf ihren Ort): 9+, DM +1 je Stufe
  Streetwise und +1 je Stufe Admin. Eine Suche dauert **eine Woche**. Misslingt sie, ist der
  Charakter überzeugt, dass es auf dieser Welt keine Zweigstelle gibt, und gibt die Suche dort auf.
  (SE 24: „Character gives up search after one week if not successful.“)
- **Weitersagen** (nur SR): Hat er die Zweigstelle gefunden, darf er den Gefährten davon erzählen.
  Mit 7+ wird vermieden, dass sie weit weg liegt und eine lange Reise braucht.
- Die Zweigstellen bieten **Prüfung** und **Training** an, beides gegen Gebühr.

**Stand in der App:** ✔ (Stufe 1, 11. Dezember 2026). **PI suchen** an der Weltkarte des Aufenthaltsorts (Bevölkerung 9+); der Knopf steht an jeder Weltkarte und ist, wo es nicht geht, ausgegraut mit dem Grund in einer Zeile darüber (Owner, 11. Dezember 2026); wer sucht, wählt die App (bester DM aus Streetwise und Admin, der hier noch nicht gescheitert ist); eine Woche vergeht. Ob es eine Zweigstelle gibt, würfelt sie verdeckt beim ersten Suchen (11+, DM +1 je Bevölkerung über 9). Gefunden liegt sie auf einem Feld der Welt (in einer Stadt, sonst an Land), mit blauem Ψ auf dem Globus; das „7+, sonst weit weg“ würfelt die App nicht, die Entfernung zeigt das Feld. Prüfung und Training gehen an diesem Feld (`model/psionics.ts`).

## Die Prüfung und die Psi-Stärke

*SR 57, „Psionic Strength“; SE 24, „The Examination“, „Psionic Strength Ratings“.*

- **Prüfung**: dauert **zwei Wochen** und kostet **Cr 5000**. Für wirklich Mittellose gibt es eine
  freie Prüfung: Die Spielleitung entscheidet, ob er geeignet ist, dann 10+.
- **PSR** = 2D + DM. Jeder Charakter darf die Prüfung **nur einmal** im Leben machen.
- **DM für das Alter** – **Widerspruch**:
  - SR 57: −1 für jeden Block von 4 Jahren über 18; die Blöcke entsprechen den Altersstufen. Wer die
    Prüfung mit 23 macht, ist in seinem zweiten Block und hat DM −2. (18–21 Jahre: −1, 22–25: −2,
    26–29: −3 …)
  - SE 24: DM −1 je Term (4 Jahre) Dienst nach dem Alter 18. Ein Charakter aus der Erschaffung mit
    3 Terms (30 Jahre) hätte −3, nach SR −4.
- **Spanne**: Die PSR liegt von Natur aus zwischen 0 und 11; 12 oder mehr erreicht niemand mehr,
  der älter als 18 ist. Mit Psi-Drogen geht sie vorübergehend höher, **höchstens 15**.
- **Was die PSR bedeutet** (SR 57, SE 24):
  - *Höchste Stufe einer Tätigkeit* (*Maximum Activity Level*): Jede Tätigkeit eines Talents hat
    eine Stufe. Der Charakter kann sie nur, wenn seine PSR **ohne Drogen** mindestens so hoch ist.
  - *Verfügbare Punkte* (*Available Strength Points*): Jede Tätigkeit kostet Punkte für die
    Tätigkeit selbst und für die Reichweite. Die PSR ist die Zahl der Punkte, über die der
    Charakter verfügt. Ausgegebene Punkte kommen mit Ruhe zurück (siehe [Erholung](#erholung));
    Psi-Drogen erhöhen die verfügbaren Punkte.

**Stand in der App:** ✔ (Stufe 1). Die Prüfung am Feld der Zweigstelle: Cr 5000 oder frei (10+, nur mit weniger in der Kasse), PSR = 2W6 − Terms (aus dem Lebenslauf, sonst aus dem Alter ⌊(Alter − 18) ÷ 4⌋); zwei Wochen vergehen. Gerechnet wird mit der Psi-Stärke (PSR, höchstens STR + DEX + END + INT); die Punkte von heute stehen blau als siebte Stelle im UPP. Erholung siehe dort.

## Altern und Verfall

*SR 57, „Aging and Deterioration“; SE 24, „Aging“, „Deterioration“.*

- **Altern**: Ein **untrainierter** Charakter verliert an jedem Alterungspunkt (alle 4 Jahre) 1 PSR.
  Ein trainierter verliert durch normales Altern nichts.
- **Verfall**: Sinkt durch Altern, dauerhafte Verletzung oder anderes die Summe aus STR, DEX, END und
  INT (die ersten vier Attribute) unter die PSR, sinkt die PSR auf diese Summe.
- Missbrauch von Psi-Drogen kann die PSR ebenfalls senken (siehe [Psi-Drogen](#psi-drogen)).

**Stand in der App:** ○. Die App kennt das Altern nur in der Erschaffung; im Spiel altert niemand.

## Training und Talente

*SR 57–58, „Training“, „The Six Possible Talents“, „Effects of Training“; SE 24, „Psionic Talents“.*

- **Training**: dauert **4 Monate** und kostet **Cr 100.000**. Sehr Begabte (PSR 9 oder mehr), die es
  sich sonst nicht leisten können, dürfen ein **Stipendium** beantragen: Das Institut nimmt 95 % des
  Vermögens des Charakters und erlässt den Rest. (An die Spielleitung: Das Institut liest Gedanken
  und schätzt Betrug nicht.)
- Psionisches Training gibt es nirgends sonst, auch nicht in den Laufbahnen.
- **Die sechs Talente**: Kaum jemand kann in allen Bereichen etwas. Im Training lernt der Charakter,
  wofür er begabt ist und wofür nicht. Für jedes der sechs Talente 2D, in beliebiger Reihenfolge
  (der Spieler wählt); beim ersten Wurf DM −1, beim zweiten −2 und so weiter bis −6 beim sechsten.
  Wer Teleportation unbedingt will, würfelt sie zuerst.

| Talent | Wurf |
|---|---|
| Telepathy | 5+ |
| Clairvoyance | 6+ |
| Telekinesis | 6+ |
| Awareness | 7+ |
| Teleportation | 9+ |
| Special | 9+ |

- **Wirkung des Training**: Es macht mit den Talenten bekannt und gibt eine erste Beherrschung:
  Nach dem Training kann der Charakter jede Tätigkeit der **Stufe 1** (Teleportation: Stufe 5). Mehr
  kommt mit Übung und Erfahrung (siehe [Erfahrung](#erfahrung)).
- Das Training lehrt auch, die Kräfte zu verbergen, und warnt vor der Gefahr, dass Leute davon
  erfahren. Danach hilft das Institut nicht weiter; alles Weitere hängt an Erfahrung und Glück.
- Eine hohe PSR kann mit wenigen oder keinen Talenten zusammenfallen. Ebenso kann ein Talent da sein,
  aber die PSR reicht nicht: Teleportation braucht PSR 5; wer sie mit PSR 4 hat, kann nicht
  teleportieren. Psi-Drogen erhöhen die Punkte, nicht die PSR.

**Stand in der App:** ✔ (Stufe 1). Training am Feld der Zweigstelle: Cr 100.000 oder das Stipendium (PSR 9+, 95 % der Kasse), dann vergehen vier Monate, und die sechs Würfe kommen Schritt für Schritt (der Spieler wählt jeweils das nächste Talent, DM −1 … −6); jeder Wurf ist gleich gespeichert, ein offenes Training geht an der SC-Karte weiter. Gewonnene Talente beginnen auf Stufe 1, Teleportation auf 5.

## Reichweiten

*SR 58, „Range“; SE 24, „Psionic Ranges“, „Range Descriptions“.*

Psionik ist durch die Entfernung begrenzt: Je weiter, desto mehr Punkte. Close bis Very Long sind
**dieselben Reichweiten wie im Kampf**. Über Planeten hinaus wirkt Psionik nicht. Die Entfernung ist
die gerade Linie; die Tätigkeit wirkt sofort, Materie dazwischen hält sie meist nicht auf
(elektromechanische Psi-Schilde schon, Planeten oder Wände nicht).

| Reichweite | Entfernung | Telepathy | Clairvoyance | Telekinesis | Teleportation |
|---|---|---|---|---|---|
| Close | in Berührung | 0 | 0 | 0 | 1 |
| Short | bis 5 m (Degen, Stangenwaffe) | 1 | 1 | 1 | 2 |
| Medium | 6–50 m (Pistole) | 2 | 1 | 2 | 3 |
| Long | 51–250 m (Gewehr) | 3 | 2 | 4 | 3 |
| Very Long | 251–500 m | 4 | 2 | 9 | 3 |
| Distant | 500–5000 m, außer Sicht | 4 | 3 | – | 4 |
| Very Distant | 5–50 km | 4 | 3 | – | 4 |
| Regional | 50–500 km | 5 | 4 | – | 5 |
| Continental | 500–5000 km | 5 | 4 | – | 5 |
| Planetary | 5000–50.000 km | 6 | 4 | – | 5 |

Die Zahl sind die Punkte, die zur Tätigkeit dazukommen („+Range“). Awareness wirkt nur auf den
eigenen Körper und hat keine Reichweite. Telekinesis geht nicht weiter als Very Long.

**Stand in der App:** ✔ (Stufe 1). In der Probe stehen die Reichweiten erst nach der Tätigkeit, mit den Gesamtkosten; Telekinesis bis Very Long, Teleportation auf einer Welt bis Very Distant.

## Die Tätigkeiten

*SE 24, „Psionic Skill Summaries“.* Stufe, Name, Dauer und Kosten je Tätigkeit; „+Range“ heißt: dazu die
Punkte der Reichweite. Die Erklärungen stehen in den Abschnitten der Talente darunter.

| Stufe | Tätigkeit | Dauer | Kosten |
|---|---|---|---|
| **Telepathy** | | | |
| 1 | Shield | ständig | 0 |
| 1 | Life detection | 60 Sekunden | 1 + Range |
| 2 | Telempathy | 60 Sekunden | 1 + Range |
| 4 | Read surface thoughts | 60 Sekunden | 2 + Range |
| 5 | Send thoughts | 120 Sekunden | 2 + Range |
| 9 | Probe | 600 Sekunden | 8 + Range |
| 10 | Assault | 2 Sekunden | 10 + Range |
| **Clairvoyance** | | | |
| 2 | Sense | 15 Sekunden | 1 + Range |
| 3 | Direction | ständig | 0 + Range |
| 5 | Clairvoyance | 15 Sekunden | 2 + Range |
| 5 | Clairaudience | 15 Sekunden | 2 + Range |
| 9 | Combined | 15 Sekunden | 2 + Range |
| **Telekinesis** | | | |
| 1 | Move 1 gram | 60 Sekunden | 1 + Range |
| 2 | Move 10 grams | 60 Sekunden | 2 + Range |
| 3 | Move 100 grams | 60 Sekunden | 3 + Range |
| 5 | Move 1 kilogram | 60 Sekunden | 5 + Range |
| 8 | Move 10 kilograms | 60 Sekunden | 8 + Range |
| 10 | Move 100 kilograms | 60 Sekunden | 10 + Range |
| **Awareness** | | | |
| 2 | Suspended animation | 7 Tage | 3 |
| 4 | Psionically enhanced strength | 60 Minuten | 1 je Punkt |
| 5 | Psionically enhanced endurance | 60 Minuten | 1 je Punkt |
| 9 | Regeneration | 60 Sekunden | 1 je Punkt |
| **Teleportation** | | | |
| 5 | Personal, unclothed | – | 0 + Range |
| 7 | Personal, clothed | – | 0 + Range |
| 9 | Personal, with equipment | – | 0 + Range |

**Auffällig** bei Clairvoyance: Die niedrigste Tätigkeit (*Sense*) hat Stufe 2, in SR 59 wie in
SE 24; nach dem Training steht das Talent aber auf Stufe 1 (siehe [Erfahrung](#erfahrung)). Ein
Hellseher kann also nach dem Training noch nichts und braucht erst einen gelungenen
Erfahrungswurf. Ebenso Awareness (niedrigste Tätigkeit Stufe 2, Erfahrung 10+).

**Stand in der App:** ✔ (Stufen 1 und 2, 11. Dezember 2026). Die Tätigkeiten stehen in der Probe als
Chips (was Stufe oder Psi-Stärke nicht erlauben, ausgegraut mit Grund); ein Einsatz hält die Kosten
im Log fest und zählt die Punkte des Tages herunter. Telekinesis mit Wurfkraft kostet doppelt;
Teleportation auf Distant würfelt das Stolpern (8+). Shield und Direction brauchen keinen Einsatz.
- **Assault** ist im Kampf ein Knopf neben den Waffen, mit den Kosten zum Ziel (10 + Reichweite);
  gegen Ungeschirmte gelingt er ohne Wurf und steht vorne, gegen Abgeschirmte (Telepathy oder
  Psi-Schild) 7+ mit DM Psi-Stärke des Angreifers − des Ziels. Gelungen: 2W6 + 6 Wunden (die 6 als
  dritter Block), ⚑ verteilt von der App wie bei einem NSC, und das Ziel ist bewusstlos, bis es
  aufwacht. Tiere greift Assault nicht an.
- **Enhanced Strength/Endurance** erhöhen STR bzw. END ⚑ in einer Begegnung bis zu ihrem Ende, sonst
  für den Tag; das gilt für Kampf, Proben, Rettungswürfe und Traglast. Im Kampf ein Kurzdialog
  über der Zugleiste, ohne Zug.
- **Regeneration** steht im Heilen-Dialog als vierte Art, nur für den Charakter selbst: je Punkt ein
  Wundpunkt, ⚑ zuerst das niedrigste Attribut (Gleichstand END, STR, DEX).
- **Life Detection** in einer laufenden Begegnung hält fest, wie viele NSC in Reichweite sind, ohne
  die Abgeschirmten.

## Telepathy

*SR 58–59.* Die Fähigkeit, andere Geister unmittelbar zu berühren: einfach Gefühle, weiter
entwickelt Informationen. Die Stufen hängen von PSR und Erfahrung ab.

- **Life Detection** (Stufe 1, 1 Punkt + Range, bis 60 Sekunden): spürt, dass andere Geister da
  sind, wie viele, welcher Art (Tier, Mensch …) und ungefähr wo. Bakterien und unintelligente Tiere
  kann man ausblenden; am besten findet sie intelligente Geister. **Abgeschirmte Geister** (siehe
  *Shield*) sind nicht zu finden. Wen der Telepath kennt, den erkennt er.
- **Telempathy** (Stufe 2, 1 Punkt + Range, bis 60 Sekunden): Gefühle und einfache Empfindungen
  übertragen. Gut im Umgang mit Tieren und Lasttieren, auch als psychologische Waffe gegen Menschen:
  Liebe, Hass, Angst senden kann andere beeinflussen (nicht unbedingt wie gewollt). Auch die Gefühle
  anderer lesen.
- **Read Surface Thoughts** (Stufe 4, 2 Punkte + Range, bis 60 Sekunden): die gerade aktiven
  Gedanken lesen; der Gelesene (wenn nicht selbst Telepath) merkt es nicht. Telepathen lassen sich
  wegen ihres natürlichen Schilds nicht lesen.
- **Send Thoughts** (Stufe 5, 2 Punkte + Range, bis 120 Sekunden): Gedanken an andere senden; der
  Empfänger braucht keine Telepathie. Telepathen sind offen dafür, können ihren Schild aber gegen
  lästige oder bedrohliche Botschaften schließen.
- **Probe** (Stufe 9, 8 Punkte + Range, bis 10 Minuten): tief in den Geist eines anderen eindringen
  und seine innersten Gedanken lesen; mit Fragen zwingt man ihn, bestimmte Auskünfte zu geben, und
  erkennt bewusste Lügen. Nicht gegen einen abgeschirmten Geist.
- **Assault** (Stufe 10, 10 Punkte + Range, unter 2 Sekunden): Gewalt durch Telepathie.
  - Gegen einen **ungeschirmten** Geist: Das Opfer ist sofort bewusstlos und bekommt **2D+6
    Wunden**; der Tod ist möglich.
  - Gegen einen **abgeschirmten** Geist beginnt sofort ein Duell: DM = PSR des Angreifers − PSR des
    Verteidigers, der Angriff gelingt mit **7+**. Beispiel: PSR 13 gegen 5 gibt DM +8.
  - SR sagt nicht, was beim gelungenen Angriff auf einen Abgeschirmten geschieht, und nicht, welche
    PSR ein Träger des künstlichen Schilds ohne eigene Psionik hat.
- **Shield** (Stufe 1, ständig, 0 Punkte): Jeder Telepath lernt einen geistigen Schild gegen
  unerwünschte Telepathie. Er wirkt immer und kostet nichts. Zum künstlichen Schild siehe
  [Psi-Schild](#psi-schild-ausrüstung).

## Clairvoyance

*SR 59.* Wahrnehmen an einem entfernten Ort.

- **Sense** (Stufe 2, 1 Punkt + Range): spürt die gröbsten Merkmale eines Orts, ohne Einzelheiten
  („ein Raum mit 4 Hunden“, „eine offene Ebene mit einem Baum, ohne Tiere oder Menschen“). Der
  Hellseher nennt die Reichweite und spürt das Auffälligste dort.
- **Clairvoyance** (Stufe 5, 2 Punkte + Range): den entfernten Ort wirklich sehen, für sich oder um
  etwas Gespürtes genauer anzusehen.
- **Clairaudience** (Stufe 5, 2 Punkte + Range): wie Clairvoyance, aber hören statt sehen.
- **Combined Clairvoyance and Clairaudience** (Stufe 9, 2 Punkte + Range): beides zugleich.
- **Direction** (Stufe 3, keine Grundkosten, nur Range): einen Ort außer Sicht nach der Richtung
  bestimmen, wenn man ihn kennt (Erfahrung oder Beschreibung); macht die anderen Tätigkeiten
  zielgenauer.
- Hellsehen erlaubt Lauschen und Spähen ohne Entdeckung. Life Detection sagt, ob in einem
  geschlossenen Raum Lebewesen sind; Sense, ob er leer ist. Andere spüren Hellsehen nicht, auch
  Psioniker nicht.

## Telekinesis

*SR 59.* Dinge bewegen, ohne sie zu berühren. Die Stufe sagt, wie viel Gewicht (Tabelle oben) und
wie viele Punkte. Es ist, als hielte man den Gegenstand in der Hand, ohne Gefahr und Schmerz; etwas
Wahrnehmung zum geschickten Hantieren gehört dazu.

- Die Kosten gelten für normales Heben und Hantieren. Mit der Wucht eines Wurfs zu werfen kostet
  **doppelt**. Jede Tätigkeit dauert bis zu 60 Sekunden.
- Das eigene Körpergewicht liegt meist unter 100 kg: Wer Stufe 10 hat, kann **schweben**. Andere
  Schwerkraft ändert die Masse nicht.
- Nicht weiter als Very Long, und dort nur für sehr viele Punkte.

## Awareness

*SR 59.* Beherrschung des eigenen Körpers. Wirkt nie auf andere.

- **Suspended Animation** (Stufe 2, 3 Punkte): Scheintod wie im Kälteschlaf, aber ohne dessen
  Gefahr. Hält **7 Tage** ohne Nahrung und Wasser und mit wenig Luft; so reist man wie im Low Berth
  ohne dessen Risiken. Beenden kann ihn ein äußerer Reiz (ein Freund, ein Wecker).
- **Psionically Enhanced Strength** (Stufe 4, 1 Punkt je STR-Punkt): Psi-Punkte werden zeitweise zu
  STR. Höchstens so viele wie die Stufe in Awareness, STR nie über 15. Sofort voll, **60 Minuten**
  gehalten, dann −1 je Minute bis zum normalen Wert.
- **Psionically Enhanced Endurance** (Stufe 5, 1 Punkt je END-Punkt): ebenso für END.
- **Regeneration** (Stufe 9, 1 Punkt je Wundpunkt): Wunden heilen in weniger als einer Minute, ein
  Punkt je Wundpunkt. Reicht eine Sitzung nicht, geht es weiter, wenn die Punkte wieder da sind.
  Lässt auch verlorene Gliedmaßen und Organe nachwachsen und alte Wunden von vor dem Training heilen,
  aber nicht das Altern aufhalten.

## Teleportation

*SR 59–60.* Sofortige Bewegung des eigenen Körpers von einem Ort zum anderen, ohne Rücksicht auf
Materie dazwischen.

- Kosten: nur die Reichweite, gleich welche Stufe.
- **Personal, unclothed** (Stufe 5): nackt, ohne alles.
- **Personal, clothed** (Stufe 7): mit Kleidung, ohne Last und Waffen; eine Waffe bis 1000 g, die zur
  Kleidung gehört (im Holster, in der Scheide), darf mit.
- **Personal, with equipment** (Stufe 9): mit Kleidung und einer Last aus Waffen und anderem bis zu
  STR in kg.
- Andere Personen oder fremde Dinge lassen sich nicht mitnehmen; ein kleines Tier als Teil der Last
  unter Stufe 9 schon.
- **Kenntnis des Ziels**: Man braucht ein Bild des Ziels im Kopf – selbst dort gewesen (auch nur aus
  der Ferne gesehen), von einem Telepathen eingepflanzt, der dort war, oder durch Clairvoyance
  (Stufe 5, nicht Sense) gesehen.
- **Energie und Impuls**: Auf Planeten nur Sprünge **unter Regional**. Sprünge auf Distant oder
  weiter: 20–120 Sekunden Orientierungslosigkeit. Auf Distant: mit **8+** stolpert oder stürzt der
  Charakter bei der Ankunft. Er soll vorher sagen, welche Wirkungen er erwartet und wie er sie
  vermeidet.
- Impulserhaltung: Auf einem drehenden Planeten haben zwei Orte verschiedene Geschwindigkeiten (vom
  Äquator zum Gegenpunkt über 3300 km/h Unterschied).
- Höhe: 1 km nach unten erwärmt den Körper um 2,5 °C (Fieber, Hirnschaden, Tod), 1 km nach oben kühlt
  ebenso. Sicher: je Sprung höchstens 400 m Höhenunterschied, in einer Stunde zusammen höchstens
  600 m. Geräte (Energieausgleicher, Hitzeanzüge) helfen; man kann sie erfinden, in Auftrag geben
  oder suchen.

## Special

*SR 60.* Manche Psioniker fallen aus jeder Einteilung: Ein Spezialtalent kann etwas, das hier nicht
beschrieben ist, oder ist eine zufällige Mischung anderer Fähigkeiten. Die Spielleitung legt es nach
Überlegung fest. Es soll psychisch an einen **Fokus** gebunden sein, ein Artefakt oder Amulett, das
der Charakter bei sich trägt. Ob die Erfahrung dafür gilt, entscheidet die Spielleitung.

## Erfahrung

*SR 60, „Experience“; SE 24.*

- Nach dem Training kann der Charakter noch nicht seine volle Stärke nutzen: in allen Talenten nur
  Stufe 1, in Teleportation Stufe 5.
- Mit der Zeit (im Spiel genügt, dass sie vergeht) steigt die Stufe bis zur PSR: **jeden Monat** für
  jedes Talent 2D; gelingt der Wurf, steigt die Stufe um 1.

| Talent | Wurf je Monat |
|---|---|
| Telepathy, Clairvoyance, Telekinesis | 8+ |
| Awareness | 10+ |
| Teleportation | 12 |

- Beispiel (SR 60): PSR 11, Telepathie nach dem Training auf Stufe 1 (Life Detection und Shield).
  Nach neun gelungenen 8+ (in mindestens 9 Monaten, ein Wurf je Monat) ist er auf Stufe 10, mit allen
  Tätigkeiten bis Assault.

**Stand in der App:** ✔ (Stufe 1). Die App würfelt die Erfahrung von selbst an jedem Monatsende für
jeden trainierten SC, das erste Mal frühestens vier Wochen nach dem Training; ein Talent auf der
Psi-Stärke wird nicht mehr gewürfelt, Special nie. Die Würfe kommen nacheinander auf die Würfelbühne.

## Erholung

*SR 60, „Recovery“.*

- Ausgegebene Punkte fehlen, bis sie mit Ruhe zurückkommen: **drei Stunden** nach der letzten
  psionischen Tätigkeit beginnt die Erholung, dann **1 Punkt je Stunde**, bis die PSR erreicht ist.
- Körperliche Tätigkeit hindert die Erholung nicht. Psionische Tätigkeit ist alles Psionische,
  auch das Einnehmen von Psi-Drogen.

**Stand in der App:** – (Owner, 10. Dezember 2026): Jeder neue Tag beginnt mit vollen Punkten; die
Stunden der Erholung rechnet die App nicht.

## Psi-Drogen

*SR 60–61, „Psi-Drugs“.* Chemische Mittel erhöhen die Punkte zeitweise.

| Droge | Form | Wirkung | Händler hat sie | Dosen | Grundpreis |
|---|---|---|---|---|---|
| **Booster** | Pille, eine Dosis | +3 Punkte bei voller Stärke, +2 bei verminderter. Weitere Dosen binnen einer Stunde wirken nicht; nie über die normale PSR + 3. Nach einer Stunde vergeht das Zusätzliche | immer | 1D | Cr 1000 |
| **Double** | Pille, eine Dosis | wie Booster, aber +6 bei voller Stärke, +4 bei verminderter | 10+ | 1D − 2 | Cr 4000 |
| **Special** | nur flüssig, Injektion | Punkte steigen um 1 je Stunde bis 15; bleiben (ungenutzt) 4 Stunden, dann −1 je Stunde bis 0; dann normale Erholung. Bei jedem Gebrauch mit **11+** dauerhaft PSR −1 | 12+ | 1D − 4 | Cr 10.000 |

- **Bezug**: Weil die Öffentlichkeit Psionik ablehnt, sind Psi-Drogen teuer und schwer zu bekommen,
  nicht im normalen Handel. Händler kann es auf jeder Welt geben: **8+** nach **zwei Tagen** Suche,
  DM +1 je Stufe Streetwise. Preise können höher sein, meist nicht niedriger.
- **Überdosis**: Wer drei Dosen in drei Tagen nimmt, hat mit **9+** binnen sechs Stunden nach der
  letzten eine Überdosis: schwer krank, bewusstlos, **3D Treffer**. Nach der Genesung sinkt die PSR
  dauerhaft um 1, außer mit einem Rettungswurf **10+**.

**Stand in der App:** ○.

## Psi-Schild (Ausrüstung)

*SR 53, „Artificial Psionic Shield Helmet“; SR 59 unter *Shield*; SE 23.*

**Artificial Psionic Shield Helmet** (TL 8), Cr 4000, 1 kg: wirkt als Schild gegen psionische Kräfte,
gegen unerwünschte telepathische Einflüsse und gegen psionische Angriffe. Ein unhandliches
helmartiges Gerät, das nur getragen wirkt und kaum körperlich schützt.

**Stand in der App:** ✔ (Stufe 2). Im Shop als *Artificial Psi Shield* (Ausrüstung, TL 8, 1 kg,
Cr 4000); ein SC trägt ihn als vierten Platz der Ausrüstung (*Psi-Schild*, erscheint, sobald die
Gruppe einen hat), ein NSC, wenn er ihn besitzt. Wer ihn trägt, ist abgeschirmt: Assault braucht
den Wurf, Life Detection zählt ihn nicht.

## Psionik bei NSC

*SR 61.* Manche Angeheuerte oder Bürger haben psionisches Training oder Begabung: **12** auf 2D,
dass einer überhaupt welche hat; dann die Begabung bestimmen (wie bei einem SC). Mit gleicher Chance
ist der NSC ein Informant oder könnte einer werden.

**Stand in der App:** ○.

## Psionik bei Tieren

*SR 48, „Sirens“; SR 49, „Psionic Assaulters“.*

- **Siren**: Sehr selten ist der Köder einer Siren psionisch.
- **Psionic Assaulters** (Ereignis): Telepathische Fleischfresser greifen die Gruppe an. **Alle**
  werden psionisch angegriffen, wie unter *Assault* beschrieben. Die Tiere bleiben dabei bis 50 m
  entfernt verborgen und kommen erst heraus, wenn der größte Teil der Gruppe außer Gefecht ist.
  Eine PSR der Tiere nennt SR nicht.

**Stand in der App:** ◐. Das Ereignis steht in den Tierereignissen im Log (`encounters.json`),
ohne Angriff (siehe [`regeln-kampf.md`](regeln-kampf.md), *Ereignisse*). Den psionischen Köder
der Siren gibt es nicht.

## Charakterbogen

*SE, Innenseite vorn, „TAS Form 2“ (Personal History).*

Der Bogen hat einen eigenen Block **Psionics** mit dem Hinweis, dass Angaben zur psionischen Begabung
vertraulich sind und nur mit Zustimmung des Charakters herausgegeben werden dürfen:

| Block | Feld |
|---|---|
| 21 | Date of Test (Datum der Prüfung, im Imperialen Kalender) |
| 22 | PSR |
| 23a | Trained? (ja/nein) |
| 23b | Date Completed (Ende des Trainings) |
| 24 | Talents and Current Levels (Talente mit ihrer Stufe) |

**Stand in der App:** ○.
