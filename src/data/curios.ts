// Kuriositäten (Easter Eggs): seltene, augenzwinkernde Anspielungen auf bekannte Filme, Serien und Spiele.
// Regeln (Wunsch der Person, Dezember 2026): nur manchmal schmunzeln, nicht spammen; eher Mid bis Late.
// Nur Parodie: eigene Pixel-Sprites (Sheet `curio`), eigene Texte, keine Original-Logos, -Bilder, -Musik oder 1:1-Zitate.
// Neue Kuriosität = Eintrag in CURIOS + Sprite gleichen Namens in tools/sprites_round12.py + Zeile in docs/technik/kuriositaeten.md.
// Woher sie kommen:
//  - 'dig':     steckt selten in einem Block (ab minDepth, oder genau auf der Tiefe `at`); Krümel graben sie frei.
//  - 'level':   taucht beim Erreichen eines Spieler-Levels auf.
//  - 'kern':    nach dem n-ten Kernbruch.
//  - 'ambient': erscheint selten irgendwo im Stollen und verschwindet wieder; nur wer hinsieht und klickt, bekommt sie.
//  - 'sky':     zieht selten nachts am Mond über dem Dorf vorbei (anklicken).
//  - 'plinko':  rollt selten quer über das Nagelbrett (anklicken).
// Runde 14: Funde an den neuen Orten (nur wer zuschaut, also nie im Bot; Abstand über EVENT_EVERY je Ort):
//  - 'portal':  ein Krümel bringt sie beim Sprung durch einen Ring mit.
//  - 'camp':    taucht im ausgebauten Basislager auf, wenn man dort hinsieht.
//  - 'cosmos':  schwebt selten durchs All über dem Dorf (anklicken); need = volle Sternenbilder.
//  - 'jukebox': kommt beim Wünschen eines Stücks an der Musik-Box; need = gesammelte Stücke.
//  - 'wonder':  liegt neben einem frisch freigelegten Wunder; need = entdeckte Wunder-Arten.
// Runde 38: zwei neue Fundorte (nur wer zuschaut, also nie im Bot):
//  - 'click':   versteckte Klick-Reaktion (`poke` = einen Krümel oft hintereinander anklicken, `moon` = den Mond); need = Rekordtiefe.
//  - 'date':    Kalender-Fund: liegt nur an bestimmten Tagen (`days`, 'MM-TT' oder 'fr13') neben der Statue im Dorf; need = Rekordtiefe.
//               Zählen nicht für „alle Kuriositäten“ (sonst müsste man ein Jahr warten), stehen im Kabinett extra.
// Runde 10: Fortsetzungen (`after`): kommen erst, wenn die Vorgänger-Kuriosität gefunden ist (Geschichten gehen weiter).
import { SLIM } from './schlank';
import type { GameState } from '../state';

export type CurioWhere = 'dig' | 'level' | 'kern' | 'ambient' | 'sky' | 'plinko' | 'portal' | 'camp' | 'cosmos' | 'jukebox' | 'wonder' | 'click' | 'date';

export interface CurioDef {
  id: string;
  /** Anzeigename (Parodie-Name) */
  name: string;
  where: CurioWhere;
  /** dig: ab dieser Tiefe (m) */
  minDepth?: number;
  /** dig: genau auf dieser Tiefe (m) – kommt dort sicher, sobald man hinkommt */
  at?: number;
  /** level: Spieler-Level; kern: Anzahl Kernbrüche; ambient/sky/plinko/portal/camp: ab dieser Rekordtiefe (m);
   *  cosmos: volle Sternenbilder; jukebox: gesammelte Stücke; wonder: entdeckte Wunder-Arten */
  need?: number;
  /** click: welche Klick-Reaktion */
  poke?: 'krumel' | 'moon';
  /** date: an welchen Tagen ('MM-TT', z. B. '12-24', oder 'fr13' = Freitag, der 13.) */
  days?: string[];
  /** Fortsetzung: erst wenn diese Kuriosität gefunden ist */
  after?: string;
  /** Anekdote im Kabinett. {name} = Name des Krümels, der sie gefunden hat. */
  text: string;
  /** vager Tipp, solange sie fehlt (verrät nichts) */
  hint: string;
  /** kurzer Schwebe-Text beim Fund (optional) */
  shout?: string;
  /** Leucht-Farbe */
  color: string;
}

