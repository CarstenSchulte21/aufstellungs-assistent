import Icon, { type IconName } from "./Icon";

// The single place that decides how an availability or squad state looks.
// Every state differs by shape (icon and fill) as well as by colour.
export type Tone = "ja" | "nein" | "warm" | "frage" | "leer";

export const STATUS: Record<string, { label: string; tone: Tone; icon: IconName }> = {
  zugesagt: { label: "Zugesagt", tone: "ja", icon: "check" },
  abgesagt: { label: "Abgesagt", tone: "nein", icon: "x" },
  unsicher: { label: "Unsicher", tone: "warm", icon: "wave" },
  angefragt: { label: "Angefragt", tone: "frage", icon: "dots" },
  erinnert: { label: "Erinnert", tone: "frage", icon: "dots" },
  keine_antwort: { label: "Keine Antwort", tone: "leer", icon: "circle" },
  extern_verplant: { label: "Extern verplant", tone: "leer", icon: "blocked" },
  nicht_angefragt: { label: "Nicht angefragt", tone: "leer", icon: "minus" },
  pausiert: { label: "Pausiert", tone: "leer", icon: "pause" },
  inaktiv: { label: "Inaktiv", tone: "leer", icon: "minus" },
};

// solid for the two settled answers, tinted for open ones, outline for none
const MARK: Record<Tone, string> = {
  ja: "bg-ja-solid text-white border-ja-solid",
  nein: "bg-nein-solid text-white border-nein-solid",
  warm: "bg-warm-bg text-warm border-warm-line",
  frage: "bg-frage-bg text-frage border-frage-line",
  leer: "bg-surface text-ink-3 border-line-strong border-dashed",
};

export const TAG: Record<Tone, string> = {
  ja: "tag tag-ja",
  nein: "tag tag-nein",
  warm: "tag tag-warm",
  frage: "tag tag-frage",
  leer: "tag",
};

export function statusOf(status: string) {
  return STATUS[status] ?? STATUS.nicht_angefragt;
}

/** Square mark for matrix cells and list rows. */
export function StatusMark({
  status,
  size = 28,
  title,
  children,
}: {
  status: string;
  size?: number;
  title?: string;
  children?: React.ReactNode;
}) {
  const s = statusOf(status);
  return (
    <span
      title={title ?? s.label}
      role="img"
      aria-label={title ?? s.label}
      style={{ width: size, height: size }}
      className={`relative inline-flex flex-none items-center justify-center rounded-md border ${MARK[s.tone]}`}
    >
      <Icon name={s.icon} size={Math.round(size * 0.64)} />
      {children}
    </span>
  );
}

/** Mark plus written label. */
export function StatusLabel({ status, label }: { status: string; label?: string }) {
  const s = statusOf(status);
  return (
    <span className="inline-flex items-center gap-2 text-sm font-semibold text-ink">
      <StatusMark status={status} size={22} />
      {label ?? s.label}
    </span>
  );
}

/** Small tinted tag with an icon, for inline use in text rows. */
export function Tag({
  tone = "leer",
  icon,
  children,
}: {
  tone?: Tone;
  icon?: IconName;
  children: React.ReactNode;
}) {
  return (
    <span className={TAG[tone]}>
      {icon && <Icon name={icon} size={13} />}
      {children}
    </span>
  );
}
