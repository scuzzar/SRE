# Konzept: Psionik

> **Stand: Entwurf, wartet auf das Feedback des Owners** (10. Dezember 2026). Die acht Fragen des
> ersten Entwurfs hat der Owner am 10. Dezember 2026 beantwortet (siehe *Entscheidungen*); gebaut
> werden sollen **alle drei Stufen**, danach gibt er Feedback zu allem. Das Modell dazu steht als
> offene Änderung **2026-12-10b** im [Domänenmodell](domain-model.md), Ausschnitt
> [`changes/2026-12-10b-psionik.png`](changes/2026-12-10b-psionik.png), Regeln in
> [`modell/psionik.md`](modell/psionik.md). Ein Klick-Modell liegt unter
> [`mock/psionik.html`](mock/psionik.html) (im Browser öffnen).
>
> Die Regeln stehen vollständig in [`regeln-psionik.md`](regeln-psionik.md) (SR 57–61, SE 24). Wie in
> den anderen Konzepten trägt jede Stelle, an der wir von den Regeln abweichen oder etwas ergänzen,
> das Zeichen **⚑**. Die elf wichtigsten Vorschläge stehen am Ende unter *Entschieden*; der Owner hat
> sie am 10. Dezember 2026 einzeln bestätigt (Entscheidung 21).

## Worum es geht

Ein SC soll seine psionische Begabung entdecken und nutzen können, wie es die Starter Edition
vorsieht: auf einer Welt mit Bevölkerung 9+ eine Zweigstelle des **Psionic Institute** suchen, sich
**prüfen** lassen (PSR), **trainieren** (sechs Talentwürfe), mit der Zeit **Erfahrung** sammeln und
dann **Tätigkeiten** wie Life Detection, Clairvoyance oder Telekinesis gegen **Psi-Punkte**
einsetzen. Im Kampf greift ein starker Telepath mit **Assault** an, ein Psi-Schild schützt, Awareness
macht stärker und heilt, Psi-Drogen helfen nach. Auch NSC und Tiere können Psionik haben.

Die Regeln lassen vieles der Spielleitung. In einer Solo-App übernimmt das wie überall das Orakel:
Was eine Clairvoyance zeigt oder was ein Telepath liest, deutet man am Ergebnis im Log. Die App
rechnet, was die Regeln rechnen (wer was darf, was es kostet, was übrig ist, was es anrichtet), und
würfelt, was sie würfeln.

## Entscheidungen

Owner, 10. Dezember 2026, auf die acht Fragen des ersten Entwurfs:

1. **DM für das Alter** nach SE 24: −1 je Term nach 18 (nicht SR 57 mit 4-Jahres-Blöcken).
2. **Zeit**: Ein Monat sind 28 Tage. Suche, Prüfung und Training lassen die Zeit für die ganze
   Gruppe vergehen.
3. **Geld**: alles über die Gruppenkasse; das Stipendium nimmt 95 % der Gruppenkasse; die freie
   Prüfung gibt es nur bei einer Kasse unter Cr 5000.
4. **Suche nach dem Institut**: Gelingt sie, sagt sie die Wahrheit – gefunden, oder: hier gibt es
   keine. Misslingt sie, heißt es nur: Wir konnten sie nicht finden.
5. **Erholung**: Jeder neue Tag lädt die Punkte voll auf. Keine Stunden, kein Rasten.
6. **Altern der PSR**: weglassen.
7. **Ort**: Die Detailseite Psionik (aus der SC-Karte) ist für Training und Überblick (seit
   Entscheidung 17 das Training am Feld der Zweigstelle, seit 18 keine Detailseite mehr). Benutzt wird
   Psionik dort, wo es sinnvoll ist: Tätigkeiten in der **Probe** neben den Fertigkeiten,
   **Assault** im **Kampf** neben den Waffen, und so weiter.
8. **Umfang**: alle drei Stufen, dann Feedback zu allem.

Danach, ebenfalls am 10. Dezember 2026, zum ersten Entwurf des Modells:

9. Die Suche heißt **`PsiBranchSearch`** („Branch“ im Namen).
10. **Kein Händlerwurf**: Die App würfelt weder die Suche nach einem Drogenhändler noch sein Angebot.
    Es gibt die NSC-Rolle **Drogenhändler**, und die Drogen bekommen im Shop eine eigene **Kategorie**;
    den Rest macht der Owner von Hand.
11. **Training Schritt für Schritt**: Nach jedem Wurf wählt der Spieler das nächste Talent; keine
    Reihenfolge vorab.
12. **Entdeckung als Begegnungsart** (`DiscoveryRoll` statt `PsiDiscovery`); überholt durch
    Entscheidung 18.
13. **Psi-Punkte im UPP**: Die Punkte, die heute noch übrig sind, stehen in **Blau als letzte Stelle
    des UPP**, überall, wo das UPP steht.
