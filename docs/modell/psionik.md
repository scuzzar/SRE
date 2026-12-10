# Psionik

Regeln des [Domänenmodells](../domain-model.md) für diesen Bereich: was das Bild nicht zeigt.
Das Diagramm führt; die Begriffe stehen im Domänenmodell unter *Begriffe*. Die Regeln des Spiels
stehen in [`regeln-psionik.md`](../regeln-psionik.md) (SR 57–61, SE 24), das Konzept mit
Oberfläche und Begründungen in [`konzept-psionik.md`](../konzept-psionik.md). **⚑** heißt: Hausregel
oder Ergänzung, wo die Regeln schweigen oder der Spielleitung etwas überlassen.

*Freigegeben am 10. Dezember 2026, Kennzeichen 2026-12-10b, mit den Hausregeln ⚑; die Fragen und
die elf Vorschläge hat der Owner einzeln entschieden.* Der Code folgt noch (siehe
[Wo der Code noch nicht folgt](../domain-model.md#wo-der-code-noch-nicht-folgt)). Ausschnitt der
Änderung: [`changes/2026-12-10b-psionik.png`](../changes/2026-12-10b-psionik.png).

![Ausschnitt Psionik](../views/psionik.png)

## Psionik am Charakter

Ein Charakter hat höchstens eine Psionik (`Character.psionics`), SC wie NSC. Er hat sie, sobald er
geprüft ist; ohne Prüfung hat er keine.
- **PSR** (`rating`, 0–15): bei der Prüfung gewürfelt (0–11), danach nur durch dauerhafte Verluste
  (Psi-Drogen) kleiner, nie unter 0. Im Editor frei.
- **Psi-Stärke** (`/strength`): die PSR, aber höchstens STR + DEX + END + INT des UPP (ohne Wunden;
  SR 57, *Verfall*). ⚑ Kein Altern: Die PSR eines Untrainierten sinkt im Spiel nicht.
- **Geprüft** (`tested`) und **trainiert** (`trained`): die Spieltage der Prüfung und des Endes des
  Trainings. `trained` leer heißt untrainiert; ein Untrainierter hat keine Talente und keine Punkte.
  Von Hand im Editor angelegte Psionik darf `tested` leer lassen.
- **Talente** (`talents`): je Talent höchstens ein `PsiTalentLevel` mit seiner Stufe (1–15), nie über
  der Psi-Stärke außer von Hand. Nur ein trainierter Charakter hat welche.
- **Special** (`special`): ⚑ der Text des Spezialtalents mit seinem Fokus; nur mit dem Talent Special.
- **Punkte** (`/points`): Psi-Stärke + der Bonus der Drogen (`PsiDrug./bonus`) dieses Charakters
  von heute − die Kosten (`PsiUse.cost`) seiner Einsätze von heute; nie unter 0. „Heute“ ist der
  Tag des Logeintrags (`LogEntry.day`) gleich `Campaign.day`: Jeder neue Tag lädt voll auf (Owner,
  10. Dezember 2026). Einträge ohne Tag zählen nicht.
- **Abgeschirmt** (`Character./shielded`): wer das Talent Telepathy hat oder einen Psi-Schild trägt
  (`shield`).
- Die Kampagnendatei enthält die Psionik am Charakter; beim Import müssen die Talente eindeutig sein
  und ein Untrainierter darf keine haben.

## Talente und Tätigkeiten

Referenzdaten aus SE 24 (`src/data/psionics.json`):
- **`PsiTalent`**, sechs Stück in dieser Reihenfolge: Telepathy, Clairvoyance, Telekinesis,
  Awareness, Teleportation, Special. Je Talent das Kürzel (`short`, drei Zeichen: Tel, Cla, Tlk, Awa,
  Tpt, Spe), der Zielwert im Training (`training`: 5, 6, 6, 7, 9, 9), der Wurf der Erfahrung
  (`practice`: 8, 8, 8, 10, 12, keiner), die Anfangsstufe nach dem Training (`start`: 1, nur
  Teleportation 5) und die Kosten je Reichweite (`rangeCosts`, Close zuerst; Telekinesis fünf Werte
  bis Very Long, Awareness und Special keine).
- **`PsiAbility`**: die 25 Tätigkeiten mit Talent, Stufe, Dauer in Sekunden (`seconds`, leer bei
  ständig und Teleportation), Grundkosten (`cost`), ob sie je Punkt kosten (`perPoint`, Awareness außer
  Suspended Animation), ob die Reichweite dazukommt (`ranged`) und ob sie ständig wirkt (`constant`:
  Shield, Direction).
- **Reichweite** (`PsiRange`): zehn Stufen von Close bis Planetary; die ersten fünf entsprechen der
  `Range` des Kampfs.
- **Erlaubt** ist eine Tätigkeit, wenn der Charakter trainiert ist, das Talent auf ihrer Stufe oder
  höher hat und seine Psi-Stärke (ohne Drogen) mindestens ihre Stufe ist. Shield wirkt ständig, ohne
  Einsatz. Direction kostet nur die Reichweite.

## Die Zweigstelle des Instituts

- **`World.institute`**: ob die Welt eine Zweigstelle hat; leer heißt noch nicht gewürfelt. Nur
  Welten mit Bevölkerung 9 oder mehr haben je eine; für andere bleibt es leer.
- Gewürfelt wird beim ersten **Suchen** auf der Welt (11+, DM +1 je Bevölkerung über 9); die Würfel
  stehen in diesem Suchen (`PsiBranchSearch.branchDice`), das Ergebnis danach an der Welt. Ein späteres
  Suchen würfelt es nicht noch einmal.
- **`World.branch`**: das Feld der Oberflächenkarte, auf dem die Zweigstelle liegt (Owner,
  10. Dezember 2026: „random auf ein Feld der Welt; man muss erstmal hinkommen“). Gesetzt beim
  ersten gelungenen Suchen, das sie findet: ein zufälliges Feld dieser Welt, ⚑ ein Landfeld, ⚑ eines
  mit Stadt, wenn es welche gibt. Hat die Welt noch keine Oberflächenkarte, ⚑ erzeugt die App sie dabei
  zuerst (wie *Globus erzeugen*). Das Feld gehört zur Karte dieser Welt; leer, solange nicht gefunden.
- Prüfung und Training gibt es **nur auf diesem Feld**: Der Aufenthaltsort der Gruppe
  (`Campaign.location`) muss auf `branch` stehen. Hin kommt man wie zu jedem Feld (*Hierhin reisen*).

## Suchen

Ein **Suchen** (`PsiBranchSearch`) gilt einem Charakter (`for`, SC) auf einer Welt (`on`, der
Aufenthaltsort). Begonnen wird es **an der Welt**, als Aktion ihrer Weltkarte (Owner, 10. Dezember
2026: „Das Suchen gehört auf die Welt als Aktion“).
- **Wer sucht, wählt die App** (Owner, 10. Dezember 2026): der lebende SC mit dem besten DM
  (Streetwise + Admin), dessen Suchen auf dieser Welt noch nicht misslang; ⚑ bei Gleichstand der erste
  in der Reihenfolge der SC. Gibt es keinen mehr, geht kein Suchen.
- Nur auf einer Welt mit Bevölkerung 9+, nicht während einer Begegnung, nicht unterwegs; nicht, wenn
  die Gruppe dort schon gefunden hat oder weiß, dass es keine gibt; nicht für einen Charakter, dessen
  Suchen dort schon misslang.
- Wurf: 2D (`dice`) + DM (`dm`: Streetwise + Admin) ≥ `target` (9). `branch` hält fest, ob die Welt
  zu diesem Zeitpunkt eine Zweigstelle hatte.
- *Gelungen* (`/success`): gefunden (`/found`), wenn `branch`; sonst weiß die Gruppe, dass es dort
  keine gibt. *Misslungen*: nur „nicht gefunden“ (Owner, 10. Dezember 2026); dieser Charakter
  sucht dort nicht wieder.
- Gefunden bekommt die Welt ihr Feld der Zweigstelle (`World.branch`, siehe oben). Das „7+, sonst
  liegt sie weit weg“ (SR 57) würfelt die App nicht: Wie weit es ist, zeigt das Feld.
- Danach vergehen 7 Tage (ein `TimePassed` gleich hinter dem Suchen, mit allem, was dabei geschieht).
- **Gefunden** ist die Zweigstelle für die Gruppe, wenn es auf dieser Welt ein gelungenes Suchen mit
  `branch` gibt; dann hat die Welt ihr Feld (`World.branch`).

## Prüfung

Eine **Prüfung** (`PsiTest`) gilt einem Charakter (`for`), der noch keine Psionik hat, auf dem Feld
der Zweigstelle (`World.branch`, die Gruppe steht dort); nicht während einer Begegnung, nicht unterwegs.
Begonnen wird sie als Aktion dieses Felds ⚑, wen sie prüft, wählt man dort.
- *Bezahlt*: Cr 5000 aus der Gruppenkasse, eine Buchung der Art `psionics` (`fee`). Geht nur, wenn
  die Kasse reicht.
- *Frei* (`/free`, wenn `freeDice` da sind): nur bei einer Kasse unter Cr 5000; 10+ auf `freeDice`.
  Misslingt es, gibt es keine Prüfung (`dice` leer, keine PSR) und keine Psionik; ⚑ später darf man
  es erneut versuchen, frei oder bezahlt.
- *PSR* (`/rating`) = `dice` + `dm`, mindestens 0. `dm` ist −Terms (SE 24; Owner, 10. Dezember 2026):
  die Terms des Lebenslaufs (`Career./terms`); ⚑ ohne Lebenslauf ⌊(Alter − 18) ÷ 4⌋ aus dem Alter,
  das der Dialog erfragt.
- Die Prüfung legt die Psionik am Charakter an: `tested` = Tag, `rating` = PSR (höchstens 11).
- Danach vergehen 14 Tage.

## Training

Ein **Training** (`PsiTraining`) gilt einem geprüften, untrainierten Charakter (`for`), auf dem Feld
der Zweigstelle (`World.branch`, die Gruppe steht dort); nicht während einer Begegnung, nicht unterwegs.
Begonnen wird es als Aktion dieses Felds ⚑; ein offenes Training geht von überall weiter (die Zeit ist
schon vergangen).
- *Bezahlt*: Cr 100.000 aus der Kasse (`fee`, Art `psionics`). *Stipendium* (`scholarship`): nur
  bei Psi-Stärke 9+ und einer Kasse unter Cr 100.000; die Buchung nimmt 95 % der Kasse, abgerundet
  (Owner, 10. Dezember 2026).
- Mit der Buchung beginnt das Training: Gleich danach vergehen 112 Tage (4 Monate), und `trained`
  wird der letzte dieser Tage. Die Würfe kommen danach; was der Charakter in den vier Monaten über
  sich lernt, würfelt die App in einem Zug nach.
- **Schritt für Schritt** (Owner, 10. Dezember 2026): Nach jedem Wurf wählt der Spieler das nächste
  Talent unter denen, die noch fehlen; eine Reihenfolge vorab gibt es nicht. Je Talent genau ein Wurf
  (`rolls`, `PsiTalentRoll`), der n-te mit DM −n, Zielwert `training` des Talents.
- **Jeder Wurf wird sofort gespeichert**, wie in der Erschaffung Wurf für Wurf: Gelingt er, hat der
  Charakter das Talent gleich mit seiner Anfangsstufe. Einen Wurf zurücknehmen oder wiederholen geht
  nicht.
- **Offen** (`/open`) ist ein Training mit weniger als sechs Würfen. Schließt man den Dialog vorher
  (oder die App), geht es an der SC-Karte mit *Weiter trainieren* dort weiter, wo es stand, mit
  dem nächsten DM. Ein offenes Training sperrt sonst nichts: Erfahrung, Einsatz und Zeit laufen für
  die schon gewonnenen Talente wie für ein fertiges.

## Erfahrung

Eine **Erfahrung** (`PsiPractice`) würfelt die App ⚑ **von selbst an jedem Monatsende** (siehe
[Schiffe](schiffe.md), *Monat*, *Monatsende*), gleich nach der Monatsabrechnung, je trainiertem SC,
ohne die Toten und Ausgeblendeten.
- Das erste Mal am ersten Monatsende, das mindestens vier Wochen nach `trained` liegt, danach an jedem.
  Überspringt die Zeit mehrere Monatsenden, je Monatsende eine Erfahrung.
- Je Talent mit Erfahrungswurf (`practice`), dessen Stufe unter der Psi-Stärke liegt, ein Wurf
  (`rolls`; DM 0, Zielwert `practice`); gelungen steigt die Stufe um 1. Gibt es kein solches
  Talent, gibt es keinen Eintrag.

## Einsatz

Ein **Einsatz** (`PsiUse`) ist eine Tätigkeit (`ability`) eines Charakters (`for`).
- Er entsteht aus der Probe (`Task` mit `psi`) oder im Kampf (Assault, Awareness). Erlaubt nach
  *Talente und Tätigkeiten*, mit genug Punkten.
- *In der Probe* zuerst die Tätigkeit, dann die Reichweite (Owner, 10. Dezember 2026): `psiRange`
  und `psiPoints` gibt es nur mit gewählter Tätigkeit (`psi`); vorgewählt ist keine Reichweite ⚑.
  Wechselt oder fällt die Tätigkeit, fallen beide weg. Eine Fertigkeit wählen nimmt die Tätigkeit
  zurück, und umgekehrt.
- *Reichweite* (`range`): nur bei Tätigkeiten mit `ranged`, und nur Reichweiten, für die das Talent
  Kosten hat; Teleportation auf einer Welt nur bis Very Distant (SR 60).
- *Punkte* (`points`): nur bei `perPoint`; 1 bis höchstens die Stufe in Awareness, und der erhöhte
  Wert nie über 15 (Enhanced Strength/Endurance).
- *Kosten* (`cost`), festgehalten: Grundkosten (je Punkt mal `points`) + Kosten der Reichweite;
  bei Telekinesis mit Wurfkraft (`throw`) das Doppelte.
- *Special*: ⚑ ein Einsatz ohne `ability`, nur mit dem Talent Special, mit den Kosten, die der Spieler
  angibt.
- *Würfe* (`dice`, `dm`, `target`, `/success`): beim Assault gegen einen Abgeschirmten der Duellwurf,
  bei Teleportation auf Distant die 8+ fürs Stolpern (gelungen heißt dort: gestolpert); sonst leer.
- *Life Detection in der Begegnung*: `minds` hält fest, wie viele NSC der laufenden Begegnung in
  Reichweite waren (Band nach `RangeBand`, Distant und weiter alle), ohne Abgeschirmte.
- Ein Einsatz ist ein Ergebnis und lässt sich deuten.

## Assault

Ein Einsatz der Tätigkeit Assault (Telepathy 10) gegen einen Charakter (`against`).
- *Im Kampf*: ein Zug wie ein Angriff (`Attack` → `PsiUse`), gegen das Ziel des Zugs; die Reichweite
  ist die der Entfernung zum Ziel. Ein NSC mit Assault und genug Punkten nimmt ⚑ ihn statt seiner
  Waffe, wenn ein ungeschirmter SC in Reichweite ist.
- *Ungeschirmt*: gelingt immer, ohne Wurf. *Abgeschirmt*: 7+, DM = Psi-Stärke des Angreifers −
  Psi-Stärke des Ziels (⚑ ohne Psionik 0).
- *Gelungen*: ein Schadenswurf (`DamageRoll` mit `assault`) mit zwei Würfeln und `fixed` 6, verteilt
  nach den [Wundregeln](kampf.md#wunden) wie ein Treffer; ⚑ das Ziel ist **bewusstlos**
  (`/state` mindestens *bewusstlos*), bis eine Heilung *Aufwachen* folgt, auch wenn kein Attribut auf 0
  steht.
- *Tiere* (*Psionic Assaulters*): Der Eintrag des Ereignisses (`EventResult`) greift jeden lebenden SC
  einmal an: je ein Einsatz ohne `for`, mit `by` auf das Ereignis; ⚑ die Psi-Stärke der Tiere ist
  2D + 4, gewürfelt mit dem Ereignis. Ist danach mehr als die Hälfte der Gruppe bewusstlos oder
  schlimmer, bietet das Ereignis ⚑ eine Tierbegegnung mit dem ersten Fleischfresser der Tiertabelle an,
  Startband Medium.

## Awareness

- *Enhanced Strength/Endurance*: erhöht STR bzw. END um `points`. ⚑ In einer laufenden Begegnung
  gilt es bis zu ihrem Ende, sonst für den Tag des Einsatzes. Der erhöhte Wert gilt für alles, was
  STR bzw. END liest (DMs der Waffe, Combat-Schläge, Wunden, Proben, Traglast), nicht für die
  Psi-Stärke. ⚑ Im Kampf kostet es keinen Zug.
- *Regeneration*: heilt `points` Wundpunkte des Charakters selbst; ⚑ je Punkt das Attribut, das gerade
  am niedrigsten steht (bei Gleichstand END, STR, DEX). Die Wunden (`/wounds`) folgen dann aus
  Schadenswürfen, Heilungen und Regenerationen im Log, der Reihe nach. Nicht für andere.
- *Suspended Animation*: ⚑ nur zum Deuten.

## Psi-Schild

`Character.shield`: der *Artificial Psi Shield*, den ein SC trägt, als vierter Platz neben Primär-,
Sekundärwaffe und Rüstung (siehe [Shop](shop.md), *Am SC bleibt nur, was er ausgerüstet hat*). Nur
dieser Gegenstand; Ausrüsten und Ablegen wie bei der Rüstung. Ein NSC trägt ihn, wenn er ihn besitzt.
⚑ Der psionische Köder einer Siren (Köderwurf 12) wirkt nicht auf Abgeschirmte.

## Entdeckung

Die Strafen bei Entdeckung (SE 24) bildet das Modell **nicht** ab (Owner, 10. Dezember 2026:
„Entdeckt lassen wir einfach weg“). Wer will, würfelt sie mit *2W6*; die Tabelle steht in
[`regeln-psionik.md`](../regeln-psionik.md).

## Psi-Drogen

- **Kaufen** (Owner, 10. Dezember 2026: „das mache ich manuell“): Die drei Drogen sind Gegenstände
  (`Item`, Art `drug`): Booster Cr 1000, Double Cr 4000, Special Cr 10.000, ohne TL und ohne Gewicht.
  Der Shop führt sie als eigene **Kategorie Drogen**, auf jeder Welt; gekauft wird wie jeder
  Gegenstand, ins Gruppengepäck. Die Suche nach einem Händler und sein Angebot (SR 61: 8+ nach zwei
  Tagen, Dosen je Droge) würfelt die App nicht: Ob es auf der Welt einen gibt und wie viel er hat,
  entscheidet der Spieler. Einen Händler, den man kennt, legt man als dauerhaften NSC mit der Rolle
  **Drogenhändler** an (`NpcRole.drugDealer`, siehe [Begegnung](begegnung.md), *Rolle eines NSC*;
  in der Liste der Rollen nach *Makler*).
- **Einnahme** (`PsiDrug`): eine Dosis (`drug`) aus dem Gepäck für einen trainierten Charakter. ⚑ Je
  Droge wirkt eine Einnahme am Tag; eine weitere am selben Tag verbraucht die Dosis ohne Bonus.
  `/bonus`: Booster +3, wenn er heute noch keine Punkte ausgegeben hat, sonst +2; Double +6 bzw. +4;
  Special so viel, dass die Punkte 15 erreichen. Der Bonus gilt bis zum nächsten Tag.
- *Special*: 11+ (`lossDice`) senkt die PSR dauerhaft um 1 (`/loss`).
- *Überdosis*: Ist es die dritte Einnahme des Charakters (gleich welche Droge) innerhalb von drei
  Tagen (heute und die zwei Tage davor), 9+ (`overdoseDice`): `/overdose`, bewusstlos und 3D
  Wunden (`DamageRoll` mit `overdose`, drei Würfel); dann 10+ (`saveDice`), sonst PSR −1 dauerhaft.

## Psionik bei NSC

⚑ Wenn die App einen NSC erzeugt (Begegnung, Patron als NSC, NSC aus einer Laufbahn), würfelt sie
2D: bei 12 hat er Psionik. Dann PSR = 2D − Terms (ohne Lebenslauf 2D − 1), mindestens 0; trainiert,
mit sechs Talentwürfen in zufälliger Reihenfolge wie im Training; je gewonnenem Talent die
Anfangsstufe + 1D − 1, höchstens die Psi-Stärke. Nochmals 2D: bei 12 ist er **Informant**
(`Character.informant`). Diese Würfe stehen nicht im Log; der NSC trägt das Ergebnis. Im Editor
lässt sich beides ändern.
