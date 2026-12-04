import type { InboxItem } from "@/lib/inbox";
import type { SpielerAufgabe } from "@/lib/spielerinbox";
import type { SpielerInfo } from "@/lib/spielerinfos";
import Icon, { type IconName } from "@/components/Icon";
import type { Tone } from "@/components/Status";
import Score from "@/components/Score";
import DateBlock from "@/components/DateBlock";
import type { Stand } from "@/components/stand";

function fmt(iso: string) {
  return new Date(iso + "T00:00:00").toLocaleDateString("de-DE", {
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
  });
}

type Ui = { label: string; tone: Tone; icon: IconName };

const TYP_UI: Record<InboxItem["typ"], Ui> = {
  luecke: { label: "Lücke", tone: "warm", icon: "alert" },
  verlegung: { label: "Verlegung?", tone: "nein", icon: "moved" },
  einplanen: { label: "Einplanen", tone: "ja", icon: "check" },
  abgelaufen: { label: "Abgelaufen", tone: "nein", icon: "clock" },
  keine_antwort: { label: "Keine Antwort", tone: "leer", icon: "circle" },
  unsicher: { label: "Unsicher", tone: "warm", icon: "wave" },
  konflikt: { label: "Doppelzusage", tone: "nein", icon: "alert" },
  nicht_angefragt: { label: "Nicht angefragt", tone: "warm", icon: "minus" },
  kopplung: { label: "Kopplung", tone: "frage", icon: "send" },
  meldung: { label: "Kader", tone: "leer", icon: "users" },
};

const SPIELER_UI: Record<SpielerAufgabe["typ"], Ui> = {
  verfuegbarkeit: { label: "Verfügbarkeit offen", tone: "warm", icon: "dots" },
  unsicher: { label: "Unsicher", tone: "warm", icon: "wave" },
  ersatz: { label: "Ersatzanfrage", tone: "frage", icon: "users" },
};

const INFO_UI: Record<SpielerInfo["typ"], Ui> = {
  einsatz: { label: "Nächster Einsatz", tone: "ja", icon: "calendar" },
  eingeplant: { label: "Fest eingeplant", tone: "ja", icon: "check" },
  aenderung: { label: "Änderung", tone: "warm", icon: "moved" },
  zurueckgezogen: { label: "Erledigt", tone: "leer", icon: "x" },
  abwesenheit: { label: "Abwesend", tone: "leer", icon: "pause" },
};

const BOX: Record<Tone, string> = {
  ja: "bg-ja-bg text-ja",
  nein: "bg-nein-bg text-nein",
  warm: "bg-warm-bg text-warm",
  frage: "bg-frage-bg text-frage",
  leer: "bg-sunken text-ink-2",
};

// One row of a to-do or info list: what kind, what, about what, when.
function Zeile({
  ui,
  titel,
  detail,
  datum,
  href,
}: {
  ui: Ui;
  titel: string;
  detail: string;
  datum?: string | null;
  href?: string;
}) {
  const inhalt = (
    <>
      <span
        title={ui.label}
        className={`flex h-10 w-10 flex-none items-center justify-center rounded-lg ${BOX[ui.tone]}`}
      >
        <Icon name={ui.icon} label={ui.label} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline gap-3">
          <span className="mr-auto font-semibold leading-snug">
            {titel.replace(/ · /g, "\u00a0·\u00a0")}
          </span>
          {datum && (
            <span className="cond flex-none text-sm font-semibold text-ink-2">{fmt(datum)}</span>
          )}
        </span>
        <span className="mt-0.5 block text-sm text-ink-2">{detail}</span>
      </span>
      {href && <Icon name="chevron-right" className="self-center text-ink-3" />}
    </>
  );
  return (
    <li>
      {href ? (
        <a href={href} className="row items-start">
          {inhalt}
        </a>
      ) : (
        <div className="row items-start">{inhalt}</div>
      )}
    </li>
  );
}

const TEXT: Record<Tone, string> = {
  ja: "text-ja",
  nein: "text-nein",
  warm: "text-warm",
  frage: "text-frage",
  leer: "text-ink-2",
};

// "2. Mannschaft · Heim gegen X (2/4) — Ersatz suchen." -> match, hint
function zerlege(detail: string) {
  const [spiel, ...rest] = detail.split(" — ");
  return { spiel, hinweis: rest.join(" — ") };
}

