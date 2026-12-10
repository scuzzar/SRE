# Shop, Kasse und Besitz

Regeln des [Domänenmodells](../domain-model.md) für diesen Bereich: was das Bild nicht zeigt.
Das Diagramm führt; die Begriffe stehen im Domänenmodell unter *Begriffe*.

![Ausschnitt Shop, Kasse und Besitz](../views/shop.png)

## Gruppengepäck und Traglast

Die Gruppe hat ein gemeinsames Gepäck
(`Campaign.stash`), Besitz wie bisher am Charakter: je Gegenstand höchstens ein Eintrag mit
Anzahl.
- **Am SC bleibt nur, was er ausgerüstet hat**: seine Primärwaffe, seine Sekundärwaffe und die
  Rüstung, die er trägt, je mit Anzahl 1. Alles andere liegt im Gepäck: Magazine, Werkzeug,
  Medical Kit, Passagen, Fahrzeuge, Beute, Jagdbeute, abgelegte Waffen und Rüstungen. NSC behalten
  ihren eigenen Besitz (man nimmt ihn als Beute).
- **Ausrüsten und ablegen**: Eine Waffe aus dem Gepäck oder von einem anderen SC wird Primär- oder
  Sekundärwaffe eines SC, eine Rüstung seine getragene Rüstung. Sie wandert dabei an ihn (Anzahl im
  Gepäck − 1); was er an dieser Stelle vorher hatte, kommt ins Gepäck. Ablegen legt sie ins Gepäck.
  Für die Waffe in der Hand gilt die Regel unter *Waffe in der Hand*. In der Ansicht geht das per
  Ziehen auf die Stelle (Maus oder Finger) oder per Auswählen.
- **Schuss**: Eine Schusswaffe nimmt ihre Schuss mit (`rounds`). Liegt dieselbe Schusswaffe
  mehrfach im Gepäck, gilt die Zahl für die zuletzt abgelegte; rüstet man eine aus, hat sie diese
  Zahl.
- **Last** (`/load`, kg): das Gewicht von allem im Gepäck und aller ausgerüsteten Waffen der
  lebenden SC. Nicht dazu zählen Rüstungen (außer dem Vacc Suit, getragen oder im Gepäck), der
  Dagger, Fahrzeuge, Small Craft, Schiffe, Passagen und Mitgliedschaften (SR 22, SE 5); Gegenstände
  ohne Gewicht zählen 0.
- **Traglast** (`/capacity`, kg): die Summe der STR (UPP, ohne Wunden) aller lebenden SC, mal dem
  Anteil für die Größe des Aufenthaltsorts (SE 5: Größe 8 = 100 %, je Stufe darunter +12,5 %,
  darüber −12,5 %); ohne Aufenthaltsort oder ohne Welt 100 %. Dazu kommt die Zuladung der eigenen
  Fahrzeuge (siehe *Zuladung der Fahrzeuge*).
- **Belastung** (`/burden`, Hausregel nach SE 5 und SR 22, für die ganze Gruppe statt je Person):
  0 bis zur Traglast; 1 bis zum Doppelten; 2 darüber. Belastete SC zählen STR, DEX und END um die
  Belastung niedriger (mindestens 1), wie verwundete Werte, für Wunden und Bewusstlosigkeit; die Ansicht zeigt
  Last und Traglast als Balken. Wer tot ist oder ausgeschieden, trägt nichts.
- **Ältere Spielstände**: Alles, was ein SC besitzt und nicht ausgerüstet hat, kommt ins Gepäck;
  gleiche Gegenstände zählen zusammen.

## Zurücklassen

*freigegeben am 10. Dezember 2026, Kennzeichen 2026-12-10, mit den Hausregeln ⚑; die Fragen hat der
Owner einzeln beantwortet.* Der Owner: „Man sollte Gegenstände in Feldern und in seinem Schiff ablegen können. Auch
sollte das Zurücklassen eines Fahrzeuges darüber geregelt werden.“ Das Wort *ablegen* ist schon
vergeben (eine Waffe oder Rüstung vom SC ins Gepäck, siehe *Gruppengepäck und Traglast*), darum heißt
es hier **zurücklassen**.
- **Was.** Jeder Besitz aus dem Gruppengepäck, ganz oder ein Teil der Anzahl: Magazine, Beute,
  Jagdbeute, Werkzeug, abgelegte Waffen, Fahrzeuge … Was ein SC ausgerüstet hat, legt er erst ab.
  NSC lassen nichts zurück (ihr Besitz bleibt bei ihnen).
