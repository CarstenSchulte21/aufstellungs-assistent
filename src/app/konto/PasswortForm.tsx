"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

export default function PasswortForm() {
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [fehler, setFehler] = useState("");

  async function speichern(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    setFehler("");
    if (pw.length < 6) {
      setFehler("Das Passwort muss mindestens 6 Zeichen haben.");
      return;
    }
    if (pw !== pw2) {
      setFehler("Die beiden Passwörter stimmen nicht überein.");
      return;
    }
    setBusy(true);
    const supabase = createClient();
    const { error } = await supabase.auth.updateUser({ password: pw });
    setBusy(false);
    if (error) {
      setFehler("Konnte nicht gespeichert werden: " + error.message);
      return;
    }
    setPw("");
    setPw2("");
    setMsg("Passwort gespeichert. Du kannst dich damit ab sofort überall anmelden.");
  }

  return (
    <form onSubmit={speichern} className="sheet sheet-pad max-w-md space-y-4">
      <label className="label">
        Neues Passwort
        <input
          type="password"
          value={pw}
          onChange={(e) => setPw(e.target.value)}
          minLength={6}
          autoComplete="new-password"
          placeholder="mind. 6 Zeichen"
        />
      </label>
      <label className="label">
        Passwort wiederholen
        <input
          type="password"
          value={pw2}
          onChange={(e) => setPw2(e.target.value)}
          autoComplete="new-password"
        />
      </label>
      {msg && (
        <p className="notice notice-ja" role="status">
          {msg}
        </p>
      )}
      {fehler && (
        <p className="notice notice-nein" role="alert">
          {fehler}
        </p>
      )}
      <button type="submit" disabled={busy} className="btn btn-primary w-full sm:w-auto">
        {busy ? "Speichern…" : "Passwort speichern"}
      </button>
    </form>
  );
}
