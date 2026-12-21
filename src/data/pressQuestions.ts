import type { PressConferenceOption, PressTriggerTag } from '../types';

export interface PressQuestionTemplate {
  id: string;
  phase: 'PRE_MATCH' | 'POST_MATCH';
  triggerTag: PressTriggerTag;
  templateQuestion: string;
  options: PressConferenceOption[];
}

type OptTuple = [string, string, number, number, number];

function buildOpts(prefix: string, items: [OptTuple, OptTuple, OptTuple, OptTuple, OptTuple]): PressConferenceOption[] {
  return items.map(([label, quote, moraleDelta, fanDelta, boardDelta], idx) => ({
    id: `${prefix}-o${idx + 1}`,
    label,
    quote,
    moraleDelta,
    fanDelta,
    boardDelta,
  }));
}

function q(
  id: string,
  phase: 'PRE_MATCH' | 'POST_MATCH',
  triggerTag: PressTriggerTag,
  templateQuestion: string,
  items: [OptTuple, OptTuple, OptTuple, OptTuple, OptTuple]
): PressQuestionTemplate {
  return {
    id,
    phase,
    triggerTag,
    templateQuestion,
    options: buildOpts(id, items),
  };
}

/**
 * 105 eindeutige Pressekonferenz-Fragen (38 Pre-Match, 35 Post-Match, 32 Sonder-Trigger)
 * mit jeweils 5 individuell auf die Frage zugeschnittenen Antwortoptionen.
 * Platzhalter: {club}, {opponent}, {score}, {league}, {player}
 */