// Anspielungen stehen absichtlich nur hier im Kommentar, nicht im Spiel.
const ALLE: CurioDef[] = [
  // Super-Mario-Fragezeichenblock
  { id: 'frageblock', name: '?-Block', where: 'dig', minDepth: 25, color: '#ffd04d', shout: 'PLING!',
    hint: 'Steckt irgendwo in den oberen Stollen.',
    text: 'Ein goldener Block mit einem Fragezeichen drauf. Eine Ecke ist abgebissen. {name} hüpfte von unten dagegen, und eine einzelne Münze sprang heraus. Seitdem hüpft {name} gegen jede Decke.' },
  // Zelda: „It's dangerous to go alone“
  { id: 'holzschwert', name: 'Holzschwert vom Alten', where: 'dig', minDepth: 30, color: '#e0a060',
    hint: 'Jemand wartet in einer stillen Nische auf Besuch.',
    text: 'In einer Nische saß ein alter Krümel an einem Feuerchen: „Allein graben ist gefährlich! Hier, nimm das.“ Es war ein Holzschwert. Krümel graben sowieso nie allein, aber sie haben sich trotzdem sehr gefreut.' },
  // Minecraft-Creeper
  { id: 'zischblock', name: 'Zischender Block', where: 'dig', minDepth: 35, color: '#5cf07a', shout: 'Sssss…',
    hint: 'Ein grüner Block, der Geräusche macht?',
    text: 'Ein grüner Block mit traurigem Gesicht und einer dicken Träne. Er machte „Sssss…“ und alle Krümel rannten weg. Dann passierte nichts. Er wollte nur reden. {name} besucht ihn jetzt jeden Abend.' },
  // Per Anhalter durch die Galaxis: 42, Handtuch, „Keine Panik“
  { id: 'handtuch', name: 'Ordentliches Handtuch', where: 'dig', at: 42, color: '#5aa2ff',
    hint: 'Auf einer ganz bestimmten Tiefe. Die Antwort auf alles.',
    text: 'Auf genau 42 m lag ein sauber gefaltetes Handtuch. Daran ein Zettel: „Keine Panik.“ Die Krümel kennen jetzt die Antwort. Die Frage dazu haben sie leider vergessen.' },
  // Excalibur / Schwert im Stein
  { id: 'kruemelibur', name: 'Krümelibur', where: 'dig', minDepth: 45, color: '#d6cfee', shout: 'DER WAHRE KÖNIG?',
    hint: 'Ein Schwert, das niemand herausziehen kann.',
    text: 'Seit Ewigkeiten versuchen Krümel, dieses Schwert aus dem Stein zu ziehen. {name} hat einfach den Stein drumherum abgebaut. Der Krümel-Rat hat lange beraten und dann gesagt: Zählt.' },
  // Star Wars: Lichtschwert, „Möge die Macht …“
  { id: 'leuchtstab', name: 'Summender Leuchtstab', where: 'dig', minDepth: 60, color: '#7ff09a', shout: 'wwwmmm…',
    hint: 'Tief unten summt etwas, wenn man es schwingt.',
    text: 'Ein Stab, der grün leuchtet und brummt, wenn man ihn schwingt. Ein sehr alter, sehr kleiner Krümel murmelte: „Möge der Krümel mit dir sein.“ Seitdem atmen beim Graben alle ein bisschen lauter.' },
  // Jurassic Park: Mücke im Bernstein
  { id: 'muecke', name: 'Mücke im Bernstein', where: 'dig', minDepth: 70, color: '#ffb14a',
    hint: 'Etwas Uraltes, für immer in Gold gefangen.',
    text: 'Eine winzige Mücke in einem Stück Bernstein. {name} schlug vor, damit Urzeit-Tiere für den Tiergarten zu züchten. Der Tierpfleger sagte nur: „Nein.“ Er kennt diese Geschichte und wie sie ausgeht.' },
  // Herr der Ringe: der Eine Ring, „Mein Schatz“
  { id: 'ring', name: 'Ein schlichter Ring', where: 'dig', minDepth: 80, color: '#ffd04d',
    hint: 'Klein, golden, und jemand sucht ihn sehr.',
    text: 'Ein schlichter goldener Ring. Irgendwo in der Dunkelheit flüstert es „Mein Schatzzz…“. Die Krümel haben ihn ganz unauffällig ins Dorf getragen und tun jetzt so, als wäre nichts gewesen.' },
  // Zurück in die Zukunft: Fluxkompensator, 88 mph
  { id: 'zeitkondensator', name: 'Zeit-Kondensator', where: 'dig', at: 88, color: '#c4fff8', shout: 'ZZZAPP!',
    hint: 'Fängt erst bei einer bestimmten Zahl an zu blitzen.',
    text: 'Ein Kasten mit drei Leuchtröhren in Y-Form. Genau bei 88 m fing er an zu blitzen. {name} rief „Ach du großer Würfel!“ und war kurz weg. Kam aber pünktlich zum Abendbrot zurück. Von gestern.' },
  // Indiana Jones: goldener Götze, rollende Kugel
  { id: 'goetze', name: 'Goldener Götze', where: 'dig', minDepth: 100, color: '#ffd04d', shout: 'RUMPEL…',
    hint: 'Sehr tief, auf einem Sockel. Lieber vorher Sand abwiegen.',
    text: '{name} tauschte den goldenen Götzen blitzschnell gegen einen Sandsack. Dann rumpelte es. Eine riesige Kugel rollte los, quer durch den Stollen, direkt aufs Nagelbrett. Die Fächer reden heute noch davon.' },
  // Portal: „The cake is a lie“
  { id: 'kuchen', name: 'Der versprochene Kuchen', where: 'level', need: 20, color: '#ff9ac8',
    hint: 'Eine Belohnung für fleißige Spieler. Angeblich.',
    text: 'Für Level 20 wurde ein Kuchen versprochen. Der Kuchen war gelogen: nur ein Pappaufsteller. Die Krümel haben ihn trotzdem aufgegessen. Krümel sind da nicht wählerisch.' },
  // Half-Life 3
  { id: 'teil3', name: 'Kiste: „Teil 3“', where: 'level', need: 30, color: '#ff8a4c',
    hint: 'Eine lang erwartete Lieferung. Sehr lang.',
    text: 'Eine Holzkiste mit der Aufschrift „Teil 3“. Darin: ein Brecheisen und ein Zettel: „Kommt bald.“ Der Zettel ist ziemlich vergilbt. Die Krümel warten geduldig. Sie sind gut im Warten.' },
  // Matrix: rote oder blaue Pille
  { id: 'zweikugeln', name: 'Rote und blaue Kugel', where: 'kern', need: 1, color: '#ff4a5a',
    hint: 'Liegt dort, wo alles neu beginnt.',
    text: 'Nach dem Kernbruch lagen zwei Kugeln im Krater. Mit der blauen bleibt alles, wie es war. Mit der roten sieht man, wie tief der Würfel wirklich geht. Die Krümel haben einfach beide ins Nagelbrett geworfen.' },
  // Doctor Who: TARDIS
  { id: 'zeitkabine', name: 'Blaue Zeitkabine', where: 'ambient', need: 50, color: '#5aa2ff',
    hint: 'Taucht manchmal kurz im Stollen auf. Wer hinsieht und klickt, hat Glück.',
    text: 'Mitten im Stollen stand plötzlich eine blaue Kabine mit einem Lämpchen obendrauf. {name} schwört, innen sei sie viel größer als außen. Bevor jemand nachsehen konnte, war sie mit einem „Wwwrrr…“ wieder weg.' },

  // ---------------- Runde 10: neue Funde (Mid–Late) ----------------
  // Dark Souls: Leuchtfeuer mit Schwert, Monster kommen wieder
  { id: 'rastfeuer', name: 'Glimmendes Rastfeuer', where: 'dig', minDepth: 110, color: '#ff9a3c', shout: 'Feuer entfacht',
    hint: 'Ein kleines Feuer mit einem Schwert darin. Ganz tief unten.',
    text: 'Ein Häufchen Glut, ein Schwert steckt mittendrin. {name} setzte sich davor und fühlte sich sofort ausgeruht. Dann merkten alle, dass sämtliche Monster im Stollen wieder da waren. {name} findet das trotzdem gemütlich.' },
  // Pokémon: rot-weißer Fangball, wackelt dreimal
  { id: 'fangkugel', name: 'Rot-weiße Kugel', where: 'dig', minDepth: 120, color: '#ff5a5a', shout: 'wackel … wackel … klick!',
    hint: 'Eine Kugel, die wackelt. Zweifarbig.',
    text: 'Eine rot-weiße Kugel mit einem Knopf in der Mitte. Der Knopf ist ein Keks, und durch den Spalt schaut jemand heraus. Sie wackelte dreimal, dann machte es „klick“. Drin war ein Glühwurm. Der Tierpfleger hat ihn freigelassen und {name} erklärt, dass man Tiere nicht in Kugeln steckt. Auch nicht, um sie zu sammeln.' },
  // Tetris: das lange gerade Teil
  { id: 'viererstein', name: 'Langer Viererstein', where: 'dig', minDepth: 150, color: '#4ae0ff', shout: 'REIHE!',
    hint: 'Vier Blöcke in einer Reihe. Endlich.',
    text: 'Seit Stunden hatten die Krümel eine Lücke gelassen, genau vier Blöcke tief. {name} fand das lange gerade Stück und ließ es hineinfallen. Die ganze Reihe blinkte und war weg. Es lief eine Melodie, die seitdem niemand mehr aus dem Kopf bekommt.' },
  // 2001: Odyssee im Weltraum, der schwarze Monolith
  { id: 'monolith', name: 'Schwarze Platte', where: 'dig', minDepth: 200, color: '#b9b2d8', shout: 'DAAA … DAAA … DAAA …',
    hint: 'Ganz glatt, ganz schwarz, ganz still. Im glühenden Kern.',
    text: 'Eine glatte schwarze Platte, viel zu gerade für einen Stein. Die Krümel standen lange davor und kreischten ein bisschen. Dann nahm {name} eine Spitzhacke und warf sie hoch in die Luft. Seitdem graben alle irgendwie schlauer.' },
  // Pac-Man: gelber Kreis frisst Punkte
  { id: 'mampfkreis', name: 'Gefräßiger Keks', where: 'plinko', need: 90, color: '#ffe14a',
    hint: 'Rollt manchmal quer über das Nagelbrett und hat Hunger.',
    text: 'Ein runder Keks mit großem Mund rollte quer über das Nagelbrett und machte „mampf, mampf, mampf“. Er hielt die Nägel für Punkte. Vier bunte Gespenster haben ihn gesucht, aber er war schon weg. {name} hat ihn dabei gesehen.' },
  // E.T.: Fahrrad vor dem Mond
  { id: 'mondrad', name: 'Fahrrad vor dem Mond', where: 'sky', need: 110, color: '#fff2b0',
    hint: 'Nachts, wenn der Mond groß ist, fliegt manchmal etwas vorbei.',
    text: 'Nachts flog ein Fahrrad vor dem Mond vorbei. Im Körbchen saß etwas Kleines mit einem leuchtenden Finger. {name} winkte. Es zeigte nach oben und sagte „Nach Hause“. Die Krümel haben ihm vorsichtshalber ein paar Süßigkeiten auf den Brunnen gelegt.' },
  // Oregon Trail: Planwagen-Tagebuch, „an der Ruhr gestorben“
  { id: 'planwagen', name: 'Planwagen-Tagebuch', where: 'kern', need: 3, color: '#e0c08a',
    hint: 'Wer oft genug umzieht, schreibt irgendwann alles auf.',
    text: 'Ein Tagebuch aus der Karawane. Tag 1: Fluss überquert. Tag 2: Ein Ochse ist weggelaufen. Tag 3: {name} hat Bauchweh vom Reiseproviant. Tag 4: {name} ist NICHT gestorben, nur sehr dramatisch. Tag 5: angekommen.' },

  // ---------------- Runde 10: Fortsetzungen ----------------
  // Excalibur zurück zur Dame im See
  { id: 'seehand', name: 'Hand aus dem See', where: 'kern', need: 2, after: 'kruemelibur', color: '#9fe8ff', shout: 'platsch',
    hint: 'Krümelibur gehört eigentlich jemandem. Vielleicht im Wasser?',
    text: 'Nach dem Umzug warf {name} Krümelibur feierlich in den Glühwurm-See. Eine glitzernde Hand fing es auf, winkte kurz und tauchte ab. Seitdem ist {name} offiziell König. Von genau einem Fass.' },
  // Star Wars: schwarzer Helm mit Atemgeräusch, „Ich bin dein Vater“
  { id: 'atemhelm', name: 'Schwarzer Atemhelm', where: 'dig', minDepth: 150, after: 'leuchtstab', color: '#ff4a5a', shout: 'Kchhh … Pfff …',
    hint: 'Zum grünen Leuchtstab gibt es auch einen roten. Und jemanden, der schwer atmet.',
    text: 'Ein schwarzer Helm mit Bäckermütze, der sehr laut atmet, und daneben ein roter Leuchtstab. Eine tiefe Stimme sagte zu {name}: „Ich bin dein Bäcker.“ {name} war erst geschockt und dann sehr gerührt. Krümel kommen nämlich wirklich vom Bäcker.' },
  // Herr der Ringe: Ring ins Feuer
  { id: 'schicksalsglut', name: 'Ring in der Glut', where: 'dig', minDepth: 130, after: 'ring', color: '#ff7a3c', shout: 'Zisch!',
    hint: 'Der schlichte Ring muss irgendwohin, wo es sehr heiß ist.',
    text: 'Zwei kleine Krümel trugen den Ring den ganzen Weg bis zur glühenden Glut. Es dauerte ewig, alle wurden sehr müde, und am Ende wollte {name} ihn fast behalten. Dann ist er aber doch reingefallen. Ein großer Vogel hat alle wieder nach oben gebracht.' },
  // Half-Life 3: und wieder nicht
  { id: 'teil3b', name: 'Kiste: „Teil 3, wirklich“', where: 'level', need: 45, after: 'teil3', color: '#ff8a4c',
    hint: 'Die lang erwartete Lieferung hatte doch einen Nachtrag?',
    text: 'Eine zweite Kiste kam an: „Teil 3, diesmal wirklich“. Darin lag nur ein Zettel: „Bald (genauer).“ {name} hat ihn sorgfältig neben den ersten Zettel gehängt. Es ist eine sehr schöne Sammlung geworden.' },
  // Half-Life 3 zum dritten Mal: man hat Teil 3 übersprungen
  { id: 'teil3c', name: 'Kiste: „Teil 4“', where: 'kern', need: 5, after: 'teil3b', color: '#ff8a4c',
    hint: 'Auf den Nachtrag folgte noch ein Nachtrag. Irgendwann, nach vielen Kernbrüchen.',
    text: 'Die dritte Kiste kam. Diesmal stand „Teil 4“ drauf. {name} hat lange an den Fingern nachgezählt. Teil 3 wurde einfach übersprungen. Im Kabinett hängt jetzt eine ganze Wand voller Zettel.' },
  // Runde 14 – Portal: der Begleiter-Würfel mit Herz (den man nicht verbrennen will)
  { id: 'gefaehrtenwuerfel', name: 'Würfel mit Herz', where: 'portal', need: 90, color: '#ff8ac8', shout: '♥',
    hint: 'Wer oft durch die Ringe springt, bringt irgendwann etwas mit.',
    text: '{name} kam aus einem Ring und trug plötzlich einen Würfel mit einem Herz drauf. Eine Ecke ist ein Keks. Er sagt nichts, hört aber sehr gut zu. Jemand meinte, man müsse ihn am Ende verbrennen. {name} hat ihn seitdem nicht mehr losgelassen.' },
  // Cast Away: der Volleyball mit dem gemalten Gesicht
  { id: 'ballgesicht', name: 'Ball mit Gesicht', where: 'camp', need: 60, color: '#ffe8c8', shout: 'Hallo, Freund!',
    hint: 'Im ausgebauten Basislager wird es nachts manchmal einsam.',
    text: 'Im Basislager war es {name} wohl zu still. Am Morgen hatte ein alter Ball ein Gesicht aufgemalt und einen eigenen Platz am Feuer. Die beiden reden viel. Wenn der Ball wegrollt, ruft {name} ganz laut seinen Namen.' },
  // Der kleine Prinz: Mini-Planet mit Rose unter der Glasglocke
  { id: 'kleinplanet', name: 'Winziger Planet mit Rose', where: 'cosmos', need: 2, color: '#ffb27a',
    hint: 'Am Sternenhimmel kommt manchmal ganz kleiner Besuch vorbei.',
    text: 'Ein Planet, kaum größer als ein Haus, schwebte vorbei. Darauf eine Rose unter einer Glasglocke und drei Vulkane bis zum Knie. {name} hat gewunken. Die Rose hat sehr vornehm zurückgenickt. Seitdem schaut {name} öfter mit dem Herzen hin.' },
  // Rickroll: die Platte, die einen nie aufgibt
  { id: 'dauerplatte', name: 'Platte, die dich nie aufgibt', where: 'jukebox', need: 6, color: '#ff6a8a', shout: '♪ nie, nie, nie …',
    hint: 'Wer sich oft etwas an der Musik-Box wünscht, bekommt einmal etwas ganz anderes.',
    text: 'Statt des Wunsch-Stücks lief eine ganz andere Platte. Ein Sänger versprach sehr fest, niemanden je aufzugeben oder im Stich zu lassen. {name} fühlte sich hereingelegt. Und gleichzeitig sehr gut versorgt.' },
  // Indiana Jones: „X markiert nie die Stelle“
  { id: 'xmarke', name: 'Großes X am Boden', where: 'wonder', need: 4, color: '#ff6a5a', shout: 'Hier graben!',
    hint: 'Neben einem Wunder hat jemand etwas auf den Boden gemalt.',
    text: 'Neben einem Wunder war ein riesiges X auf den Boden gemalt. Alle Krümel gruben sofort genau dort. Es war nichts drunter. Ein alter Krümel brummte: „Das X ist nie die Stelle.“ Das Wunder stand ja auch direkt daneben.' },
  // Runde 38 --------------------------------------------------------------------------------
  // Warcraft-Bauer: „Hör auf, mich zu piksen!“
  { id: 'arbeitsmuetze', name: 'Abgewetzte Arbeitsmütze', where: 'click', poke: 'krumel', need: 60, color: '#ffd04d', shout: 'Na gut, hier!',
    hint: 'Krümel mögen es nicht, wenn man sie ständig anstupst. Oder doch?',
    text: '{name} wurde so oft hintereinander angestupst, dass er irgendwann seine Mütze abnahm und sie einfach hergab: „Mehr Arbeit? Na gut. Aber nur, wenn du aufhörst.“ Er hat sich danach eine neue gestrickt.' },
  // Méliès: Rakete im Auge des Mondes
  { id: 'mondrakete', name: 'Rakete im Mondauge', where: 'click', poke: 'moon', need: 80, color: '#f2e6d0', shout: 'Autsch!',
    hint: 'Der Mond schaut so still herunter. Ob er kitzelig ist?',
    text: 'Jemand hat so oft gegen den Mond getippt, bis eine winzige Rakete herunterfiel. Sie steckte vorher in seinem Auge. Der Mond sieht seitdem viel entspannter aus, und {name} hat ein neues Spielzeug.' },
  // Willy Wonka: goldenes Ticket in der Schokolade
  { id: 'goldticket', name: 'Goldenes Ticket', where: 'dig', minDepth: 170, color: '#ffe14a', shout: 'GOLD!',
    hint: 'Tief unten steckt etwas Süßes mit einer Einladung.',
    text: 'In einer uralten Tafel Schokolade steckte ein goldener Zettel: eine Einladung zur Besichtigung einer Fabrik. Die Fabrik gibt es hier unten nicht. {name} hat die Schokolade trotzdem gerecht mit allen geteilt.' },
  // Citizen Kane: der Schlitten mit der Rosenknospe
  { id: 'schlitten', name: 'Schlitten mit Rosenknospe', where: 'dig', minDepth: 240, color: '#ff6a7a', shout: 'Rosen…',
    hint: 'Ganz tief unten liegt ein Kinderspielzeug, das jemand sehr vermisst hat.',
    text: 'Ein kleiner Holzschlitten, auf den jemand eine Rosenknospe gemalt hat. Ein alter Krümel flüsterte beim Anblick nur ein einziges Wort und lächelte. {name} hat ihn vorsichtig poliert.' },
  // Alice im Wunderland: das weiße Kaninchen mit Taschenuhr
  { id: 'eilhase', name: 'Eiliges Kaninchen', where: 'ambient', need: 140, color: '#f2e6d0', shout: 'Zu spät, zu spät!',
    hint: 'Manchmal hetzt jemand mit einer Uhr durch die Stollen.',
    text: 'Ein weißes Kaninchen mit Weste stand plötzlich im Stollen, schaute auf seine Taschenuhr und rief: „Zu spät, zu spät!“ Dann hüpfte es in ein Loch, das vorher nicht da war. {name} hat die Uhr aufgehoben. Sie geht nach.' },
  // Nyan Cat: Gebäck-Katze mit Regenbogen
  { id: 'sternkatze', name: 'Gebäck-Katze', where: 'sky', need: 160, color: '#ff9ad0', shout: 'nja nja nja …',
    hint: 'Nachts zieht etwas Buntes und sehr Fröhliches am Mond vorbei.',
    text: 'Eine Katze aus rosa Gebäck flog mit einem Regenbogen hinter sich am Mond vorbei und summte dabei ununterbrochen dieselbe Melodie. {name} hat sie seitdem als Ohrwurm.' },
  // Kalender-Funde -----------------------------------------------------------------------------
  // Rudolph: Rentier mit leuchtender Nase
  { id: 'leuchtnase', name: 'Kleines Rentier mit Leuchtnase', where: 'date', need: 40, color: '#ff6a6a', shout: 'Frohes Winterfest!',
    days: ['12-18', '12-19', '12-20', '12-21', '12-22', '12-23', '12-24', '12-25', '12-26'],
    hint: 'Kommt nur in den dunkelsten Tagen des Jahres, wenn überall Kerzen brennen.',
    text: 'Zum Winterfest stand ein kleines Rentier neben der Statue. Seine Nase leuchtete so rot, dass die anderen es früher ausgelacht hatten. Hier unten ist es dunkel, also ist es jetzt der Held des Dorfes.' },
  // Neujahr: Glücksschwein
  { id: 'gluecksschwein', name: 'Glücksschwein', where: 'date', need: 40, color: '#ff9ad0', shout: 'Frohes neues Jahr!', days: ['01-01'],
    hint: 'Kommt nur am ersten Tag eines neuen Jahres.',
    text: 'Am ersten Tag des Jahres saß ein rosa Schweinchen mit Kleeblatt im Maul neben der Statue. Es bringt angeblich Glück fürs ganze Jahr. {name} hat es sicherheitshalber lange gestreichelt.' },
  // 1. April: Papierfisch auf dem Rücken
  { id: 'papierfisch', name: 'Papierfisch', where: 'date', need: 40, color: '#e8dcc8', shout: 'Reingelegt!', days: ['04-01'],
    hint: 'Kommt nur an einem Tag, an dem man niemandem trauen sollte.',
    text: 'Jemand hat {name} heimlich einen Papierfisch auf den Rücken geklebt. {name} lief den ganzen Tag stolz damit herum. Alle haben gekichert. Niemand hat es ihm gesagt. Bis heute nicht.' },
  // St. Patrick: Kleeblatt und Goldtopf
  { id: 'kleeblatt', name: 'Vierblättriges Kleeblatt', where: 'date', need: 40, color: '#5cf07a', shout: 'Glück gehabt!', days: ['03-17'],
    hint: 'Kommt nur an einem grünen Tag im März.',
    text: 'An einem grünen Märztag wuchs neben der Statue ein Kleeblatt mit vier Blättern. Daneben stand ein winziger Topf mit Gold. Das Ende eines Regenbogens? {name} schwört, es war genau hier.' },
  // Schalttag: der springende Frosch
  { id: 'schaltfrosch', name: 'Schalttag-Frosch', where: 'date', need: 40, color: '#5cf07a', shout: 'Quak!', days: ['02-29'],
    hint: 'Kommt nur an einem Tag, den es nicht jedes Jahr gibt.',
    text: 'Ein Frosch, der nur alle vier Jahre auftaucht. Er sprang einmal über die Statue, sagte „Quak“ und war wieder für vier Jahre weg. {name} hat sich den Tag rot im Kalender angestrichen.' },
  // Halloween / der Große Kürbis
  { id: 'grosserkuerbis', name: 'Der Große Kürbis', where: 'date', need: 40, color: '#ff8a3c', shout: 'Buh!', days: ['10-31'],
    hint: 'Kommt nur in der gruseligsten Nacht des Herbstes.',
    text: 'Ein Krümel hat die ganze Nacht im Kürbisbeet gewartet, weil der Große Kürbis angeblich zu den Treuesten kommt. Am Morgen stand tatsächlich ein Kürbis mit Gesicht neben der Statue. {name} sagt, er hat gezwinkert.' },
  // Freitag, der 13.: schwarze Katze
  { id: 'schwarzekatze', name: 'Schwarze Katze', where: 'date', need: 40, color: '#bd6bff', shout: 'Miau.', days: ['fr13'],
    hint: 'Kommt nur an einem Freitag mit einer ganz bestimmten Zahl.',
    text: 'An einem Freitag, dem 13., lief eine schwarze Katze von links nach rechts durchs Dorf. Alle Krümel hielten den Atem an. Dann ließ sie sich kraulen und schnurrte. Pech hatte an diesem Tag niemand. {name} schon gar nicht.' },
];

