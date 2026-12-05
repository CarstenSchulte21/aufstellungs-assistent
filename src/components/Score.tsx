// Coverage of a match day as a line-up strip: one slot per needed player,
// filled per yes-answer. Slots scale with the font size set by `className`.
export default function Score({
  have,
  need,
  className = "text-xl",
}: {
  have: number;
  need: number;
  className?: string;
}) {
  const fehlt = Math.max(0, need - have);
  return (
    <span
      className={`score ${className}`}
      data-full={fehlt ? undefined : "true"}
      role="img"
      aria-label={
        fehlt
          ? `${have} von ${need} zugesagt, ${fehlt === 1 ? "1 fehlt" : `${fehlt} fehlen`}`
          : `${have} von ${need} zugesagt, vollständig`
      }
    >
      {Array.from({ length: need }, (_, i) => (
        <span key={i} className="score-slot" data-on={i < have ? "true" : undefined} />
      ))}
    </span>
  );
}
