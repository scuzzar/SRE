# Konzept: Psionik

> **Stand: Entwurf, zur Abstimmung** (10. Dezember 2026). Nichts davon steht schon im
> [Domänenmodell](domain-model.md). Erst wenn der Owner eine Stufe freigibt, kommen ihre Begriffe in
> die Tabelle „Begriffe“ und ihre Klassen als Änderung mit Ausschnitt in `docs/changes/` ins Diagramm;
> neue Muster der Oberfläche kommen vorher ins [GUI-Handbuch](gui-handbuch.md).
>
> Die Regeln stehen vollständig in [`regeln-psionik.md`](regeln-psionik.md) (SR 57–61, SE 24). Wie in
> den anderen Konzepten trägt jede Stelle, an der wir von den Regeln abweichen oder etwas ergänzen,
> das Zeichen **⚑**. Die offenen Fragen stehen gesammelt am Ende unter *Zu entscheiden*.

## Worum es geht

Ein SC soll seine psionische Begabung entdecken und nutzen können, wie es die Starter Edition
vorsieht: auf einer Welt mit Bevölkerung 9+ eine Zweigstelle des **Psionic Institute** suchen, sich
**prüfen** lassen (PSR), **trainieren** (sechs Talentwürfe), mit der Zeit **Erfahrung** sammeln und
dann **Tätigkeiten** wie Life Detection, Clairvoyance oder Telekinesis gegen **Psi-Punkte**
einsetzen, die mit Ruhe zurückkommen.

Die Regeln lassen vieles der Spielleitung. In einer Solo-App übernimmt das wie überall das Orakel:
Was eine Life Detection findet oder was man per Clairvoyance sieht, deutet man am Ergebnis im Log.
Die App rechnet, was die Regeln rechnen (wer was darf, was es kostet, was übrig ist), und würfelt,
was sie würfeln.

## Grundsätze

1. **Kein neuer Bereich.** Psionik gehört zum Charakter. Sie bekommt eine **Detailseite Psionik** im
   Bereich *Charaktere*, wie die Probe eine eigene Detailseite hat (Handbuch: „Etwas Neues wird kein
   sechster Bereich“).
2. **Jeder Wurf und jeder Einsatz ist ein Logeintrag**, mit Würfeln, DM und Zielwert zum Zeitpunkt
   des Wurfs, wie bei der Probe. Man kann ihn deuten.
3. **PSR und Talente stehen am Charakter**, wie UPP und Fertigkeiten: Prüfung, Training und
   Erfahrung schreiben sie dorthin, und im Charakter-Editor lassen sie sich von Hand ändern (für
   Charaktere aus anderen Quellen und fürs Special-Talent). Einen Logeintrag zu löschen ändert den
   Charakter nicht.
4. **Die Punkte folgen aus dem Log**, wie die Wunden: PSR minus die Einsätze seit der letzten
   Erholung, plus Rast und Drogen.
5. **Vertraulich, wie auf dem Charakterbogen.** Wer nicht geprüft ist, hat auf seiner Karte keine
   Psionik-Zeile; die App drängt niemandem Psionik auf.

## Was gebaut wird, in Stufen

### Stufe 1: Institut, Prüfung, Training, Erfahrung, Einsatz

Das Gerüst; danach kann ein SC Psionik haben und nutzen, ohne dass Kampf oder Heilung sie schon kennen.

**Institut suchen** (SR 57). Auf der Detailseite Psionik, für den Charakter oben, am Aufenthaltsort.

- Nur auf einer Welt mit Bevölkerung 9 oder mehr; sonst ausgegraut mit dem Grund („Regina hat
  Bevölkerung 8: Das Institut sitzt nur auf Welten ab 9“).
- **Ob es eine Zweigstelle gibt**, würfelt die App einmal je Welt (11+, DM +1 je Bevölkerung über 9),
  beim ersten Suchen, und merkt es sich an der Welt. ⚑ Das Ergebnis bleibt verdeckt: Der Log sagt
  nur „gefunden“ oder „nicht gefunden“, nicht, ob es gar keine gibt.
