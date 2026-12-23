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

// Each team is calculated on its own: food for the members who voted, cost split among them.
export function calcTeam(voters: number) {
  const { full, half, total } = portions(voters);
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