/** Hauptspiel: keine Portale und kein Basislager, und der Kern liegt nie viel tiefer als 160 m. Tiefes rückt darum zusammen. */
export const SLIM_TIEF = (m: number) => (m <= 100 ? m : Math.round(100 + (m - 100) * 0.35));
export const slimCurios = (l: CurioDef[]): CurioDef[] => l.filter(d => d.where !== 'portal' && d.where !== 'camp').map(d => ({
  ...d, ...(d.minDepth ? { minDepth: SLIM_TIEF(d.minDepth) } : {}), ...(d.need && ['ambient', 'sky', 'plinko', 'click'].includes(d.where) ? { need: SLIM_TIEF(d.need) } : {}),
}));
export const CURIOS: CurioDef[] = SLIM ? slimCurios(ALLE) : ALLE;
/** Im Hauptspiel gibt es sie erst nach dem 1. Kernbruch. */
export const curiosDa = (s: Pick<GameState, 'kern'>) => !SLIM || (s.kern?.count || 0) > 0;

/** Runde 38: Kuriositäten ohne Kalender-Funde (die zählen für „alle gefunden“). */
export const CURIO_MAIN = CURIOS.filter(d => d.where !== 'date');
export const CURIO_DATES = CURIOS.filter(d => d.where === 'date');