export const PRESS_QUESTIONS_POOL: readonly PressQuestionTemplate[] = [
  // =========================================================================
  // PRE-MATCH (38 Fragen)
  // =========================================================================
  q('pre-01', 'PRE_MATCH', 'GENERAL', 'Mit welcher Marschroute geht {club} in das Duell gegen {opponent}?', [
    ['Mutig nach vorn', 'Wir wollen gegen {opponent} von der ersten Minute an das Spiel diktieren.', 4, 5, 1],
    ['Kompakt & geduldig', 'Gegen {opponent} zählt zuerst eine stabile Ordnung, dann die Nadelstiche.', 1, 0, 4],
    ['Intensives Pressing', 'Wir werden {opponent} früh anlaufen und zu Fehlern zwingen.', 3, 4, 2],
    ['Gegner respektieren', '{opponent} hat hohe Qualität, wir nehmen jeden Punkt dankend an.', -1, -2, 3],
    ['Fokus auf uns selbst', 'Entscheidend ist nicht der Name {opponent}, sondern unsere eigene Klarheit.', 2, 2, 3],
  ]),
  q('pre-02', 'PRE_MATCH', 'GENERAL', 'Wie bewerten Sie die aktuelle Trainingswoche vor {opponent}?', [
    ['Hervorragend', 'Die Intensität auf dem Platz war überragend – die Jungs brennen.', 5, 3, 2],
    ['Luft nach oben', 'In einigen Einheiten fehlte mir noch der letzte Zug zum Tor.', -3, 0, 2],
    ['Dosierte Belastung', 'Wir haben bewusst Energie für die 90 Minuten gegen {opponent} gespart.', 2, 1, 3],
    ['Taktisch geprägt', 'Wir haben gezielt Abläufe gegen das Spielsystem von {opponent} einstudiert.', 3, 2, 4],
    ['Kein Kommentar', 'Trainingsinhalte bleiben intern auf unserem Platz.', -1, -2, 1],
  ]),
  q('pre-03', 'PRE_MATCH', 'GENERAL', 'Werden wir in der Startelf gegen {opponent} Überraschungen sehen?', [
    ['Vertrauen in den Kern', 'Bewährte Kräfte haben sich das Vertrauen erneut verdient.', 3, 1, 2],
    ['Gezielte Rotation', 'Frische Beine können gegen {opponent} den Ausschlag geben.', 2, 2, 3],
    ['Chance für Herausforderer', 'Im Training haben sich Spieler lautstark aufgedrängt.', 4, 3, 1],
    ['Offen lassen', 'Unsere Aufstellung erfährt {opponent} erst eine Stunde vor Anpfiff.', 0, 1, 2],
    ['Verletzungsbedingt nötig', 'Wir müssen auf ein, zwei Blessuren reagieren, vertrauen aber jedem im Kader.', 1, 0, 3],
  ]),
  q('pre-04', 'PRE_MATCH', 'GENERAL', 'Welche Rolle spielt das Heimpublikum bzw. die Auswärtskulisse gegen {opponent}?', [
    ['Riesiger Rückhalt', 'Mit unseren Fans im Rücken wächst {club} über sich hinaus.', 3, 7, 1],
    ['Kühlen Kopf bewahren', 'Lautstärke allein gewinnt keine Zweikämpfe – wir bleiben ruhig.', 1, -1, 3],
    ['Stimmung mitnehmen', 'Die Energie der Ränge wollen wir in Balleroberungen ummünzen.', 4, 5, 2],
    ['Unabhängig vom Ort', 'Ob daheim oder auswärts: Unsere Prinzipien gelten überall.', 2, 1, 3],
    ['Auswärts-Respekt', 'Wir dürfen uns von der Atmosphäre bei {opponent} nicht beeindrucken lassen.', 0, 0, 3],
  ]),
  q('pre-05', 'PRE_MATCH', 'GENERAL', 'Wo sehen Sie die größte Stärke von {opponent}?', [
    ['Umschaltspiel', 'Nach Ballverlust müssen wir gegen {opponent} blitzschnell hinter den Ball.', 1, 1, 3],
    ['Standardsituationen', 'Bei Ecken und Freistößen von {opponent} brauchen wir höchste Wachsamkeit.', 0, 0, 4],
    ['Individuelle Klasse', 'Einzelne Spieler bei {opponent} können ein Spiel allein entscheiden.', -1, 0, 2],
    ['Kompakte Defensive', 'Es wird Geduld brauchen, um den Block von {opponent} zu knacken.', 1, 1, 3],
    ['Keine Schwäche für uns', 'Wir kennen ihre Stärken, aber unsere eigenen wiegen schwerer.', 4, 4, 1],
  ]),
  q('pre-06', 'PRE_MATCH', 'GENERAL', 'Was macht Ihnen vor dem Auftritt in der {league} aktuell am meisten Hoffnung?', [
    ['Teamgeist in der Kabine', 'Die Mannschaft zieht spürbar an einem Strang.', 5, 3, 2],
    ['Wachsende Formkurve', 'Unsere Abläufe greifen von Woche zu Woche besser.', 4, 3, 3],
    ['Stabilität in der Abwehr', 'Wir lassen deutlich weniger klare Chancen zu als früher.', 2, 2, 4],
    ['Mut der jungen Spieler', 'Unsere Talente bringen Unbekümmertheit in jedes Spiel.', 4, 5, 2],
    ['Unterstützung des Umfelds', 'Verein, Fans und Vorstand arbeiten ruhig zusammen.', 2, 4, 5],
  ]),
  q('pre-07', 'PRE_MATCH', 'GENERAL', 'Gibt es vor {opponent} einen besonderen Fokus auf Standardsituationen?', [
    ['Ja, intensiv geübt', 'Enge Spiele in der {league} werden oft durch ruhende Bälle entschieden.', 2, 2, 3],
    ['Eher aus dem Spiel heraus', 'Wir verlassen uns primär auf unser Kombinationsspiel.', 2, 2, 1],
    ['Defensiv absichern', 'Zuallererst wollen wir keine billigen Standard-Gegentore kassieren.', 1, 0, 4],
    ['Geheime Varianten', 'Wir haben ein paar Ideen vorbereitet, verraten aber natürlich nichts.', 3, 3, 2],
    ['Situationsabhängig', 'Die Spieler dürfen auf dem Platz selbst kreativ lösen.', 3, 1, 0],
  ]),
  q('pre-08', 'PRE_MATCH', 'GENERAL', 'Wie gehen Sie mit der körperlichen Belastung der letzten Wochen um?', [
    ['Topfit', 'Unsere Athletikabteilung leistet exzellente Arbeit.', 3, 2, 3],
    ['Regeneration priorisiert', 'Wir haben die Woche über klug gesteuert und Frische aufgebaut.', 2, 1, 4],
    ['Mentalität schlägt Müdigkeit', 'Wer gegen {opponent} spielt, spürt keine schweren Beine.', 4, 4, 1],
    ['Tiefe des Kaders nutzen', 'Alle Spieler sind bereit, Minuten zu übernehmen.', 3, 1, 2],
    ['Enger Spielplan', 'Ein paar freie Tage mehr wären uns recht, aber wir jammern nicht.', 0, 1, 2],
  ]),
  q('pre-09', 'PRE_MATCH', 'GENERAL', 'Wäre ein Unentschieden gegen {opponent} vor dem Anpfiff ein gutes Ergebnis?', [
    ['Nein, wir wollen siegen', 'Wir fahren bzw. laufen nicht auf dem Platz für ein Remis auf.', 4, 6, 1],
    ['Kommt auf den Spielverlauf an', 'Ein Punkt kann wertvoll sein, wenn das Spiel eng bleibt.', 1, -1, 3],
    ['Gegen {opponent} akzeptabel', 'Ein Zähler gegen diesen Gegner wäre ein solider Schritt.', -1, -3, 3],
    ['Zu Hause zu wenig', 'Vor eigenem Publikum peilen wir grundsätzlich drei Punkte an.', 3, 5, 2],
    ['Kein Rechenspiel', 'Wir spielen Fußball und schauen erst nach Abpfiff auf die Tabelle.', 2, 2, 2],
  ]),
  q('pre-10', 'PRE_MATCH', 'GENERAL', 'Haben Sie vor dem Spiel noch besondere Worte an Ihren Kapitän gerichtet?', [
    ['Vorbildfunktion betont', 'Er soll die Mannschaft in schwierigen Phasen ruhig führen.', 4, 2, 3],
    ['Vertrauen geschenkt', 'Ich brauche ihm nichts vorzuschreiben – er kennt seine Aufgabe.', 5, 1, 1],
    ['Taktische Abstimmung', 'Wir haben gemeinsam die Pressingsignale gegen {opponent} besprochen.', 2, 1, 4],
    ['Mehr Lautstärke gefordert', 'Ich erwarte heute auf dem Platz klare Kommandos.', 1, 2, 2],
    ['Team vor Einzelperson', 'Jeder der elf Spieler trägt heute Verantwortung.', 3, 2, 2],
  ]),
  q('pre-11', 'PRE_MATCH', 'GENERAL', 'Wie schätzen Sie die Wetter- und Platzbedingungen für das Spiel gegen {opponent} ein?', [
    ['Für beide gleich', 'Am Rasen wird unsere Leistung heute nicht scheitern.', 2, 1, 2],
    ['Kampf annehmen', 'Bei tiefem Boden zählen Zweikämpfe und zweite Bälle.', 3, 3, 2],
    ['Kein Risiko im Aufbau', 'Wir passen unser Passspiel pragmatisch an den Untergrund an.', 1, 0, 4],
    ['Gute Bedingungen nutzen', 'Wenn der Ball schnell läuft, liegt uns das sehr.', 3, 3, 1],
    ['Kein Thema für mich', 'Wir konzentrieren uns auf Fußball, nicht auf den Wetterbericht.', 1, 1, 1],
  ]),
  q('pre-12', 'PRE_MATCH', 'GENERAL', 'Spüren Sie bei {club} vor diesem Spiel besonderen Druck vom Umfeld?', [
    ['Positiver Druck', 'Erwartungen zeigen nur, wie sehr die Menschen an {club} glauben.', 3, 5, 2],
    ['Überhaupt nicht', 'Wir arbeiten sachlich und lassen uns nicht nervös machen.', 2, 1, 4],
    ['Gesunde Anspannung', 'Etwas Kribbeln gehört zu jedem wichtigen Spiel in der {league}.', 2, 2, 2],
    ['Forderungen sind hoch', 'Hier will man immer mehr – genau daran messen wir uns.', 1, 4, 1],
    ['Schützen die Kabine', 'Druck von außen halte ich bewusst von den Spielern fern.', 4, 2, 3],
  ]),
  q('pre-13', 'PRE_MATCH', 'GENERAL', 'Wie schnell integrieren sich die jüngsten Neuzugänge in die Mannschaft?', [
    ['Vorbildlich', 'Sie wurden in der Kabine sofort herzlich aufgenommen.', 5, 3, 3],
    ['Brauchen noch Zeit', 'Neue Liga, neues Land – wir geben ihnen die nötige Eingewöhnung.', 2, 1, 4],
    ['Erster Schritt gemacht', 'Im Training zeigen sie bereits, warum wir sie geholt haben.', 4, 3, 2],
    ['Sprachbarriere abbauen', 'Unser Team und Staff helfen täglich bei Kommunikation und Alltag.', 4, 2, 3],
    ['Leistung entscheidet', 'Unabhängig vom Namen muss sich jeder über Arbeit seinen Platz holen.', 0, 2, 3],
  ]),
  q('pre-14', 'PRE_MATCH', 'GENERAL', 'Wie zufrieden sind Sie mit der Chancenverwertung vor diesem Spieltag?', [
    ['Abschluss intensiviert', 'Wir haben vor dem Tor ruhig und zielstrebig gearbeitet.', 3, 2, 2],
    ['Qualität ist da', 'Der Knoten platzt eher früher als später – Vertrauen zählt.', 4, 1, 2],
    ['Zu viele liegen lassen', 'Gegen {opponent} müssen wir unsere Möglichkeiten eiskalt nutzen.', -2, 1, 3],
    ['Hauptsache wir kreieren', 'Viel gefährlicher wäre es, gar nicht in den Strafraum zu kommen.', 2, 1, 2],
    ['Torhunger im Kader', 'Jeder Offensivspieler will sich heute gegen {opponent} zeigen.', 4, 4, 1],
  ]),
  q('pre-15', 'PRE_MATCH', 'GENERAL', 'Welchen Stellenwert hat die Defensivarbeit im Matchplan gegen {opponent}?', [
    ['Grundlage für alles', 'Eine stabile Null ebnet uns den Weg zu drei Punkten.', 2, 1, 4],
    ['Gemeinsames Verteidigen', 'Abwehr beginnt bei unseren Stürmern im ersten Anlaufen.', 3, 3, 3],
    ['Nicht nur hinten reinstellen', 'Nur destruktiv verteidigen entspricht nicht unserem Stil.', 2, 4, 1],
    ['Fehler minimieren', 'Einfache Ballverluste müssen wir gegen {opponent} komplett abstellen.', 0, 0, 4],
    ['Zweikampfhärte zeigen', 'Gegen {opponent} darf es keinen einzigen geschenkten Meter geben.', 4, 5, 2],
  ]),
  q('pre-16', 'PRE_MATCH', 'GENERAL', 'Bekommen Nachwuchstalente aus der Akademie gegen {opponent} eine Chance?', [
    ['Ja, fest eingeplant', 'Wer mutig trainiert, bekommt auch seine Minuten.', 5, 5, 3],
    ['Schauen auf den Spielverlauf', 'Wenn die Situation passt, werfen wir sie ohne Angst rein.', 3, 3, 2],
    ['Behutsam aufbauen', 'Wir verbrennen keinen jungen Spieler zu früh.', 1, 0, 4],
    ['U19/U23 beobachtet', 'Unsere Jugendabteilung liefert uns starke Alternativen.', 3, 3, 3],
    ['Heute zählt Erfahrung', 'Gegen {opponent} setzen wir primär auf abgeklärte Routine.', -1, -2, 2],
  ]),
  q('pre-17', 'PRE_MATCH', 'GENERAL', 'Rechnen Sie gegen {opponent} mit einem offenen Schlagabtausch oder einem Geduldsspiel?', [
    ['Taktisches Geduldsspiel', 'Wer den ersten Fehler macht, gibt das Spiel aus der Hand.', 1, 0, 4],
    ['Offener Schlagabtausch', 'Beide Teams suchen den Weg nach vorn – toll für die Zuschauer.', 3, 6, 0],
    ['Wir bestimmen den Takt', 'Wir wollen das Tempo klug wechseln und {opponent} überraschen.', 3, 3, 3],
    ['Hohes Anfangstempo', 'In den ersten 20 Minuten wollen wir sofort ein Zeichen setzen.', 4, 4, 2],
    ['Schwer vorherzusagen', 'Entscheidend ist, wie schnell wir uns auf das Spiel einstellen.', 1, 1, 2],
  ]),
  q('pre-18', 'PRE_MATCH', 'GENERAL', 'Was ist in dieser Saisonphase das realistische Ziel von {club}?', [
    ['Oben mitmischen', 'Wir verstecken uns in der {league} vor niemandem.', 4, 6, 1],
    ['Schritt für Schritt', 'Wir denken ausschließlich an die kommenden 90 Minuten gegen {opponent}.', 2, 1, 4],
    ['Konstanz aufbauen', 'Eine stabile Serie ist uns wichtiger als große Überschriften.', 2, 2, 4],
    ['Fans begeistern', 'Attraktiver, ehrlicher Fußball bringt am Ende auch Punkte.', 3, 6, 1],
    ['Ziele intern halten', 'Die Vorgaben des Vorstands sind allen in der Kabine klar.', 0, -1, 4],
  ]),
  q('pre-19', 'PRE_MATCH', 'GENERAL', 'Haben Sie den Gegner {opponent} per Videoanalyse genau studiert?', [
    ['Bis ins Detail', 'Unsere Analysten und Scouts haben jeden Laufweg seziert.', 2, 1, 4],
    ['Wesentliche Muster', 'Die Spieler bekommen klare Bilder, keine Informationsflut.', 4, 2, 3],
    ['Stärken nicht zu groß machen', 'Respekt ja, Ehrfurcht nein.', 3, 3, 2],
    ['Überraschungen erwartet', 'Gegner stellen gegen {club} oft um – wir bleiben flexibel.', 2, 1, 3],
    ['Instinkt zählt mit', 'Taktik hilft, aber auf dem Platz entscheiden Spieler.', 3, 2, 1],
  ]),
  q('pre-20', 'PRE_MATCH', 'GENERAL', 'Wie gehen Sie mit der Rolle als Favorit bzw. Außenseiter gegen {opponent} um?', [
    ['Rolle egal', 'Auf dem Papier gewinnt niemand ein Spiel in der {league}.', 2, 2, 3],
    ['Annehmen & liefern', 'Wenn wir favorisiert sind, treten wir genau so entschlossen auf.', 3, 4, 2],
    ['Außenseiter-Lust', 'Wir haben nichts zu verlieren und können {opponent} ärgern.', 5, 5, 2],
    ['Demut bewahren', 'Jeder Prozentpunkt Überheblichkeit wird sofort bestraft.', 1, 2, 4],
    ['Statistiken ignorieren', 'Was gestern war, interessiert nach dem Anpfiff niemanden mehr.', 2, 1, 2],
  ]),
  q('pre-21', 'PRE_MATCH', 'GENERAL', 'Gibt es vor dem Spiel gegen {opponent} einen Spieler, auf den Sie besonders setzen?', [
    ['Das ganze Kollektiv', 'Einer allein gewinnt nichts – unser Team ist der Star.', 4, 3, 3],
    ['Führungsspieler voran', 'Unsere erfahrenen Achsenspieler sollen Verantwortung übernehmen.', 3, 2, 3],
    ['Offensiv-Mut', 'Von unseren Angreifern erwarte ich heute Zug zum Tor.', 2, 3, 1],
    ['Torwart als Rückhalt', 'Unser Keeper strahlt aktuell enorme Ruhe aus.', 4, 2, 2],
    ['Keinen hervorheben', 'Namen machen nur unnötigen Druck auf einzelne Spieler.', 2, 0, 3],
  ]),
  q('pre-22', 'PRE_MATCH', 'GENERAL', 'Wie reagieren Sie auf die jüngsten Transfergerüchte rund um {club}?', [
    ['Klare Absage an Unruhe', 'Vor dem Spiel gegen {opponent} zählt kein einziges Gerücht.', 3, 1, 4],
    ['Normal im Geschäft', 'Gute Arbeit weckt Interesse – das nehmen wir als Kompliment.', 2, 2, 2],
    ['Kein Kommentar zu Namen', 'Über Transfers sprechen wir erst, wenn Tinte trocken ist.', 1, 1, 5],
    ['Kader ist eng zusammen', 'Die Spieler wissen genau, woran sie bei mir sind.', 4, 2, 3],
    ['Markt wird beobachtet', 'Unsere Scouts arbeiten im Hintergrund natürlich weiter.', 0, 3, 3],
  ]),
  q('pre-23', 'PRE_MATCH', 'GENERAL', 'Wie wichtig ist ein schneller Führungstreffer gegen {opponent}?', [
    ['Würde enorm helfen', 'Früh vorzulegen zwingt {opponent} aus der Reserve.', 3, 3, 2],
    ['90 Minuten bleiben ruhig', 'Auch bei einem 0:0 zur Pause geraten wir nicht in Panik.', 3, 1, 4],
    ['Nicht zu früh öffnen', 'Wir dürfen dafür nicht blind in Konter laufen.', 1, 0, 4],
    ['Energie sofort entfachen', 'Eine frühe Welle kann das Stadion zum Beben bringen.', 4, 6, 1],
    ['Ende zählt', 'Wichtiger als das 1:0 ist, wer am Schluss vorn liegt.', 2, 2, 2],
  ]),
  q('pre-24', 'PRE_MATCH', 'GENERAL', 'Welche Lehren ziehen Sie aus den letzten Spielen vor {opponent}?', [
    ['Fehler direkt angesprochen', 'Wir haben klare Video-Szenen ausgewertet und abgehakt.', 2, 1, 4],
    ['Gute Dinge stärken', 'Es war deutlich mehr Positives dabei als viele schreiben.', 4, 2, 2],
    ['Mehr Konsequenz gefordert', 'Sowohl vor dem eigenen als auch vor dem gegnerischen Tor.', 0, 2, 3],
    ['Ruhe beibehalten', 'Nicht nach jedem Spiel alles umwerfen – Kontinuität siegt.', 3, 1, 4],
    ['Neue Akzente setzen', 'Wir haben gegen {opponent} ein paar taktische Feinheiten angepasst.', 2, 2, 3],
  ]),
  q('pre-25', 'PRE_MATCH', 'GENERAL', 'Erwarten Sie ein hart umkämpftes, zweikampfbetontes Spiel?', [
    ['Definitiv bereit', 'Wir nehmen jeden Zweikampf fair, aber entschlossen an.', 4, 4, 2],
    ['Spielfluss suchen', 'Wir wollen den Ball laufen lassen statt ständig zu foulen.', 2, 2, 3],
    ['Karten vermeiden', 'Leidenschaft ja, dumme Platzverweise nein.', 1, 1, 4],
    ['Körpersprache zählt', 'Man muss vom ersten Ballkontakt an sehen, wer gewinnen will.', 4, 5, 2],
    ['Auf den Schiri vertrauen', 'Wir spielen sauber und konzentrieren uns auf unsere Aufgaben.', 1, 1, 3],
  ]),
  q('pre-26', 'PRE_MATCH', 'GENERAL', 'Wie bewerten Sie die Stimmung der Fans von {club} vor diesem Spieltag?', [
    ['Einfach großartig', 'Die Unterstützung trägt uns durch diese Saison.', 3, 7, 2],
    ['Müssen zurückzahlen', 'Mit einer leidenschaftlichen Leistung wollen wir die Kurve begeistern.', 3, 6, 2],
    ['Kritik ernst nehmen', 'Fans dürfen ehrlich sein – unsere Antwort geben wir auf dem Platz.', 1, 4, 3],
    ['Geduld erbitten', 'Entwicklung braucht Zeit, wir bitten um geschlossene Unterstützung.', 2, 1, 4],
    ['Fokus auf den Anpfiff', 'Umfeld-Diskussionen blenden wir bis Abpfiff komplett aus.', 1, -2, 3],
  ]),
  q('pre-27', 'PRE_MATCH', 'GENERAL', 'Wie sieht Ihr Plan für mögliche Rückstände gegen {opponent} aus?', [
    ['Kühlen Kopf bewahren', 'Wir haben genügend Zeit und Qualität, ein Spiel zu drehen.', 4, 2, 3],
    ['Gute Bank in petto', 'Von der Bank können wir offensiv sofort nachlegen.', 4, 3, 2],
    ['Gar nicht erst passieren lassen', 'Wir wollen von Anfang an hellwach in den Zweikämpfen sein.', 2, 2, 3],
    ['Plan B einstudiert', 'Eine Systemumstellung im Spiel ist bei uns sauber vorbereitet.', 3, 2, 4],
    ['Glaube bis zur 95.', 'Solange der Schiri nicht abpfeift, geben wir niemals auf.', 5, 5, 2],
  ]),
  q('pre-28', 'PRE_MATCH', 'GENERAL', 'Spielt die Tabellenposition von {opponent} in Ihrer Vorbereitung eine Rolle?', [
    ['Überhaupt nicht', 'In der {league} kann jeder jeden schlagen.', 2, 2, 3],
    ['Ehrliche Einordnung', 'Wir wissen genau, wo beide Mannschaften aktuell stehen.', 1, 1, 3],
    ['Motivation hochhalten', 'Unterschätzen werden wir {opponent} ganz sicher nicht.', 2, 2, 4],
    ['Chance zur Korrektur', 'Mit drei Punkten senden wir ein klares Signal an die Konkurrenz.', 4, 5, 2],
    ['Nur unser Schnitt zählt', 'Wir schauen auf unsere eigene Entwicklung, nicht auf andere.', 2, 1, 3],
  ]),
  q('pre-29', 'PRE_MATCH', 'GENERAL', 'Wie zufrieden sind Sie mit der Kommunikation innerhalb des Trainer- und Betreuerstabs?', [
    ['Blindes Verständnis', 'Jeder kennt seine Rolle – vom Athletiktrainer bis zum Physio.', 4, 2, 4],
    ['Offene Diskussionen', 'Wir hinterfragen uns täglich, um {club} besser zu machen.', 3, 2, 4],
    ['Medizinisch gut vernetzt', 'Entscheidungen über Einsätze treffen wir gemeinsam mit den Ärzten.', 3, 1, 5],
    ['Scouting liefert stark zu', 'Wir arbeiten datengestützt und pragmatisch Hand in Hand.', 2, 1, 4],
    ['Wollen noch enger wachsen', 'Abläufe werden stetig verfeinert – da ist noch Potenzial.', 1, 0, 3],
  ]),
  q('pre-30', 'PRE_MATCH', 'GENERAL', 'Wird {club} gegen {opponent} eher über die Flügel oder das Zentrum angreifen?', [
    ['Variabel bleiben', 'Wir nutzen genau den Raum, den uns {opponent} anbietet.', 3, 2, 3],
    ['Breite ausspielen', 'Flügelspiel und scharfe Hereingaben sollen für Gefahr sorgen.', 3, 3, 2],
    ['Kompakt durch die Mitte', 'Mit schnellen Doppelpässen wollen wir das Zentrum überladen.', 2, 3, 2],
    ['Kein Rezept verraten', 'Meine taktischen Karten lege ich hier nicht auf den Tisch.', 1, 1, 3],
    ['Einfach direkt vors Tor', 'Wichtig ist Zug zum Strafraum statt Schönspielerei.', 3, 4, 2],
  ]),
  q('pre-31', 'PRE_MATCH', 'GENERAL', 'Wie gehen Sie mit Spielern um, die derzeit auf der Bank sitzen müssen?', [
    ['Ehrliche Gespräche', 'Jeder kennt seine Gründe und was er tun muss.', 4, 1, 3],
    ['Sportliche Härte', 'Fußball ist Leistungssport – ich kann nur elf Spieler aufstellen.', -1, 1, 3],
    ['Große Rolle als Joker', 'Viele Spiele werden in den letzten 25 Minuten entschieden.', 4, 2, 2],
    ['Konkurrenz belebt', 'Druck auf den Positionen macht alle besser.', 2, 2, 3],
    ['Wird noch gebraucht', 'Die Saison ist lang, jeder im Kader bekommt seine Chance.', 3, 1, 2],
  ]),
  q('pre-32', 'PRE_MATCH', 'GENERAL', 'Gibt es nach den letzten Trainingseinheiten noch Fragezeichen bei angeschlagenen Spielern?', [
    ['Kein unnötiges Risiko', 'Gesundheit geht immer vor einem einzelnen Spieltag.', 3, 2, 4],
    ['Entscheidung beim Aufwärmen', 'Wir geben den Spielern bis kurz vor Anpfiff Zeit.', 1, 1, 2],
    ['Fast alle fit', 'Unser Kader ist nahezu komplett einsatzfähig.', 4, 3, 2],
    ['Reha läuft sauber', 'Unsere Physios bringen alle Schritt für Schritt zurück.', 2, 1, 4],
    ['Alternativen bereit', 'Sollte jemand ausfallen, springt der Nächste nahtlos ein.', 3, 1, 2],
  ]),
  q('pre-33', 'PRE_MATCH', 'GENERAL', 'Erwarten Sie gegen {opponent} ein faires Spiel oder emotionale Duelle?', [
    ['Emotionen gehören dazu', 'Respektvoller Kampf und Leidenschaft machen diesen Sport aus.', 3, 5, 1],
    ['Sportlich sauber bleiben', 'Wir antworten mit Fußball, nicht mit Provokationen.', 2, 2, 4],
    ['Nicht provozieren lassen', 'Gerade in hitzigen Minuten müssen wir klug bleiben.', 2, 1, 4],
    ['Derby-Feeling nutzen', 'Wenn es knistert, sind wir meistens am stärksten.', 4, 6, 2],
    ['Kühlen Kopf obenauf', 'Leidenschaft im Bein, Klarheit im Kopf.', 3, 3, 3],
  ]),
  q('pre-34', 'PRE_MATCH', 'GENERAL', 'Wie bewerten Sie die Entwicklung des Marktwerts und der Kaderqualität bei {club}?', [
    ['Positiver Trend', 'Man sieht deutlich, dass wir nachhaltige Werte aufbauen.', 3, 3, 5],
    ['Sportliches zählt mehr', 'Zahlen im Internet gewinnen keine Duelle gegen {opponent}.', 2, 2, 2],
    ['Junge Spieler reifen', 'Unsere Talente machen enorme Sprünge nach vorn.', 4, 3, 4],
    ['Wirtschaftlich vernünftig', 'Wir arbeiten streng innerhalb unserer finanziellen Grenzen.', 1, 0, 6],
    ['Noch viel Arbeit vor uns', 'Zufriedenheit ist der Anfang vom Stillstand.', 0, 2, 3],
  ]),
  q('pre-35', 'PRE_MATCH', 'GENERAL', 'Was versprechen Sie den Anhängern von {club} für den heutigen Auftritt?', [
    ['100 Prozent Einsatz', 'Die Fans werden eine Mannschaft sehen, die alles reinwirft.', 4, 6, 2],
    ['Mutigen Offensivfußball', 'Wir wollen nach vorn spielen und Chancen herausarbeiten.', 3, 6, 1],
    ['Kompakte Disziplin', 'Jeder wird für den Nebenmann kämpfen und Wege mitgehen.', 3, 3, 4],
    ['Keine leeren Versprechen', 'Worte vorab zählen wenig – wir reden auf dem Rasen.', 2, 4, 3],
    ['Drei Punkte als Ziel', 'Wir gehen raus, um {opponent} heute zu schlagen.', 4, 5, 2],
  ]),
  q('pre-36', 'PRE_MATCH', 'GENERAL', 'Wie groß ist der Einfluss von {opponent}s Trainer auf deren Spielidee?', [
    ['Deutliche Handschrift', 'Man erkennt sofort, wie organisiert sie auftreten.', 1, 1, 3],
    ['Schauen nur auf unsere Idee', 'Wenn wir unser Spiel durchbringen, müssen sie reagieren.', 3, 3, 2],
    ['Respektvolles Duell', 'Ich schätze die Arbeit der Kollegen in der {league} sehr.', 2, 2, 3],
    ['Taktisch vorbereitet', 'Auf mögliche Kniffe von der Seitenlinie haben wir Antworten.', 2, 1, 4],
    ['Spieler entscheiden', 'Am Ende stehen elf gegen elf auf dem Platz.', 2, 2, 2],
  ]),
  q('pre-37', 'PRE_MATCH', 'GENERAL', 'Welche Rolle spielen Auswärts- bzw. Reisestrapazen vor dem Spiel gegen {opponent}?', [
    ['Optimal organisiert', 'Reiseplanung und Erholung stimmen bis ins Detail.', 2, 1, 3],
    ['Keine Ausreden', 'Profis müssen mit jeder Anreise professionell umgehen.', 1, 2, 3],
    ['Zusammenschluss nutzen', 'Gemeinsame Fahrten schweißen die Gruppe weiter zusammen.', 4, 2, 2],
    ['Frische im Kopf', 'Ein Tapetenwechsel tut manchmal richtig gut.', 3, 1, 1],
    ['Zu Hause entspannter', 'Kurze Wege ins eigene Stadion sind natürlich ein Plus.', 2, 2, 1],
  ]),
  q('pre-38', 'PRE_MATCH', 'GENERAL', 'Wenn Sie sich vor dem Spiel gegen {opponent} eine Sache wünschen könnten – welche wäre es?', [
    ['Chancen nutzen', 'Effektivität vor dem gegnerischen Tor wäre Gold wert.', 2, 2, 2],
    ['Keine Verletzungen', 'Gesunde Spieler sind das wichtigste Kapital.', 4, 2, 4],
    ['Frühe Sicherheit', 'Ein ruhiger Start ins Spiel mit guter Ballkontrolle.', 3, 1, 3],
    ['Explosive Stimmung', 'Ein lautes, geschlossenes Stadion hinter unserer Elf.', 3, 6, 1],
    ['Zu Null gewinnen', 'Hinten dichthalten und vorn den entscheidenden Treffer setzen.', 3, 3, 4],
  ]),

  // =========================================================================
  // POST-MATCH GENERAL (35 Fragen)
  // =========================================================================
  q('post-01', 'POST_MATCH', 'GENERAL', 'Ihr erstes Fazit direkt nach dem {score} gegen {opponent}?', [
    ['Hochzufrieden', 'Ein reifer Auftritt – ich bin sehr stolz auf die Mannschaft.', 5, 4, 4],
    ['Verdient, aber Arbeit bleibt', 'Das {score} ist eine gute Basis, doch wir kennen die Details zum Nachschärfen.', 2, 2, 4],
    ['Enttäuscht vom Ergebnis', 'Da war gegen {opponent} deutlich mehr für uns drin.', -2, 1, 1],
    ['Glücklich mitgenommen', 'Ehrlich gesagt hatten wir heute auch das nötige Quäntchen Glück.', 1, 2, 2],
    ['Erstmal durchatmen', 'Wir lassen die Emotionen sacken und analysieren ab morgen nüchtern.', 1, 0, 3],
  ]),
  q('post-02', 'POST_MATCH', 'GENERAL', 'Wie bewerten Sie die Leistung Ihrer Defensive beim {score} gegen {opponent}?', [
    ['Sehr kompakt', 'Wir haben fast nichts Zugelassen und sauber verschoben.', 4, 3, 4],
    ['Zu viele Lücken', 'In der Rückwärtsbewegung müssen wir klar konsequenter werden.', -3, 0, 2],
    ['Torwart rettete uns', 'Unser Schlussmann hat heute mehrfach stark pariert.', 4, 3, 2],
    ['Gut verteidigt als Team', 'Auch unsere Offensivkräfte haben nach hinten geackert.', 4, 3, 3],
    ['Konzentrationsfehler', 'Kleine Wackler werden in der {league} sofort bestraft.', -2, 1, 2],
  ]),
  q('post-03', 'POST_MATCH', 'GENERAL', 'War das {score} gegen {opponent} aus Ihrer Sicht leistungsgerecht?', [
    ['Vollkommen', 'Über 90 Minuten betrachtet spiegelt das Ergebnis das Spiel wider.', 2, 2, 3],
    ['Hätten mehr verdient', 'Wir waren die aktivere Mannschaft mit den besseren Abschlüssen.', 2, 3, 1],
    ['Etwas geschmeichelt', '{opponent} hat uns das Leben heute extrem schwer gemacht.', 0, 2, 2],
    ['Effizienz entschied', 'Am Ende gewinnt, wer im Strafraum kühler bleibt.', 2, 1, 3],
    ['Tabelle zählt', 'Ab morgen schaut niemand mehr nach dem Wie, sondern nur nach Punkten.', 1, 0, 3],
  ]),
  q('post-04', 'POST_MATCH', 'GENERAL', 'Wie zufrieden waren Sie mit den Einwechslungen gegen {opponent}?', [
    ['Perfektes Händchen', 'Die Joker haben sofort neuen Schwung und Tiefe gebracht.', 5, 3, 3],
    ['Frische bewahrt', 'Die Wechsel waren nötig, um das Tempo bis zum Schluss zu halten.', 3, 1, 2],
    ['Hätte früher reagieren können', 'Im Nachhinein wäre ein frischer Impuls früher sinnvoll gewesen.', 0, 2, 2],
    ['Schwere Integration ins Spiel', 'Es ist nie leicht, in so eine intensive Partie zu kommen.', 2, 0, 1],
    ['Breite gezeigt', 'Man sieht, dass wir auf der Bank echte Qualität haben.', 4, 2, 3],
  ]),
  q('post-05', 'POST_MATCH', 'GENERAL', 'Wie erklären Sie sich die Schwächephase zwischendurch gegen {opponent}?', [
    ['Normal über 90 Minuten', 'Keine Mannschaft dominiert jeden einzelnen Abschnitt.', 2, 1, 2],
    ['Zu viele leichte Fehler', 'Wir haben {opponent} durch unsaubere Pässe selbst stark gemacht.', -2, 1, 3],
    ['Kraftfrage', 'Das hohe Anfangstempo hat etwas Körner gekostet.', 1, 0, 2],
    ['Mental gut rausgekommen', 'Entscheidend war, dass wir uns danach wieder gefangen haben.', 4, 3, 3],
    ['Wird klar analysiert', 'Diese zehn Minuten zeigen wir der Mannschaft in der Videoanalyse.', 0, 1, 4],
  ]),
  q('post-06', 'POST_MATCH', 'GENERAL', 'Welchen Einfluss hatte die Schiedsrichter-Leistung auf das {score}?', [
    ['Kein Kommentar zu Refs', 'Wir suchen Fehler bei uns selbst, nicht beim Unparteiischen.', 1, 1, 5],
    ['Solide geleitet', 'Bei dem Tempo war es keine leichte Aufgabe – insgesamt ordentlich.', 2, 1, 3],
    ['Einige harte Pfiffe', 'Ich fand die Linie streckenweise etwas unausgewogen.', 1, 3, -1],
    ['Sehr kleinlich heute', 'Das hat dem Spielfluss auf beiden Seiten geschadet.', 1, 2, -1],
    ['Schnell abhaken', 'Entscheidungen ändern wir nach Abpfiff ohnehin nicht mehr.', 1, 0, 3],
  ]),
  q('post-07', 'POST_MATCH', 'GENERAL', 'Wie groß war der Anteil des Publikums an diesem Auftritt?', [
    ['Weltklasse-Stimmung', 'Die Fans haben uns durch die schweren Minuten getragen.', 4, 8, 2],
    ['Gute Wechselwirkung', 'Unser Einsatz auf dem Platz hat den Funken auf die Ränge getragen.', 4, 6, 2],
    ['Danke für die Treue', 'Gerade an schwierigen Tagen bedeutet uns dieser Support alles.', 3, 6, 2],
    ['Auswärts stark vertreten', 'Man hat unseren Block über das gesamte Spiel gehört.', 4, 7, 1],
    ['Wollen noch mehr mitnehmen', 'Mit Konstanz füllen wir das Stadion weiter.', 2, 4, 3],
  ]),
  q('post-08', 'POST_MATCH', 'GENERAL', 'Was nehmen Sie Positives aus dem Spiel gegen {opponent} in die nächste Woche mit?', [
    ['Die Mentalität', 'Keiner hat sich versteckt, jeder ist für den anderen gerannt.', 5, 4, 3],
    ['Spielerische Lösungen', 'Im Aufbau haben wir einige mutige, saubere Angriffe gezeigt.', 4, 3, 3],
    ['Standard-Stabilität', 'Bei Ecken und Freistößen standen wir heute sehr sicher.', 3, 1, 3],
    ['Wichtige Erfahrung', 'Solche intensiven Partien bringen unser junges Team weiter.', 3, 2, 4],
    ['Selbstvertrauen', 'Das Gefühl nach Abpfiff nehmen wir voll ins Training mit.', 5, 3, 2],
  ]),
  q('post-09', 'POST_MATCH', 'GENERAL', 'Wie beurteilen Sie die Chancenverwertung beim {score}?', [
    ['Eiskalt zugeschlagen', 'Wenn wir so konsequent abschließen, sind wir schwer zu stoppen.', 4, 4, 3],
    ['Luft nach oben', 'Wir hätten den Deckel früher draufmachen müssen.', -1, 1, 2],
    ['Schlicht Pech dabei', 'Aluminium oder starker Keeper – manchmal will der Ball nicht rein.', 2, 1, 1],
    ['Zu hektisch im Strafraum', 'Im letzten Drittel fehlte uns heute etwas Ruhe.', -2, 0, 2],
    ['Wichtig sind die Chancen', 'Solange wir uns so oft durchkombinieren, kommen die Tore.', 3, 2, 2],
  ]),
  q('post-10', 'POST_MATCH', 'GENERAL', 'Hat Ihr Matchplan gegen {opponent} genau so funktioniert wie erhofft?', [
    ['Wie auf dem Reißbrett', 'Die Mannschaft hat jede Anweisung diszipliniert umgesetzt.', 5, 3, 5],
    ['Größtenteils ja', 'Einige Details haben gestimmt, andere mussten wir nachjustieren.', 2, 2, 3],
    ['Mussten früh umstellen', '{opponent} hat uns taktisch überrascht – die Anpassung klappte.', 3, 2, 4],
    ['Nein, nehme ich auf mich', 'Heute lag ich bei ein, zwei Ideen daneben – das korrigiere ich.', 3, 3, 1],
    ['Wichtiger war der Wille', 'Taktik ist Basis, aber gewonnen wird über Zweikämpfe.', 4, 4, 2],
  ]),
  q('post-11', 'POST_MATCH', 'GENERAL', 'Wie lautet die Stimmung gerade eben in der Kabine von {club}?', [
    ['Riesige Freude', 'Die Jungs feiern kurz, ab morgen liegt der Fokus wieder vorn.', 5, 4, 2],
    ['Ruhig und fokussiert', 'Keine Überheblichkeit – wir ordnen das sauber ein.', 2, 1, 4],
    ['Deutlich geknickt', 'Die Enttäuschung zeigt, wie viel den Spielern dieser Verein bedeutet.', 1, 2, 2],
    ['Selbstkritisch', 'Man hört schon erste Gespräche über Verbesserungen – starkes Zeichen.', 3, 2, 4],
    ['Erschöpft aber stolz', 'Alle haben heute das letzte Prozent auf dem Rasen gelassen.', 5, 4, 2],
  ]),
  q('post-12', 'POST_MATCH', 'GENERAL', 'Welchen Spieler von {club} möchten Sie nach diesem Spiel besonders hervorheben?', [
    ['Niemanden einzeln', 'Das war eine geschlossene Mannschaftsleistung.', 4, 3, 3],
    ['Unsere Abwehrreihe', 'Die Jungs hinten haben heute bärenstark gearbeitet.', 4, 2, 3],
    ['Das Mittelfeld', 'Wie sie das Tempo kontrolliert haben, war beeindruckend.', 4, 2, 3],
    ['Die Bankspieler', 'Energie von draußen hat heute den Unterschied gemacht.', 5, 2, 2],
    ['Unseren Torhüter', 'Mit dieser Ausstrahlung gibt er der ganzen Kette Sicherheit.', 4, 3, 2],
  ]),
  q('post-13', 'POST_MATCH', 'GENERAL', 'Wie ordnen Sie das {score} mit Blick auf die Tabelle der {league} ein?', [
    ['Wichtige Momentaufnahme', 'Schön für die Moral, aber die Saison ist noch lang.', 2, 2, 3],
    ['Großer Schritt', 'Genau solche Ergebnisse bringen uns unseren Zielen näher.', 4, 4, 4],
    ['Kein Grund zur Panik', 'Wir bleiben bei unserem Plan und lassen uns nicht verrückt machen.', 2, 0, 3],
    ['Weckruf zur rechten Zeit', 'Wir sehen klar, wo wir nachlegen müssen.', -1, 1, 3],
    ['Ich schaue erst im Mai', 'Auf Tabellen schauen hilft vor dem nächsten Training wenig.', 1, 1, 3],
  ]),
  q('post-14', 'POST_MATCH', 'GENERAL', 'Wie zufrieden sind Sie mit dem Pressing und Ballgewinnen gegen {opponent}?', [
    ['Richtig giftig', 'Unsere hohen Ballgewinne haben {opponent} massiv gestresst.', 4, 4, 3],
    ['Teilweise zu spät', 'Ein Schritt zu spät, und der Gegner überspielt dich sofort.', -2, 0, 2],
    ['Bewusst tiefer gestanden', 'Wir haben die Räume eng gemacht statt wild zu pressen.', 2, 1, 4],
    ['Kraft gut eingeteilt', 'Wir wussten genau, wann wir anlaufen und wann wir durchatmen.', 3, 2, 4],
    ['Müssen geschlossener anlaufen', 'Abstände zwischen den Ketten waren teils zu groß.', -1, 1, 3],
  ]),
  q('post-15', 'POST_MATCH', 'GENERAL', 'Hat Sie {opponent} in irgendeiner Weise überrascht?', [
    ['Eigentlich nicht', 'Unsere Analyse vorab traf ziemlich genau ins Schwarze.', 2, 1, 4],
    ['Hohe Zweikampfhärte', 'Es war deutlich körperlicher als erwartet.', 1, 2, 2],
    ['Mutiger Auftakt', 'Respekt vor ihrer Anfangsphase – wir haben es gut überstanden.', 2, 2, 2],
    ['Sehr tief verteidigt', 'Gegen so einen Block muss man erst mal Lösungen finden.', 1, 1, 3],
    ['Schneller als gedacht', 'Bei ihrem Umschaltspiel mussten wir hellwach sein.', 0, 0, 3],
  ]),
  q('post-16', 'POST_MATCH', 'GENERAL', 'Was machen Sie morgen als Erstes nach diesem {score}?', [
    ['Regeneration & Pflege', 'Die Körper müssen nach dieser Intensität zuerst erholt werden.', 3, 1, 4],
    ['Videoanalyse mit Staff', 'Wir picken drei Schlüsselszenen heraus und lernen daraus.', 2, 1, 4],
    ['Familie & Abschalten', 'Ein Abend Abstand tut auch einem Manager mal gut.', 1, 2, 2],
    ['Gespräche mit Spielern', 'Ein kurzes Einzel-Feedback stärkt das Vertrauen sofort.', 4, 1, 3],
    ['Blick auf nächsten Gegner', 'Die Vorbereitung auf die nächste Aufgabe startet direkt.', 2, 2, 4],
  ]),
  q('post-17', 'POST_MATCH', 'GENERAL', 'Wie haben sich die neuen Spieler im Duell gegen {opponent} geschlagen?', [
    ['Sofort ein Faktor', 'Sie bringen genau die Qualität ein, die wir gesucht haben.', 5, 4, 4],
    ['Ordentlicher Schritt', 'Man sieht von Woche zu Woche mehr Selbstverständnis.', 4, 2, 3],
    ['Noch etwas Eingewöhnung', 'Geduld zahlt sich bei ihnen sicher aus.', 2, 1, 3],
    ['Kämpferisch stark', 'Selbst wenn noch nicht jeder Pass sitzt, stimmt die Einstellung.', 4, 3, 2],
    ['Zusammengewachsen', 'Es wirkt bereits, als würden sie lange bei {club} spielen.', 5, 4, 3],
  ]),
  q('post-18', 'POST_MATCH', 'GENERAL', 'Wie bewerten Sie das Zweikampfverhalten Ihrer Elf heute?', [
    ['Sehr entschlossen', 'Die zweiten Bälle gehörten heute eindeutig uns.', 4, 4, 3],
    ['Zu brav in der Mitte', 'In den direkten Duellen müssen wir künftig mehr Biss zeigen.', -3, 0, 2],
    ['Klug und sauber', 'Wir haben viele Bälle ohne unnötige Fouls erobert.', 3, 2, 4],
    ['Kämpferisch tadellos', 'An der Einstellung hat es keine Sekunde gelegen.', 4, 4, 2],
    ['Gute Balance', 'Härte ja, aber immer innerhalb der Regeln.', 2, 2, 4],
  ]),
  q('post-19', 'POST_MATCH', 'GENERAL', 'Hätte {club} in den Schlussminuten mehr Mut oder mehr Sicherheit gebraucht?', [
    ['Richtig abgezockt', 'Wir haben die Schlussphase clever heruntergespielt.', 4, 2, 4],
    ['Mehr Ruhe am Ball', 'Das Ballbesitzspiel hätte uns am Ende Druck erspart.', 1, 0, 3],
    ['Wollten den Sieg erzwingen', 'Das Risiko am Ende passte zu unserem Charakter.', 3, 5, 1],
    ['Etwas zu passiv', 'Wir haben {opponent} zu leicht in unseren Strafraum gelassen.', -2, 0, 2],
    ['Kraft war am Ende', 'Nach dem Pensum zählt allein, was unter dem Strich steht.', 2, 1, 2],
  ]),
  q('post-20', 'POST_MATCH', 'GENERAL', 'Hat das Passspiel beim {score} Ihren Vorstellungen entsprochen?', [
    ['Sehr flüssig', 'Unser Kombinationsspiel lief teils richtig ansehnlich.', 4, 4, 3],
    ['Zu viele Fehlpässe', 'Im Aufbau waren wir heute zu ungenau.', -2, 0, 2],
    ['Pragmatisch gelöst', 'Manchmal ist der lange Ball die klügere Option.', 1, 1, 3],
    ['Gute Tiefenläufe', 'Die Schnittstellenpässe waren heute unsere stärkste Waffe.', 3, 3, 3],
    ['Konstanz fehlt noch', 'Phasenweise top, phasenweise zu hastig.', 0, 1, 2],
  ]),
  q('post-21', 'POST_MATCH', 'GENERAL', 'Wie gehen Sie mit Kritik nach diesem Spieltag um?', [
    ['Sachliche Kritik willkommen', 'Wenn sie konstruktiv ist, schauen wir genau hin.', 2, 2, 4],
    ['Kabine schützen', 'Ich lasse nicht zu, dass meine Spieler unfair zerrissen werden.', 5, 3, 2],
    ['Fokus auf Fakten', 'Schlagzeilen von heute sind morgen Altpapier.', 1, 1, 3],
    ['Eigener Anspruch ist höher', 'Niemand ist kritischer mit mir als ich selbst.', 2, 3, 3],
    ['Antwort auf dem Platz', 'Nächste Woche geben wir die beste Reaktion im Spiel.', 4, 4, 2],
  ]),
  q('post-22', 'POST_MATCH', 'GENERAL', 'Wie war die Fitness Ihrer Mannschaft über die vollen 90 Minuten?', [
    ['Stark bis zum Schluss', 'Unser Training zahlt sich in den Schlussminuten sichtbar aus.', 4, 3, 4],
    ['Am Ende müde Beine', 'Die intensive Woche war nach der 70. Minute spürbar.', 0, 0, 2],
    ['Clever dosiert', 'Wir haben das Tempo in den richtigen Momenten verlangsamt.', 2, 1, 4],
    ['Rotation überlegen', 'Wir beobachten die Frischewerte vor dem nächsten Spieltag genau.', 1, 0, 4],
    ['Wille hat getragen', 'Wenn der Kopf will, findet der Körper Reserven.', 4, 4, 2],
  ]),
  q('post-23', 'POST_MATCH', 'GENERAL', 'Wie wichtig war die Leistung Ihres Mittelfelds gegen {opponent}?', [
    ['Herzstück des Spiels', 'Dort haben wir die Kontrolle gewonnen und gehalten.', 4, 2, 3],
    ['Zu leicht überspielt', 'Im Zentrum müssen wir kompakter zusammenrücken.', -2, 0, 2],
    ['Viel Laufarbeit', 'Die Jungs in der Zentrale haben enorme Räume abgedeckt.', 4, 3, 3],
    ['Kreative Akzente', 'Die Ideen zwischen den Linien haben uns nach vorn getragen.', 3, 4, 2],
    ['Teamaufgabe', 'Ohne Unterstützung aus Abwehr und Sturm geht auch im Zentrum nichts.', 3, 1, 3],
  ]),
  q('post-24', 'POST_MATCH', 'GENERAL', 'Spüren Sie, dass diese Mannschaft im Vergleich zum Saisonstart gewachsen ist?', [
    ['Enorme Entwicklung', 'Automatismen sitzen, die Abläufe werden immer selbstverständlicher.', 5, 4, 4],
    ['Es geht voran', 'Noch sind wir nicht am Ziel, aber der Trend stimmt.', 3, 2, 4],
    ['Heute ein Rückschritt', 'Ehrlichkeit gehört dazu: Das war heute zu wenig.', -2, 2, 3],
    ['Auf und ab ist normal', 'Entwicklung verläuft selten nur geradlinig.', 2, 0, 3],
    ['Potenzial riesig', 'In dieser Gruppe steckt noch viel mehr.', 4, 3, 3],
  ]),
  q('post-25', 'POST_MATCH', 'GENERAL', 'Was sagen Sie zum Verhalten der eigenen Bank und Ersatzspieler?', [
    ['Toller Zusammenhalt', 'Alle haben lautstark mitgefiebert und unterstützt.', 5, 3, 2],
    ['Professionell geblieben', 'Auch ohne Einsatz ordnen sich alle dem Team unter.', 4, 2, 3],
    ['Energie sofort da', 'Von der Bank kam sofort positive Ausstrahlung.', 4, 3, 2],
    ['Wettkampf erwünscht', 'Jeder darf unzufrieden sein, wenn er nicht spielt – solange er arbeitet.', 2, 1, 3],
    ['Starkes Zeichen für {club}', 'So sieht echte Geschlossenheit aus.', 4, 4, 3],
  ]),
  q('post-26', 'POST_MATCH', 'GENERAL', 'Wie haben Sie die kommunizierte Taktik von {opponent} gekontert?', [
    ['Früh umgeschaltet', 'Wir haben ihre Schwachstellen außen konsequent bespielt.', 3, 2, 4],
    ['Geduldig geblieben', 'Irgendwann öffnete sich der gewünschte Raum im Zentrum.', 3, 2, 4],
    ['Gegenhalten', 'Ihre Physis haben wir mit eigenem Kampf ausgeglichen.', 4, 4, 2],
    ['War knifflig', '{opponent} hat es uns wirklich nicht leicht gemacht.', 1, 1, 2],
    ['Kleine Details', 'Zwei Umstellungen zur Pause haben die Partie gedreht.', 3, 3, 4],
  ]),
  q('post-27', 'POST_MATCH', 'GENERAL', 'Gibt es nach diesem Spiel Verletzungssorgen bei {club}?', [
    ['Zum Glück alles heil', 'Nach jetzigem Stand sind alle Spieler gesund durchgekommen.', 4, 2, 3],
    ['Untersuchung abwarten', 'Unsere medizinische Abteilung schaut sich das morgen genau an.', 0, 0, 3],
    ['Nur leichte Schläge', 'Ein paar blaue Flecken gehören zum Fußball dazu.', 2, 1, 2],
    ['Teamarzt hat Vorrang', 'Wir lassen keinen angeschlagenen Spieler zu früh auflaufen.', 2, 2, 4],
    ['Kader fängt alles auf', 'Falls jemand pausiert, stehen fitte Teamkollegen bereit.', 3, 1, 2],
  ]),
  q('post-28', 'POST_MATCH', 'GENERAL', 'Wird sich das Ergebnis auf Ihre Aufstellung am nächsten Spieltag auswirken?', [
    ['Leistung wird belohnt', 'Wer heute überzeugt hat, hat sehr gute Karten.', 4, 2, 3],
    ['Neue Woche, neue Chance', 'Im Training starten alle wieder bei null.', 3, 1, 3],
    ['Kein Schnellschuss', 'Ich bewerte nie nur einen einzelnen Auftritt.', 2, 1, 4],
    ['Positionen offen', 'Ein, zwei Änderungen sind immer denkbar.', 1, 1, 2],
    ['Frische mit einrechnen', 'Neben Form zählt auch die Belastung über die Woche.', 2, 0, 4],
  ]),
  q('post-29', 'POST_MATCH', 'GENERAL', 'Wie haben Sie die Körpersprache Ihrer Spieler direkt nach Abpfiff wahrgenommen?', [
    ['Voller Stolz', 'Man sah sofort, was ihnen dieses Ergebnis bedeutet.', 4, 4, 2],
    ['Hunger nach mehr', 'Keine Selbstzufriedenheit – genau das liebe ich.', 4, 3, 4],
    ['Wut über Fehler', 'Diese gesunde Ärgerenergie nutzen wir nächste Woche.', 2, 3, 2],
    ['Ehrlich selbstkritisch', 'Sie wissen selbst ganz genau, was besser laufen muss.', 2, 2, 4],
    ['Ruhig abgeklatscht', 'Professionelle Haltung gegenüber {opponent} und den Fans.', 3, 3, 3],
  ]),
  q('post-30', 'POST_MATCH', 'GENERAL', 'Haben Sie das Gefühl, dass der Vorstand Ihre Linie aktuell voll mitträgt?', [
    ['Sehr enger Austausch', 'Wir sprechen ehrlich und arbeiten gemeinsam langfristig.', 2, 1, 6],
    ['Vertrauen spürbar', 'Ergebnisse helfen, aber die Richtung stimmt auch unabhängig davon.', 2, 2, 5],
    ['Ergebnisse entscheiden', 'Im Profifußball zählen am Ende immer die Punkte.', 1, 1, 3],
    ['Kein Thema nach Abpfiff', 'Heute gehört die Bühne der Mannschaft.', 3, 2, 1],
    ['Ruhe im Verein', 'Die sachliche Zusammenarbeit bei {club} ist unsere Stärke.', 2, 2, 5],
  ]),
  q('post-31', 'POST_MATCH', 'GENERAL', 'Wie haben Ihnen die Standardsituationen von {club} heute gefallen?', [
    ['Ständige Gefahr', 'Das Sondertraining macht sich endlich bezahlt.', 4, 3, 3],
    ['Defensiv makellos', 'Keine einzige gefährliche Ecke zugelassen.', 3, 2, 4],
    ['Etwas harmlos', 'Da müssen unsere Schützen präziser in den Raum zielen.', -1, 0, 2],
    ['Gute Varianten', 'Schön, dass die Einstudierungen auf dem Platz geklappt haben.', 3, 3, 3],
    ['Luft für nächste Woche', 'An Timing und Laufwegen feilen wir weiter.', 1, 1, 3],
  ]),
  q('post-32', 'POST_MATCH', 'GENERAL', 'Was entgegnen Sie Beobachtern, die das Spiel als zäh bezeichnet haben?', [
    ['Manchmal ist es Arbeit', 'Nicht jedes Spiel in der {league} wird zum Zauberfußball.', 1, 1, 3],
    ['Mir reicht die Kontrolle', 'Defensive Stabilität gewinnt am Ende genauso Punkte.', 2, 0, 4],
    ['Schlagabtausch vermieden', 'Wir haben klug agiert statt kopflos zu öffnen.', 2, 1, 4],
    ['Nächstes Mal mutiger', 'Ich verstehe den Wunsch nach mehr Tempo – daran arbeiten wir.', 1, 4, 2],
    ['Zwei Teams auf dem Platz', '{opponent} hat die Räume extrem gut verdichtet.', 1, 1, 2],
  ]),
  q('post-33', 'POST_MATCH', 'GENERAL', 'Wie wichtig ist der Umgang mit der eigenen Fehlerquote in der {league}?', [
    ['Absolut entscheidend', 'Wer weniger Geschenke verteilt, steht am Ende weiter oben.', 1, 1, 4],
    ['Mut zum Risiko behalten', 'Ohne Mut zu schwierigen Pässen entsteht kein Tor.', 3, 3, 2],
    ['Gute Mischung nötig', 'Hinten einfach, vorne frech.', 3, 2, 4],
    ['Fehler gehören dazu', 'Wichtig ist nur, wie schnell der Nebenmann hilft.', 5, 2, 2],
    ['Heute klar zu verbessern', 'Zwei, drei Ballverluste dürfen uns nicht wieder passieren.', -1, 1, 3],
  ]),
  q('post-34', 'POST_MATCH', 'GENERAL', 'Können Sie schon etwas zum kommenden Spieltag und den nächsten Trainingstagen sagen?', [
    ['Fokus ab morgen', 'Erst regenerieren, dann voll auf den nächsten Gegner.', 2, 1, 3],
    ['Belastung klug planen', 'Ein freier Tag und dann knackige Einheiten.', 3, 1, 4],
    ['Vorfreude riesig', 'Die Jungs wollen direkt wieder auf den Rasen.', 4, 4, 2],
    ['Noch geheim', 'Wie wir taktisch starten, sehen Sie am Spieltag.', 1, 1, 2],
    ['Auf diesem Auftritt bauen', 'Wir wollen genau diese Basis bestätigen.', 3, 3, 3],
  ]),
  q('post-35', 'POST_MATCH', 'GENERAL', 'Ein letztes Wort an die Fans von {club} nach dem {score}?', [
    ['Danke für alles!', 'Eure Energie hat uns heute extrem gutgetan.', 4, 7, 2],
    ['Wir bleiben hungrig', 'Gemeinsam holen wir in dieser Saison noch Großes.', 4, 6, 3],
    ['Kommt gut heim', 'Wir sehen uns nächste Woche mit frischem Mut.', 2, 5, 2],
    ['Entschuldigung für heute', 'Das war nicht unser Anspruch – wir machen es wieder gut.', 2, 5, 1],
    ['Zusammenhalten', 'In guten wie in schweren Tagen zählt nur {club}.', 4, 6, 3],
  ]),

  // =========================================================================
  // SONDER-TRIGGER (8 Trigger × 4 Fragen = 32 Fragen)
  // =========================================================================
  // 1) GOALS_3_PLUS
  q('tr-g3-01', 'POST_MATCH', 'GOALS_3_PLUS', 'Ein echtes Torspektakel beim {score} gegen {opponent}! Woher kam diese Offensivwucht?', [
    ['Mutiges Training', 'Wir haben genau solche Abschlüsse die ganze Woche über erarbeitet.', 5, 6, 3],
    ['Spielfreude pur', 'Die Jungs haben frei aufgespielt und sich gegenseitig gesucht.', 6, 7, 3],
    ['Defensive nicht vergessen', 'Tore sind toll, aber über die Gegentreffer reden wir noch.', 0, 1, 4],
    ['Riesige Werbung für Fußball', 'Für die Zuschauer war das ein unvergesslicher Nachmittag.', 3, 8, 2],
    ['Auf dem Boden bleiben', 'Ein Spektakel bringt auch nur drei Punkte – weiter arbeiten.', 2, 2, 5],
  ]),
  q('tr-g3-02', 'POST_MATCH', 'GOALS_3_PLUS', 'Drei oder mehr Treffer – platzt bei der Offensive von {club} jetzt endgültig der Knoten?', [
    ['Qualität zeigt sich', 'Ich habe immer gesagt, dass diese Jungs Tore im Fuß haben.', 5, 5, 3],
    ['Erste Bestätigung', 'Schön, aber wir müssen das gegen andere Gegner wiederholen.', 2, 2, 4],
    ['Kollektive Gefahr', 'Stark ist, wie viele verschiedene Spieler nach vorn drücken.', 5, 4, 3],
    ['Nicht zu wild werden', 'Bei aller Offensive müssen wir die Restverteidigung halten.', 1, 1, 4],
    ['Fans genießen lassen', 'Heute dürfen alle Anhänger einfach mal stolz sein.', 4, 7, 2],
  ]),
  q('tr-g3-03', 'POST_MATCH', 'GOALS_3_PLUS', 'Wie schwer war es bei diesem Torregen ({score}), von außen die Ordnung zu bewahren?', [
    ['Ruhig geblieben', 'Ich wollte verhindern, dass wir kopflos hin und her rennen.', 3, 2, 4],
    ['Emotionen zugelassen', 'Solche Spiele erlebt man nicht jede Woche.', 4, 6, 1],
    ['Frische Kräfte geholfen', 'Die Wechsel haben uns am Ende wieder Struktur gegeben.', 3, 2, 3],
    ['Zuschauer im Rausch', 'Das Stadion hat uns förmlich vorwärts getragen.', 4, 7, 2],
    ['Taktisch nachbessern', 'Ein wilder Schlagabtausch ist eigentlich nicht mein Ideal.', 0, 0, 4],
  ]),
  q('tr-g3-04', 'POST_MATCH', 'GOALS_3_PLUS', 'Wächst nach dem {score} die Erwartungshaltung an die Torausbeute von {club}?', [
    ['Gerne annehmen', 'Wir wollen attraktiv spielen – daran lassen wir uns messen.', 4, 6, 2],
    ['Realistisch bleiben', 'Ein 1:0 zählt in der Tabelle genauso viel.', 1, 1, 4],
    ['Jede Woche neue Aufgabe', 'Der nächste Gegner verteidigt vielleicht komplett anders.', 2, 1, 3],
    ['Selbstvertrauen mitnehmen', 'Mit dieser Lockerheit vor dem Tor wird es leichter.', 5, 4, 3],
    ['Balance ist Trumpf', 'Offensiv mutig, defensiv konsequent – so bleiben wir oben.', 3, 3, 4],
  ]),

  // 2) GOALS_10_PLUS
  q('tr-g10-01', 'POST_MATCH', 'GOALS_10_PLUS', '{score}! Ein zweistelliges Ergebnis erlebt man nur einmal im Leben – was geht Ihnen durch den Kopf?', [
    ['Sprachlos und stolz', 'Ein historischer Tag für {club}, der in den Geschichtsbüchern bleibt.', 8, 10, 6],
    ['Respekt vor {opponent}', 'Trotz des Ergebnisses gebührt {opponent} fairer Respekt.', 4, 5, 5],
    ['Gierig geblieben', 'Die Mannschaft hat keine Sekunde nachgelassen – grandios!', 6, 8, 5],
    ['Unwirklicher Abend', 'Ich muss mir dieses {score} selbst noch einmal in Ruhe ansehen.', 5, 7, 3],
    ['Blick sofort weiter', 'Feiern ist heute erlaubt, ab morgen zählen die nächsten Punkte.', 3, 3, 6],
  ]),
  q('tr-g10-02', 'POST_MATCH', 'GOALS_10_PLUS', 'Nach diesem unglaublichen {score} – haben Sie den Spielern geraten, irgendwann Tempo herauszunehmen?', [
    ['Nein, weiter spielen', 'Echter Respekt bedeutet, den Gegner bis zum Ende ernst zu nehmen.', 6, 7, 4],
    ['Ball zirkulieren lassen', 'In der Schlussphase ging es um Kontrolle statt Demütigung.', 3, 3, 5],
    ['Joker durften sich zeigen', 'Die Eingewechselten sollten ihre Chance voll nutzen.', 5, 5, 3],
    ['Unaufhaltsamer Rausch', 'Heute ging einfach jeder Schuss rein – das stoppst du nicht.', 6, 8, 3],
    ['Ruhig überstanden', 'Hauptsache es hat sich in diesem Wahnsinn niemand verletzt.', 3, 2, 5],
  ]),
  q('tr-g10-03', 'POST_MATCH', 'GOALS_10_PLUS', 'Gehört dieses {score} gegen {opponent} ab sofort in die ewige Vereinschronik von {club}?', [
    ['Absolut ja', 'Darüber werden unsere Fans noch in zwanzig Jahren reden.', 6, 10, 4],
    ['Trophäen zählen mehr', 'Ein Rekordsieg ist schön, aber Titel sind unser großes Ziel.', 3, 4, 6],
    ['Verdiente Belohnung', 'Dieses Spiel krönt die harte Arbeit der letzten Monate.', 6, 6, 5],
    ['Vorsicht vor Abheben', 'Wenn wir nächstes Mal 5 % weniger geben, sind wir fällig.', 1, 2, 5],
    ['Erinnerung fürs Team', 'Ich hoffe, jeder Spieler speichert dieses Gefühl für immer ab.', 7, 6, 3],
  ]),
  q('tr-g10-04', 'POST_MATCH', 'GOALS_10_PLUS', 'Wie schätzen Sie die historische Dimension eines solchen {score} in der {league} ein?', [
    ['Absoluter Ausnahmetag', 'Das passiert vielleicht einmal pro Jahrzehnt im Fußball.', 5, 7, 4],
    ['Qualität & Moral vereint', 'Spielerisch stark und mental gnadenlos bis zur 90. Minute.', 6, 7, 5],
    ['Kein Maßstab für Alltag', 'Wir erwarten jetzt nicht jeden Samstag ein zweistelliges Spiel.', 2, 2, 5],
    ['Werbung für den Klub', 'Heute spricht ganz Deutschland über {club}.', 4, 9, 6],
    ['Sportlich einordnen', 'Solche Ergebnisse zeigen auch, wie wichtig Tagesform ist.', 2, 1, 4],
  ]),

  // 3) STOPPAGE_TIME_COMEBACK
  q('tr-st-01', 'POST_MATCH', 'STOPPAGE_TIME_COMEBACK', 'Wahnsinn in der Nachspielzeit! Wie haben Sie diesen späten Twist zum {score} erlebt?', [
    ['Pure Ekstase', 'Für genau diese Sekunden liebt man den Fußball!', 8, 10, 4],
    ['Nie aufgegeben', 'Die Mannschaft hat bis zur letzten Sekunde an sich geglaubt.', 7, 7, 4],
    ['Herzschlag-Finale', 'Meinen Nerven hätten ein paar ruhigere Minuten sicher gutgetan.', 4, 6, 2],
    ['Mentalitäts-Monster', 'Wir drehen Spiele nicht zufällig, sondern über Fitness und Willen.', 6, 7, 5],
    ['Früher klären müssen', 'Emotional riesig, aber künftig wollen wir das eher entscheiden.', 2, 2, 4],
  ]),
  q('tr-st-02', 'POST_MATCH', 'STOPPAGE_TIME_COMEBACK', 'Was zeigt ein solches Comeback in der Nachspielzeit über den Charakter von {club}?', [
    ['Unbändiger Glaube', 'Diese Kabine gibt sich niemals geschlagen.', 8, 8, 4],
    ['Überragende Kondition', 'In der 90. Minute noch so zu sprinten, ist reine Trainingsarbeit.', 6, 5, 5],
    ['Kurve hat gepusht', 'Der Lärm von den Rängen hat den Ball förmlich über die Linie gedrückt.', 5, 9, 3],
    ['Riskante Umstellung', 'Wir haben alles nach vorn geworfen und wurden belohnt.', 5, 6, 4],
    ['Momentum nutzen', 'So ein emotionaler Schub kann Wochen tragen.', 7, 6, 4],
  ]),
  q('tr-st-03', 'POST_MATCH', 'STOPPAGE_TIME_COMEBACK', 'Dachten Sie in der 88. Minute noch ernsthaft an die Wende zum {score}?', [
    ['Ja, immer!', 'Solange der Schiri die Pfeife nicht im Mund hat, ist alles möglich.', 7, 8, 3],
    ['Auf einen Moment gehofft', 'Eine Flanke, ein Abpraller – im Fußball reicht eine Sekunde.', 5, 5, 3],
    ['Ehrlich gesagt schwer', 'Ich bin überglücklich, dass die Mannschaft mich Lügen gestraft hat.', 6, 7, 2],
    ['Alles nach vorn gerufen', 'Das Signal von der Bank war eindeutig: Vollgas!', 6, 6, 3],
    ['Belohnung für Mut', 'Wer sich nicht ergibt, erzwingt am Ende auch das Glück.', 7, 6, 4],
  ]),
  q('tr-st-04', 'POST_MATCH', 'STOPPAGE_TIME_COMEBACK', 'Wie fangen Sie die Mannschaft nach so einer emotionalen Achterbahnfahrt wieder ein?', [
    ['Heute genießen lassen', 'Solche Nächte darf man auch einfach mal auskosten.', 6, 6, 1],
    ['Morgen sachlich werden', 'Emotionen heute, kühle Analyse ab morgen früh.', 3, 2, 5],
    ['Stärkt die Einheit', 'Gemeinsame Wunder schweißen enger als jeder Lehrgang.', 7, 5, 4],
    ['Ruhe und Pflege', 'Nach diesem Kraftakt steht Erholung ganz oben.', 4, 2, 4],
    ['Nicht zur Gewohnheit machen', 'Wir wollen nächste Woche nicht wieder bis zur 90. warten.', 2, 2, 4],
  ]),

  // 4) TRANSFER_RECORD
  q('tr-rec-01', 'POST_MATCH', 'TRANSFER_RECORD', '{club} hat einen neuen Transferrekord aufgestellt – rechtfertigt die Investition den Druck?', [
    ['Volle Überzeugung', 'Wir haben lange gescoutet und wissen exakt, was wir bekommen.', 4, 6, 5],
    ['Zeit zur Eingewöhnung', 'Ablösesummen schießen keine Tore – wir geben ihm Ruhe.', 5, 3, 4],
    ['Starkes Signal', 'Der Verein zeigt, dass wir sportlich den nächsten Schritt gehen.', 4, 8, 4],
    ['Wirtschaftlich sauber', 'Das Geschäft ist seriös finanziert und gefährdet nichts.', 1, 2, 7],
    ['Kein Druck auf einen', 'Nicht die Summe, sondern das Team trägt unsere Ziele.', 4, 2, 4],
  ]),
  q('tr-rec-02', 'POST_MATCH', 'TRANSFER_RECORD', 'Erwarten die Fans nach dem Rekordtransfer nun sofort Wunderdinge?', [
    ['Geduld anmahnen', 'Lasst den Jungen erst einmal ankommen und Fußball spielen.', 4, 2, 4],
    ['Qualität wird sofort sichtbar', 'Er wird uns vom ersten Trainingstag an spürbar helfen.', 4, 7, 3],
    ['Er hat unsere volle Rückendeckung', 'Wenn es mal stockt, stelle ich mich vor ihn.', 6, 3, 4],
    ['Team hilft ihm', 'Unsere Führungsspieler nehmen ihn sofort an die Hand.', 5, 3, 3],
    ['Nach der Saison bilanzieren', 'Man bewertet Transfers nicht nach zwei Spielen.', 2, 2, 5],
  ]),
  q('tr-rec-03', 'POST_MATCH', 'TRANSFER_RECORD', 'Wie bewerten Sie die Zusammenarbeit mit Ihrem Scouting und Sportdirektor beim Rekorddeal?', [
    ['Exzellente Arbeit', 'Alle Abteilungen haben Hand in Hand perfekt funktioniert.', 4, 3, 6],
    ['Monatelange Vorbereitung', 'Das war kein Schnellschuss, sondern ein langer Prozess.', 3, 2, 6],
    ['Mutige Entscheidung', 'Große Ziele brauchen manchmal auch mutige Investitionen.', 4, 6, 4],
    ['Kaderstruktur gewahrt', 'Der Neuzugang passt menschlich und sportlich genau rein.', 5, 3, 5],
    ['Jetzt zählt der Rasen', 'Tinte ist trocken – nun beweisen wir uns auf dem Platz.', 3, 3, 4],
  ]),
  q('tr-rec-04', 'POST_MATCH', 'TRANSFER_RECORD', 'Wird dieser Rekordtransfer die Hierarchie in der Kabine von {club} verändern?', [
    ['Nein, Leistung zählt', 'Bei mir hat jeder Spieler denselben Stellenwert.', 3, 2, 4],
    ['Gesunder Konkurrenzkampf', 'Qualität hebt das Niveau von allen im Training.', 4, 3, 4],
    ['Reife Kabine', 'Die Mannschaft begrüßt Verstärkung, statt eifersüchtig zu sein.', 5, 3, 3],
    ['Er muss sich einordnen', 'Unser Kapitän und die Achse bleiben der Taktgeber.', 4, 2, 4],
    ['Positive Energie', 'Solch ein Transfer entfacht echte Aufbruchstimmung.', 5, 7, 3],
  ]),

  // 5) OWN_GOAL
  q('tr-og-01', 'POST_MATCH', 'OWN_GOAL', 'Das unglückliche Eigentor hat die Partie geprägt – wie richten Sie den Pechvogel wieder auf?', [
    ['Sofort in den Arm nehmen', 'Wer nie klärt, schießt kein Eigentor – er hat unsere volle Rückendeckung.', 6, 4, 3],
    ['Passiert jedem Profi', 'Kurz abhaken, weiterarbeiten und im nächsten Spiel besser machen.', 4, 2, 3],
    ['Team fängt ihn auf', 'Die Kollegen haben ihn bereits in der Kabine aufgebaut.', 6, 3, 2],
    ['Bitter, aber ehrlich', 'Natürlich ärgert es ihn selbst am meisten.', 1, 1, 2],
    ['Kein Sündenbock', 'Wir gewinnen und verlieren immer gemeinsam als {club}.', 5, 4, 4],
  ]),
  q('tr-og-02', 'POST_MATCH', 'OWN_GOAL', 'War das Eigentor gegen {opponent} reines Pech oder ein Abstimmungsproblem?', [
    ['Pures Pech', 'Ein abgefälschter Ball im falschen Moment – kaum zu verhindern.', 4, 2, 3],
    ['Zuruf hat gefehlt', 'Über unsere Kommunikation im Strafraum sprechen wir kurz.', 0, 1, 4],
    ['Druck vorher entstanden', 'Wir müssen den Angriff schon früher außen stoppen.', 1, 1, 4],
    ['Abhaken und gut', 'Ich zerlege keinen Spieler öffentlich wegen einer Szene.', 5, 3, 3],
    ['Glück holen wir zurück', 'Über eine Saison gleicht sich so etwas wieder aus.', 3, 2, 2],
  ]),
  q('tr-og-03', 'POST_MATCH', 'OWN_GOAL', 'Haben Sie nach dem Eigentor überlegt, den betroffenen Spieler auszuwechseln?', [
    ['Nein, klares Vertrauen', 'Ihn runterzunehmen hätte das völlig falsche Signal gesendet.', 6, 4, 3],
    ['Kurz beobachtet', 'Er hat danach sofort Charakter gezeigt und stark weitergekämpft.', 5, 3, 3],
    ['Nur wenn der Kopf hängt', 'Körpersprache zählt – und die war absolut in Ordnung.', 4, 2, 3],
    ['Wechsel war rein taktisch', 'Mit der Szene hatte unsere Auswechslung nichts zu tun.', 2, 1, 3],
    ['Mentalität gezeigt', 'So wächst man als Spieler an Rückschlägen.', 5, 3, 3],
  ]),
  q('tr-og-04', 'POST_MATCH', 'OWN_GOAL', 'Wie sehr schmerzt es, {opponent} durch ein Eigentor ins Spiel geholt zu haben?', [
    ['Extrem ärgerlich', 'Solche Geschenke sind auf diesem Niveau schwer zu schlucken.', -2, 1, 2],
    ['Trotzdem nach vorn schauen', 'Entscheidend ist unsere Reaktion nach dem Schock.', 4, 3, 3],
    ['Kurve hat richtig reagiert', 'Stark, dass die Fans sofort applaudiert und ihn gestützt haben.', 5, 7, 3],
    ['Mund abputzen', 'In drei Tagen interessiert das Eigentor niemanden mehr.', 3, 1, 3],
    ['Nächstes Spiel startet bei 0:0', 'Dann geben wir ihm die Chance zur Wiedergutmachung.', 4, 3, 2],
  ]),

  // 6) RED_CARD
  q('tr-red-01', 'POST_MATCH', 'RED_CARD', 'Der Platzverweis hat alles verändert – wie bewerten Sie die Rote / Gelb-Rote Karte?', [
    ['Dumme, unnötige Szene', 'So dürfen wir die Mannschaft nicht in Unterzahl bringen.', -3, 1, 3],
    ['Aus meiner Sicht zu hart', 'Das war ein normaler Zweikampf, niemals ein Platzverweis.', 3, 4, -2],
    ['Intern klären', 'Ich spreche unter vier Augen mit dem Spieler.', 1, 1, 4],
    ['Über-Motivation', 'Er wollte unbedingt helfen und war einen Tick zu spät.', 2, 2, 2],
    ['Unterzahl gut gemeistert', 'Stolz, wie die verbleibenden Jungs gekämpft haben!', 5, 6, 4],
  ]),
  q('tr-red-02', 'POST_MATCH', 'RED_CARD', 'Müssen wir nun mit einer Geldstrafe oder Denkpause für den Gesperrten rechnen?', [
    ['Regeln gelten für alle', 'Interne Maßnahmen bleiben bei uns in der Kabine.', -1, 1, 4],
    ['Nein, war Kampf', 'Für ehrlichen Einsatz bestrafe ich keinen Spieler.', 4, 3, 1],
    ['Einsicht zählt', 'Er hat sich sofort beim Team entschuldigt – Thema erledigt.', 4, 2, 3],
    ['Klares Zeichen nötig', 'Disziplin ist die Basis für alles, was wir aufbauen.', -2, 2, 5],
    ['Schiri-Sperre reicht', 'Die fehlenden Spiele sind Strafe genug für ihn.', 2, 1, 3],
  ]),
  q('tr-red-03', 'POST_MATCH', 'RED_CARD', 'Wie haben Sie Ihre Taktik in Unterzahl sofort angepasst?', [
    ['Ketten verdichtet', 'Wir wollten im Zentrum keine Räume mehr aufgeben.', 2, 1, 4],
    ['Mutig geblieben', 'Ein schneller Stürmer blieb vorn für Konter.', 3, 4, 3],
    ['Laufbereitschaft verdoppelt', 'Jeder musste heute zehn Prozent mehr Meter machen.', 5, 5, 3],
    ['Wechsel saß sofort', 'Die Einwechslung hat die Statik gerettet.', 4, 2, 4],
    ['Extrem kräftezehrend', 'Das werden die Beine in der Regeneration spüren.', 1, 1, 2],
  ]),
  q('tr-red-04', 'POST_MATCH', 'RED_CARD', 'Wie kompensiert {club} die Sperre am kommenden Spieltag?', [
    ['Chance für Nachrücker', 'Jetzt darf ein Spieler zeigen, dass er in die Elf gehört.', 4, 2, 3],
    ['Vertrauen in den Kader', 'Wir haben genug Qualität auf jeder Position.', 4, 2, 3],
    ['System leicht anpassen', 'Vielleicht nutzen wir die Gelegenheit für eine neue Variante.', 2, 2, 3],
    ['Schmerzt sportlich sehr', 'Ein so wichtiger Spieler ist natürlich schwer zu ersetzen.', -1, 1, 2],
    ['Training entscheidet', 'Wer diese Woche am meisten Gas gibt, spielt.', 3, 2, 3],
  ]),

  // 7) WIN_STREAK
  q('tr-ws-01', 'POST_MATCH', 'WIN_STREAK', 'Nächster Sieg in Serie! Ist {club} aktuell überhaupt zu stoppen?', [
    ['Demut bewahren', 'Jede Serie endet einmal, wenn man auch nur kurz nachlässt.', 2, 3, 6],
    ['Selbstvertrauen pur', 'Man spürt gerade bei jedem Ballkontakt unsere Überzeugung.', 6, 6, 4],
    ['Nur an nächste Woche denken', 'Die Serie bringt uns keinen Bonus beim nächsten Anpfiff.', 3, 2, 5],
    ['Große Arbeit im Team', 'Das ist der Lohn für konsequente Trainingsarbeit.', 5, 4, 5],
    ['Mit Fans genießen', 'Wir nehmen diese Euphorie voll mit ins nächste Heimspiel.', 5, 8, 3],
  ]),
  q('tr-ws-02', 'POST_MATCH', 'WIN_STREAK', 'Ändert sich durch diese Siegesserie das offizielle Saisonziel von {club}?', [
    ['Nein, ruhig bleiben', 'Wir halten uns sauber an unseren ursprünglichen Plan.', 2, 1, 6],
    ['Hunger ist geweckt', 'Wenn man da oben steht, will man auch nicht mehr runter.', 5, 7, 2],
    ['Vom Vorstand vorgegeben', 'Ziele besprechen wir intern in aller Ruhe.', 1, 0, 5],
    ['Wir träumen ein bisschen', 'Warum sollten Fans sich nicht freuen dürfen?', 4, 8, 1],
    ['Am Ende wird abgerechnet', 'Im Frühjahr schauen wir, wofür es wirklich reicht.', 2, 2, 4],
  ]),
  q('tr-ws-03', 'POST_MATCH', 'WIN_STREAK', 'Was ist das Geheimnis hinter dieser aktuellen Erfolgsserie?', [
    ['Geschlossene Kabine', 'Einer rennt für den anderen – ohne Eitelkeiten.', 6, 5, 4],
    ['Defensive Stabilität', 'Weil wir hinten sauber stehen, gewinnen wir die engen Spiele.', 4, 3, 5],
    ['Frische & Staff', 'Unser Physio- und Trainerteam hält alle bei 100 Prozent.', 4, 2, 5],
    ['Einfach Spaß am Spiel', 'Lockerheit gepaart mit klarer Struktur.', 5, 5, 3],
    ['Kein Geheimnis', 'Harte Arbeit von Montag bis Freitag, sonst nichts.', 3, 3, 5],
  ]),
  q('tr-ws-04', 'POST_MATCH', 'WIN_STREAK', 'Erwarten Sie jetzt, dass alle Gegner gegen {club} noch tiefer und giftiger auftreten?', [
    ['Absolut ja', 'Als Tabellen- oder Formstarker bist du für alle das Spiel des Jahres.', 3, 3, 4],
    ['Nehmen wir an', 'Dann müssen wir eben noch geduldiger und präziser sein.', 3, 2, 4],
    ['Konzentrieren uns auf uns', 'Gute Lösungen knacken jeden tiefen Block.', 4, 3, 3],
    ['Zeigt unseren Respekt', 'Wenn Gegner Angst vor uns haben, machen wir vieles richtig.', 4, 5, 2],
    ['Bleiben wachsam', 'Wir werden keinen Millimeter überheblich.', 2, 2, 5],
  ]),

  // 8) CRISIS
  q('tr-cr-01', 'POST_MATCH', 'CRISIS', 'Die Ergebniskrise bei {club} spitzt sich zu – haben Sie noch die volle Kontrolle?', [
    ['Ja, hundertprozentig', 'Ich spüre jeden Tag, dass die Mannschaft voll mitzieht.', 4, 2, 4],
    ['Gemeinsam da raus', 'Jetzt zählen keine Schuldzuweisungen, sondern Zusammenhalt.', 5, 4, 3],
    ['Ehrlich selbstkritisch', 'Wir stecken tief drin, aber ich weiß genau, wo wir ansetzen.', 2, 3, 3],
    ['Übernehme Verantwortung', 'Wenn es nicht läuft, zeigt bitte zuerst auf mich.', 6, 5, 2],
    ['Einfache Tugenden', 'Schönspielerei streichen wir – jetzt zählt nur noch Kampf.', 3, 4, 4],
  ]),
  q('tr-cr-02', 'POST_MATCH', 'CRISIS', 'Was sagen Sie zu den Pfiffen der eigenen Fans und der Unruhe im Umfeld?', [
    ['Absolut verständlich', 'Die Fans zahlen Eintritt und verdienen bessere Ergebnisse.', 1, 6, 3],
    ['Zusammenhalten bitte', 'Gerade jetzt braucht diese junge Mannschaft Unterstützung.', 4, 2, 3],
    ['Schmerzt jeden Spieler', 'Wir wissen um unsere Pflicht und werden liefern.', 2, 4, 3],
    ['Nicht unterkriegen lassen', 'Druck blockiert nur – wir brauchen Mut auf dem Platz.', 4, 1, 2],
    ['Antwort nächstes Spiel', 'Worte heilen keine Serie – drei Punkte tun es.', 3, 5, 3],
  ]),
  q('tr-cr-03', 'POST_MATCH', 'CRISIS', 'Wird sich der Vorstand nach dieser Serie bald kritisch zu Ihrer Person äußern?', [
    ['Stehen im ehrlichen Austausch', 'Wir reden offen und sachlich über die Lage.', 1, 1, 5],
    ['Geschäft ist mir klar', 'Am Ende zählen Ergebnisse – vor der Wahrheit laufe ich nicht weg.', 2, 2, 4],
    ['Ich gebe nicht auf', 'Ich bin der Richtige, um {club} hier wieder rauszuführen.', 4, 4, 3],
    ['Konzentration auf Mannschaft', 'Spekulationen über meinen Job helfen keinem Spieler.', 3, 2, 3],
    ['Langfristig denken', 'Man muss die Gesamtentwicklung über Wochen bewerten.', 2, 0, 3],
  ]),
  q('tr-cr-04', 'POST_MATCH', 'CRISIS', 'Was ändern Sie ab morgen im Training, um endlich den Bock umzustoßen?', [
    ['Kopf freikriegen', 'Weniger Druck, mehr einfache Erfolgserlebnisse im Training.', 6, 2, 2],
    ['Deutlich schärferer Ton', 'Komfortzone ist vorbei – ab morgen zählt jedes Duell.', -1, 4, 5],
    ['Defensive stabilisieren', 'Erstmal ein dreckiges 0:0 oder 1:0 erzwingen.', 2, 2, 5],
    ['Frische Gesichter rein', 'Wer im Tief keine Angst hat, bekommt die Startelf.', 3, 4, 3],
    ['Teamabend & Aussprache', 'Alle reden offen Tacheles, dann ziehen wir eine Linie.', 5, 3, 3],
  ]),
];