14. **Entdeckt vorerst auf der Detailseite**; überholt durch Entscheidung 18.
15. **Reichweiten erst nach der Tätigkeit**: In der Probe erscheinen die Reichweiten erst, wenn oben
    eine Tätigkeit gewählt ist.
16. **Suchen an der Welt**: Die Zweigstelle sucht man mit einer Aktion an der Welt, nicht auf der
    Detailseite Psionik.
17. **Die Zweigstelle liegt auf einem Feld**: Gefunden kommt sie auf ein zufälliges Feld der Welt;
    man muss erst hinkommen. Dort sind die Aktionen für Prüfung und Training.
18. **Keine Detailseite Psionik, keine Entdeckung**: Die Detailseite entfällt; was sie zeigte, steht
    an der SC-Karte und an seinem Ort. Den Wurf auf die Strafen bei Entdeckung gibt es nicht
    („Entdeckt lassen wir einfach weg“).
19. **Den Suchenden wählt die App**: den SC mit dem besten DM, der auf dieser Welt noch nicht
    gescheitert ist; kein Dialog. Der Knopf heißt **„PI suchen“** (PI = Psionic Institute) und
    nennt darunter, wer sucht, mit Zielwert und DM, ohne Prozent.
20. **Zielwert und DM, nie Prozent**: Überall, wo die App einen Wurf anbietet, stehen Zielwert und
    DM, nie eine Chance in Prozent (Owner, 10. Dezember 2026). Das gilt für die ganze App und steht
    im GUI-Handbuch unter *Texte*.
21. **Die elf Vorschläge gelten**: Der Owner hat die Punkte unter *Entschieden* am Ende einzeln
    bestätigt, jeden wie vorgeschlagen.

## Grundsätze

1. **Kein neuer Bereich, keine eigene Seite.** Psionik gehört zum Charakter. Den Überblick hat die
   **SC-Karte** (UPP mit den Psi-Punkten, Zeile *Psionik* mit PSR und Talenten); gehandelt wird an den Stellen, an denen man ohnehin handelt:
   gesucht an der Welt, geprüft und trainiert am Feld der Zweigstelle, eingesetzt in Probe, Kampf,
   Heilung und Shop.
2. **Jeder Wurf und jeder Einsatz ist ein Logeintrag**, mit Würfeln, DM und Zielwert zum Zeitpunkt
   des Wurfs, wie bei der Probe. Man kann ihn deuten.
3. **PSR und Talente stehen am Charakter**, wie UPP und Fertigkeiten: Prüfung, Training, Erfahrung
   und dauerhafte Verluste schreiben sie dorthin, und im Charakter-Editor lassen sie sich von Hand
   ändern (für Charaktere aus anderen Quellen und fürs Special-Talent). Einen Logeintrag zu löschen
   ändert den Charakter nicht.
4. **Die Punkte folgen aus dem Log**, wie die Wunden: Psi-Stärke plus Drogen von heute minus die
   Kosten der Einsätze von heute.
5. **Vertraulich, wie auf dem Charakterbogen.** Wer nicht geprüft ist, hat auf seiner Karte keine
   Psionik-Zeile; die App drängt niemandem Psionik auf.

## Psionik am Charakter

- **PSR** (`rating`): bei der Prüfung gewürfelt, 0–11; sinkt nur dauerhaft (Drogen). Die
  **Psi-Stärke** (`/strength`), mit der gerechnet wird, ist die PSR, aber nie mehr als STR + DEX +
  END + INT des UPP (*Verfall*, ohne Wunden). ⚑ Altern gibt es nicht (Entscheidung 6).
- **Trainiert** (`trained`): der Tag, an dem das Training endete (Block 23b des Bogens); geprüft
  (`tested`): der Tag der Prüfung (Block 21).
- **Talente** (`talents`): je gewonnenem Talent seine Stufe. Nach dem Training Stufe 1,
  Teleportation 5; die Erfahrung hebt sie bis zur Psi-Stärke.
- **Special** (`special`): ⚑ Was das Spezialtalent kann und an welchen **Fokus** es gebunden ist,
  schreibt der Spieler als Text (die Spielleitung fehlt); eine Inspirationskarte hilft. Es hat keine
  Tätigkeiten, die die App kennt; ein Einsatz kostet, was der Spieler angibt.
- **Punkte** (`/points`): Psi-Stärke + der Bonus der Drogen von heute − die Kosten der Einsätze von
  heute. Jeder neue Tag beginnt voll (Entscheidung 5). Eine Tätigkeit darf nur, wer **Stufe im
  Talent und Psi-Stärke** mindestens auf ihrer Stufe hat (Drogen helfen dabei nicht) und genug
  Punkte.
- **Shield**: Wer Telepathy hat, ist **abgeschirmt**, ebenso, wer den Psi-Schild trägt.