export const CURIO_BY_ID: Record<string, CurioDef> = Object.fromEntries(CURIOS.map(c => [c.id, c]));

/** Gespeichert (bleibt für immer, auch über den Kernbruch). */
export interface CurioState {
  /** gefunden: id -> Zeitpunkt (Date.now()) */
  found: Record<string, number>;
  /** Wer sie gefunden hat (Krümel-Name, für die Anekdote) */
  by: Record<string, string>;
  /** Spielzeit (s, totals.playSec) beim letzten Fund: Abstand gegen Spam */
  last: number;
  /** Kuriosität, die im aktuellen Feld in einem Block steckt ('' = keine) */
  next: string;
  /** schon im Kabinett angesehen (für das „NEU“) */
  seen: Record<string, number>;
  /** Runde 49: im Regal vor dem Forscherhaus ausgestellt (data/ausstellung.ts) */
  show?: string[];
}

export const newCurio = (): CurioState => ({ found: {}, by: {}, last: -1e9, next: '', seen: {} });

export function readCurio(d: unknown): CurioState {
  const o = (d && typeof d === 'object' ? d : {}) as Partial<CurioState>;
  const c = newCurio();
  for (const [k, v] of Object.entries(o.found || {})) if (CURIO_BY_ID[k] && Number(v) > 0) c.found[k] = Number(v);
  for (const [k, v] of Object.entries(o.by || {})) if (typeof v === 'string') c.by[k] = v.slice(0, 40);
  for (const [k, v] of Object.entries(o.seen || {})) if (Number(v) > 0) c.seen[k] = Number(v);
  if (Array.isArray(o.show)) c.show = o.show.filter(id => typeof id === 'string' && !!c.found[id]).slice(0, 3);
  if (Number.isFinite(Number(o.last))) c.last = Number(o.last);
  if (typeof o.next === 'string' && CURIO_BY_ID[o.next] && !c.found[o.next]) c.next = o.next;
  return c;
}