- **Suche**: 9+, DM +Streetwise +Admin des Suchenden, dauert **eine Woche** (siehe *Zeit*). Ohne
  Zweigstelle misslingt sie immer. Misslungen gibt dieser Charakter die Suche auf dieser Welt auf; ein
  anderer SC darf es noch versuchen.
- ⚑ Gefunden kennt **die ganze Gruppe** die Zweigstelle (SR: er darf es den Gefährten sagen). Der
  Wurf „7+, sonst liegt sie weit weg“ steht als Zeile im Log zum Deuten, ohne eigene Reise.

**Prüfung** (SR 57, SE 24). Nur wo die Gruppe die Zweigstelle kennt, je Charakter einmal im Leben.

- Kostet **Cr 5000** aus der Gruppenkasse (Buchung) und dauert **zwei Wochen**.
- ⚑ *Freie Prüfung*: nur wenn die Kasse weniger als Cr 5000 hat („wirklich mittellos“); dann 10+, und
  misslingt sie, gibt es keine Prüfung.
- **PSR** = 2D + DM für das Alter (siehe *Zu entscheiden*, Frage 1), mindestens 0, höchstens 11 und
  höchstens STR + DEX + END + INT (*Verfall*). Das Alter kommt aus dem Lebenslauf (`Career./age`);
  hat der Charakter keinen (von Hand angelegt), fragt der Dialog danach.
- Auf der Würfelbühne: zwei Würfel, DM, PSR.

**Training** (SR 57–58). Nur nach der Prüfung, an der Zweigstelle, einmal.

- Kostet **Cr 100.000** und dauert **4 Monate**. Bei PSR 9+ geht stattdessen das **Stipendium**: ⚑
  das Institut nimmt 95 % der **Gruppenkasse** (seit dem 8. Dezember 2026 liegt das Geld der SC
  dort) und erlässt den Rest.
- Vor dem Würfeln legt der Spieler die **Reihenfolge der sechs Talente** fest (vorgegeben: von
  schwer nach leicht, also Teleportation und Special zuerst). Dann sechs Würfe mit DM −1 bis −6 auf
  der Würfelbühne, jeder gegen seinen Wert (Telepathy 5+ … Special 9+).
- Danach hat jedes gewonnene Talent **Stufe 1**, Teleportation **Stufe 5**. Der Charakter gilt als
  trainiert (Datum des Endes, Block 23b des Bogens).
- *Special*: ⚑ Was es kann, beschreibt der Spieler selbst als Text mit seinem **Fokus**
  (Gegenstand, an den es gebunden ist); eine Inspirationskarte hilft. Die App rechnet dafür nichts.

**Erfahrung** (SR 60). Je Talent **einmal im Monat** 2D: 8+ (Telepathy, Clairvoyance, Telekinesis),
10+ (Awareness), 12 (Teleportation); gelungen steigt die Stufe um 1, höchstens bis zur PSR.

- ⚑ Ein Knopf **Üben** würfelt alle fälligen Monate seit dem Training bzw. dem letzten Üben auf
  einmal, je Monat und Talent ein Wurf. Darunter steht, was fällig ist („2 Monate fällig“, „nächster
  in 12 Tagen“).
- ⚑ *Woche beenden* erinnert daran, wie an die wöchentlichen Tests, wenn ein Monat fällig ist.

**Einsatz** (SE 24). Auf der Detailseite stehen die Tätigkeiten der eigenen Talente.

- Wählbar ist eine Tätigkeit nur, wenn **Stufe im Talent und PSR** (ohne Drogen) mindestens ihre
  Stufe sind; sonst ausgegraut mit Grund („Clairvoyance Stufe 5 – du hast Stufe 3“).
- Antippen öffnet einen **Kurzdialog**: Reichweite als Chips mit den Gesamtkosten (Telekinesis nur bis
  Very Long, Awareness ohne Reichweite, dort stattdessen wie viele Punkte), unten
  **„Einsetzen · 3 Punkte“**. Reicht der Vorrat nicht, ist der Knopf ausgegraut, mit Grund.