## Stufe 1: Institut, Prüfung, Training, Erfahrung, Einsatz

**Institut suchen** (SR 57; Entscheidung 16). Eine **Aktion an der Welt**: auf der Weltkarte des
Aufenthaltsorts der Knopf **PI suchen** in ihrer Aktionsleiste.

- **Wer sucht, wählt die App** (Entscheidung 19): den lebenden SC mit dem besten DM (Streetwise +
  Admin), der hier noch nicht gescheitert ist. Der Knopf heißt **„PI suchen“** (PI = Psionic
  Institute; kurz, damit der Name Platz hat), darunter klein der Vorname des Suchenden und in einer
  zweiten Zeile Zielwert und DM (**„Mira“ / „9+ · DM +2“**), ohne Prozent (Owner, 10. Dezember
  2026); ein Tipp würfelt, ohne Dialog, und die Würfelbühne nennt, wer sucht. Scheitert er, ist beim
  nächsten Mal der Nächstbeste dran.
- ⚑ Den Knopf gibt es nur an der Welt, auf der die Gruppe ist, mit Bevölkerung 9+, und solange die
  Gruppe dort weder gefunden hat noch weiß, dass es keine gibt. Haben alle SC dort schon gesucht, ist
  er ausgegraut mit Grund („Alle haben hier schon gesucht.“). Mit *Starten*, *Gruppe platzieren*, *NSC platzieren* und *Öffnen* sind es
  höchstens fünf Knöpfe.
- Was man weiß, steht auf der Weltkarte bei den Einrichtungen: **Psionik-Institut** (gefunden) bzw.
  **keine Zweigstelle**. Vorher, sobald jemand vergeblich gesucht hat, eine Zeile, wer hier
  gescheitert ist und wer als Nächstes sucht; sonst nichts.
- **Gefunden liegt sie auf einem Feld** (Entscheidung 17): Die App setzt sie auf ein zufälliges Feld
  der Welt (`World.branch`), ⚑ ein Landfeld, ⚑ in einer Stadt, wenn die Welt Städte hat. Hat die Welt
  noch keinen Globus, ⚑ erzeugt die App ihn dabei. Das Ergebnis sagt, wo („Zweigstelle gefunden: Ora,
  Feld 0412 · 340 km von der Gruppe“), mit **Zur Zweigstelle**, das den Globus an diesem Feld öffnet.
  Hin geht es wie zu jedem Feld mit *Hierhin reisen*.
- ⚑ Auf dem Globus trägt das Feld ein kleines **blaues Zeichen** (Blau ist die Farbe der Psionik),
  wie Missionen ihr Zeichen tragen; im Feld unter *Details* steht „Zweigstelle des Psionic Institute“.

- Nur auf einer Welt mit Bevölkerung 9 oder mehr (SR 57: das Institut sitzt nur dort).
- **Ob es eine Zweigstelle gibt**, würfelt die App beim ersten Suchen auf der Welt (11+, DM +1 je
  Bevölkerung über 9) und merkt es sich an der Welt (`World.institute`). Man sieht es nicht.
- **Suche**: 9+, DM +Streetwise +Admin des Suchenden; eine **Woche** vergeht (siehe *Zeit*).
  - *Gelungen* sagt sie die Wahrheit: „Zweigstelle gefunden“ oder „Auf Efate gibt es keine
    Zweigstelle“. Beides weiß danach die ganze Gruppe; gesucht wird dort nicht mehr.
  - *Misslungen*: „Wir konnten sie nicht finden.“ Dieser Charakter gibt die Suche auf dieser Welt
    auf (SR 57); ein anderer SC darf es noch versuchen.
  - Das „7+, sonst liegt sie weit weg“ (SR 57) würfelt die App nicht mehr: Wie weit es ist, zeigt
    das Feld.

**Am Feld der Zweigstelle** (Entscheidung 17). Ist der angetippte Feld die Zweigstelle, steht über der
Aktionsleiste des Felds (*Hierhin reisen, Gruppe setzen, NSC platzieren, Einkaufen*) eine **zweite
Aktionsleiste** mit **Prüfen** und **Training**, wie *Fracht · Passagiere · Post* an der Welt. Solange
die Gruppe nicht dort steht, sind beide ausgegraut: „Erst hierhin reisen.“ ⚑ Wen es betrifft, fragt
ein Kurzdialog (anders als beim Suchen ist das eine echte Wahl): die lebenden SC, die dafür in Frage kommen (für die Prüfung die noch
nicht geprüften, fürs Training die geprüften, untrainierten), mit PSR bzw. Terms.

**Prüfung** (SR 57, SE 24). Nur auf dem Feld der Zweigstelle, je Charakter einmal.