// Everything open about one match day in one row. It is led by the flip score
// when the page has that match in its loaded matrix, by the date otherwise.
// The score is never taken from the inbox text: src/lib/inbox.ts counts
// differently, and two scores for one match would contradict each other.
function SpieltagZeile({ items, stand }: { items: InboxItem[]; stand?: Stand }) {
  const teile = items.map((it) => ({ it, ...zerlege(it.detail) }));
  const erster = items[0];
  const s = erster.spielId ? stand?.[erster.spielId] : undefined;
  // with a score in the row, the gap count comes from the same number
  const luecken = s ? s.need - s.have : 0;
  return (
    <li>
      <a href={erster.href ?? `/spieltag/${erster.spielId}`} className="row items-start">
        {s ? (
          <span className="flex w-16 flex-none flex-col items-center gap-1.5 pt-1.5">
            <Score have={s.have} need={s.need} className="text-base" />
            <span className="cond whitespace-nowrap text-xs font-semibold text-ink-2">
              {fmt(erster.datum)}
            </span>
          </span>
        ) : (
          <DateBlock datum={erster.datum} />
        )}
        <span className="min-w-0 flex-1">
          <span className="block font-semibold leading-snug">
            {s ? teile[0].spiel.replace(/\s*\(\d+\/\d+\)/, "") : teile[0].spiel}
          </span>
          {teile.map(({ it, hinweis }, i) => {
            const u = TYP_UI[it.typ];
            return (
              <span key={i} className="mt-1 flex items-start gap-1.5 text-sm text-ink-2">
                <Icon name={u.icon} size={16} className={`mt-0.5 ${TEXT[u.tone]}`} />
                <span>
                  <strong className={`font-semibold ${TEXT[u.tone]}`}>
                    {luecken > 0 && it.typ === "luecke" && /^\d+ Lücken?$/.test(it.titel)
                      ? `${luecken} Lücke${luecken > 1 ? "n" : ""}`
                      : it.titel}
                  </strong>
                  {hinweis && ` — ${hinweis}`}
                </span>
              </span>
            );
          })}
        </span>
        <Icon name="chevron-right" className="self-center text-ink-3" />
      </a>
    </li>
  );
}

function Leer({ children }: { children: React.ReactNode }) {
  return (
    <div className="sheet flex items-center gap-3 px-4 py-4 text-ink-2">
      <span className="flex h-10 w-10 flex-none items-center justify-center rounded-lg bg-ja-bg text-ja">
        <Icon name="check" />
      </span>
      {children}
    </div>
  );
}

function Titel({ children, n }: { children: React.ReactNode; n?: number }) {
  return (
    <h2 className="h-section mb-3 flex items-center gap-2">
      {children}
      {!!n && (
        <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-warm-solid px-1.5 text-sm font-bold text-warm-on">
          {n}
        </span>
      )}
    </h2>
  );
}

// Things a player should know; not to-dos.
export function SpielerInfoListe({ items }: { items: SpielerInfo[] }) {
  if (items.length === 0) return null;
  return (
    <section>
      <Titel>Gut zu wissen</Titel>
      <ul className="sheet rows overflow-hidden">
        {items.map((it, i) => (
          <Zeile key={i} ui={INFO_UI[it.typ]} titel={it.titel} detail={it.detail} />
        ))}
      </ul>
    </section>
  );
}

// The bare list, shared with the inbox page. Items of one match day fold
// into one row; everything else keeps its own.
export function InboxListe({ items, stand }: { items: InboxItem[]; stand?: Stand }) {
  if (items.length === 0) return <Leer>Nichts zu tun. Alles im grünen Bereich.</Leer>;
  const gruppen: InboxItem[][] = [];
  for (const it of items) {
    const g = it.spielId && gruppen.find((x) => x[0].spielId === it.spielId);
    if (g) g.push(it);
    else gruppen.push([it]);
  }
  return (
    <ul className="sheet rows overflow-hidden">
      {gruppen.map((g, i) =>
        g[0].spielId ? (
          <SpieltagZeile key={i} items={g} stand={stand} />
        ) : (
          <Zeile
            key={i}
            ui={TYP_UI[g[0].typ]}
            titel={g[0].titel}
            detail={g[0].detail}
            datum={g[0].datum}
            href={g[0].href ?? "/"}
          />
        )
      )}
    </ul>
  );
}

// To-dos for management (captain / admin)
export function InboxAufgaben({ items, stand }: { items: InboxItem[]; stand?: Stand }) {
  return (
    <section>
      <Titel n={items.length}>Deine Aufgaben</Titel>
      <InboxListe items={items} stand={stand} />
    </section>
  );
}

// To-dos for players
export function SpielerAufgabenListe({ items }: { items: SpielerAufgabe[] }) {
  return (
    <section>
      <Titel n={items.length}>Deine Aufgaben</Titel>
      {items.length === 0 ? (
        <Leer>Nichts offen. Alles erledigt.</Leer>
      ) : (
        <ul className="sheet rows overflow-hidden">
          {items.map((it, i) => (
            <Zeile
              key={i}
              ui={SPIELER_UI[it.typ]}
              titel={it.titel}
              detail={it.detail}
              datum={it.datum}
              href={`/meine-spieltage${it.anker}`}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
