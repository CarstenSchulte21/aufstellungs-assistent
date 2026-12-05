"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import Icon, { type IconName } from "./Icon";
import type { Nav } from "./nav";
import { createClient } from "@/lib/supabase/client";

type Entry = { href: string; label: string; icon: IconName; badge?: number };

const WIDTH = {
  sm: "max-w-2xl",
  md: "max-w-3xl",
  lg: "max-w-5xl",
  xl: "max-w-6xl",
} as const;

const MODUS_LABEL = {
  admin: "Admin",
  mf: "Mannschaftsführer",
  spieler: "Spieler",
} as const;

// The active tab stays a plain link: client navigation to the same page keeps
// its client state (e.g. the chosen team), a full load starts it fresh.
function TabLink({ aktiv, ...props }: { aktiv: boolean } & React.ComponentProps<typeof Link>) {
  return aktiv ? <a {...props} href={String(props.href)} /> : <Link {...props} />;
}

// Which tab a path belongs to; everything else lives under "Mehr".
function tabFor(path: string, tabs: Entry[]): string | null {
  const p = path.startsWith("/spieltag/") ? "/spieltage" : path;
  const hit = tabs
    .filter((t) => (t.href === "/" ? p === "/" : p === t.href || p.startsWith(t.href + "/")))
    .sort((a, b) => b.href.length - a.href.length)[0];
  return hit?.href ?? null;
}