- Kostet **Cr 5000** aus der Gruppenkasse (Buchung der Art *Psionik*), **zwei Wochen** vergehen.
- **Freie Prüfung**: nur bei einer Kasse unter Cr 5000; 10+. Misslingt sie, gibt es keine Prüfung
  (⚑ man darf es später mit Geld versuchen).
- **PSR** = 2D − Terms (Entscheidung 1), mindestens 0. Die Terms kommen aus dem Lebenslauf
  (`Career./terms`); ⚑ hat der Charakter keinen, fragt der Dialog nach dem Alter und rechnet
  ⌊(Alter − 18) ÷ 4⌋ Terms. Die Würfelbühne zeigt zwei Würfel, DM und PSR.

**Training** (SR 57–58). Nach der Prüfung, auf dem Feld der Zweigstelle, einmal. Der Dialog nach der
Wahl des Charakters ist der aus Ansicht 3.

- Kostet **Cr 100.000**; **4 Monate (112 Tage)** vergehen. Bei PSR 9+ geht stattdessen das
  **Stipendium**: Das Institut nimmt 95 % der Gruppenkasse und erlässt den Rest (Entscheidung 3).
- Mit der Buchung vergehen die 4 Monate; dann die Würfe **Schritt für Schritt** (Entscheidung 11):
  Der Spieler wählt ein Talent, die Würfelbühne würfelt es, dann wählt er das nächste unter denen,
  die noch fehlen. Der erste Wurf hat DM −1, der sechste −6, jeder gegen seinen Wert (Telepathy 5+ …
  Special 9+). Neben jedem Talent stehen sein Zielwert und der DM des nächsten Wurfs, keine Prozent
  (Entscheidung 20); wer Teleportation will, nimmt sie zuerst.
- Jeder Wurf wird gleich gespeichert. Schließt man den Dialog vorher, bleibt das Training **offen**
  und geht an der SC-Karte mit *Training offen ›* weiter.
- Danach hat jedes gewonnene Talent **Stufe 1**, Teleportation **Stufe 5**. Mit Special öffnet sich
  gleich das Textfeld für das Spezialtalent.

**Erfahrung** (SR 60). Je Talent einmal im Monat 2D: 8+ (Telepathy, Clairvoyance, Telekinesis), 10+
(Awareness), 12 (Teleportation); gelungen steigt die Stufe um 1, höchstens bis zur Psi-Stärke.

- ⚑ Die App würfelt sie **von selbst an jedem Monatsende**, wie die Monatsabrechnung, für jeden
  trainierten SC (SR: „im Spiel genügt, dass die Zeit vergeht“). Das erste Mal am ersten
  Monatsende, das mindestens vier Wochen nach dem Training liegt (wie die erste Rate eines
  Schiffs). Ein Talent, das schon auf der Psi-Stärke steht, wird nicht mehr gewürfelt.
- Im Log steht je Charakter ein Eintrag „Psionik: Erfahrung“ mit den Würfen; Gelungenes hervorgehoben.
- ⚑ Special hat keine Erfahrung (SR: nach Ermessen der Spielleitung).

**Einsatz in der Probe.** Die Detailseite Probe (hinter „2W6“) zeigt bei einem trainierten
Charakter unter seinen Fertigkeiten eine zweite Zeile **Psionik** mit seinen Tätigkeiten als Chips.

- Wählbar ist eine Tätigkeit nur, wenn Stufe und Psi-Stärke reichen; sonst ausgegraut, mit Grund in
  der Zeile darüber („Clairvoyance Stufe 5 – Mira hat Stufe 3“).
- Die **Reichweiten** erscheinen **erst, wenn oben eine Tätigkeit gewählt ist** (Entscheidung 15),
  darunter als Chips mit den Gesamtkosten (Telekinesis nur bis Very Long, Teleportation auf einer
  Welt nur bis Very Distant, weil SR 60 dort Sprünge ab Regional verbietet); bei Awareness
  stattdessen **wie viele Punkte**, bei einer Tätigkeit ohne Reichweite nichts. ⚑ Vorgewählt ist
  keine Reichweite. Noch ein Tipp auf die Tätigkeit nimmt sie zurück, die Reichweiten verschwinden.
- Mit Tätigkeit zeigt die Aktionsleiste statt *2W6, Leicht, Mittel, Schwer* einen breiten Knopf
  **„Einsetzen · 3 Punkte“**; darüber die Punkte („7 von 9 Punkten“). Ausgegraut mit Grund, solange
  die Reichweite fehlt („Erst die Reichweite wählen.“) oder der Vorrat nicht reicht.
- Der Einsatz ist ein Logeintrag und ein **Ergebnis**: Man deutet ihn wie eine Orakelantwort.
- **Shield** und **Direction** brauchen keinen Einsatz; sie stehen nicht als Chip da.
- Teleportation auf Distant: ⚑ die App würfelt die 8+ fürs Stolpern gleich mit.
- Telekinesis mit Wurfkraft kostet doppelt (SR 59): ein Schalter **„werfen“** am Chip.

