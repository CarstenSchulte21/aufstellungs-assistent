"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import Icon from "@/components/Icon";

export default function WillkommenButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function los() {
    setBusy(true);
    const supabase = createClient();
    await supabase.rpc("mark_onboarding_seen");
    router.replace("/");
    router.refresh();
  }

  return (
    <button onClick={los} disabled={busy} className="btn btn-primary w-full sm:w-auto">
      {busy ? "…" : "Los geht's"}
      <Icon name="away" size={18} />
    </button>
  );
}