- **Wo.** Entweder **an einem Ort der Oberfläche** (`Possession.leftAt`, ein Ort mit Welt und Feld
  bzw. Stadt): dort, wo die Gruppe gerade ist; sie braucht einen Aufenthaltsort mit Feld oder Stadt.
  Oder **in einem eigenen Schiff** (`Possession.leftIn`, auch einem Small Craft, nicht ausgeblendet),
  wenn die Gruppe **beim Schiff** ist (Owner): Das Schiff liegt an ihrem Aufenthaltsort (gleiche Welt
  und Feld bzw. Stadt, auch am Highport), oder die Gruppe sitzt darin, auch im Systemflug. Nie
  beides; fehlen beide, ist der Besitz bei der Gruppe.
- **Teilen.** Wie beim Abstellen: Bleibt nur ein Teil zurück, wird der Besitz geteilt, je Ort bzw.
  Schiff ein Eintrag mit Anzahl. Gleiches am selben Ort zählt zusammen. Eine Schusswaffe nimmt ihre
  Schuss (`rounds`) mit.
- **Gehört weiter der Gruppe.** Zurückgelassenes bleibt im Gruppengepäck (`Campaign.stash`), zählt
  aber nicht zur Last (`/load`), und ein zurückgelassenes Fahrzeug nicht zur Traglast (siehe
  *Zuladung der Fahrzeuge*). Man kann es nicht ausrüsten, nicht verkaufen und nicht benutzen
  (kein Magazin zum Nachladen, kein Medical Kit), bis man es abholt.
- **Abholen.** Ist die Gruppe am Ort bzw. beim Schiff, holt sie Zurückgelassenes ganz oder teilweise
  zurück; `leftAt` bzw. `leftIn` fällt weg und es zählt mit dem übrigen Gepäck zusammen.
- **Im Schiff reist es mit.** Was im Schiff liegt, ist, wo das Schiff ist: bei Sprung, Reise im
  System und Systemflug fliegt es mit, und es liegt im Beiboot, solange dieses an Bord ist.
- **Platz im Schiff** (`Ship./stowage`, Tonnen; Owner: „Es sollte ein Kontingent geben, das in die
  Kabine kommt. Sagen wir mal 0,5 t. Alles darüber – also auch Fahrzeuge – belegt Laderaum. Das gilt
  auch, wenn man die Dinge im Inventar hat.“):
  - Gezählt wird, was im Schiff zurückgelassen ist, und das **Gepäck der Gruppe, solange sie beim
    Schiff ist** (alles, was weder an einem Ort noch in einem anderen Schiff liegt, auch das, was die
    SC ausgerüstet haben). ⚑ Ist die Gruppe bei mehreren eigenen Schiffen zugleich (Mutterschiff und
    gelandetes Beiboot am selben Ort), zählt ihr Gepäck in dem, in dem sie sitzt, sonst im aktiven
    Schiff (`Campaign./ship`).
  - **Wie viel:** ein Fahrzeug mit seiner Tonnage (`Vehicle.tons`, je Stück), jeder andere Gegenstand
    nach Gewicht, 1000 kg = 1 t (Owner); Gegenstände ohne Gewicht zählen 0.
  - **Kontingent:** 0,5 t je Schiff (Owner, auch im Beiboot) kommen in die Kabine und kosten nichts;
    `/stowage` ist alles darüber (mindestens 0).
  - `/stowage` belegt Laderaum wie Fracht: Freier Laderaum ist jetzt Entwurf minus Beiboote im
    Laderaum minus `/cargo` minus `/stowage` (siehe [Handel](handel.md)).
  - **Zu voll ist nur eine Warnung** (Owner): Die App zeigt den überladenen Laderaum rot, verbietet
    aber weder Abflug noch Ins-Schiff-Legen. Fracht kaufen und laden geht weiter nur, soweit Laderaum
    frei ist (wie bisher), jetzt gerechnet mit `/stowage`.
