# Raumkarte und Systemflug

Regeln des [Domänenmodells](../domain-model.md) für diesen Bereich: was das Bild nicht zeigt.
Das Diagramm führt; die Begriffe stehen im Domänenmodell unter *Begriffe*.

![Ausschnitt Raumkarte und Systemflug](../views/raum.png)

## Systemflug

*Stufe 1 des Raumkampfs; freigegeben am 18. November 2026, Kennzeichen 2026-11-18c.* Nach dem
[Konzept Raumkarte und Raumkampf](../konzept-raumkampf.md): Man fliegt mit dem eigenen Schiff um eine
Welt und lernt die Bahnen, noch ohne Gegner und Waffen. Was auf der Raumkarte läuft, heißt
**Systemflug** (`SystemFlight`; Owner, 18. November 2026), auch wenn später gekämpft wird. Regeln aus SR 39–42, *Mayday* und SE 12,
zusammengefasst in [`regeln-schiffe.md`](../regeln-schiffe.md); Abweichungen tragen ⚑, Entscheidungen
des Owners vom 18. November 2026 sind als solche genannt; die übrigen Hausregeln hat er am selben
Tag angenommen.
- **Raumkarte.** Der Raum um eine Welt, in 2D (Owner): die Welt in echter Größe, die
  Sprunggrenzen und die Einheiten mit Spur und Bahnvorschau.
