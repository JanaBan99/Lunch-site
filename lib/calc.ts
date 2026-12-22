import { FOOD } from './config.ts';

// Team totals = SUM of members' latest votes. Each team is calculated on its own.
export function calcTeam(memberCount: number, votes: { fullQuantity: number; halfQuantity: number }[]) {
  const full = votes.reduce((s, v) => s + v.fullQuantity, 0);
  const half = votes.reduce((s, v) => s + v.halfQuantity, 0);
  const total = full * FOOD.full.price + half * FOOD.half.price;
  const capacity = full * FOOD.full.serves + half * FOOD.half.serves;
  return {
    full,
    half,
    total,
    perPerson: memberCount > 0 ? total / memberCount : 0,
    capacity,
    diff: capacity - memberCount, // >0 surplus, <0 shortage
  };
}