## Stufe 2: Psionik wirkt im Spiel

**Assault im Kampf** (SR 58–59). Im Zug eines SC mit Telepathy 10 steht neben den Waffen ein Knopf
**Assault** mit den Kosten (10 + Reichweite des Bands zum Ziel; Telepathy-Spalte). Er greift das
Ziel an, das die Karten zeigen, wie eine Waffe.

- Gegen einen **Ungeschirmten** gelingt er immer.
- Gegen einen **Abgeschirmten** (Telepath oder Psi-Schild) 7+ mit DM = Psi-Stärke des Angreifers −
  Psi-Stärke des Verteidigers; ⚑ der Träger eines Psi-Schilds ohne Psionik zählt 0.
- Gelungen ist das Ziel sofort **bewusstlos** und bekommt **2D+6 Wunden**; ⚑ auch gegen einen
  Abgeschirmten (SR sagt dazu nichts). ⚑ Die 2D+6 verteilen sich nach den Wundregeln wie ein Treffer:
  zwei Würfel und eine 6 als dritter Block; bewusstlos ist das Ziel, auch wenn kein Attribut auf 0
  steht, bis es aufwacht (*Aufwachen* der Heilung).
- Ein NSC mit Telepathy 10 und genug Punkten greift ⚑ in seinem Zug lieber mit Assault an als mit
  seiner Waffe, wenn er einen Ungeschirmten in Reichweite hat.
- Mit Psi-Stärke 10–11 reicht es nur bis Short (11 Punkte); weiter geht es nur mit Drogen.

**Psi-Schild tragen** (SR 53). Den *Artificial Psi Shield* (gibt es schon im Shop) kann ein SC
**tragen**, als vierten Platz am Körper neben Primär-, Sekundärwaffe und Rüstung (`Character.shield`),
per Ziehen oder Auswählen wie die Rüstung. Wer ihn trägt, ist abgeschirmt: Life Detection findet ihn
nicht, Assault braucht den Wurf, ein psionischer Köder wirkt nicht. ⚑ Er stört die eigene Psionik
nicht (SR sagt nichts).

**Awareness** (SR 59).

- *Enhanced Strength/Endurance*: im Kampf ein Knopf **Awareness** im Zug, mit der Zahl der Punkte
  (höchstens die Stufe in Awareness, der Wert nie über 15). STR bzw. END steigen ⚑ **für die laufende
  Begegnung** (statt 60 Minuten), mit allem, was daran hängt: DMs der Waffe, Combat-Schläge,
  Wunden bis 0. ⚑ Es kostet keinen Zug, wie Bewegen. Außerhalb des Kampfs in der Probe; ⚑ dann gilt
  es für den heutigen Tag (zählt für Proben mit STR bzw. END und für die Traglast).
- *Regeneration*: in der **Heilung** eine vierte Art neben Aufwachen, Behandlung und Ruhe, nur für den
  Charakter selbst (Awareness wirkt nie auf andere). Je Punkt ein Wundpunkt; ⚑ geheilt wird zuerst
  das Attribut, das am niedrigsten steht. Reicht es nicht, geht es morgen weiter.
- *Suspended Animation*: ⚑ nur als Einsatz zum Deuten; die Low Passage ändert sich nicht.

**Life Detection in der Begegnung.** Läuft eine Begegnung, nennt der Einsatz Zahl und Art (Tier,
Mensch) der NSC in Reichweite, ohne die Abgeschirmten, und hält die Zahl im Eintrag fest.

**Entdeckung** (SE 24): weggelassen (Entscheidung 18). Wer will, würfelt die Strafen mit *2W6* und
liest sie in [`regeln-psionik.md`](regeln-psionik.md) nach.

## Stufe 3: Drogen, NSC und Tiere

**Psi-Drogen** (SR 60–61).

- **Kaufen** (Owner, 10. Dezember 2026: „Wir führen einen NPC-Typ Drogenhändler ein, und die Drogen
  bekommen eine Kategorie. Mehr brauchen wir da nicht. Das mache ich manuell.“): Die Drogen sind
  **Gegenstände** (neue Art *Droge*) und stehen im **Shop in einer eigenen Kategorie Drogen**, zum
  Grundpreis (Cr 1000, 4000, 10.000), auf jeder Welt. Ob es dort einen Händler gibt und wie viel er
  hat, entscheidet der Spieler; die App würfelt keine Händlersuche und kein Angebot.
- **Drogenhändler** ist eine neue **Rolle für dauerhafte NSC** (nach *Makler*), damit man einen
  bekannten Händler in der NSC-Liste führen kann.
