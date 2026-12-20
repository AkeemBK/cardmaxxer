import type { Card, Program } from "@engine";

/** The points this person has saved, on a card that earns that points type. */
export function heldPoints(
  card: Pick<Card, "reward_program_id">,
  programs: Program[],
  balances: Record<string, number>,
): { amount: number; name: string } | null {
  const program = programs.find((item) => item.id === card.reward_program_id);
  if (program?.type !== "points") return null;
  const amount = balances[program.id];
  if (amount === undefined) return null;
  return { amount, name: program.currency ?? program.name ?? "points" };
}

export function PointsHeld({
  card,
  programs,
  balances,
}: {
  card: Pick<Card, "reward_program_id">;
  programs: Program[];
  balances: Record<string, number>;
}) {
  const held = heldPoints(card, programs, balances);
  if (!held) return null;
  return (
    <div className="ph-mask min-w-0 rounded-xl bg-clay/10 px-3 py-2.5">
      <p className="font-serif text-xl leading-none tabular-nums text-stone-950">{held.amount.toLocaleString("en-GB")}</p>
      <p className="mt-1.5 text-xs leading-snug text-stone-700">You hold these points</p>
    </div>
  );
}
