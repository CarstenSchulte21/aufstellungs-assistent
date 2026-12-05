import Icon, { type IconName } from "@/components/Icon";

function Q({ frage, children }: { frage: string; children: React.ReactNode }) {
  return (
    <details className="group border-t border-line first:border-0">
      <summary className="flex min-h-12 list-none items-center gap-3 py-2 font-semibold hover:text-club">
        <span className="mr-auto">{frage}</span>
        <Icon
          name="chevron-down"
          size={18}
          className="text-ink-3 transition-transform duration-200 group-open:rotate-180"
        />
      </summary>
      <div className="prose-app pb-4">{children}</div>
    </details>
  );
}

function Abschnitt({
  icon,
  titel,
  children,
}: {
  icon: IconName;
  titel: string;
  children: React.ReactNode;
}) {
  return (
    <section>
      <h2 className="h-section mb-2 flex items-center gap-2">
        <Icon name={icon} className="text-club" />
        {titel}
      </h2>
      <div className="sheet px-4">{children}</div>
    </section>
  );
}

export default function FaqContent() {
  return (
    <div className="space-y-8">
      <p className="meta">
        Kurzüberblick über alle Funktionen. Klick auf eine Frage, um die Antwort
        aufzuklappen.
      </p>

      <Abschnitt icon="paddle" titel="Allgemein & Anmeldung">
        <Q frage="Was macht der Aufstellungs-Assistent?">
          <p>
            Er hilft dem Verein, für jeden Spieltag rechtzeitig eine
            vollständige Mannschaft zusammenzubekommen: Verfügbarkeiten per
            Telegram abfragen, alles in einer Saison-Matrix sehen und bei Lücken
            regelkonforme Ersatzspieler vorschlagen. Entscheiden tun immer
            Menschen, nie das System automatisch.
          </p>
        </Q>
        <Q frage="Welche Rollen gibt es?">
          <p>
            <strong>Spieler</strong> geben ihre Verfügbarkeit ab.{" "}
            <strong>Mannschaftsführer (MF)</strong> planen ihre Mannschaft(en).{" "}
            <strong>Admins</strong> verwalten Spielplan, Stammdaten und
            Mannschaftsführung. Der <strong>Besitzer</strong> darf zusätzlich
            Admin-Rechte vergeben. Eine Person kann mehrere Rollen haben.
          </p>
        </Q>
        <Q frage="Wie melde ich mich an?">
          <p>
            Über die Web-App-Adresse mit deiner E-Mail und einem Passwort. Beim
            ersten Mal legst du dir über den Reiter für neue Konten ein Passwort
            an (mindestens 6 Zeichen) — nimm dafür die E-Mail, die der Admin bei
            dir hinterlegt hat. Danach meldest du dich einfach mit E-Mail und
            Passwort an; beim ersten Login bestätigst du die
            Datenschutz-Einwilligung.
          </p>
          <p>
            Passwort vergessen? Über Passwort vergessen auf der Anmeldeseite
            bekommst du einen Link per Mail, mit dem du ein neues setzt. Ändern
            kannst du es später jederzeit unter Mehr → Passwort ändern.
          </p>
        </Q>
        <Q frage="Wie wird mein Profil zugeordnet?">
          <p>
            Über deine E-Mail-Adresse. Wichtig: Die Adresse muss vorher vom
            Admin bei deinem Spieler hinterlegt sein — dann wirst du beim ersten
            Login automatisch verknüpft. Erscheint ein Hinweis, dass kein
            Spielerprofil verknüpft ist, stimmt die E-Mail nicht überein; wende
            dich an den Admin.
          </p>
        </Q>
        <Q frage="Ich habe mehrere Rollen — wie wechsle ich die Ansicht?">
          <p>
            Unter Mehr gibt es den Umschalter „Ansicht“ (Admin,
            Mannschaftsführer, Spieler); am Computer steht er oben rechts. Deine eigene Verfügbarkeit pflegst du im
            Spieler-Modus, die Mannschaftsplanung im MF-Modus.
          </p>
        </Q>
        <Q frage="Wo sehe ich alle Spieltage aller Mannschaften?">
          <p>
            In der Navigation unter Spieltage: eine kompakte Liste
            aller Mannschaften, nach Kalenderwoche sortiert (innerhalb einer
            Woche nach Tag, bei mehreren Spielen am selben Tag mit der 1.
            Mannschaft zuerst). Ein Klick auf einen Spieltag führt ins Detail.
          </p>
        </Q>
        <Q frage="Kann ich die Spieltage in meinen Kalender übernehmen?">
          <p>
            Ja, als Kalenderdatei (.ics). In der Mannschafts-Übersicht lädst du
            mit dem Kalender-Button alle Spieltage der gezeigten Mannschaft. Unter
            Spieltagsplanung gibt es zusätzlich Meine Spiele als Kalender — das
            enthält die Spiele deiner Mannschaft und deine Ersatzeinsätze. Die
            Datei importierst du in deinen Kalender (Google, Apple, Outlook …);
            Uhrzeit und Halle sind enthalten.
          </p>
        </Q>
        <Q frage="Woran erkenne ich, dass ein Spieltag verlegt wurde?">
          <p>
            In der Übersicht trägt ein verschobener Spieltag die Marke
            „verlegt“; im Tooltip steht das ursprüngliche Datum. Wird
            gerade noch über eine Verlegung verhandelt, steht „in Klärung“ —
            dann ist der Termin noch offen und kann auch bleiben.
          </p>
        </Q>
      </Abschnitt>

      <Abschnitt icon="send" titel="Telegram-Bot">
        <Q frage="Wie verbinde ich mich mit dem Bot?">
          <p>
            Dein Mannschaftsführer (oder Admin) erzeugt dir einen persönlichen
            Kopplungs-Link. Den öffnest du einmalig, tippst in Telegram auf
            Start — danach bekommst du die Abfragen automatisch.
          </p>
        </Q>
        <Q frage="Wie beantworte ich eine Anfrage?">
          <p>
            Direkt im Chat mit den Buttons: Ja, Nein oder Unsicher. Du kannst
            auch frei antworten (etwa bin dabei oder diesmal nicht) — das wird
            automatisch erkannt. Antworten kannst du jederzeit ändern.
          </p>
        </Q>
        <Q frage="Wann kommen Anfragen und Erinnerungen?">
          <p>
            Die Erstabfrage geht automatisch im eingestellten Vorlauf vor dem
            Spieltag raus, danach bei Bedarf Erinnerungen. Beides steuert der MF
            über die Regeln seiner Mannschaft.
          </p>
        </Q>
        <Q frage="Ich habe in der App geantwortet — passt sich Telegram an?">
          <p>
            Ja. Antwortest du eine Ersatzanfrage in der App, wird die
            ursprüngliche Telegram-Nachricht entsprechend aktualisiert.
          </p>
        </Q>
      </Abschnitt>

      <Abschnitt icon="plan" titel="Für Spieler">
        <Q frage="Wo gebe ich Zu- und Absagen ein?">
          <p>
            Im Spieler-Modus unter Spieltagsplanung: alle Spiele deiner
            Mannschaft mit Ein-Klick-Zusage oder -Absage. Oder direkt per
            Telegram.
          </p>
        </Q>
        <Q frage="Wie trage ich Urlaub oder Abwesenheit ein?">
          <p>
            Unter Spieltagsplanung einen Zeitraum als Abwesenheit anlegen — alle
            Spieltage darin werden automatisch abgesagt. Löschst du die
            Abwesenheit wieder, werden die automatischen Absagen zurückgenommen.
          </p>
        </Q>
        <Q frage="Kann ich Präferenzen angeben?">
          <p>
            Ja, unten unter Spieltagsplanung: nur Heimspiele und keine
            Doppeleinsätze. Das sind Hinweise für die Planung deines MF — keine
            Garantie.
          </p>
        </Q>
        <Q frage="Was ist eine Ersatzanfrage?">
          <p>
            Wenn einer höheren Mannschaft ein Spieler fehlt, kannst du gefragt
            werden, ob du aushilfst. Solche Anfragen erscheinen bei dir (Telegram
            und App) und du antwortest mit Ich helfe aus oder Diesmal nicht.
          </p>
        </Q>
        <Q frage="Was ist die Proxy-Funktion?">
          <p>
            Für Mitspieler ohne Smartphone kann jemand anderes stellvertretend
            eintragen. Bist du als Proxy hinterlegt, kannst du oben unter
            Spieltagsplanung zwischen dir und den betreuten Spielern umschalten.
          </p>
        </Q>
        <Q frage="Sehe ich, wie es in meiner Mannschaft steht?">
          <p>
            Ja — auf der Startseite siehst du die Matrix deiner Stamm-Mannschaft:
            alle Spieltage mit Zu- und Absagen aller Teamkollegen (Lesemodus).
          </p>
        </Q>
        <Q frage="Was bedeutet der Bereich Aufgaben?">
          <p>
            Auf der Startseite werden deine offenen Punkte gebündelt: noch nicht
            beantwortete Anfragen, unsichere Zusagen und offene Ersatzanfragen.
          </p>
        </Q>
      </Abschnitt>

      <Abschnitt icon="users" titel="Für Mannschaftsführer">
        <Q frage="Was sehe ich auf der Startseite?">
          <p>
            Die Matrix deiner Mannschaft (alle Spieltage und Zusagen) und
            darunter deine offenen Aufgaben. Führst du mehrere Teams, kannst du
            oben umschalten.
          </p>
        </Q>
        <Q frage="Wie fülle ich eine Lücke mit einem Ersatzspieler?">
          <p>
            Spieltag öffnen, im Bereich Ersatzvorschläge schlägt dir das System
            regelkonforme Kandidaten vor (nur von unten, kein Sperrvermerk, nicht
            am selben Tag verplant). Mit Anfrage stellen geht die Anfrage per
            Telegram raus; sagt der Spieler zu, planst du ihn mit Fest einplanen
            ein.
          </p>
        </Q>
        <Q frage="Was sind Stamm und Favorit im Kader?">
          <p>
            <strong>Stamm</strong> = die Spieler, die für dein Team automatisch
            gefragt werden (genau ein Stammplatz je Spieler).{" "}
            <strong>Favoriten</strong> = zusätzliche Spieler, die du im Kader
            siehst und pro Spieltag gezielt anfragen kannst, aber nicht
            automatisch. So bildest du ab, wer real bei euch mitspielt, auch wenn
            die offizielle Meldung abweicht.
          </p>
        </Q>
        <Q frage="Wie pflege ich meinen Kader?">
          <p>
            Unter Kader: Status je Spieler (aktiv, pausiert, inaktiv), Notizen,
            Proxy und Favoriten hinzufügen oder entfernen. Pausiert oder inaktiv
            nimmt offene Abfragen automatisch zurück.
          </p>
        </Q>
        <Q frage="Kann ich den Spielplan ändern (Verlegung, Ausfall)?">
          <p>
            Ja, im Spieltag-Detail unter Spiel bearbeiten: Termin verlegen,
            Heimrecht und Ort tauschen oder das Spiel absetzen. Bei einem echten
            Terminwechsel werden bestehende Zusagen zurückgesetzt und der Stamm
            automatisch neu gefragt; alle Beteiligten werden informiert.
          </p>
        </Q>
        <Q frage="Ein Spieltag könnte verlegt werden — kann ich das kennzeichnen?">
          <p>
            Ja. Im Spieltag-Detail unter Spiel bearbeiten gibt es Als in Klärung
            markieren. Nützlich, wenn eine Verlegung noch verhandelt wird und es
            dauern kann, bis der neue Termin steht. Der Termin bleibt bestehen
            und wird normal abgefragt — bereits zugesagte Spieler bekommen aber
            eine kurze Vorwarnung. Der Marker verschwindet von selbst, sobald du
            das Spiel tatsächlich verlegst oder absetzt; Klärung beenden hebt ihn
            ohne Nachricht wieder auf.
          </p>
        </Q>
        <Q frage="Sehe ich, wenn ein Ersatzkandidat im Urlaub ist?">
          <p>
            Ja. Ein abwesender Spieler wird in den Ersatzvorschlägen jetzt
            angezeigt (statt einfach zu fehlen) — rot als Abwesend markiert und
            mit Hinweis Abwesend (bis TT.MM.). Anfragen kannst du ihn nicht, aber
            du siehst sofort, warum er ausfällt — auch bei Kandidaten aus anderen
            Mannschaften.
          </p>
        </Q>
        <Q frage="Was stelle ich unter Regeln ein?">
          <p>
            Je Mannschaft: Sortierung der Kandidaten, Vorlauf der Erstabfrage,
            Reminder-Rhythmus, Antwortfrist und welche Spieler nicht als Ersatz
            angefragt werden sollen.
          </p>
        </Q>
        <Q frage="Welche Aufgaben können auftauchen?">
          <p>
            Lücke (Ersatz suchen), Verlegung erwägen (kein Ersatz möglich),
            Einplanen (Zusage liegt vor), keine Antwort, unsichere Zusage,
            Doppelzusage (Spieler an zwei Teams), noch nicht angefragt, fehlende
            Telegram-Kopplung und knapper Kader.
          </p>
        </Q>
      </Abschnitt>

      <Abschnitt icon="settings" titel="Für Admins & Besitzer">
        <Q frage="Was finde ich unter Verwaltung?">
          <p>
            Spielplan aller Mannschaften, Stammdaten und Meldungen (Spieler,
            Positionen, Sperrvermerk, RES, E-Mail) und die Mannschaftsführung
            (MF und Stellvertreter je Team).
          </p>
        </Q>
        <Q frage="Was zeigt der Bereich Einsätze?">
          <p>
            Wie oft jemand pro Mannschaft eingeplant wurde (Fairness-Überblick,
            nur für Admins). Im WTTV gibt es kein Festspielen — die Zahlen dienen
            nur der Übersicht.
          </p>
        </Q>
        <Q frage="Wie mache ich jemanden zum Admin?">
          <p>
            Nur der Besitzer sieht Verwaltung, dort den Punkt Administratoren,
            und kann angemeldeten Nutzern das Admin-Recht geben oder entziehen.
            Ein normaler Admin kann selbst keine weiteren Admins ernennen.
          </p>
        </Q>
        <Q frage="Wie gebe ich einer neuen Person Zugriff?">
          <p>
            Zuerst die E-Mail der Person beim Spieler in den Stammdaten
            eintragen, dann die Web-App-Adresse weitergeben. Beim ersten Login
            wird sie automatisch verknüpft. Die E-Mail also immer vor dem ersten
            Login setzen.
          </p>
        </Q>
      </Abschnitt>

      <Abschnitt icon="rules" titel="Regeln & Ersatz (WTTV)">
        <Q frage="Nach welchen Regeln werden Ersatzspieler vorgeschlagen?">
          <p>
            Ersatz wird immer nur von unten gestellt — auf Basis der offiziellen
            Meldung. Ein Festspielen gibt es im WTTV nicht mehr, Ersatzeinsätze
            sind also unbegrenzt. Das System filtert unzulässige Kandidaten hart
            heraus und markiert weiche Hinweise wie Präferenzen.
          </p>
        </Q>
        <Q frage="Was verhindert Doppel-Anfragen desselben Spielers?">
          <p>
            Ein Tages-Lock: Sobald ein Spieler für einen Tag offen angefragt ist,
            kann ihn kein zweiter MF gleichzeitig anfragen. Doppelzusagen tauchen
            zusätzlich als Aufgabe auf, damit die MF sich abstimmen.
          </p>
        </Q>
        <Q frage="Was passiert bei Abwesenheit oder Pause automatisch?">
          <p>
            Eine Abwesenheit sagt betroffene Spieltage automatisch ab. Wird ein
            Spieler auf pausiert oder inaktiv gesetzt, werden seine offenen
            Abfragen und Ersatzanfragen zurückgezogen.
          </p>
        </Q>
      </Abschnitt>

      <Abschnitt icon="lock" titel="Datenschutz">
        <Q frage="Welche Daten werden verarbeitet und wer sieht was?">
          <p>
            Nur zur Spieltagsplanung des Vereins: Name, Kontaktdaten, deine Zu-
            und Absagen sowie Abwesenheiten. In der Matrix sind für den Verein
            nur deine Status sichtbar — Freitext-Kommentare sehen nur du, dein MF
            und der Admin. Den Widerruf regelst du mit deinem MF.
          </p>
        </Q>
        <Q frage="Wie werde ich benachrichtigt — und wie stelle ich das ab?">
          <p>
            Abfragen kommen entweder per Telegram oder per E-Mail. Welcher Kanal
            genutzt wird, hängt davon ab, ob du mit dem Bot gekoppelt bist und
            ob eine Adresse hinterlegt ist. Ohne deine Einwilligung bekommst du
            keine Telegram-Nachrichten.
          </p>
          <p>
            Du willst keine E-Mails? Unter Spieltagsplanung findest du bei Meine
            Präferenzen den Schalter Keine E-Mails an mich. Wer den setzt, wird
            beim Versand übersprungen — dann fragt dich dein Mannschaftsführer
            persönlich. Jede Mail enthält denselben Hinweis in der Fußzeile.
          </p>
        </Q>
      </Abschnitt>
    </div>
  );
}