- **Einnehmen** in der Probe neben den Punkten (Knopf „Booster ×2“); die
  Dosis kommt aus dem Gepäck. Booster +3 Punkte, wenn heute noch nichts ausgegeben ist, sonst +2;
  Double +6 bzw. +4; ⚑ je Droge wirkt **eine Dosis am Tag**, der Bonus gilt bis zum nächsten Tag.
  Special hebt die Punkte ⚑ sofort auf 15 bis zum nächsten Tag; bei jeder Einnahme mit 11+ PSR −1
  auf Dauer.
- **Überdosis**: Die dritte Dosis (gleich welcher Droge) innerhalb von drei Tagen: 9+ Überdosis,
  bewusstlos und **3D Wunden** (Schadenswurf); dann der Rettungswurf 10+, sonst PSR −1 auf Dauer.
  ⚑ Die App würfelt alles gleich beim Einnehmen.

**Psionik bei NSC** (SR 61). ⚑ Wenn die App einen NSC erzeugt (Begegnung, Patron als NSC, NSC aus
einer Laufbahn), würfelt sie 12 auf 2D für Psionik. Dann: PSR = 2D − Terms (ohne Lebenslauf 2D − 1),
trainiert, Talente wie im Training in zufälliger Reihenfolge, je Talent die Anfangsstufe + 1D − 1,
höchstens die Psi-Stärke. Ebenso 12 auf 2D, dass er ein **Informant** ist (SR: „gleiche Chance“);
seine Karte zeigt beides. Ein NSC mit Telepathy ist abgeschirmt.

**Psionik bei Tieren** (SR 48–49).

- **Psionic Assaulters** (Ereignis der Tiere): ⚑ Die App würfelt die Psi-Stärke der Tiere (2D + 4)
  und greift **jeden lebenden SC** einmal mit Assault an, wie oben (Ungeschirmte immer, Abgeschirmte
  7+ mit DM). Jeder Angriff ist ein Eintrag, die Wunden ein Schadenswurf. ⚑ Ist danach der größte
  Teil der Gruppe bewusstlos, bietet der Eintrag **„Tiere kommen heraus“** an: eine Tierbegegnung
  mit dem ersten Fleischfresser der Tiertabelle, auf Medium.
- **Psionischer Köder** der Siren: ⚑ beim Köderwurf eine 12 (ein Fall der 11+); er wirkt auf alle
  Ungeschirmten, auf Abgeschirmte nicht.

## Oberfläche

**Keine Detailseite Psionik** (Entscheidung 18). Psionik zeigt die **SC-Karte** im Bereich
*Charaktere*, Unterreiter *SC*; gehandelt wird an der Welt, am Feld der Zweigstelle, in Probe und Kampf.

**Psi-Punkte im UPP** (Entscheidung 13). Ist ein Charakter trainiert, bekommt sein UPP eine
**siebte Stelle in Blau** (`--psi`): die Psi-Punkte, die ihm **heute noch bleiben** (`/points`), in
eHex wie die übrigen Stellen (7A8975**7**; mit Drogen über 15 G, H …). Sie steht überall, wo das UPP
steht: auf der SC-Karte als siebtes Kästchen *PSI*, in der Charakterleiste, in der Probe, auf der
Karte eines NSC mit Psionik. Ein Einsatz zählt sie sofort herunter, ein neuer Tag füllt sie auf, eine
Droge hebt sie. Ohne Training (auch geprüft) hat das UPP sechs Stellen. Bei 0 steht eine blaue 0.
Im Kampf zeigt die Karte kein UPP; dort steht die Zahl in der Zeile *Psionik* über dem Zug.

```
┌──────────────────────────────┐
│ Kira Vant   Ex-Scout · 4 T ✎ │
│ [7][A][8][9][7][5][7]        │  ← siebtes Kästchen blau: PSI 7
│ [Pilot-2] [Navigation-1] …   │
│ Primär / Sekundär / Rüstung  │
│ Psi-Schild                   │
│ Psionik  PSR 9               │
│ [Telepathy 2] [Awareness 1]  │  ← Tipp: Probe mit diesem Talent
└──────────────────────────────┘
┌──────────────────────────────┐
│ Mira Okafor  Ex-Army · 5 T ✎ │
│ [6][9][8][7][8][7][A]        │
│ Psionik  PSR 10              │
│ [Telepathy 1]                │
│ Training offen · 2 von 6   › │  ← Tipp: der Trainingsdialog
└──────────────────────────────┘
```

- **Zeile *Psionik*** an der Karte, sobald der SC geprüft ist: die **PSR** und je Talent ein **Chip**
  mit Stufe („Telepathy 2“), so wie die Fertigkeiten. Ein Tipp auf ein Talent öffnet die **Probe**
  mit seinen Tätigkeiten; die Reichweiten folgen dort (Entscheidung 15). Vor der Prüfung steht nichts.