// ---------------------------------------------------------------- Seltenheit (gegen Spam)
/** Mindestabstand zwischen zwei Funden aus Blöcken (Spielzeit in s). */
export const CURIO_GAP = 20 * 60;
/** Chance, dass ein neues Feld (eine Ebene, ~10 m, oft 20–60 min) eine Kuriosität enthält, wenn eine passt und der Abstand stimmt. */
export const CURIO_FIELD_CHANCE = 0.35;
/** Meilenstein-Funde (Level, Kernbruch) haben einen kürzeren Mindestabstand. */
export const CURIO_GAP_MILESTONE = 10 * 60;
/** Zeitkabine: mittlere Zeit (s) zwischen zwei Auftritten und wie lange sie bleibt. */
export const AMBIENT_EVERY = 40 * 60, AMBIENT_STAY = 45;
/** Runde 10: Fahrrad vor dem Mond (nur nachts, wer zuschaut) und Kreis auf dem Nagelbrett: mittlere Zeit (s) zwischen Auftritten. */
export const SKY_EVERY = 35 * 60, PLINKO_EVERY = 45 * 60;
/** So lange (s) braucht das Fahrrad am Mond vorbei, so lange der Kreis über das Brett. */
export const SKY_STAY = 12, PLINKO_STAY = 14;

