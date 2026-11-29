import type { Card, Program } from "@engine";

/** The points this person has saved, shown only on a card that earns that points type. */
export function PointsHeld({
  card,
  programs,
  balances,
}: {
  card: Pick<Card, "reward_program_id">;
  programs: Program[];
  balances: Record<string, number>;
}) {
  const program = programs.find((item) => item.id === card.reward_program_id);
  if (program?.type !== "points") return null;
  const amount = balances[program.id];
  if (amount === undefined) return null;
  const unit = program.currency ?? program.name ?? "points";
  return (
    <p className="mt-1 text-sm font-semibold leading-snug text-stone-900">
      You have {amount.toLocaleString("en-GB")} {unit}
    </p>
  );
}