- **Offenes Training**: statt der Talente die Zeile **„Training offen · 2 von 6 ›“**; ein Tipp öffnet
  den Trainingsdialog beim nächsten Wurf (das geht überall, die Zeit ist schon vergangen).
- Was der Überblick sonst zeigte, steht an seinem Ort: die Punkte im UPP, die Tätigkeiten mit nötiger
  Stufe in der Probe, die Zweigstelle auf Weltkarte und Feld, Drogen im Gepäck. Die nächste Erfahrung
  würfelt die App von selbst am Monatsende; ein Datum zeigt sie nicht.
- **Training**: ein Dialog. Zuerst die sechs Talente mit Zielwert und Kosten, unten
  **„Trainieren · Cr 100.000“** bzw. **„Stipendium · Cr 41.800“**. Danach oben die schon
  gewürfelten Talente mit Ergebnis, darunter die fehlenden mit Zielwert und dem DM des nächsten Wurfs;
  ein Talent antippen wählt es, unten **„Würfeln · Telepathy 5+ DM −3“**. Nach dem sechsten Wurf
  die Zusammenfassung und **Fertig**.
- **Charakter-Editor**: ein Abschnitt Psionik mit PSR, Tag der Prüfung, trainiert, Talenten mit Stufe
  und dem Text des Special-Talents.

**Probe**: unter den Fertigkeiten die Zeile *Psionik* (siehe *Einsatz in der Probe*).

Nach dem Tipp auf *Life det.* (vorher fehlt alles ab *Reichweite*, und unten steht *2W6, Leicht,
Mittel, Schwer*):

```
┌──────────────────────────────┐
│ Mira Okafor  7A8986·7        │
│ Pil-1 Gun-2 Str-1 [ohne]     │
│ Psionik · 7 von 9 Punkten    │
│ [Life det.] [Telempathy]     │
│ [Booster ×2]                 │
│ Reichweite                   │
│ (Close 1)(Short 2)[Medium 3] │
│ (Long 4)(V Long 5)(Distant 5)│
│──────────────────────────────│
│ [      Einsetzen · 3 Punkte ]│
└──────────────────────────────┘
```

**Kampf**: im Zug neben den Waffen **Assault** (Kosten, bei Abgeschirmten der nötige Wurf) und
**Awareness** (Punkte wählen). **Heilung**: *Regeneration* als vierte Art. **Shop/Gepäck**: Psi-Schild
tragen, Drogen im Gepäck. **Log**: alle Einträge wie andere Ergebnisse, mit Deuten.

## Würfelbühne

Jeder Psionik-Wurf läuft wie Probe und Angriff **groß auf der Würfelbühne**: erst der Zielwert, dann
die Würfel, dann jeder DM einzeln mit Namen, zuletzt das Urteil (Erfolg golden, Fehlschlag rot); ein
Tippen springt zum Urteil, noch eins schließt. Folgen mehrere Würfe aufeinander, zeigt sie sie
**nacheinander**, jeder mit „Weiter“. Das Ergebnis steht schon im Log, wenn die Bühne aufgeht.

| Wurf | Was die Bühne zeigt |
|---|---|
| Zweigstelle suchen | 9+, DM *Streetwise* und *Admin*; Urteil „Zweigstelle gefunden“ bzw. „Hier gibt es keine“ (gelungen) oder „Nicht gefunden“. Der Wurf, ob es eine gibt, läuft **verdeckt** und kommt nicht auf die Bühne. Gefunden steht darunter das Feld mit Entfernung und **Zur Zweigstelle** |
| Freie Prüfung | 10+, Urteil „frei geprüft“ bzw. „keine freie Prüfung“; gelungen folgt die Prüfung |
| Prüfung | kein Zielwert: zwei Würfel, DM *Terms* (−3), als Urteil die **PSR** groß in Gold |
| Training | **ein Wurf je Schritt**: das gewählte Talent mit Zielwert und DM (−1 beim ersten … −6 beim sechsten); Urteil „Talent gewonnen“ / „kein Talent“, danach zurück zur Auswahl des nächsten. Nach dem sechsten die Zusammenfassung: die gewonnenen Talente mit Anfangsstufe |
| Erfahrung (Monatsende) | nach dem Vergehen der Zeit, hinter der Monatsabrechnung: je Talent ein Wurf, gelungen „Telepathy 2 → 3“; ⚑ mehrere trainierte SC nacheinander |
| Assault | gegen einen Abgeschirmten wie ein Angriff: 7+, DM *Psi-Stärke Mira 11*, *Psi-Stärke Ulrich 0*; gegen einen Ungeschirmten ohne Würfel nur „gelingt: ungeschirmt“. Gelungen folgt der **Schaden** (2W6+6) wie nach einem Treffer |
| Teleportation auf Distant | 8+ fürs Stolpern; Urteil „gestolpert“ (rot) bzw. „sicher gelandet“ |
| Droge nehmen | nur Special: 11+ „PSR −1“; ab der dritten Dosis in drei Tagen die Überdosis 9+, dann der Schaden 3W6 und der Rettungswurf 10+ |
| Psionic Assaulters | je SC ein Assault wie oben, nacheinander |