/** Runde 14: neue Orte (portal/camp/cosmos/jukebox/wonder): mittlere Spielzeit (s, nur mit Zuschauen) bis ein Ort wieder dran ist. */
export const EVENT_EVERY = 30 * 60;
/** Musik-Box: Chance je Wunsch-Stück, wenn der Ort dran ist. */
export const JUKEBOX_CHANCE = 0.34;
/** Fliegender Fund im All: so lange (s) braucht er durchs Bild. */
export const COSMOS_STAY = 18;
/** Basislager: so lange (s) steht der Fund am Feuer, bevor ein Krümel ihn findet (wer zusieht, kann ihn vorher anklicken). */
export const CAMP_STAY = 40;

/** Darf diese Kuriosität schon kommen? (Fortsetzungen erst nach dem Vorgänger) */
export const curioReady = (c: CurioState, d: CurioDef) => !c.found[d.id] && (!d.after || !!c.found[d.after]);

// ---------------------------------------------------------------- Bonus (winzig, gedeckelt)
/** Jede Kuriosität: +0,5 % Schaden (die Krümel schmunzeln und arbeiten lieber). Höchstens +8 %. */
export const CURIO_DMG = 0.005, CURIO_DMG_MAX = 0.08;

export const curioCount = (s: Pick<GameState, 'curio'>) => Object.keys(s.curio?.found || {}).length;
export const curioDmg = (s: Pick<GameState, 'curio'>) => 1 + Math.min(CURIO_DMG_MAX, CURIO_DMG * curioCount(s));