- Der Einsatz ist ein Logeintrag (Tätigkeit, Reichweite, Kosten) und ein **Ergebnis**: Man deutet
  ihn wie eine Orakelantwort („Life Detection, Medium: drei Menschen hinter der Tür“).
- **Shield** und **Direction** sind ständig da und brauchen keinen Einsatz (Direction kostet nur die
  Reichweite, wenn man sie einsetzt).
- Teleportation auf Distant: ⚑ die App würfelt die 8+ fürs Stolpern gleich mit und schreibt es in den
  Eintrag; Sprünge ab Regional sind auf einer Welt nicht wählbar.

**Erholung** (SR 60). Die Punkte kommen 3 Stunden nach dem letzten Einsatz zurück, 1 je Stunde.

- ⚑ Die App führt keine Stunden. Deshalb: **Jeder vergangene Tag erholt voll** (mehr als 14 Stunden
  braucht niemand, PSR höchstens 11).
- ⚑ Innerhalb eines Tages gibt es **Rasten** mit Stunden: Rast von *n* Stunden gibt *n* − 3 Punkte.
  Die Rast lässt keine Zeit vergehen, wie die 30 Minuten einer Behandlung (Heilung).

**Verfall** (SR 57). Die PSR ist nie größer als STR + DEX + END + INT (UPP ohne Wunden). Ändert man
das UPP im Editor, folgt die PSR. ⚑ **Altern** gibt es nicht: Im Spiel altert in der App niemand,
also auch die PSR eines Untrainierten nicht.

### Stufe 2: Psionik wirkt im Spiel

Jetzt greifen Talente in Kampf, Heilung und Begegnung ein.

- **Assault im Kampf** (Telepathy 10): ein eigener Angriffsknopf im Zug, Kosten 10 + Reichweite des
  Bands. Gegen einen Ungeschirmten: bewusstlos und 2D+6 Wunden. Gegen einen Abgeschirmten (Telepath
  oder Psi-Schild): 7+ mit DM = PSR des Angreifers − PSR des Verteidigers. ⚑ Was die Regeln offen
  lassen: Der Träger eines Psi-Schilds ohne Psionik zählt PSR 0; ein gelungener Angriff gegen einen
  Abgeschirmten wirkt wie gegen einen Ungeschirmten; die 2D+6 verteilen sich nach den Wundregeln
  wie ein Treffer (zwei Würfel, die 6 als dritter Block).
- **Psi-Schild tragen**: Der *Artificial Psi Shield* (gibt es schon im Shop) wird ein vierter
  Platz zum Ausrüsten am SC, neben Primär-, Sekundärwaffe und Rüstung.
- **Awareness**: *Enhanced Strength/Endurance* heben STR bzw. END für die laufende Begegnung (⚑ statt
  60 Minuten), mit allem, was daran hängt (DMs der Waffe, Combat-Schläge, Traglast). *Regeneration*
  wird eine Art der Heilung: 1 Punkt je Wundpunkt, ohne Medical Kit. *Suspended Animation* ersetzt
  auf einer Reise die Low Passage ohne Low Lottery.
- **Life Detection in der Begegnung**: Läuft eine Begegnung, nennt sie Zahl und Art der NSC
  (Tier/Mensch) in Reichweite; abgeschirmte zählen nicht.
- **Entdeckt** (SE 24): ein Wurf auf der Detailseite, 2D auf die Strafen (Ausweisung bis
  Lobotomie), als Ergebnis im Log. ⚑ Wann man ihn würfelt, entscheidet man selbst (oder das Orakel).

### Stufe 3: Drogen, NSC und Tiere

- **Psi-Drogen**: Händler suchen (8+ nach zwei Tagen, DM +Streetwise), Booster, Double und Special
  mit Dosen und Preisen; Wirkung auf die Punkte, Überdosis und dauerhafte PSR-Verluste.
