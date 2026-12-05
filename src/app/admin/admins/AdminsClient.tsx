"use client";

import Icon from "@/components/Icon";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export type UserRow = {
  id: string;
  email: string;
  name: string;
  istAdmin: boolean;
  istOwner: boolean;
};

export default function AdminsClient({ users }: { users: UserRow[] }) {
  const router = useRouter();
  const supabase = createClient();
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  const [pwFuer, setPwFuer] = useState<string | null>(null);
  const [pwWert, setPwWert] = useState("");

  async function passwortSetzen(u: UserRow) {
    if (pwWert.length < 6) {
      setMsg("Das Passwort muss mindestens 6 Zeichen haben.");
      return;
    }
    setBusy(u.id + ":pw");
    setMsg("");
    const res = await fetch("/api/admin/passwort", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ user_id: u.id, passwort: pwWert }),
    });
    const json = await res.json().catch(() => ({}));
    setBusy(null);
    if (!res.ok) {
      setMsg(json.error ?? "Fehler beim Setzen des Passworts.");
      return;
    }
    setMsg(
      `Neues Passwort für ${u.name || u.email} gesetzt. Bitte der Person persönlich mitteilen.`
    );
    setPwFuer(null);
    setPwWert("");
  }

  async function toggle(u: UserRow, next: boolean) {
    setBusy(u.id);
    setMsg("");
    const { error } = await supabase.rpc("set_user_admin", {
      p_user: u.id,
      p_ist_admin: next,
    });
    setBusy(null);
    setMsg(
      error
        ? "Fehler: " + error.message
        : `${u.name || u.email}: Admin ${next ? "gesetzt" : "entfernt"}.`
    );
    router.refresh();
  }

  return (
    <div>
      <div className="sheet rows overflow-hidden">
        {users.map((u) => (
          <div key={u.id} className="flex flex-wrap items-center gap-3 p-3">
            <div className="mr-auto min-w-[180px]">
              <div className="text-sm font-medium text-ink">
                {u.name || "— (kein Spielerprofil)"}
                {u.istOwner && (
                  <span className="tag tag-frage ml-2">
                    Besitzer
                  </span>
                )}
              </div>
              <div className="text-sm text-ink-3">{u.email}</div>
            </div>
            {u.istOwner ? (
              <span className="text-sm text-ink-3">
                Admin (fest)
              </span>
            ) : (
              <button
                onClick={() => toggle(u, !u.istAdmin)}
                disabled={busy === u.id}
                aria-pressed={u.istAdmin}
                className={`btn btn-sm ${u.istAdmin ? "btn-ja-solid" : "btn-secondary"}`}
              >
                {u.istAdmin && busy !== u.id && <Icon name="check" size={16} />}
                {busy === u.id ? "…" : u.istAdmin ? "Admin" : "Zum Admin machen"}
              </button>
            )}

            <button
              onClick={() => {
                setPwFuer(pwFuer === u.id ? null : u.id);
                setPwWert("");
                setMsg("");
              }}
              className="btn btn-secondary btn-sm"
            >
              Passwort setzen
            </button>

            {pwFuer === u.id && (
              <div className="flex w-full flex-wrap items-center gap-2 border-t border-line pt-2">
                <input
                  type="text"
                  value={pwWert}
                  onChange={(e) => setPwWert(e.target.value)}
                  placeholder="neues Passwort (mind. 6 Zeichen)"
                  className="min-w-[220px] flex-1"
                />
                <button
                  onClick={() => passwortSetzen(u)}
                  disabled={busy === u.id + ":pw"}
                  className="btn btn-primary btn-sm"
                >
                  {busy === u.id + ":pw" ? "…" : "Speichern"}
                </button>
                <button
                  onClick={() => {
                    setPwFuer(null);
                    setPwWert("");
                  }}
                  className="px-2 text-sm text-ink-3 hover:underline"
                >
                  Abbrechen
                </button>
              </div>
            )}
          </div>
        ))}
        {users.length === 0 && (
          <p className="p-4 text-sm text-ink-3">
            Noch keine angemeldeten Nutzer.
          </p>
        )}
      </div>
      {msg && <p className="mt-3 text-sm text-ink-2">{msg}</p>}
    </div>
  );
}