/** Welche Block-Kuriosität passt in ein Feld von depth0 bis depth1 (m)? Feste Tiefen haben Vorrang. */
export function pickDigCurio(c: CurioState, depth0: number, depth1: number, playSec: number, roll: number, pick: number): { id: string; at?: number } | null {
  const open = CURIOS.filter(d => d.where === 'dig' && curioReady(c, d));
  const fixed = open.find(d => d.at !== undefined && d.at >= depth0 && d.at < depth1);
  if (fixed) return { id: fixed.id, at: fixed.at }; // feste Tiefe: immer (sonst wäre die Stelle für diesen Lauf verpasst)
  if (playSec - c.last < CURIO_GAP || roll >= CURIO_FIELD_CHANCE) return null;
  const fits = open.filter(d => d.at === undefined && (d.minDepth ?? 0) <= depth1);
  if (!fits.length) return null;
  return { id: fits[Math.floor(pick * fits.length) % fits.length].id };
}

/** Meilenstein-Kuriosität, die jetzt fällig ist (oder null). */
export function dueMilestone(s: GameState): string | null {
  const c = s.curio;
  if (!c || (s.totals.playSec || 0) - c.last < CURIO_GAP_MILESTONE) return null;
  if (SLIM && (!curiosDa(s) || s.run.maxDepth < 15)) return null; // nicht mitten in den Fenstern des Kernbruchs
  for (const d of CURIOS) {
    if (!curioReady(c, d)) continue;
    if (d.where === 'level' && (s.xp?.lvl || 0) >= (d.need || 0)) return d.id;
    if (d.where === 'kern' && (s.kern?.count || 0) >= (d.need || 0)) return d.id;
  }
  return null;
}