export default function AppShell({
  nav,
  title,
  subtitle,
  back,
  width = "md",
  spielerCount = 0,
  userEmail,
  children,
}: {
  nav: Nav;
  title: string;
  subtitle?: React.ReactNode;
  back?: string;
  width?: keyof typeof WIDTH;
  spielerCount?: number;
  userEmail?: string;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname() ?? "/";
  const menu = useRef<HTMLDialogElement>(null);
  const management = nav.isAdmin || nav.isMf;

  // Player view only: is Telegram connected? Asked here because the shell is
  // the one place every page shares, and most pages do not load the player.
  const [ohneTelegram, setOhneTelegram] = useState(false);
  // "neu" shows the dot, opening the menu makes it "gesehen", the close
  // button "weg". shortcut: remembered per browser, not per account; move it
  // to a `benutzer` column if it has to follow the player across devices.
  const [hinweis, setHinweisState] = useState<"neu" | "gesehen" | "weg">("weg");
  function setHinweis(v: "gesehen" | "weg") {
    setHinweisState(v);
    try {
      localStorage.setItem("telegram-hinweis", v);
    } catch {
      /* storage blocked: the choice holds for this page view only */
    }
  }
  function oeffneMenu() {
    menu.current?.showModal();
    if (ohneTelegram && hinweis === "neu") setHinweis("gesehen");
  }
  useEffect(() => {
    let stand: string | null = null;
    try {
      stand = localStorage.getItem("telegram-hinweis");
    } catch {
      /* storage blocked: treat the hint as new */
    }
    setHinweisState(stand === "gesehen" || stand === "weg" ? stand : "neu");
    if (management || !nav.spielerId || stand === "weg") {
      setOhneTelegram(false);
      return;
    }
    let aktuell = true;
    createClient()
      .from("spieler")
      .select("telegram_chat_id")
      .eq("id", nav.spielerId)
      .maybeSingle()
      .then(({ data }) => aktuell && setOhneTelegram(!!data && !data.telegram_chat_id));
    return () => {
      aktuell = false;
    };
  }, [management, nav.spielerId]);

  const tabs: Entry[] = management
    ? [
        { href: "/", label: "Übersicht", icon: "overview" },
        { href: "/spieltage", label: "Spieltage", icon: "calendar" },
        { href: "/kader", label: "Kader", icon: "users" },
        ...(nav.isAdmin
          ? [{ href: "/admin", label: "Verwaltung", icon: "settings" as IconName }]
          : []),
      ]
    : [
        { href: "/", label: "Übersicht", icon: "overview" },
        { href: "/meine-spieltage", label: "Planung", icon: "plan", badge: spielerCount },
        { href: "/spieltage", label: "Spieltage", icon: "calendar" },
      ];

  const mehr: Entry[] = [
    ...(management
      ? [
          { href: "/regeln", label: "Regeln", icon: "rules" as IconName },
          ...(nav.isAdmin
            ? [{ href: "/einsaetze", label: "Einsätze", icon: "tally" as IconName }]
            : []),
          { href: "/koppeln", label: "Telegram-Kopplung", icon: "send" as IconName },
        ]
      : []),
    { href: "/neuigkeiten", label: "Neuigkeiten", icon: "news" },
    { href: "/konto", label: "Passwort ändern", icon: "key" },
    { href: "/faq", label: "FAQ & Funktionsübersicht", icon: "help" },
    { href: "/info", label: "Info & Hilfe", icon: "info" },
  ];

  const aktiv = tabFor(pathname, tabs);
  const modi = [
    ...(nav.realIsAdmin ? (["admin"] as const) : []),
    ...(nav.realIsMf ? (["mf"] as const) : []),
    "spieler" as const,
  ];

  function setModus(v: string) {
    document.cookie = `modus=${v}; path=/; max-age=2592000`;
    menu.current?.close();
    router.refresh();
  }

  // Build stamp (real admins only): shows which deployment is loaded.
  const buildZeit = process.env.NEXT_PUBLIC_BUILD_ZEIT;
  const buildSha = process.env.NEXT_PUBLIC_BUILD_SHA;
  const buildLabel = buildZeit
    ? new Date(buildZeit).toLocaleString("de-DE", {
        timeZone: "Europe/Berlin",
        day: "2-digit",
        month: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
      })
    : null;

  return (
    <div className="min-h-screen">
      <a
        href="#inhalt"
        className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:rounded-lg focus:bg-surface focus:px-4 focus:py-3 focus:font-semibold focus:text-club"
      >
        Zum Inhalt
      </a>

      <header className="on-shell sticky top-0 z-40 bg-club text-white">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-1 px-1 md:h-16 md:gap-2 md:px-6">
          {/* phone: where am I */}
          <div className="flex min-w-0 flex-1 items-center md:hidden">
            {back ? (
              <a
                href={back}
                aria-label="Zurück"
                className="flex h-11 w-11 flex-none items-center justify-center rounded-lg hover:bg-white/10"
              >
                <Icon name="chevron-left" size={24} />
              </a>
            ) : (
              <a
                href="/"
                aria-label="Zur Übersicht"
                className="flex h-11 w-11 flex-none items-center justify-center rounded-lg hover:bg-white/10"
              >
                <Icon name="paddle" size={24} />
              </a>
            )}
            <div className="min-w-0 pl-1">
              <h1 className="truncate text-lg font-bold leading-6">{title}</h1>
              {nav.hatManagement && (
                <div className="cond truncate text-xs leading-4 text-club-onshell">
                  Ansicht: {MODUS_LABEL[nav.modus]}
                </div>
              )}
            </div>
          </div>

          {/* desktop: brand and the same entries as the phone tab bar */}
          <a
            href="/"
            className="mr-4 hidden items-center gap-2 rounded-lg px-1 py-2 font-bold md:flex"
            title="Zur Übersicht"
          >
            <Icon name="paddle" size={24} />
            <span className="cond text-lg tracking-tight">Aufstellungs-Assistent</span>
          </a>
          <nav aria-label="Hauptnavigation" className="hidden flex-1 items-center gap-1 md:flex">
            {tabs.map((t) => (
              <TabLink
                aktiv={aktiv === t.href}
                key={t.href}
                href={t.href}
                aria-current={aktiv === t.href ? "page" : undefined}
                className="flex h-10 items-center gap-2 rounded-lg px-3 text-sm font-semibold text-club-onshell transition-colors hover:bg-white/10 hover:text-white aria-[current=page]:bg-white/15 aria-[current=page]:text-white"
              >
                {t.href === "/meine-spieltage" ? "Spieltagsplanung" : t.label}
                {!!t.badge && <Badge n={t.badge} />}
              </TabLink>
            ))}
          </nav>
          {nav.hatManagement && (
            <div
              role="group"
              aria-label="Ansicht wechseln"
              className="hidden rounded-lg bg-club-deep p-1 md:flex"
            >
              {modi.map((m) => (
                <button
                  key={m}
                  type="button"
                  aria-pressed={nav.modus === m}
                  onClick={() => setModus(m)}
                  className="h-8 rounded-md px-3 text-sm font-semibold text-club-onshell transition-colors hover:text-white aria-pressed:bg-white aria-pressed:text-club"
                >
                  {MODUS_LABEL[m]}
                </button>
              ))}
            </div>
          )}
          <button
            type="button"
            onClick={oeffneMenu}
            aria-haspopup="dialog"
            className="hidden h-10 items-center gap-2 rounded-lg px-3 text-sm font-semibold text-club-onshell transition-colors hover:bg-white/10 hover:text-white md:flex"
          >
            Mehr
            {ohneTelegram && hinweis === "neu" && <Punkt />}
            <Icon name="chevron-down" size={16} />
          </button>
        </div>
      </header>

      <main
        id="inhalt"
        className={`mx-auto ${WIDTH[width]} pb-tabbar px-4 pt-5 md:px-6 md:pb-16 md:pt-8`}
      >
        <div className="mb-6 hidden md:block">
          {back && (
            <a href={back} className="link-btn -ml-2 mb-1">
              <Icon name="chevron-left" size={16} />
              Zurück
            </a>
          )}
          <h1 className="h-page">{title}</h1>
        </div>
        {subtitle && <p className="meta -mt-1 mb-5 md:-mt-4 md:mb-6">{subtitle}</p>}
        {children}
      </main>

      {/* phone: thumb navigation */}
      <nav
        aria-label="Hauptnavigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] shadow-bar md:hidden"
      >
        <div className="mx-auto flex max-w-lg">
          {tabs.map((t) => (
            <TabLink
              aktiv={aktiv === t.href}
              key={t.href}
              href={t.href}
              aria-current={aktiv === t.href ? "page" : undefined}
              className="group flex h-16 flex-1 flex-col items-center justify-center gap-0.5 text-xs font-semibold text-ink-2 aria-[current=page]:font-bold aria-[current=page]:text-club"
            >
              <span className="relative flex h-8 w-14 items-center justify-center rounded-full transition-colors group-aria-[current=page]:bg-club-soft">
                <Icon name={t.icon} size={22} />
                {!!t.badge && (
                  <span className="absolute -top-0.5 right-1">
                    <Badge n={t.badge} />
                  </span>
                )}
              </span>
              <span className="cond">{t.label}</span>
            </TabLink>
          ))}
          <button
            type="button"
            onClick={oeffneMenu}
            aria-haspopup="dialog"
            aria-current={aktiv === null ? "page" : undefined}
            className="group flex h-16 flex-1 flex-col items-center justify-center gap-0.5 text-xs font-semibold text-ink-2 aria-[current=page]:font-bold aria-[current=page]:text-club"
          >
            <span className="relative flex h-8 w-14 items-center justify-center rounded-full transition-colors group-aria-[current=page]:bg-club-soft">
              <Icon name="more" size={22} />
              {ohneTelegram && hinweis === "neu" && (
                <span className="absolute right-2.5 top-0.5">
                  <Punkt />
                </span>
              )}
            </span>
            <span className="cond">Mehr</span>
          </button>
        </div>
      </nav>

      {/* "Mehr": bottom sheet on a phone, menu under the bar on a desktop */}
      <dialog
        ref={menu}
        aria-label="Mehr"
        onClick={(e) => e.target === menu.current && menu.current?.close()}
        className="menu fixed inset-x-0 bottom-0 top-auto m-0 max-h-[88dvh] w-full max-w-full overflow-y-auto rounded-t-2xl bg-surface p-0 text-ink shadow-overlay md:inset-x-auto md:bottom-auto md:right-6 md:top-[4.5rem] md:w-80 md:rounded-card"
      >
        <div className="px-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2">
          <div className="flex items-center pl-3">
            <div className="mr-auto min-w-0">
              <div className="text-lg font-bold">Mehr</div>
              {userEmail && <div className="truncate text-sm text-ink-2">{userEmail}</div>}
            </div>
            <button
              type="button"
              onClick={() => menu.current?.close()}
              aria-label="Schließen"
              className="flex h-11 w-11 items-center justify-center rounded-lg text-ink-2 hover:bg-ground"
            >
              <Icon name="x" size={22} />
            </button>
          </div>

          {nav.hatManagement && (
            <div className="px-3 pb-2 pt-3 md:hidden">
              <div className="mb-1.5 text-sm font-semibold text-ink-2">Ansicht</div>
              <div className="seg flex" role="group" aria-label="Ansicht wechseln">
                {modi.map((m) => (
                  <button
                    key={m}
                    type="button"
                    aria-pressed={nav.modus === m}
                    onClick={() => setModus(m)}
                  >
                    {MODUS_LABEL[m]}
                  </button>
                ))}
              </div>
            </div>
          )}

          {ohneTelegram && hinweis !== "weg" && (
            <div className="notice mx-1 mt-3 pr-1">
              <Icon name="info" className="mt-0.5 flex-none text-club" />
              <p className="flex-1 py-0.5">
                <span className="block font-semibold">Telegram ist noch nicht verbunden</span>
                Ohne Verbindung bekommst du keine Abfragen per Telegram. Dein Mannschaftsführer
                kann dir einen Verbindungs-Link schicken.
              </p>
              <button
                type="button"
                onClick={() => setHinweis("weg")}
                aria-label="Hinweis ausblenden"
                className="-my-1.5 flex h-11 w-11 flex-none items-center justify-center rounded-lg text-ink-2 hover:bg-white/60"
              >
                <Icon name="x" size={18} />
              </button>
            </div>
          )}

          <ul className="mt-2">
            {mehr.map((e) => (
              <li key={e.href}>
                <Link
                  href={e.href}
                  onClick={() => menu.current?.close()}
                  aria-current={pathname === e.href ? "page" : undefined}
                  className="flex min-h-12 items-center gap-3 rounded-lg px-3 font-medium hover:bg-ground aria-[current=page]:bg-club-soft aria-[current=page]:text-club"
                >
                  <Icon name={e.icon} className="text-ink-3" />
                  {e.label}
                </Link>
              </li>
            ))}
          </ul>
          <form action="/auth/signout" method="post" className="mt-1 border-t border-line pt-1">
            <button
              type="submit"
              className="flex min-h-12 w-full items-center gap-3 rounded-lg px-3 text-left font-semibold text-nein hover:bg-nein-bg"
            >
              <Icon name="logout" />
              Abmelden
            </button>
          </form>
          {nav.realIsAdmin && buildLabel && (
            <p className="px-3 pt-2 text-xs text-ink-3" title={`Build ${buildSha} · ${buildLabel}`}>
              Stand {buildLabel}
            </p>
          )}
        </div>
      </dialog>
    </div>
  );
}

// A hint waits in "Mehr": a dot, not a count, because it is no to-do.
function Punkt() {
  return (
    <span className="block h-2.5 w-2.5 rounded-full bg-warm-solid">
      <span className="sr-only">1 Hinweis</span>
    </span>
  );
}

function Badge({ n }: { n: number }) {
  return (
    <span
      className="flex h-5 min-w-5 items-center justify-center rounded-full bg-warm-solid px-1 text-xs font-bold leading-none text-warm-on"
      aria-label={`${n} offen`}
    >
      {n}
    </span>
  );
}
