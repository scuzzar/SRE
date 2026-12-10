# Fahrzeuge und Wege

Regeln des [Domänenmodells](../domain-model.md) für diesen Bereich: was das Bild nicht zeigt.
Das Diagramm führt; die Begriffe stehen im Domänenmodell unter *Begriffe*.

![Ausschnitt Fahrzeuge und Wege](../views/logistik.png)

## Fahrzeuge

*freigegeben am 15. November 2026, 2026-11-15.* Grundlage der Logistik auf der Oberfläche: Die App findet
die schnellste Route zwischen zwei Orten einer Welt, auch wenn man dafür ein ATV oder einen
Hubschrauber mieten muss, und die Gruppe fährt sie Tag für Tag ab.
- Ein **Fahrzeug** (`Vehicle`) ist Referenzdaten, wie die Waffe: Ein Gegenstand der Art vehicle
  verweist auf sein Fahrzeug (`Item.vehicle`), so wie eine Waffe auf `Weapon`. **Zu Fuß** ist ein
  Fahrzeug ohne Gegenstand, mit eigener Tabelle; die Gruppe hat es immer.
- **Fahren oder nicht fahren.** Jedes Fahrzeug hat eine Tabelle (`speeds`). Eine Zeile nennt eine
  Geländeart (`on`) **oder** einen Weg (`along`), nie beides, und die Geschwindigkeit in km/h.
  Steht für ein Feld keine passende Zeile, kann das Fahrzeug dort nicht fahren. Mehr Abstufung
  gibt es nicht.
- **Wege.** Straße (`road`): zwei benachbarte Felder derselben Straße (`Road.cells`). Fluss
  (`river`): zwei benachbarte Felder desselben Flusses. Siedlung (`town`): ein Feld mit Stadt oder
  Kleinstadt. Ein Weg kann schneller machen (das Auto auf der Straße) oder ein Feld erst befahrbar
  machen (das Boot auf dem Fluss durchs Land).
- **Anlegen:** Boot und U-Boot haben eine Zeile für Siedlungen (20 km/h, der Hafen): So legen sie in
  einem Küstenort an, und dort steigt man um. Ein reines Wasserfahrzeug (keine Zeile für eine
  Geländeart an Land) fährt aber nie von Land zu Land, also nicht von Ort zu Ort über Land.
- **Anlegen an der Küste** (Owner, 8. Dezember 2026, 2026-12-08c: „Start oder Ziel nicht in Stadt“):
  Ein reines Wasserfahrzeug legt auch an einem **Küstenfeld ohne Siedlung** an und ab, also an einem
  Feld an Land neben Wasser. ⚑ Der Schritt zwischen dem Wasser und diesem Feld geht so schnell wie
  das Anlegen im Hafen (die Zeile für Siedlungen, beim Motor Boat 20 km/h), höchstens so schnell wie
  auf dem Wasser. ⚑ **Kein Tragen über Land:** Hat es an einem solchen Feld angelegt, fährt es von
  dort nur weiter, wenn es dort schon lag (der Start bzw. sein Abstellort) oder einem Fluss folgt;
  sonst steigt man um (meist zu Fuß), und das eigene Boot bleibt dort stehen (siehe *Eigene
  Fahrzeuge bleiben stehen*). So kann ein Boot keine Landenge überqueren, wohl aber an jeder Küste
  absetzen und abholen.
- **Ein Schritt** geht von einem Feld zum Nachbarfeld, etwa 250 km. Führt eine Straße bzw. ein Fluss
  über beide Felder und hat das Fahrzeug eine Zeile dafür, gilt diese. Sonst muss es auf beiden
  Feldern fahren können (Geländeart oder Siedlung), und es gilt die langsamere der beiden; auf einem
  Feld gilt jeweils die schnellste passende Zeile. Dauer des Schritts: 250 km / Geschwindigkeit.