/** Text mit Finder-Namen. */
export function curioText(d: CurioDef, by?: string): string {
  return d.text.split('{name}').join(by || 'Ein Krümel');
}

// ---------------------------------------------------------------- Runde 38: Klick-Reaktionen und Kalender
/** So viele Klicks hintereinander (je höchstens POKE_GAP s Pause) braucht eine Klick-Reaktion. */
export const POKE_NEED: Record<'krumel' | 'moon', number> = { krumel: 8, moon: 7 };
export const POKE_GAP = 1.6;
/** Kalender-Fund: so lange (s) muss er im Bild sein, bis ein Krümel ihn von selbst aufhebt (Klick geht sofort). */
export const CAL_SEEN = 25;

/** Tages-Schlüssel 'MM-TT' (Ortszeit). */
export const dayKey = (d: Date) => `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Passt der Tag zu einem Eintrag aus `days`? */
export function dayMatches(days: string[] | undefined, d: Date): boolean {
  if (!days) return false;
  const k = dayKey(d);
  return days.some(x => x === k || (x === 'fr13' && d.getDay() === 5 && d.getDate() === 13));
}

/** Kalender-Funde, die heute fällig sind (noch nicht gefunden, Rekordtiefe reicht). */
export function dateCurios(c: CurioState, maxDepth: number, now: Date): CurioDef[] {
  return CURIO_DATES.filter(d => curioReady(c, d) && maxDepth >= (d.need || 0) && dayMatches(d.days, now));
}

export const mainCount = (s: Pick<GameState, 'curio'>) => CURIO_MAIN.filter(d => s.curio?.found[d.id]).length;
export const dateCount = (s: Pick<GameState, 'curio'>) => CURIO_DATES.filter(d => s.curio?.found[d.id]).length;