- **Fahrzeuge** sind ein Fall davon (das frühere `Possession.parked` heißt jetzt `leftAt`):
  - Die Fahrt stellt ein eigenes Fahrzeug weiter von selbst ab, wenn die Gruppe wechselt (siehe
    [Eigene Fahrzeuge bleiben stehen](logistik.md#fahrt)); jetzt lässt es sich auch von Hand
    zurücklassen und abholen.
  - **Tonnage** (`Vehicle.tons`) nach SE 11: Wheeled und Tracked ATV je 10 t, Air/Raft 4 t,
    Speeder 6 t, GCarrier 8 t. ⚑ Hausregel für die übrigen: Ground Car 4 t, Motor Boat 10 t,
    Hovercraft 10 t, Submersible 20 t, Primitive Biplane 6 t, Helicopter 10 t, Fixed Wing Aircraft
    30 t, Grav Belt 0,1 t. Zu Fuß, Linienflug und Shuttle haben keine.
  - **Herausholen** (Owner): Ein Fahrzeug im Schiff holt man heraus, wo das Schiff gelandet ist (Feld
    oder Stadt) oder am Highport angedockt hat; am Highport nur ein Fahrzeug, das den Orbit erreicht
    (`Vehicle.orbit`). Nicht aus der Umlaufbahn. Die Suche der Fahrt rechnet es wie ein abgestelltes
    Fahrzeug am Ort des Schiffs.
  - **Reise zu einer anderen Welt mit eigenem Schiff** (Owner): Eigene Fahrzeuge im Gepäck, die nicht
    zurückgelassen sind, **fliegen mit**; sie bleiben im Gepäck der Gruppe und belegen Laderaum (siehe
    *Platz im Schiff*). Wer sie nicht mitnehmen will, lässt sie vorher am Boden zurück. Ohne eigenes
    Schiff (Passage) bleiben sie wie bisher am Aufenthaltsort stehen (`leftAt`).
- **Schiff weg** (Owner): Wird das Schiff **verkauft**, kommt, was darin liegt, zurück ins Gepäck der
  Gruppe (sie ist beim Verkauf am Schiff). Wird es **zerstört**, ist es verloren (der Besitz fällt
  weg).
- **Anzeige.** Das Gepäck zeigt Zurückgelassenes getrennt mit seinem Ort bzw. Schiff; der Globus
  markiert Felder, auf denen etwas liegt (bisher nur abgestellte Fahrzeuge), und der Bereich Schiff
  zeigt, was im Schiff liegt, und den Platz im Laderaum. Wie genau, steht im GUI-Handbuch unter
  [*Gepäck: Zurücklassen und Abholen*](../gui-handbuch.md#gepäck-zurücklassen-und-abholen).
- **Ältere Spielstände:** `parked` wird `leftAt`.

## Zuladung der Fahrzeuge

*freigegeben am 8. Dezember 2026, 2026-12-08, mit den Hausregeln ⚑.* Der Owner: Fahrzeuge sollen
Traglast hinzufügen.
- Ein Fahrzeug hat eine **Zuladung** (`Vehicle.cargo`, kg) aus der Spalte „Plätze“ der
  Fahrzeugtabelle (SR 55–57): Primitive Biplane 100, Fixed Wing Aircraft 5000, Helicopter 500,
  Air/Raft 4000, GCarrier 2000, Speeder 100, Motor Boat 10 000, Submersible 30 000, Hovercraft 3000.
  ⚑ Ground Car, Wheeled und Tracked ATV nennen dort nur Sitze; Hausregel: Ground Car
  250 kg, Wheeled und Tracked ATV je 1000 kg. Zu Fuß, Grav Belt, Linienflug und Shuttle haben keine
  (fehlt: 0).
- **Traglast**: Jedes eigene Fahrzeug im Gruppengepäck, das **nicht abgestellt** ist
  (`Possession.leftAt` und `leftIn` fehlen, 2026-12-10; vorher `parked`), erhöht die Traglast um seine Zuladung, je Stück (Anzahl des Besitzes).
  Abgestellte Fahrzeuge tragen nichts, bis die Gruppe sie wieder abholt. **Gemietete Fahrzeuge und
  Linienverkehr zählen nicht** (Owner, 8. Dezember 2026).
- ⚑ Die Zuladung gilt unabhängig von der Schwerkraft; nur die STR der SC wird nach der Größe der Welt
  umgerechnet.
- Ohne lebenden SC bleibt die Belastung 0, auch mit Fahrzeug (es fährt niemand).

## Kauf einer Waffe

Kauft man eine Waffe für einen SC, wird sie seine
Primärwaffe und er nimmt sie in die Hand; seine bisherige Primärwaffe kommt ins Gepäck, die
Sekundärwaffe bleibt. Weitere Stück derselben Waffe gehen ins Gepäck.

## Kauf einer Rüstung

Kauft man eine Rüstung für einen SC, trägt er sie
gleich (`wears`); seine bisherige Rüstung kommt ins Gepäck. Die Frage „anlegen?“ entfällt.
Weitere Stück gehen ins Gepäck.

## Gruppenkasse

Die Gruppe hat ein gemeinsames Konto. Sein Stand (`/funds`) ist die Summe aller
Buchungen (`bookings`), in der Reihenfolge, in der sie entstanden sind; eine neue Kampagne beginnt
mit Cr 0 und ohne Buchung.
- Jede Buchung hält Zeitpunkt, Art (`kind`) und Betrag (`amount`, ganze Cr, positiv für Geld in
  die Kasse, negativ für Geld hinaus) fest, dazu freiwillig einen Text (`text`, z. B. „Belohnung
  von Dr. Halvek“).
- *Einnahme* (`income`) und *Ausgabe* (`expense`) gibt man frei ein, mit Betrag und Text.
- *Einzahlung* (`deposit`) nimmt Credits eines Charakters (`for`) in die Kasse, *Auszahlung*
  (`payout`) gibt Geld aus der Kasse an einen Charakter; seine `credits` ändern sich um denselben
  Betrag. Ein Charakter zahlt nie mehr ein, als er hat.
  Das Geld aus der Charaktererschaffung zahlt ein neuer SC von selbst ein (siehe
  [Erschaffung](erschaffung.md#charaktererschaffung), *Das Geld geht in die Gruppenkasse*).
- *Kauf* (`purchase`) und *Verkauf* (`sale`) siehe [Shop](#shop).
- Die Kasse wird nie negativ: Ausgabe, Auszahlung und Kauf gehen nur bis zum Stand. Einnahme,
  Einzahlung und Verkauf bringen Geld in die Kasse.
- Buchungen werden nur angehängt, nie geändert oder gelöscht; einen Fehler bucht man zurück
  (eine Gegenbuchung mit dem umgekehrten Betrag).
- Die Kampagnendatei enthält Aufenthaltsort und Buchungen; beim Import muss jede Buchung zu ihrer
  Art passen und die Kasse nach keiner Buchung negativ sein.

## Shop

Im *Shop* kauft die Gruppe auf ihrem Aufenthaltsort ein, aus der Gruppenkasse,
und zwar nur in einer **Stadt** auf der Welt der Gruppe (2026-11-17). Das Angebot ist gegliedert in
Waffen, Rüstung, Fahrzeuge, Sonstiges (Ausrüstung, Passagen); dazu Verkauf.
- **Angebot** (`/offer`): jeder Gegenstand aus der Liste mit Preis, dessen TL höchstens der TL der
  Welt ist (S. 23: „TL is the minimum technological level at which the item is available“), ohne
  Schiffe und Mitgliedschaften. Auch Waffen, die auf der Welt verboten sind, kann man kaufen, aber
  der Shop warnt: Eine Waffe ist verboten, wenn das Gesetz der Welt mindestens `law` ist (S. 14);
  ihr Magazin ebenso. Der Shop zeigt das bei der Waffe („verboten ab Gesetz 5“) und fragt beim Kauf
  nach.
- Die Verbote nach S. 14: ab 1 Body Pistol; ab 2 Laser Carbine und Laser Rifle; ab 3 Automatic
  Rifle; ab 4 Submachinegun; ab 5 Automatic Pistol und Revolver; ab 6 alle übrigen Schusswaffen
  außer der Shotgun (Carbine, Rifle); ab 7 Shotgun; ab 8 alle Klingen außer dem Dagger; ab 9
  (Waffen außerhalb der eigenen Wohnung verboten) auch Dagger, Club und Cudgel. Rüstungen und alles
  andere verbietet das Gesetz nicht.
- **Preis** ist der Preis aus den Charts, ohne Aufschlag: Classic Traveller kennt für Ausrüstung
  keine Preisänderung je Welt; die Preis-DMs auf S. 22 gelten nur für Handelsgüter in Tonnen.
- **Kaufen**: Man wählt einen Gegenstand, eine Anzahl (1 oder mehr; mit `once` genau 1) und den
  Charakter, der ihn bekommt (einen Lebenden). Der Kauf ist eine Buchung `purchase` mit
  `amount` = −Preis × Anzahl, `bought` (Gegenstand), `count` (Anzahl), `for` (Charakter) und
  `in` (die Welt). Er geht nur, wenn die Kasse reicht. Waffen und Rüstungen rüstet der gewählte
  SC aus (siehe [Kauf einer Waffe](#kauf-einer-waffe), [Kauf einer Rüstung](#kauf-einer-rüstung)), `for` ist er; alles andere kommt ins
  Gruppengepäck, `for` fehlt.
- **Verkaufen**: Auf dem Aufenthaltsort verkauft ein Lebender Gegenstände aus seinem Besitz, die
  einen Preis haben (ohne Schiffe und Mitgliedschaften), auch verbotene und solche über dem TL der
  Welt. Man wählt Charakter, Gegenstand und Anzahl (höchstens, was er hat) und den Erlös je Stück:
  vorgeschlagen ist der halbe Preis der Charts, abgerundet auf ganze Cr; man kann ihn ändern
  (ganze Cr, mindestens 1). Der Verkauf ist eine Buchung `sale` mit `amount` = +Erlös × Anzahl,
  `sold`, `count`, `for` und `in`; der Gegenstand geht aus dem Besitz (beim letzten Stück ist der
  Besitz weg). Verkauft wird aus dem Gruppengepäck (`for` fehlt) oder was ein SC ausgerüstet hat
  (`for` ist er). Verkauft er eine Waffe ganz, entfällt sie als Primär- bzw. Sekundärwaffe; war sie
  in der Hand, gilt die Regel unter *Waffe in der Hand*. Eine geladene Schusswaffe geht mit ihren
  Schuss.
- **Später**: Preisänderungen nach Hausregel, die Industrie einer Welt, Schiffe kaufen,
  Leistungen (Recharge, Refill) und Zubehör.

## Gegenstände

Was ein Charakter besitzt, steht als Besitz (`possessions`) an ihm: je Gegenstand
aus der festen Liste höchstens ein Eintrag, mit einer Anzahl von 1 oder mehr (3 × Low Passage,
2 × Free Trader für zwei abbezahlte Raten). Ein Gegenstand mit `once` hat immer die Anzahl 1. Im
Editor lässt sich Besitz hinzufügen, zählen und entfernen wie Fertigkeiten; entfernt wird er
wirklich, weil der Log nicht auf ihn verweist.
- **Die Liste** kommt aus den Charts der Starter Edition: *Personal Equipment and Vehicles* (S. 23:
  Ausrüstung, Kommunikatoren, Geräte, Sichthilfen, Werkzeug, Unterkünfte, Fahrzeuge, Small Craft,
  Waffen mit Munition und Energiezellen, Rüstungen), dazu die Passagen (Ship Revenues, S. 9: High
  Cr 10.000, Middle Cr 8.000, Low Cr 1.000), die Schiffe aus der Abmusterung (Standard Ship
  Designs, S. 11: Scout MCr 29,43, Free Trader MCr 37,08) und die Travellers' Aid Society. Jede
  Klinge und Schusswaffe hat ihre Kampfwerte als Waffe (siehe [Waffen](kampf.md#waffen)) und nutzt über sie genau
  ihre Fertigkeit (`/uses`).
- **TL, Gewicht und Preis** (`tl`, `weight`, `price`) stehen, wie in den Charts angegeben. Das
  Gewicht ist immer in kg (S. 4 nennt Gramm, S. 23 bei Fahrzeugen Tonnen = 1000 kg), der Preis
  immer in Cr (KCr und MCr umgerechnet). Steht im Chart ein offensichtlicher Druckfehler (Grav Belt
  „10 tons“), gilt trotzdem das Chart; die Daten vermerken es. Was die Charts nicht angeben, fehlt (Club und die
  Travellers' Aid Society haben keinen Preis, Passagen und Mitgliedschaft kein Gewicht). Bei Schiffen und Small Craft sind „tons“
  Verdrängung, kein Gewicht; sie haben deshalb keins. Gibt es einen Gegenstand in mehreren TL
  (Vacc Suit TL 8 bis 13), ist jede Zeile ein eigener Gegenstand mit eigener Id. Keine Gegenstände sind
  Accessories („10 % of price“) und Recharge (eine Leistung).
- **Später**, mit Handel: Verkaufen, die Rüstungsklasse einer Rüstung als Gegenstand, Länge der Waffen,
  Kaufen und Verkaufen, Gesamtgewicht. Schiffe sind vorerst nur ein
  Gegenstand; Schiffskarten kommen später. Alles, was nicht in der Liste steht, bleibt freier Text
  in der Ausrüstung (`equipment`).