- **Beginnen und beenden** (Owner; seit 2026-12-07e heißt es **Starten** und **Landen**, siehe
  [*Starten und Landen*](#starten-und-landen)). „Systemflug beginnen“ geht nur auf der Raumkarte der Welt, auf
  der die Gruppe ist, und nur mit dem eigenen Schiff (`Campaign./ship`); es legt einen
  `SystemFlight` mit Raumrunde 1 und einer Einheit für das Schiff an. Liegegebühr und Ort des
  Schiffs ändern sich dadurch nicht. Das Schiff startet auf einer Kreisbahn mit dem doppelten
  Weltradius, gegen den Uhrzeigersinn (Owner); bei Größe 0 (Asteroidengürtel) ruhend in 20.000 km
  Abstand. „Systemflug beenden“ entfernt ihn wieder. Es gibt höchstens einen.
- **Die Raumrunde** dauert 1.000 Sekunden (SR 39); ohne Begegnung zehnmal so lang (seit 2026-12-07e,
  siehe [*Starten und Landen*](#starten-und-landen)). Jede Runde: Schubvektoren setzen, „Runde
  ausführen“, die Simulation rechnet die 1.000 Sekunden für alle Einheiten zugleich (Owner:
  gleichzeitig), die Karte spielt sie in etwa zwei Sekunden ab. Danach wird für jede Einheit der
  alte Ort mit Geschwindigkeit an die Spur gehängt, der Schubvektor geleert und die Raumrunde um
  eins erhöht.
- **Zeit** (Owner). Je volle 24 Stunden Dauer (also wenn `/elapsed` ein Vielfaches von 86.400
  Sekunden überschreitet, nach jeweils 86,4 Raumrunden) vergeht ein Tag, genau wie mit „Tage
  vergehen“ im Bereich Begegnung, mit allem, was daran hängt: Logeintrag, Begegnungstests,
  Monatsende. ⚑ Angebrochene Tage verfallen beim Beenden. Sonst schreibt der Systemflug in Stufe 1
  nichts ins Log.
- **Schubvektor** (Owner): einer je Raumrunde, fest im Raum, stufenlos in 0,1 G, höchstens
  `/maxG`; jede Raumrunde beginnt ohne Schub. Ohne Schubvektor fliegt die Einheit ballistisch.
- **Zieleingabe** (Owner, 22. November 2026, wie in *Mayday*): Den Schub gibt man über den Ort, an
  dem die Einheit nach der Runde stehen soll, ausgehend vom Punkt **„ohne Schub“** (wo sie ohne
  Schub stünde); daraus rechnet die App den Schubvektor (mit der echten Schwerkraft angenähert).
  Höchster Schub verschiebt den Endpunkt um ⚑ 5.000 km je G (½ · 10 m/s² · (1.000 s)², weil der
  Schub die ganze Runde gleichmäßig wirkt; in *Mayday* rückt 1 G den Zukunftsmarker um ein Feld,
  10.000 km). Die Geschwindigkeit ändert sich um 10 km/s je G.
- **Physik.** Gespeichert sind Ort (km) und Geschwindigkeit (km/s) in der Ebene, die Welt in der
  Mitte. Die Simulation rechnet in festen Schritten von 10 Sekunden mit *Velocity Verlet*, ohne
  Zufall: gleicher Stand und gleiche Schubvektoren ergeben auf jedem Gerät dieselbe Bahn. 1 G =
  10 m/s² (Supplement 3). Der Schub wirkt während der ganzen Runde gleichmäßig; 1 G ändert die
  Geschwindigkeit je Runde um 10 km/s, wie in SE 12. ⚑ Kein Treibstoffverbrauch für den Schub.
- **Himmelskörper** werden nicht gespeichert, sondern aus der Welt abgeleitet: Radius = Größe ×
  800 km (Durchmesser Größe × 1.600 km), Schwerkraft an der Oberfläche g = Größe ÷ 8 G (SR 22, mit
  Dichte K = 1, Owner), Masse daraus (G·M = g · R²). Die Welt steht still in der Mitte. Größe 0 hat
  keinen Körper und keine Schwerkraft. Monde und Gasriesen kommen mit dem Sternsystem.
- **Aufschlag** (Owner). Kommt eine Einheit unter die Oberfläche der Welt, wird `crashed` gesetzt;
  sie bewegt sich nicht mehr und bekommt keinen Schub. In Stufe 1 hat das keine Folgen für das
  Schiff; Schaden und Verlust kommen mit Stufe 2.
- **Landen** (Owner, 21. November 2026). Trifft eine Einheit mit höchstens 5 km/s (Owner, 21. November 2026; zuerst 1 km/s) gegenüber der
  Oberfläche auf (bei einem Mond mitbewegt gemessen), ist sie gelandet, nicht aufgeschlagen: Der
  Systemflug endet, und die Gruppe ist auf dieser Welt, wie mit „Gruppe platzieren“ (Ankunft:
  Oberfläche und Globus entstehen, falls sie fehlen; das Schiff liegt dort). So erreicht man auch
  einen Mond oder eine Nebenwelt der Raumkarte. Gespeichert wird dafür nichts Neues. An einem Gasriesen landet niemand;
  dort ist langsames Auftreffen Schöpfen (siehe *Treibstoff schöpfen*, 2026-11-21f).
- **Landeautomatik** (Owner, 21. November 2026: von Hand war Landen bei Raumrunden von 1000 s
  kaum zu schaffen). Führt die Bahn eines Schiffs auf die Oberfläche eines Körpers (der tiefste
  Punkt der Bahn um ihn liegt unter der Oberfläche, das Schiff ist höchstens drei Radien über
  ihr) und ist der Weg bis dorthin gerade so lang wie der Bremsweg mit dem höchsten Schub des
  Schiffs, bremst es selbst mit vollem Schub gegen seine Bewegung gegenüber dem Körper; der
  eingestellte Schub ruht so lange. Sinkt es langsamer als 1 km/s, lässt die Automatik es weiter
  sinken, so setzt es sicher unter der Landegeschwindigkeit auf. Reicht der Schub nicht (zu schnell,
  zu schwach gegen die Schwerkraft), schlägt es auf. Gespeichert wird dafür nichts.
- **Treibstoff schöpfen** (freigegeben am 21. November 2026, Kennzeichen 2026-11-21f; Owner, 21. November
  2026). Nach SR 32 kann ein stromlinienförmiges Schiff an einem Gasriesen Treibstoff schöpfen
  (*skimming*), unraffiniert und kostenlos (SR 30 nennt Cr100 je Tonne nur für gekauften).
  - *Eintauchen statt landen*: Ein Gasriese hat keine Oberfläche; die Wolkendecke (sein Radius)
    gilt wie eine. Trifft ein Schiff mit stromlinienförmigem Entwurf (`ShipDesign.streamlined`)
    dort mit höchstens 5 km/s auf (wie beim Landen, auch mit der Landeautomatik), schöpft es:
    Der Tank wird voll (`Ship.fuel` = Tank des Entwurfs), die geschöpften Tonnen kommen zu
    `Ship.unrefined`, und ein Logeintrag `Skimming` hält sie mit Gasriese (`at`) und Schiff fest.
    Ist der Tank schon voll, schöpft es 0 t, und der Logeintrag entfällt.
  - *Danach* fliegt es weiter, der Systemflug endet nicht: ⚑ Das Schöpfen dauert 22 Raumrunden
    (gut 6 Stunden, Hausregel; die SR nennen keine Dauer), um die `round` steigt (damit vergehen
    auch Tage wie sonst), und das Schiff steht danach auf einer Kreisbahn mit doppeltem Radius
    des Gasriesen, gegen den Uhrzeigersinn, über der Stelle, an der es eintauchte. Die Spur
    bekommt einen Punkt an der Stelle des Eintauchens.
  - *Ohne Stromlinie* taucht kein Schiff ein: Am Gasriesen fliegt die Landeautomatik dann nicht
    mit, und jedes Auftreffen ist ein Aufschlag (`crashed`). Die Bahnvorschau zeigt Schöpfen
    (wie die Landung) bzw. den Aufschlag vorher an.
  - *Gekaufter Treibstoff* (Tanken im Bereich Schiff) ist raffiniert und ändert `unrefined` nicht.
  - *Stromlinienform der Standardentwürfe* (Owner, 21. November 2026: aus Book 2 nach Kenntnis
    von Claude, der Owner prüft): Scout/Courier, Free Trader, Subsidized Merchant, Yacht, Patrol
    Cruiser, Safari Ship ja; Subsidized Liner, Mercenary Cruiser, Laboratory Ship nein. Landen
    dürfen vorerst weiter alle Schiffe (SR 32 erlaubt es nur stromlinienförmigen; dafür fehlen
    noch Beiboote).
- **Spur** (`track`): je vergangene Raumrunde ein `TrackPoint` mit Ort und Geschwindigkeit.
  Gespeichert, damit sie einen Neustart übersteht.
- **Demo-Kampagne** (Owner): Sie beginnt mit einem Scout/Courier (Type S) der Gruppe,
  schuldenfrei wie aus dem Ship-Vorteil der Scouts, mit vollem Tank, damit man den Systemflug
  gleich ausprobieren kann (siehe *Demo-Kampagne*).
- **Später** (eigene Änderungen): Raketen, Sand, Small Craft, Ortung, Raumkampf aus einer
  Schiffsbegegnung beim Ankommen; siehe den Stufenplan im Konzept.

## Raumkampf, Stufe 2: Gegner und Laser

(freigegeben am 21. November 2026, Kennzeichen
2026-11-21h). Nach dem
[Konzept](../konzept-raumkampf.md) (Abschnitte 4, 6, 7) und SR 39–42, SE 12–13. Hausregeln tragen ⚑;
der Owner entscheidet sie mit dem Ausprobieren.
- **Ein fremdes Schiff.** Im Systemflug würfelt „Schiffsbegegnung“ auf der *Starship Encounter
  Table* (SE 13, Spalte nach dem Raumhafen der Hauptwelt, DM +2 Marinebasis, +1 Scoutbasis); ohne
  Ergebnis kommt keins. Ein Pirat (P) greift an; sonst entscheidet die Reaktion (2W6, SE 21): 2
  greift an, 3 greift bei 5+ an, 4 bei 8+ (ein weiterer Wurf auf 2W6, `attack`), sonst ⚑ ignoriert
  es die Gruppe. Alles steht im Logeintrag `SpaceBattle` (Würfe, Entwurf, Name, Absicht). ⚑ Zum
  Ausprobieren und als Spielleiter lässt sich ein Schiff auch von Hand wählen (Entwurf und
  Absicht), dann ohne Würfe. Höchstens ein fremdes Schiff zugleich (Stufe 2).
- **Wo es auftaucht** ⚑: 2W6 Raumbänder vom eigenen Schiff entfernt, in der Richtung 1W6 × 60°,
  mit derselben Geschwindigkeit wie das eigene Schiff (von Hand gewählt: 7 Raumbänder voraus). Es
  ist eine Einheit ohne `ship`, mit `design`, `name` (der Name des Entwurfs) und `intent`; seine
  Turrets sind die seines Entwurfs.
- **Wie es fliegt** (Konzept, Abschnitt 6) ⚑: Vor jeder Raumrunde probiert die App 49 Schübe aus
  (ohne Schub sowie 16 Richtungen × ⅓, ⅔ und volle Stärke), rechnet je zwei Raumrunden voraus
  (das eigene Schiff mit seinem gesetzten Schub) und nimmt den besten: *Angreifen* hält 5
  Raumbänder Abstand mit freier Sichtlinie; *Fliehen* möglichst weit weg vom eigenen Schiff;
  *Ignorieren* gibt keinen Schub. Aufschläge sind verboten. Ohne Zufall: gleicher Stand, gleicher
  Schub. Fremde Schiffe landen nicht und schöpfen nicht; trifft eines eine Oberfläche, ist es ein
  Aufschlag.
- **Feuer auslösen** (geändert am 23. November 2026, Kennzeichen 2026-11-23a; vorher 2026-11-21i
  mit dem Flag `fired`; vorher setzte man mit `aim` ein Ziel, und gefeuert wurde beim Ausführen der
  Raumrunde). Die Raumrunde hat im Raumkampf zwei Phasen (`SystemFlight.phase`): **Schub**
  (`thrust`) und **Feuer** (`fire`). Am Ende der Schubphase (**Bewegen**) bewegen sich alle
  Einheiten – die Raumrunde rückt *nicht* weiter, es folgt die Feuerphase; an deren Ende (**End
  Turn**) feuern erst die fremden Schiffe, dann rückt die Raumrunde weiter und jeder Hardpoint darf
  wieder. Ohne Raumkampf
  ist die Raumrunde – wie in Stufe 1 – mit der Bewegung zu Ende (`phase` bleibt `thrust`).
  - In der **Feuerphase** feuert jeder **Hardpoint** jedes eigenen Schiffs, sobald man ihn auslöst,
    sofort auf das gewählte Ziel; der Schaden wirkt gleich. Jeder Hardpoint feuert je
    Raumrunde einmal (`firedTurrets`); andere Hardpoints desselben Schiffs bleiben frei.
  - **Ziel** ist das gewählte fremde Schiff, sonst das erste, das kämpft. Die Zielwahl ist kein
    Spielstand.
  - Ein **angreifendes fremdes Schiff** feuert am Ende der Raumrunde („End Turn“) auf das eigene
    Schiff, wenn es in dieser Raumrunde noch nicht gefeuert hat.
  - **Rückfeuer** (SR 40): Ein fremdes Schiff, auf das gefeuert wird und das in dieser Raumrunde
    noch nicht gefeuert hat, feuert gleich zurück, wenn es noch kann. ⚑ Greift es nicht an, greift
    es ab dann an, wenn es Laser hat, sonst flieht es. Das **eigene Schiff** erwidert Feuer von
    selbst nur mit dem Programm *Return Fire* (`returned`, einmal je Raumrunde); ohne das Programm
    feuert die Gruppe selbst.
- **Laserfeuer**. Jeder Laser jedes Turrets, das nicht ausgefallen ist, würfelt
  einzeln 2W6 + DM, **8+** trifft (SR 40). DM: Pulse Laser −1; Entfernung über 25 Raumbänder −2,
  über 50 −5 (Raumband = Entfernung ÷ 10.000 km, aufgerundet); ⚑ je Computer-Treffer −1. Kein
  Schuss ohne freie Sichtlinie (ein Körper dazwischen) und ⚑ über 90 Raumbänder (Tracking). Dazu die
  Programme in der CPU des Schützen und des Ziels (Stufe 2b, 2026-11-23a): ohne **Target** kein Schuss
  eines Turrets, **Predict** und die Fertigkeit des Gunners (**Gunner Interact**) als DM des Schusses,
  das Ausweichprogramm des Ziels als sein Verteidigungs-DM. Missile Racks und
  Sandcaster starten seit Stufe 3 (siehe unten). Der Schaden einer Salve wirkt erst nach allen ihren
  Würfen.
- **DMs erklären** (freigegeben am 21. November 2026, Kennzeichen 2026-11-21i). Zu jedem Hardpoint
  gehört der Zielwert auf 2W6 (8 − DM) und jeder DM mit seinem Grund (Entfernung mit Raumbändern,
  Pulse Laser, Computer-Treffer, Predict, Gunner, Ausweichen). Jeder Schuss hält
  fest, woraus sein DM kam: `bands` (Entfernung in Raumbändern), `computerHits` (Computer-Treffer
  des Schützen), `predict`, `gunnery`, `evade` und ob es Rückfeuer war (`returnFire`); so erklären
  Würfe und Log den DM auch später noch, wenn sich Schaden und Entfernung geändert haben.
- **Treffer**: Ein Beam Laser macht einen Schadenswurf, ein Pulse Laser zwei; jeder ist 2W6 auf die
  Trefferzone für Starships (SE 12), bei 12 ein kritischer Treffer mit 1W6. Jeder Schuss ist ein
  Logeintrag `SpaceAttack` mit Raumrunde, Schütze, Ziel, Turret, Waffe, Würfeln, DM und den
  Trefferzonen. ⚑ Die Würfe der Trefferzonen stehen nicht im Log, nur ihre Zonen.
- **Schaden** (`ShipDamage`, SR 41) ⚑ ohne Antriebsbuchstaben (die Referenzdaten haben keine):
  jeder Treffer auf Maneuver oder Power Plant senkt `/maneuver` (die G des Antriebs) um 1, auf
  Jump `/jump` um 1, jeweils nicht unter 0; ein kritischer Treffer auf eines davon setzt es auf 0.
  Fuel: das eigene Schiff verliert 10 t Treibstoff (zuerst unraffinierten); Hold: 10 t Fracht.
  Hull: Dekompression, ⚑ ohne Folgen in Stufe 2. Computer: DM −1 auf das eigene Feuer; kritisch:
  keine Laser mehr. Turret: ⚑ ein zufälliges (1W6) Turret, das noch arbeitet, fällt aus
  (`turretsOut`); arbeitet keins mehr, zählt der Treffer wie Hull. Crew (kritisch): die Crew ist
  handlungsunfähig, das Schiff gibt keinen Schub und feuert nicht. Explode (kritisch): das Schiff
  ist zerstört (`/destroyed`). `/disabled`: zerstört, Crew handlungsunfähig, oder ohne Antrieb und
  ohne arbeitenden Laser. Der Höchstschub einer Einheit (`SpaceUnit./maxG`) ist `/maneuver`; ⚑
  eine Reise mit eigenem Schiff springt höchstens `/jump` Parsec.
- **Ende des Raumkampfs** (`SpaceBattleEnd`): das fremde Schiff ist zerstört (*destroyed*, es
  verschwindet) oder kampfunfähig (*disabled*, es treibt als Wrack weiter, Entern kommt mit Stufe
  4); es ist über 90 Raumbänder entfernt (*escaped*, es verschwindet); der Systemflug endet durch
  Landen oder Beenden (*broken*); das eigene Schiff ist zerstört (*lost*). ⚑ Landen und Schöpfen
  sind auch im Raumkampf erlaubt (das Konzept schlug „kein Landen im Kampf“ vor); Landen beendet
  ihn. ⚑ Wird das eigene Schiff zerstört, endet der Systemflug, das Schiff wird ausgeblendet, und
  was aus der Gruppe wird, entscheidet der Owner im Spiel.
- **Demo-Kampagne** ⚑: Ihr Schiff (seit 2026-11-21b eine Yacht) hat auf seinem Hardpoint einen Double Turret mit einem Beam Laser, damit man den Raumkampf
  gleich ausprobieren kann (die Kasse der Demo reicht für keinen Laser).
- **Reparatur** ⚑ (SR 42 nennt 10–120 % des Neuwerts der Baugruppe, die Referenzdaten haben keine
  Baugruppen): in der Werft an einem Raumhafen A oder B, Cr 100.000 je Treffer und Cr 1.000.000 je
  kritischem Treffer, je ausgewähltem Treffer (seit 2026-11-27d auf der Detailseite *Schaden*, siehe
  [Reparatur außerhalb des Kampfs](schiffe.md#reparatur-außerhalb-des-kampfs); Buchung mit
  `shipCost` repair). Ist alles repariert, ist `Ship.damage` leer; ausgefallene Turrets arbeiten wieder.

## Raumkampf, Stufe 3: Raketen und Sand

(freigegeben am 30. November 2026, Kennzeichen 2026-11-30,
[Ausschnitt](../changes/2026-11-30-raketen-und-sand.png)). Nach dem
[Konzept](../konzept-raumkampf.md) (Abschnitt 4, *Waffen*), SR 40–41, SE 12–13 und Supplement 3
(SS3 4–11), zusammengefasst in [`regeln-schiffe.md`](../regeln-schiffe.md#raumkampf). Hausregeln
tragen ⚑; der Owner nickt sie am Ausschnitt ab.

- **Art der Einheit** (`SpaceUnit.kind`, `UnitKind`): `vessel` (Schiff oder Small Craft, wie
  bisher), `missile` (Rakete) oder `sand` (Sandwolke). Raketen und Sandwolken haben kein `ship` und
  kein `design`; `own` sagt, ob sie von der Gruppe kommen, `name` heißt etwa „Rakete 2 der Yacht“.
  Sie haben keinen Schaden, keine Turrets und keinen Schubkreis, den man ziehen könnte.
- **Magazin** (`Turret.loaded`, je Waffe des Turrets in derselben Reihenfolge wie `weapons`; bei
  Lasern 0): Jeder Missile Rack und jeder Sandcaster hält **3** Raketen bzw. Ladungen bereit
  (SR 41, `ShipWeapon.magazine`). Fremde Schiffe halten ihr Magazin an der Einheit
  (`SpaceUnit.loaded`, je Waffe der Turrets ihres Entwurfs), ⚑ beginnen voll und haben keinen
  Vorrat zum Nachladen.
- **Vorrat** (`Ship.missiles`, `Ship.sand`): Raketen und Sandladungen an Bord, aus denen
  nachgeladen wird. Eine Rakete wie eine Sandladung wiegt etwa 50 kg (SR 33): ⚑ je angefangene
  **20** Raketen und Ladungen zusammen belegt der Vorrat **1 t Laderaum** (`Ship./cargo`). Was in
  den Magazinen steckt, zählt nicht (die Feuerleitung des Turrets ist im Entwurf eingeplant). Ist
  der Laderaum voll, lässt sich kein Vorrat kaufen.
- **Munition kaufen** in der Werft (Raumhafen A oder B, wie die Bewaffnung): Rakete
  **Cr5.000**, Sandladung **Cr400** (SR 33; ⚑ die SR gelten vor SS3 und Mayday, die Cr5.600
  nennen), je `ShipWeapon.ammoPrice`. Bar aus der Kasse, Buchung `ship` mit `shipCost` **ammunition**. Gekauftes
  füllt ⚑ zuerst die leeren Plätze der Magazine, der Rest geht in den Vorrat. Ein neu eingebauter
  Rack oder Sandcaster ist leer. Ab Werft: ⚑ Der Patrol Cruiser hat seine zwei Racks voll (je 3) und
  keinen Vorrat.
- **Starten** in der Feuerphase, je Hardpoint einmal je Raumrunde (`launchedTurrets`, getrennt von
  den Lasern in `firedTurrets`, weil die SR Laserfeuer und Ordnance Launch als eigene Phasen
  führen). Beim Start wählt man **Raketen**, **Sand** oder **beides**
  (SR 41: „missiles or sand (or both)“; Mayday verbietet beides, die SR gelten vor): Jeder Rack des
  Turrets mit Munition startet eine Rakete auf das gewählte Ziel, jeder Sandcaster mit Munition
  stößt eine Ladung aus, je Launcher höchstens eine (SR 41). Nötig sind **Launch**
  und **Target** in der CPU (SR 38–39); ⚑ Small Craft starten ohne Programme (sie haben keinen
  Rechner). Die neue Einheit steht am Ort des Schiffs mit seiner Geschwindigkeit und fliegt ab der
  nächsten Bewegung (SR 41). Jeder Start ist ein Logeintrag `OrdnanceLaunch` je Art (Raumrunde,
  Schiff, Turret, Art, Anzahl, Ziel); Raketen und Sand zugleich geben zwei Einträge.
- **Nachladen** in der Feuerphase: Ein Hardpoint füllt einen Rack oder Sandcaster aus dem Vorrat
  wieder auf 3 (SR 41: ein Launcher je Runde); er feuert und startet in dieser Raumrunde nicht mehr
  (er steht dann in `firedTurrets` und `launchedTurrets`). Ohne Vorrat geht es nicht. ⚑ Ohne
  Logeintrag.
- **Rakete im Flug**: Standardrakete **5G6** (Owner, 18. November 2026): höchstens 5 G je
  Raumrunde, zusammen **30 G-Runden** (`burn`, die übrigen G-Runden; jede Raumrunde zieht ihre
  Schubstärke ab). Sie lenkt sich ⚑ selbst auf ihr Ziel (`target`), mit demselben Planer wie die
  NSC-Schiffe: der Schub, der sie in der Bewegung am nächsten ans Ziel bringt. Bei `burn` 0 ist
  **Brennschluss**: Sie fliegt ballistisch weiter, nur die Schwerkraft lenkt sie. Sie verschwindet
  ⚑, wenn ihr Ziel verschwindet oder zerstört ist, beim Aufschlag, nach der Detonation, wenn sie
  abgewehrt ist, oder 90 Raumbänder vom nächsten Schiff entfernt. `launchedRound` ist die
  Raumrunde des Starts.
- **Abfangen** (SS3): Kommt die Rakete ihrem Ziel während der Bewegung auf **2.500 km** nahe, hat
  sie es abgefangen; die Bewegung hält die nächste Annäherung (`interceptKm`) und die
  Relativgeschwindigkeit dort (`interceptSpeed`, km/s) fest, weil die Detonation erst am Ende der
  Feuerphase kommt und dazwischen gespeichert wird. `/contact`: ⚑ nächste Annäherung unter 100 km, und nur in der Bewegung direkt nach dem Start
  (Owner, 30. November 2026, Kennzeichen 2026-11-30c, nach Supplement 3: genau trifft, wer sofort
  abfängt); der Raketentreffer hält dafür die Raumrunde des Starts fest (`MissileStrike.launchedRound`).
  Später abgefangen gibt es 1W Treffer plus Geschwindigkeit, nie doppelt.
  ⚑ Eine Rakete fängt nur ihr Ziel ab, keine andere Einheit.
- **Sandwolke**: ⚑ eine Kugel (in der Ebene ein Kreis) mit **5.000 km** Halbmesser um ihren Ort,
  also ein Raumband Durchmesser; sie treibt ohne Schub mit der Geschwindigkeit des Schiffs beim
  Ausstoß, nur die Schwerkraft lenkt sie, und **verweht nach 6 Raumrunden** (`launchedRound`). Wer
  keinen Schub gibt, bleibt in seiner Wolke; wer schubt, fliegt heraus (Mayday ergibt sich von
  selbst). Mehrere Wolken zählen jede für sich.
- **Sand gegen Laser** (SE 12, SR 40): **−3 je Raumband Sand**, durch das ein Laserschuss geht; ⚑ eine
  Wolke, die die Sichtlinie schneidet, zählt mindestens als ein Raumband, der Weg durch sie wird
  aufgerundet. **Sand schützt nur, wen er umgibt** (2026-11-30d, nach SR 40 und Book 2 ein Verteidigungs-DM
  des Ziels): Eine Wolke, in der der Schütze steht, zählt nicht, außer das Ziel steht mit darin; Wolken um
  das Ziel oder dazwischen zählen. Das gilt auch für Anti-Missile aus der eigenen Wolke. Der Schuss
  hält fest, wie viele Raumbänder Sand im Weg waren (`SpaceAttack.sand`).
- **Sand gegen Raketen** (SS3): Je angefangene 2.500 km, die eine Rakete in der Bewegung durch eine
  fremde Sandwolke fliegt (`sandCrossed`, von der Bewegung gezählt), würfelt sie vor der
  Detonation 2W6; bei **12+** ist sie unschädlich und verschwindet.
- **Abwehr am Ende der Feuerphase** („End Turn“), in dieser Reihenfolge nach dem Laserfeuer der
  fremden Schiffe und dem Rückfeuer, für beide Seiten gleich:
  1. **Anti-Missile** (SR 40): Mit dem Programm in der CPU feuert ⚑ von selbst jeder Laser eines
     Hardpoints, der in dieser Raumrunde noch nicht gefeuert hat, auf eine Rakete, die das eigene
     Schiff abgefangen hat und **im eigenen Raumband** steht (unter 10.000 km); Trefferwurf wie
     ein Laserschuss (8+, DMs wie gegen ein Schiff, ohne Ausweichen der Rakete). Ein Treffer
     zerstört sie. Ein Logeintrag `SpaceAttack` mit `antiMissile` und ohne Trefferzonen; der
     Hardpoint gilt danach als gefeuert.
  2. **ECM** (Owner, 30. November 2026: **7+** wie in den SR 38; vorher 9+ nach SS3): Mit dem Programm in der CPU würfelt das
     Ziel je abfangende Rakete 2W6; bei 9+ verpufft sie folgenlos.
  3. **Sand**: die Würfe aus *Sand gegen Raketen*.
  4. **Detonation** (SR 41): Jede Rakete, die abgefangen hat und noch da ist, macht **1W Treffer**,
     bei Kontakt doppelt so viele, und je volle 30 km/s `interceptSpeed` einen mehr (SS3). Jeder
     Treffer ist ein Wurf auf die Trefferzone des Ziels (Starship oder Small Craft) wie beim Laser.
  Für jede abfangende Rakete ein Logeintrag `MissileStrike` mit Raumrunde, Schütze, Ziel,
  Entfernung (km), Geschwindigkeit (km/s), den Würfen für ECM und Sand, dem 1W und den Trefferzonen;
  `/stopped`: ECM oder Sand hat sie aufgehalten; `/hitCount` folgt aus Würfel, Kontakt und
  Geschwindigkeit. Eine von Anti-Missile zerstörte Rakete bekommt keinen `MissileStrike`.
- **NSC-Schiffe** ⚑: Fremde Schiffe haben alle Kampfprogramme außer dem Ausweichen (siehe
  *Software fremder Schiffe* unten). Ein angreifendes fremdes Schiff startet am Ende der Feuerphase Raketen auf
  das eigene Schiff, solange es Munition hat und das eigene Schiff höchstens **30 Raumbänder**
  entfernt ist (so weit kommt eine 5G6 noch mit Treibstoff); es stößt stattdessen Sand aus, wenn
  eine Rakete der Gruppe es in der nächsten Bewegung abfangen könnte. Der Planer meidet die Nähe
  fremder Raketen (Konzept, Abschnitt 6).
- **Log der laufenden Runde**: Starts, Schüsse und Raketentreffer der laufenden Raumrunde stehen
  im Blatt (Konzept, Abschnitt 7); im Modell sind das die Logeinträge mit derselben Raumrunde, kein
  eigener Stand.
- **Laser auf Raketen** (Owner, 30. November 2026, nach Mayday): Eine fremde Rakete kann in der
  Feuerphase Ziel der Hardpoints sein (antippen auf der Karte oder im Blatt). Der Schuss ist ein
  gewöhnlicher Laserschuss (8+, DMs wie gegen ein Schiff, ohne Ausweichen), braucht Target, und ein
  Treffer zerstört die Rakete (`SpaceAttack` ohne Trefferzonen). Eigene Raketen und Sandwolken sind
  kein Ziel; eine Rakete feuert nicht zurück.
- **Hold-Treffer und Munitionsvorrat** (⚑ Owner, 30. November 2026): Ein Hold-Treffer auf ein eigenes
  Schiff trifft den Munitionsvorrat nach dem Anteil seiner Tonnen am belegten Laderaum (`/cargo`);
  dann sind 10 t Vorrat fort, also bis zu 200 Raketen und Ladungen, zuerst die Raketen. Sonst gehen
  wie bisher 10 t Fracht verloren. Was in den Magazinen steckt, trifft nur ein Turret-Treffer.
- **Small Craft** tragen seit 2026-11-30 auch Racks und Sandcaster (siehe *Umrüsten* in
  [`schiffe.md`](schiffe.md)); ohne Computer setzen sie je Raumrunde nur eine Waffe ein.
- **Noch nicht in Stufe 3**: Raketen aus Bauteilen, Minen (beide nach dem Stufenplan *danach*).

## Bewaffnung fremder Schiffe

(freigegeben am 30. November 2026, Kennzeichen 2026-11-30b,
[Ausschnitt](../changes/2026-11-30b-bewaffnung-fremder-schiffe.png)). Owner, 30. November 2026: Der
Mercenary Cruiser kommt nach SR 37 mit acht leeren Triple Turrets und tat im Raumkampf nichts.
„Kriegsschiffe und Piraten füllen ihre leeren Plätze, aber auch andere Schiffe haben eine Chance pro
Hardpoint, dass etwas drin ist.“

- **Gespeichert an der Einheit** (`SpaceUnit.turrets`): Ein fremdes Schiff hält seine Turrets selbst,
  in der Reihenfolge seiner Hardpoints, mit Magazin (`Turret.loaded`, voll beim Auftauchen). Das
  Magazin an der Einheit (`SpaceUnit.loaded`) entfällt. Einheiten aus Ständen von vorher bekommen beim
  Laden die Turrets ihres Entwurfs.
- **Gewürfelt beim Auftauchen** (⚑): Jeder Hardpoint des Entwurfs, der leer ist (ein Turret ohne
  Waffe oder gar kein Turret), wird gefüllt mit einem **Triple Turret mit Beam Laser, Missile Rack und
  Sandcaster**:
  - **Kriegsschiffe** (Mercenary Cruiser, Patrol Cruiser, Corsair) und **Piraten** (P in der
    Starship Encounter Table) füllen jeden leeren Hardpoint.
  - **Alle anderen** würfeln je leeren Hardpoint 1W: bei **4+** ist er gefüllt, sonst bleibt er leer.
  - Turrets mit Waffen aus dem Entwurf bleiben, wie sie sind (z. B. der Patrol Cruiser). Die Würfe
    stehen nicht im Log, nur das Ergebnis an der Einheit.
- **Ohne Waffe** (⚑): Hat ein fremdes Schiff danach weder Laser noch Racks, greift es nicht an,
  sondern flieht, auch wenn die Begegnung oder die Wahl von Hand „greift an“ sagt.

## Software fremder Schiffe

(Owner, 30. November 2026: zuerst „Alles, was hilft“, aber „Kein Ausweichen“; dann
2026-11-30e: „Die Feinde sollten nicht alle Software haben“, „Die +DM-Software
sollen nur militärische Schiffe haben oder Piraten und max +2 und zufällig mit etwa 10+ DM +1, 12 DM
+2“, „Return Fire und Anti-Missile nur auf Militärschiffen, ECM nur auf 400t-Schiffen. Auch hier
würfeln mit 10+ = hat das System“; freigegeben am selben Tag.) Ein fremdes Schiff hat keinen Rechner im Modell.

- **Immer**: **Maneuver** und **Target** (Pflicht), **Launch** (Raketen und Sand), gleich welcher
  Rechner im Entwurf steht.
- **Gewürfelt beim Auftauchen** (2026-11-30e), gespeichert an der Einheit als ihre Programme
  (`SpaceUnit.programs`, Verweise auf `Software`); die Würfe stehen nicht im Log. Je System 2W6:
  - **Predict** nur **Kriegsschiffe** (Mercenary Cruiser, Patrol Cruiser, Corsair, wie unter
    *Bewaffnung fremder Schiffe*) und **Piraten** (P der Starship Encounter Table): **10–11**
    *Predict-1* (DM +1), **12** *Predict-2* (DM +2), sonst keins. Der DM gilt für jeden ihrer
    Laserschüsse, auch auf Raketen.
  - **Return Fire** nur Kriegsschiffe, bei **10+**: Wird es beschossen, feuert es einmal je
    Raumrunde zurück, auch wenn es schon gefeuert hat.
  - **Anti-Missile** nur Kriegsschiffe, bei **10+**: Seine freien Laser schießen am Ende der
    Feuerphase auf Raketen der Gruppe, die es abgefangen haben und in seinem Raumband stehen.
  - **ECM** nur Schiffe **ab 400 t** (⚑ „400t-Schiffe“ als „ab 400 t“ gelesen), bei **10+**: gegen
    jede Rakete der Gruppe, die es abgefangen hat, 7+.
- Alle anderen fremden Schiffe haben nur die Programme unter *Immer*. Einheiten aus Ständen von vorher
  haben keine gewürfelten Programme.
- **Kein Ausweichen** (Owner): Maneuver/Evade-6 (−5) machte es unverwundbar; so behält es seine
  vollen G.
- Gunner Interact hilft ohne Gunner nicht; ein fremdes Schiff hat keine Schiffspositionen.

## Raumkarte in der Systemkarte

*Freigegeben am 7. Dezember 2026, Kennzeichen 2026-12-07b; ohne Änderung am Bild.
Zoomstufe B aus dem [Konzept Zoomstufen](../konzept-zoomstufen.md); Owner, 7. Dezember 2026.*

- **Der Systemflug bleibt der Raum um eine Welt** (`SystemFlight.world`) mit allem, was oben steht:
  Welt in der Mitte und ruhend, Raumrunde 1.000 Sekunden, Schubvektor, Monde, Landen, Schöpfen,
  Raumkampf. Ein freier Flug durchs System in Raumrunden kommt nicht (Owner: 1 AU bei 1 G sind
  gut 245 Raumrunden); zwischen Welten reist man mit der *Reise im System*.
- **Gezeigt wird er in der Systemkarte**, an der Stelle seiner Welt; die **Raumkarte** ist kein
  eigener Ort mehr. Die Physik rechnet weiter im Bezugssystem der Welt; dass die Welt um den Stern
  läuft, zählt im Systemflug nicht (⚑, wie bisher). Der Knopf „Raum“ entfällt.
- **Nur noch eine Karte** (Owner, 7. Dezember 2026, Kennzeichen 2026-12-07d, ersetzt den Wechsel
  beim Hineinzoomen): Die Systemkarte ist überall linear in km; die Einheiten stehen am Ort ihrer
  Welt plus ihrem Ort im Bezugssystem der Welt, im selben Maßstab. Hineinzoomen wechselt nichts;
  ohne Systemflug gibt es um eine Welt nichts zu steuern. Den Systemflug beginnt **Starten** an der
  Weltkarte der Welt, auf der Gruppe und Schiff sind, oder im Bereich Schiff; die Antwort auf eine
  Sichtung heißt „Zum Flug“. Am Modell ändert das nichts.
- ⚑ **Während eines Systemflugs** ist die Systemkarte an seine Welt gebunden: herauszoomen geht,
  die Zoomstufen *Sektor* und *Globus* sind gesperrt, bis er endet. Beginnt er oder ein Raumkampf,
  fährt die Systemkarte von selbst an die Welt heran.
- Gespeichert wird nichts Neues; `SystemFlight` bleibt, wie er ist.

## Starten und Landen

*Freigegeben am 7. Dezember 2026, Kennzeichen 2026-12-07e; Owner, 7. Dezember 2026: „Wir beginnen keinen
Systemflug mehr oder beenden ihn, wir starten und landen. Das kann vom Schiff oder von der Welt
getriggert werden. Landen erfordert, dass das Schiff in der Nähe ist. Dazu eine 10× schnellere
Runde, wenn keine Begegnung herrscht.“* Ausschnitt
[`changes/2026-12-07e-starten-und-landen.png`](../changes/2026-12-07e-starten-und-landen.png).

- **Starten** legt den Systemflug an wie bisher „Systemflug beginnen“ (Welt der Gruppe, eigenes
  Schiff, Kreisbahn mit doppeltem Weltradius). Auslösen kann man es an der Weltkarte der Welt, auf
  der Gruppe und Schiff sind, und im Bereich Schiff.
- **Landen** ersetzt „Systemflug beenden“: Die Einheit der Gruppe setzt auf der Welt des
  Systemflugs auf, genau wie beim Aufsetzen mit höchstens 5 km/s (*Landen* oben): Der Systemflug
  endet, die Gruppe ist auf dieser Welt wie mit „Gruppe platzieren“, ihr Schiff liegt dort (mit
  Wahl des Landeplatzes, wo die Welt eine braucht); was ohne die Gruppe noch fliegt, ist danach in
  der Umlaufbahn, wie bisher beim Beenden. Auslösen kann man es im Bereich Schiff und an der
  Weltkarte der Welt des Systemflugs. Angebrochene Tage verfallen wie bisher.
- **Nähe** (Owner: „wenn es auf ihr mit 10 Kampfrunden Schub landen könnte“). Landen ist frei,
  wenn die Einheit der Gruppe mit ihrem höchsten Schub binnen 10 Raumrunden zu 1.000 Sekunden
  (10.000 s) auf der Oberfläche zur Ruhe kommen könnte. ⚑ Gerechnet wird vereinfacht, ohne
  Schwerkraft und auf gerader Linie: erst die ganze Geschwindigkeit gegenüber der Welt mit vollem
  Schub abbauen (Dauer v ÷ a, dabei treibt sie um v² ÷ 2a weiter), dann vom Stillstand aus den
  übrigen Abstand bis zur Oberfläche mit halbem Weg Schub und halbem Weg Bremsen (Dauer 2·√(s ÷ a));
  beides zusammen höchstens 10.000 s. Eine aufgeschlagene Einheit liegt schon auf der Welt und darf
  immer landen. Ist es zu weit, sagt der Knopf, wie viele Raumrunden es bräuchte. Seit 2026-12-07g
  zählen Raumrunden der laufenden Länge, und gelandet wird auf jeder Welt der Szene (*Landen auf jeder
  Welt um den Flug*).
- **Lange drücken auf Landen geht immer** (Owner): auch zu weit weg, auch im Raumkampf (der dann
  abgebrochen ist, wie bisher beim Beenden). Das ist das frühere „Systemflug beenden“, nur dass die
  Gruppe danach auf der Welt des Systemflugs ist.
- **Die schnelle Raumrunde** (Owner: echte Physik). Ist kein fremdes Schiff im Systemflug (keine
  Begegnung, kein Raumkampf), dauert eine Raumrunde 10.000 statt 1.000 Sekunden. Alles rechnet
  damit wie sonst: Der Schub wirkt die ganze Runde, die Zieleingabe verschiebt den Endpunkt um
  500.000 km je G (½ · 10 m/s² · (10.000 s)²), die Geschwindigkeit ändert sich um 100 km/s je G;
  Landeautomatik, Schöpfen (⚑ weiter 22 Raumrunden, nun zu 1.000 s gerechnet: gut 6 Stunden) und
  Andocken gelten wie bisher. Taucht ein fremdes Schiff auf, ist die nächste Raumrunde wieder
  1.000 Sekunden lang. Die Raumrunde zählt in beiden Fällen um eins weiter.
- **Dauer gespeichert** (`SystemFlight.elapsed`, ersetzt das abgeleitete `/elapsed`): Sekunden seit
  dem Start; jede Bewegung zählt die Länge ihrer Raumrunde dazu, das Schöpfen seine 22.000 s.
  Weil die Runden verschieden lang sind, lässt sie sich nicht mehr aus der Raumrunde rechnen.
  Ältere Spielstände bekommen beim Laden den alten Wert ((Raumrunde − 1) × 1.000, in der
  Feuerphase plus 1.000). Je volle 24 Stunden vergeht ein Tag wie bisher.

## Springen aus dem Systemflug

*Vom Owner vorgegeben am 7. Dezember 2026, Kennzeichen 2026-12-07f, ohne Änderung am Bild: „Die
Sektorkarte sollte immer offen sein. Auch springen sollte möglich sein, außer in einer Begegnung muss
man die Einflusssphäre verlassen, um springen zu können.“*

- **Der Sektor ist im Systemflug offen.** Man kann zum Sektor wechseln, ohne zu landen; der Flug
  läuft weiter und *System* führt zu ihm zurück. Der Globus bleibt gesperrt, bis das Schiff gelandet
  ist.
- **Springen** geht aus dem Systemflug mit dem eigenen Schiff: im Sektor das Ziel wählen, „Hierher
  reisen“, dann reisen. Es gilt alles, was beim Sprung von der Welt gilt (Reichweite, Treibstoff,
  Beiboote an Bord, Kabinen, Lebenserhaltung), aber es gibt keinen Wurf auf eine Begegnung beim
  Start, und der Systemflug endet. Passagen gibt es im Systemflug nicht (erst landen).
- **Ohne Begegnung kein DM** (Owner: „wir gehen davon aus, dass man vorher aus dem Bereich fliegt“):
  Der Sprung zählt keinen DM der Sprunggrenzen, gleich wo das Schiff ist. Der DM +1 für
  unraffinierten Treibstoff bleibt.
- **In einer Begegnung** (ein fremdes Schiff im Flug, das nicht kampfunfähig ist) springt das Schiff
  erst, wenn es die **Einflusssphäre** verlassen hat: weiter als **100 Durchmesser** von jedem
  Körper der Szene (Welt in der Mitte und ihre Monde). Bis dahin sagt die Sperre, wie viele km noch
  fehlen. Auch dann zählt kein DM der Sprunggrenzen. Ein fremdes Schiff bleibt zurück (Ausgang
  *abgereist*), wie bisher bei der Weiterreise.
- **Die unterbrochene Reise** („Springen nach …“ nach einer Begegnung beim Start) folgt denselben
  Regeln; der frühere DM +5/+15 nahe an einem Körper entfällt.
- Die Reise im System bleibt im Flug gesperrt („Erst landen, dann reisen.“).

## Landen auf jeder Welt um den Flug

*Vom Owner am 7. Dezember 2026 als Fehler gemeldet, Kennzeichen 2026-12-07g, ohne Änderung am Bild: „Im
Systemflug ist landen quasi unmöglich. Außerdem kann ich keine Welten auswählen, die im Schubkreis
sind.“* Nach einer einzigen schnellen Raumrunde mit vollem Schub fliegt das Schiff mit rund 80 km/s
je G; allein das Abbremsen dauerte dann mehr als 10 Raumrunden zu 1.000 s.

- **Die Nähe zählt in Raumrunden der laufenden Länge.** Ohne Begegnung ist „Landen“ frei, wenn das
  Schiff binnen 10 Raumrunden zu 10.000 s landen könnte, in einer Begegnung wie bisher binnen 10 zu
  1.000 s (die Rechnung wie unter *Starten und Landen*). Ohne Begegnung kann man damit praktisch von
  überall in der Szene landen, so wie man von überall springt (*Springen aus dem Systemflug*).
- **Gelandet wird auf jeder Welt der Szene** mit Oberfläche: der Welt in der Mitte und ihren Monden,
  nicht auf Gasriesen, Gürteln und Ringen. Die Gruppe ist danach auf dieser Welt, ihr Schiff liegt
  dort, wie beim Landen auf der Welt des Flugs.
- **„Landen“ im Bereich Schiff** landet auf der Welt der Szene, die am schnellsten erreichbar ist,
  und nennt sie („Landen auf Kessra“); an der Weltkarte einer Welt der Szene landet es auf dieser.
- **Aufgeschlagen** liegt die Einheit auf der Welt, die ihr am nächsten ist; nur dort kann sie landen.

## Schnelle Raumrunde umschalten

*Vom Owner am 7. Dezember 2026 gewünscht und **freigegeben**, Kennzeichen 2026-12-07i: „Zweite
Sache, die man da gut umschalten könnte: zwischen der 10-fach- und der Einfach-Variante.“* Ausschnitt
[`changes/2026-12-07i-schnelle-runde-umschalten.png`](../changes/2026-12-07i-schnelle-runde-umschalten.png).

- **`SystemFlight.slow`** (neu, gespeichert): fehlt es, gilt ohne Begegnung die schnelle Raumrunde zu
  10.000 s wie bisher (*Starten und Landen*); ist es gesetzt, dauert auch ohne Begegnung jede Raumrunde
  1.000 s. Man schaltet es im Flug um, es bleibt über das Speichern hinaus.
- **In einer Begegnung** dauert die Raumrunde immer 1.000 s, gleich was gewählt ist; ist sie vorbei,
  gilt wieder die Wahl.
- Alles, was an der Länge der Raumrunde hängt, folgt ihr: Zielkreis, Vorschau, die Nähe zum Landen
  (*Landen auf jeder Welt um den Flug*).