- **Psionik bei NSC**: Ein NSC aus einer Begegnung oder der Erschaffung hat mit 12 Psionik, dann wie
  bei einem SC; mit gleicher Chance ist er Informant (⚑ als Zeile zum Deuten).
- **Tiere**: Das Ereignis *Psionic Assaulters* greift alle SC mit *Assault* an (⚑ PSR der Tiere
  festlegen, etwa 2D); den psionischen Köder der Siren.

## Oberfläche (Stufe 1)

**Wo man hinkommt.** Im Bereich *Charaktere*, Unterreiter *SC*: Ist ein SC geprüft, trägt seine
Karte eine Zeile **Psionik** („PSR 9 · Tel 2, Awa 1 · 7/9 Punkte“). Vorher steht nur in der
**aufgeklappten** Karte ein kleiner Knopf **„Psionik ›“**. Beides öffnet die **Detailseite
Psionik** für diesen Charakter, der damit Charakter oben wird; oben steht die **Charakterleiste**,
Wischen wechselt den Charakter wie im Shop.

Die Seite zeigt je nach Stand etwas anderes:

```
Nicht geprüft                         Trainiert
┌──────────────────────────────┐      ┌──────────────────────────────┐
│ Psionik                    ✕ │      │ Psionik                    ✕ │
│ ◀ Mira Okafor · 7A8986     ▶ │      │ ◀ Mira Okafor · 7A8986     ▶ │
│                              │      │ PSR 9          Punkte ▮▮▮▮▮▮▮▯▯ 7/9
│ Noch nicht geprüft.          │      │ Trainiert 233-1105           │
│                              │      │──────────────────────────────│
│ Zweigstelle auf Efate        │      │ Telepathy 2                  │
│ ✔ gefunden (Jon, 112-1105)   │      │  Shield            ständig   │
│                              │      │  Life detection    1+R     › │
│ Prüfung: Cr 5000, 2 Wochen   │      │  Telempathy        1+R     › │
│ PSR = 2W6 − 4 (34 Jahre)     │      │  Read surface th.  Stufe 4 ░ │
│                              │      │ Awareness 1                  │
│                              │      │  Suspended anim.   Stufe 2 ░ │
│──────────────────────────────│      │──────────────────────────────│
│ [Suchen] [Prüfen] [Frei]     │      │ [Rasten]  [Üben]             │
│          Cr 5000   10+       │      │ +n−3     2 Monate fällig     │
└──────────────────────────────┘      └──────────────────────────────┘
```

- **Aktionsleiste** je nach Stand: *Suchen · Prüfen · Frei prüfen* (nicht geprüft), *Training ·
  Stipendium* (geprüft), *Rasten · Üben* (trainiert). Was nicht geht, bleibt ausgegraut mit Grund
  darüber (Handbuch, *Aktionsleiste*).
- **Würfe** (Suche, Prüfung, die sechs Talentwürfe, Üben) laufen über die **Würfelbühne**.
- **Training**: ein Dialog mit den sechs Talenten als Liste, die man in die Reihenfolge zieht (oder
  der Reihe nach antippt), mit dem DM daneben (−1 … −6) und dem Zielwert; unten **„Trainieren ·
  Cr 100.000“** bzw. **„Stipendium · Cr 41.800“**.
- **Charakter-Editor**: ein Abschnitt Psionik mit PSR, trainiert ja/nein, Talenten mit Stufe und dem
  Text des Special-Talents, zum Ändern von Hand.
- Im **Log** stehen Suche, Prüfung, Training, Üben, Einsatz und Rast wie andere Ergebnisse, mit Deuten.

Ein Klick-Modell (`docs/mock/psionik.html`, wie bei der Werft) baue ich, sobald die Fragen unten
entschieden sind.

## Zeit

