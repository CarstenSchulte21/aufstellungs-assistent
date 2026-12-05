"use client";

import { useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import Icon from "@/components/Icon";

// What a page shows while it loads its data. Inside the app: the app frame
// with grey placeholders in the rough shape of the page that is coming.
// On opening the app, and on screens without the frame: a rally in club
// colours, drawn with CSS only (see `.rally` in globals.css).

// Screens outside the app shell (AuthFrame) have no frame to imitate.
const OHNE_SHELL = ["/login", "/antwort", "/auth", "/einwilligung", "/willkommen"];

type Teil = "zeilen" | "block";

function teileFuer(path: string): Teil[] {
  if (path === "/") return ["zeilen", "block"];
  if (path === "/matrix") return ["block"];
  if (path.startsWith("/spieltag/")) return ["block", "zeilen"];
  return ["zeilen", "zeilen"];
}

function Schlaeger() {
  return (
    <svg viewBox="0 0 24 24" width={40} height={40} aria-hidden="true">
      <circle cx="13.5" cy="9" r="7" fill="currentColor" />
      <path d="M8.6 13.9l-3.4 3.4" stroke="currentColor" strokeWidth={4.4} strokeLinecap="round" />
    </svg>
  );
}

function Rally() {
  return (
    <div
      role="status"
      className="lade-ein flex min-h-[100dvh] flex-col items-center justify-center gap-4 p-6"
    >
      <div className="rally" aria-hidden="true">
        <div className="absolute left-0 top-[1.2rem]">
          <div className="rally-bat">
            <Schlaeger />
          </div>
        </div>
        {/* mirrored, and half a rally later */}
        <div className="absolute right-0 top-[1.2rem] -scale-x-100">
          <div className="rally-bat" style={{ animationDelay: "-0.75s" }}>
            <Schlaeger />
          </div>
        </div>
        <div className="rally-x">
          <div className="rally-ball" />
        </div>
        <div className="absolute inset-x-8 top-20 h-1 rounded-full bg-club" />
        <div className="absolute left-1/2 top-[4.2rem] h-[0.8rem] w-[3px] -translate-x-1/2 rounded-t bg-club" />
      </div>
      <p className="meta font-semibold">Wird geladen …</p>
    </div>
  );
}

function Zeilen() {
  return (
    <div className="sheet rows">
      {[60, 45, 70, 50].map((w) => (
        <div key={w} className="row">
          <div className="skel h-11 w-11 flex-none" />
          <div className="flex-1 space-y-2">
            <div className="skel h-4" style={{ width: `${w}%` }} />
            <div className="skel h-3 w-1/3" />
          </div>
        </div>
      ))}
    </div>
  );
}

const nieAendern = () => () => {};

export default function Ladeansicht({ appStart }: { appStart: boolean }) {
  const path = usePathname() ?? "/";
  // Client navigation reuses the fallback rendered on the first load, so its
  // appStart is stale there: in the browser this is always a move inside the app.
  const start = useSyncExternalStore(nieAendern, () => false, () => appStart);
  const status = <span className="sr-only">Seite wird geladen …</span>;

  if (start || OHNE_SHELL.some((p) => path.startsWith(p))) return <Rally />;

  return (
    <div role="status" className="min-h-screen">
      {status}
      <div className="on-shell sticky top-0 z-40 bg-club text-white">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-1 px-1 md:h-16 md:px-6">
          <span className="flex h-11 w-11 flex-none items-center justify-center">
            <Icon name="paddle" size={24} />
          </span>
          <div className="h-5 w-32 rounded-md bg-white/20" />
        </div>
      </div>

      <div className="mx-auto max-w-3xl space-y-6 px-4 pb-tabbar pt-5 md:px-6 md:pt-8">
        <div className="skel hidden h-8 w-48 md:block" />
        {teileFuer(path).map((t, i) =>
          t === "zeilen" ? (
            <Zeilen key={i} />
          ) : (
            <div key={i} className="sheet sheet-pad space-y-3">
              <div className="skel h-5 w-2/5" />
              <div className="skel h-40" />
            </div>
          )
        )}
      </div>

      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] shadow-bar md:hidden">
        <div className="mx-auto flex h-16 max-w-lg items-center justify-around">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="skel h-8 w-14 rounded-full" />
          ))}
        </div>
      </div>
    </div>
  );
}