- **Atmosphäre:** Manche Fahrzeuge gehen nur ab einer Atmosphäre der Welt (`atmosphere`):
  Flugzeuge, Hubschrauber und Hovercraft brauchen 4+ (SR 55, 57). Auf anderen Welten stehen sie
  nicht zur Wahl, weder gemietet noch eigene.
- **Werte:** Die Reisegeschwindigkeiten stehen im Regelheft (SR 55–57); welche Geländeart welche
  Geschwindigkeit bekommt, ist ein Vorschlag als Hausregel in `regeln-kampf.md` unter *Fahrzeuge
  und Reisen über Land*. Die Tabelle wird Referenzdaten im Repository.
- **Beispiele:** Ground Car nur auf Straße, Siedlung
  und `settled`; Wheeled und Tracked ATV fast überall an Land, auf der Straße schneller; Motor Boat
  nur auf `water` und Fluss; Hovercraft auf Wasser und flachem Land.
- **Fluggeräte** haben eine Fluggeschwindigkeit (`flight`) und ihre **Landepunkte**, je nach Art
  (Owner, 15. November 2026): Geländearten, auf denen sie überall landen können (`landsOn`;
  Hubschrauber: alles Land), und/oder Hafenklassen (`landsAt`): Sie landen in einer Stadt, deren
  Hafen (`City.port`, Raumhafen A–E, Landeplatz F–H) in der Liste steht (Linienmaschine nur an
  großen Häfen, Doppeldecker auch auf einem einfachen Landeplatz). Sie fliegen gerade von einem
  Landepunkt zum nächsten, ohne Rücksicht auf das Gelände dazwischen; Dauer: Entfernung / `flight`.
  Ein Fahrzeug kann fahren und fliegen (Air/Raft, Grav Belt); dann gilt jeweils das Schnellere.