⚑ Der Imperiale Kalender hat keine Monate. **Ein Monat sind 4 Wochen (28 Tage)**, das Training also
16 Wochen (112 Tage). Suche (7 Tage), Prüfung (14 Tage) und Training (112 Tage) lassen die Zeit für
die **ganze Gruppe** vergehen, als `TimePassed` wie *Tage vergehen*, mit denselben Sperren (nicht
während einer Begegnung, nicht unterwegs). Die Gruppe wartet also mit; wer in der Zeit etwas anderes
erleben will, würfelt Begegnungen wie sonst.

## Was das Modell bekäme (Vorschlag, Stufe 1)

Nur zur Orientierung; ins Diagramm kommt es erst mit der Freigabe, als Änderung mit Ausschnitt.

| Was | Vorschlag |
|---|---|
| Psionik eines Charakters | `Psionics` am `Character` (0..1): Tag der Prüfung, PSR (`rating`), Tag des Trainingsendes (0..1), Talente (`PsiTalentLevel`: Talent, Stufe), Text des Special-Talents; abgeleitet `/points` (aus dem Log) und `/cap` (STR + DEX + END + INT) |
| Talente und Tätigkeiten | Referenzdaten `PsiTalent` (Wurf im Training, Wurf der Erfahrung, Anfangsstufe, Kosten je Reichweite) und `PsiAbility` (Talent, Stufe, Name, Dauer, Kosten, „je Punkt“) aus SE 24 |
| Psionische Reichweite | `PsiRange`: Close bis Planetary (zehn Stufen; die ersten fünf sind die `Range` des Kampfs) |
| Zweigstelle | an der `World`: ob es eine gibt (0..1, leer = noch nicht gewürfelt) und ob die Gruppe sie kennt |
| Logeinträge | `PsiSearch`, `PsiTest`, `PsiTraining` (sechs Würfe in Reihenfolge), `PsiPractice` (Erfahrung), `PsiUse` (Tätigkeit, Reichweite, Kosten), `PsiRest` (Stunden) |
| Kasse | Buchungen für Prüfung, Training, Stipendium (eigene Art oder *Ausgabe* mit Text) |

## Zu entscheiden

1. **DM für das Alter bei der Prüfung**: SR 57 rechnet je 4-Jahres-Block ab 18 (18–21: −1, 22–25: −2;
   ein Charakter aus der Erschaffung mit 3 Terms, 30 Jahre: −4), SE 24 je Term nach 18 (derselbe:
   −3). **Vorschlag: SR**, weil es der Regeltext mit Beispiel ist und auch für Charaktere ohne
   Laufbahn gilt.
2. **Zeit**: Monat = 28 Tage, und Suche, Prüfung und Training lassen die Zeit der ganzen Gruppe
   vergehen? **Vorschlag: ja.**
3. **Geld**: Prüfung und Training aus der Gruppenkasse; Stipendium = 95 % der Gruppenkasse; freie
   Prüfung nur bei Kasse unter Cr 5000? **Vorschlag: ja.**
4. **Zweigstelle verdeckt**: Der Log sagt nicht, ob es auf einer Welt gar keine gibt? **Vorschlag:
   verdeckt**, das hält die Spannung, wie bei einer Spielleitung.
5. **Erholung**: jeder vergangene Tag erholt voll, dazu Rasten mit *n* − 3 Punkten? **Vorschlag: ja.**
6. **Altern der PSR** weglassen, solange niemand im Spiel altert? **Vorschlag: ja.**
7. **Ort in der Oberfläche**: Detailseite Psionik aus der SC-Karte im Bereich Charaktere (oben skizziert)
   – oder lieber ein vierter Unterreiter *Psi* neben *SC · Kasse · NSC*? **Vorschlag: Detailseite**,
   weil Psionik zu einem Charakter gehört und die meisten SC nie welche haben.
8. **Umfang der ersten Umsetzung**: nur Stufe 1, oder Stufe 1 mit dem *Assault* im Kampf und dem
   Psi-Schild aus Stufe 2? **Vorschlag: nur Stufe 1**; Assault braucht Telepathy 10 und damit
   Monate an Übung, der Kampf kann warten.