⚑ Nicht auf die Bühne kommen die Würfe, die die App beim **Erzeugen eines NSC** macht (Psionik und
Informant); der NSC trägt nur das Ergebnis.

## Zeit

Ein **Monat** ist der Monat, den die App schon kennt (4 Wochen, 13 im Jahr, mit Monatsende; siehe
[`modell/schiffe.md`](modell/schiffe.md), *Laufende Kosten und Monatsabrechnung*). Suche (7 Tage),
Prüfung (14 Tage) und Training (4 Monate = 112 Tage) lassen die Zeit für die
**ganze Gruppe** vergehen, als `TimePassed` wie *Tage vergehen*, mit denselben Sperren (nicht während
einer Begegnung, nicht unterwegs) und mit allem, was dabei geschieht (Monatsende, Raten, Liegegebühren).
Wer in der Zeit etwas erleben will, würfelt Begegnungen wie sonst.

## Modell

Steht als offene Änderung **2026-12-10b** im Diagramm (Ausschnitt
[`changes/2026-12-10b-psionik.png`](changes/2026-12-10b-psionik.png)), mit einem neuen Bereich
*Psionik* ([`modell/psionik.md`](modell/psionik.md)). Kurz:

| Was | Im Modell |
|---|---|
| Psionik eines Charakters | `Psionics` am `Character` (0..1): `tested`, `rating`, `trained`, `special`, `/strength`, `/points`, `/shielded`; Talente als `PsiTalentLevel` (Talent, Stufe) |
| Talente und Tätigkeiten | Referenzdaten `PsiTalent` und `PsiAbility` aus SE 24; Reichweiten `PsiRange` |
| Zweigstelle | `World.institute` (leer = noch nicht gewürfelt), `World.branch` (ihr Feld, gesetzt beim Finden) |
| Logeinträge | `PsiBranchSearch`, `PsiTest`, `PsiTraining`, `PsiPractice` (mit `PsiTalentRoll`), `PsiUse`, `PsiDrug` |
| Einsatz vorbereiten | die Probe (`Task`) kann statt einer Fertigkeit eine Tätigkeit wählen, mit Reichweite und Punkten |
| Kampf und Heilung | `PsiUse` mit Ziel und Duellwurf; Schadenswurf nach einem Assault oder einer Überdosis; Regeneration ist ein `PsiUse` |
| Schild, Drogen, Geld | `Character.shield` (Item); `ItemKind.drug` (Kategorie im Shop); `NpcRole.drugDealer`; `BookingKind.psionics` |
| NSC | `Character.informant` |

## Entschieden

Die wichtigsten meiner Vorschläge (⚑ oben); der Owner hat jeden einzeln bestätigt, wie er hier steht
(10. Dezember 2026, Entscheidung 21):

1. **Erfahrung von selbst am Monatsende** statt eines Knopfs *Üben*.
2. **Assault**: gelungen auch gegen Abgeschirmte voll wirksam; Schildträger ohne Psionik zählen PSR 0;
   2D+6 als zwei Würfel und ein Block 6; bewusstlos bis zum Aufwachen.
3. **Awareness** gilt für die laufende Begegnung bzw. den Tag statt 60 Minuten und kostet keinen Zug.
4. **Drogen**: eine Dosis je Droge und Tag, Bonus bis zum nächsten Tag; Special sofort auf 15;
   Überdosis ab der dritten Dosis in drei Tagen.
5. **NSC**: 12 auf 2D für Psionik und für Informant, Stufen Anfangsstufe + 1D − 1.
6. **Tiere**: Psi-Stärke der Psionic Assaulters 2D + 4; danach „Tiere kommen heraus“; psionischer
   Köder bei 12.
7. **Regeneration** heilt zuerst das niedrigste Attribut.
8. **Ohne Lebenslauf**: Terms aus dem Alter, ⌊(Alter − 18) ÷ 4⌋.
9. **Special** als freier Text mit Fokus; Einsatz kostet, was man angibt; keine Erfahrung.
10. **Training**: Buchung und die 4 Monate gleich zu Beginn, dann die Würfe; jeder wird sofort
    gespeichert, ein abgebrochenes Training geht später mit dem nächsten DM weiter.
11. **Feld der Zweigstelle**: ein Landfeld, in einer Stadt, wenn die Welt Städte hat; ohne Globus
    erzeugt die App ihn beim Finden; auf dem Globus ein blaues Zeichen Ψ (dann kommt es ins Handbuch
    unter *Blau*); Prüfen und Training fragen in einem Kurzdialog, wen es betrifft.
