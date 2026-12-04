// A match date as a compact block: weekday, day and month, time.
export default function DateBlock({
  datum,
  uhrzeit,
}: {
  datum: string; // YYYY-MM-DD
  uhrzeit?: string | null;
}) {
  const d = new Date(datum + "T00:00:00");
  const teil = (o: Intl.DateTimeFormatOptions) => d.toLocaleDateString("de-DE", o);
  return (
    <time
      dateTime={datum}
      className="cond flex w-14 flex-none flex-col items-center rounded-lg border border-line bg-ground py-1 leading-none"
    >
      <span className="text-xs font-semibold text-ink-2">{teil({ weekday: "short" })}</span>
      <span className="py-0.5 text-lg font-extrabold">
        {teil({ day: "2-digit", month: "2-digit" })}
      </span>
      {uhrzeit && <span className="text-xs font-semibold text-ink-2">{uhrzeit.slice(0, 5)}</span>}
    </time>
  );
}
