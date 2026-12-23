import { FOOD } from './config.ts';

// Cheapest Full/Half mix that feeds `people`. Ties go to more Full (more food, same price).
export function portions(people: number) {
  let best = { full: 0, half: 0, total: people > 0 ? Infinity : 0 };
  for (let full = 0; people > 0 && full <= Math.ceil(people / FOOD.full.serves); full++) {
    const half = Math.ceil(Math.max(0, people - full * FOOD.full.serves) / FOOD.half.serves);
    const total = full * FOOD.full.price + half * FOOD.half.price;
    if (total <= best.total) best = { full, half, total };
  }
  return best;
}

// Each team is calculated on its own. One entry per voter: the portions they chose (0/0 = "count me in").
// Chosen portions are ordered as-is; voters they don't cover are topped up with the cheapest mix. Cost is split among voters.
export function calcTeam(votes: { full: number; half: number }[]) {
  const voters = votes.length;
  const picked = votes.reduce((s, v) => ({ full: s.full + v.full, half: s.half + v.half }), { full: 0, half: 0 });
  const top = portions(Math.max(0, voters - picked.full * FOOD.full.serves - picked.half * FOOD.half.serves));
  const full = picked.full + top.full;
  const half = picked.half + top.half;
  const total = full * FOOD.full.price + half * FOOD.half.price;
  const capacity = full * FOOD.full.serves + half * FOOD.half.serves;
  return {
    voters,
    full,
    half,
    total,
    perPerson: voters > 0 ? total / voters : 0,
    capacity,
    diff: capacity - voters, // spare servings (never negative)
  };
}