- **Zuladung** (`cargo`, freigegeben am 8. Dezember 2026, 2026-12-08): wie viel kg ein Fahrzeug lädt; ein eigenes,
  nicht abgestelltes Fahrzeug erhöht damit die Traglast der Gruppe. Regeln in
  [`shop.md`](shop.md#zuladung-der-fahrzeuge).
- **Mieten** (Owner, 15. November 2026): Fahrzeuge mietet man in einer Siedlung, nur bis zum TL der
  Welt. Die Miete je Tag ist **1 % des Kaufpreises** (Hausregel), je angefangenem Reisetag, an dem
  ein gemieteter Abschnitt gefahren wird. Gemietete Fahrzeuge gibt man am Ende ihres Abschnitts
  ab, wo man will.
- **Mieten in besiedeltem Gebiet** (Owner, 9. Dezember 2026, 2026-12-09b: „In besiedeltem Gebiet
  sollte das Mieten von Autos und Booten erlaubt sein. Ohne Stadt 200 % teurer.“): Auch auf einem
  Feld der Geländeart **besiedelt** (`settled`) ohne Siedlung mietet man, aber nur Fahrzeuge, die
  nicht fliegen (Autos, ATVs, Boote …); ein Boot legt dort ab, wo es gemietet wurde. Mietet man
  **nicht in einer Stadt** (`City`), also auf einem besiedelten Feld oder ⚑ in einer Kleinstadt,
  kostet die Miete **200 % mehr** (das Dreifache, Hausregel `rentOutsideCityPercent`). Welcher Preis
  gilt, sagt das erste Feld des Abschnitts (`Leg./rent`): mit Stadt der einfache, sonst der dreifache.
- **Linienverkehr** (freigegeben am 15. November 2026, 2026-11-15c; ersetzt die frühere Regel „wie Miete, nur für die
  Fahrstunden“): ein Fahrzeug **ohne Gegenstand** mit **Fahrpreis** (`fare`) in Cr je Person und
  Fahrstunde; man kauft und mietet es nicht, sondern bezahlt die Fahrt. Zurzeit gibt es nur den
  **Linienflug** (Owner, 15. November 2026):
  - fliegt mit 600 km/h (wie das Fixed Wing Aircraft) zwischen zwei Städten, deren Hafen Raumhafen
    A, B, C oder Landeplatz F ist (`landsAt`), nie in die Pampa;
  - gibt es ab TL 6 (`tl`, weil kein Gegenstand den TL trägt) und ab Atmosphäre 4;
  - kostet **Cr100 je Person und Flugstunde**, für alle lebenden SC (`Leg./fare`); gebucht als
    Fahrpreis (`fare`) am Reisetag, an dem der Flug beginnt (`TripDay.fare`, die Buchung verweist
    wie die Miete auf den Reisetag); reicht die Kasse nicht, geht der Tag nicht;
  - hat keinen Fahrplan: Man fliegt sofort, der Flug ist ein Abschnitt der Fahrt wie jeder andere;
  - erscheint bei den Varianten als „Linienflug“, auch gemischt (Auto zum Flughafen, Linienflug,
    Auto). In der Suche zählt der Fahrpreis wie die Miete gegen die Zeit.
  - **Shuttle** (2026-11-28b; [Highport](oberflaeche.md#highport)): der
    zweite Linienverkehr. Er fliegt nur zwischen einer Stadt mit Raumhafen A oder B (`landsAt`)
    und dem Highport derselben Welt, nie über die Oberfläche (keine `flight`, keine `speeds`;
    ⚑ hat die Welt keine solche Stadt am Boden, landet es auf jedem Feld an Land, Owner, 28. November
    2026, wie beim Landeplatz ohne Hafen;
    `orbit` gesetzt). Er fliegt wie der Small-Craft-Entwurf **Shuttle** (`craft`, 3 G). Fahrpreis
    wie beim Linienflug je Person und Flugstunde (⚑ Cr 100). Kein TL und keine Atmosphäre nötig:
    Wo ein Highport ist, fliegt das Shuttle.
  Bus, Bahn und Fähre kommen vielleicht später.

## Fahrt

*freigegeben am 15. November 2026, 2026-11-15.* Eine Fahrt (`Trip`) ist gespeicherter Stand, weil sie über
mehrere Tage läuft und dazwischen anderes passiert (Rasten, Begegnungen, Ausspielen); sie
übersteht einen Neustart.
- **Vom und zum Highport** (2026-11-28b; Owner: echte Flugzeit). Ein Abschnitt
  kann am Highport beginnen oder enden (`Leg.highport`: `start` bzw. `end`), nur mit einem
  Fahrzeug, das den Orbit erreicht (`Vehicle.orbit`). Sein einziges Feld (`cells`, darum jetzt
  1..*) ist das Feld, an dem er vom Boden abhebt bzw. aufsetzt: beim Shuttle die Stadt mit Hafen,
  bei einem eigenen Grav-Fahrzeug ein beliebiges Feld, auf dem es landen kann.
  - *Strecke*: die Höhe des Highports über dem Boden, die geostationäre Bahn weniger den Weltradius,
    etwa **5,6 Weltradien** (siehe [Highport](oberflaeche.md#highport), *Im Systemflug*).
  - *Dauer*: mit Schub (`craft`) beschleunigt das Fahrzeug die halbe Strecke und bremst die andere
    halbe, `2 × √(Strecke / Beschleunigung)`, ⚑ ohne Schwerkraft gerechnet; sonst Strecke durch
    `flight`. Beispiele für Echo (Größe 5, 22.500 km Höhe): Shuttle etwa 29 Minuten, Speeder
    22 Stunden, Air/Raft und GCarrier 225 Stunden (gut 9 Tage); auf einer Welt der Größe 8: 37
    Minuten, 36 Stunden, 15 Tage.
  - Ein solcher Abschnitt wird wie jeder andere über Reisetage verteilt. ⚑ Unterwegs zum oder vom
    Highport gibt es keinen Begegnungstest; der Standort der Fahrt (`/at`) bleibt das Feld des
    Abschnitts, am Highport selbst ist er leer.
  - *Welche Fahrzeuge* (`orbit`), nach der Fahrzeugtabelle in
    [`regeln-kampf.md`](../regeln-kampf.md): **Air/Raft** ja (dort ausdrücklich „bis in den Orbit“);
    ⚑ **GCarrier** und **Speeder** ja (Grav-Fahrzeuge mit geschlossener bzw. gepanzerter Kabine, die
    Regel nennt den Orbit bei ihnen nicht); **Grav Belt** nein (ein offenes Geschirr, Tage im Vakuum
    wären unsinnig); Flugzeuge, Hubschrauber, Boden- und Wasserfahrzeuge nein (sie brauchen
    Atmosphäre oder Boden); der Linienflug nein; das Shuttle ja. ⚑ Lebenserhaltung (Vakuumanzug im
    offenen Air/Raft) prüft die App vorerst nicht.
- **Planen:** Die Gruppe braucht einen Aufenthaltsort mit Feld oder Stadt. Man wählt auf dem Globus
  ein Ziel auf derselben Welt; die App sucht die schnellste Route aus Abschnitten (`legs`), je mit
  einem Fahrzeug: zu Fuß, eigene Fahrzeuge aus dem Gruppengepäck, gemietete (`rented`) oder
  Linienverkehr. Ein Fahrzeugwechsel geht nur dort, wo man es mieten kann bzw. wo das Fluggerät
  landet. **Varianten wie bei einer Karten-App** (Owner, 15. November 2026): Die App zeigt mehrere
  Routen, je die schnellste ohne Miete (zu Fuß und eigene Fahrzeuge), **immer auch die nur zu Fuß**
  (Owner, 9. Dezember 2026: sonst blieb ab einer Küstenstadt mit eigenem Boot nur das Boot), je mietbarem Fahrzeug die
  schnellste damit (Ground Car mieten, ATV mieten, Hubschrauber mieten …) und **gemischte**, die
  mehrere Mietfahrzeuge nacheinander nehmen, wo sich das lohnt (Auto zum Hafen, Boot, Auto; Auto
  zum Flugplatz, Flug, Auto). Die gemischten wägen Zeit gegen Miete ab, mit vier Gewichten (eine
  Fahrstunde ist 3, 30, 300 bzw. 3000 Cr wert). Je Fahrzeugfolge bleibt die schnellste Variante.
  **Varianten mit eigenen Fahrzeugen stehen immer oben** (Owner, 15. November 2026), darunter die
  übrigen, je die schnellste zuerst. **Bleibt ein eigenes Fahrzeug zurück** (die Gruppe wechselt
  auf ein anderes, siehe *Eigene Fahrzeuge bleiben stehen*), muss das vor dem Losfahren klar sein;
  ebenso bei der laufenden Fahrt für den Rest der Strecke. Jede Variante hat eine Dauer in Tagen
  (`/days`), Fahrstunden und Miete; erst die gewählte wird gespeichert (`Campaign.trip`), die
  Varianten davor nicht.
- **Abschnitt:** Jeder Abschnitt hat seine Felder in Reihenfolge (`cells`; bei einem Flug nur Start
  und Landepunkt), daraus folgen seine Fahrstunden (`/hours`) und seine Miete je Tag (`/rent`). Das
  letzte Feld eines Abschnitts ist das erste des nächsten.
- **Tag für Tag** (wie Zeit vergehen lassen): **Weiterfahren** (siehe *Ein Tag*) fährt die Fahrstunden je Tag
  (Hausregel: **8 Stunden** für alle Fahrzeuge; *Mission on Mithril* rechnet 10 auf einem
  20-Stunden-Tag) oder den Rest bis zur Ankunft, nie weniger. Das ist ein
  Logeintrag `TripDay` mit den gefahrenen Stunden, der Miete des Tages und ob die Gruppe
  angekommen ist; `Campaign.day` wächst um 1, `Trip.hours` um die Stunden. Die Miete geht als
  Buchung `rent` aus der Kasse (`rentFor`). Reicht die Kasse nicht, geht der Tag nicht.
- **Wo die Gruppe ist:** Das Feld der Fahrt (`/at`) ist das letzte ganz erreichte Feld. **Mitten in
  einem Flug** (Owner, 29. November 2026: „das G sollte wandern, so dass man weiß, wo man an diesem
  Tag ist“) ist es das Feld unter dem Fluggerät, auf dem Großkreis zwischen Start und Landepunkt nach
  dem Anteil der geflogenen Stunden; bisher blieb die Gruppe bis zur Landung am Start. Nach jedem
  Reisetag ist es der Aufenthaltsort; der Reisetag bekommt es als Ort. Bei der Ankunft ist der
  Aufenthaltsort das Ziel (Feld oder Stadt) und die Fahrt fällt weg.
- **Begegnungen unterwegs** (Owner, 29. November 2026: „Ich finde, ich sollte selbst entscheiden, wie
  oft Begegnungen gewürfelt werden“; ersetzt die *Begegnungen am Boden* vom 15. November 2026):
  Weiterfahren würfelt **keinen** Begegnungstest mehr. Wann und wie oft unterwegs gewürfelt wird,
  entscheidet der Spieler im Bereich Begegnung, in den Losfahren wechselt; dort stehen die Würfe und
  Weiterfahren nebeneinander. Auf einer Fahrt gilt die Zählung „Wie oft schon“ für **Zufallsbegegnung
  und Tiere** nicht als erfüllt: Man würfelt sie, so oft man will, ohne langes Drücken (siehe
  [Test](begegnung.md#test)). Solange eine Begegnung läuft, fährt man nicht weiter. Reisetage und Tests
  davor stehen weiter im Log; alte Tests nach einem Reisetag bleiben, wie sie sind.
- **Wo ich war:** Reisetage und ihre Tests gelten nicht als Ereignisse eines Ortes, außer man will
  den gereisten Weg sehen (Owner, 15. November 2026); diese Wahl wird nicht gespeichert.
- **Dazwischen:** Zwischen zwei Reisetagen kann man alles tun: Begegnungen würfeln, ausspielen,
  **rasten** mit *Zeit vergehen lassen* (dann vergehen Tage, die Gruppe bewegt sich nicht). Während
  einer laufenden Begegnung fährt man nicht. Stunden innerhalb eines Tages rechnet die App nicht.
- **Abbrechen:** Die Fahrt fällt weg, die Gruppe bleibt auf dem erreichten Feld. Setzt man den
  Aufenthaltsort von Hand oder reist zu einer anderen Welt, fällt die Fahrt ebenfalls weg.
- **Log:** Reisetage lassen sich nicht löschen, wie vergangene Zeit und Reisen.
- **Eigene Fahrzeuge bleiben stehen** (Owner, 15. November 2026): Ein eigenes Fahrzeug fährt
  nur in den Abschnitten mit, in denen es das Fahrzeug ist. Wechselt die Gruppe auf ein anderes
  (sie fliegt, nimmt ein Boot, geht zu Fuß weiter), bleibt es am Anfang des neuen Abschnitts stehen
  (`Possession.leftAt`, mit Feld bzw. Stadt; bis 2026-12-10 `parked`, jetzt ein Fall von
  [Zurücklassen](shop.md#zurücklassen)). Abgestellte Fahrzeuge gehören weiter zum
  Gruppengepäck, fahren aber nicht mit, bis die Gruppe an ihrem Ort ist; dort kann ein Abschnitt
  mit ihnen beginnen, dann fällt `leftAt` weg. Hat die Gruppe mehrere gleiche und stellt nur einen
  Teil ab, wird der Besitz geteilt (je Ort ein Eintrag mit Anzahl). Reist die Gruppe zu einer
  anderen Welt (`Journey`), bleiben alle Fahrzeuge, die nicht abgestellt sind, am Aufenthaltsort
  stehen; mit eigenem Schiff fliegen sie mit und belegen Laderaum (2026-12-10, siehe
  [Zurücklassen](shop.md#zurücklassen)). Der Shop zählt abgestellte Fahrzeuge beim Abzeichen mit; der Globus zeigt sie.
