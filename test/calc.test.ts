import assert from 'node:assert/strict';
import { portions, calcTeam } from '../lib/calc.ts';

// voters -> [full, half]: cheapest mix (Full Rs.350 serves 3, Half Rs.300 serves 2)
const expected = [[0, 0], [0, 1], [0, 1], [1, 0], [0, 2], [1, 1], [2, 0], [1, 2], [2, 1], [3, 0], [2, 2]];
expected.forEach(([full, half], n) => {
  const p = portions(n);
  assert.deepEqual([p.full, p.half], [full, half], `${n} voters`);
});
// brute force: nothing cheaper feeds n people
for (let n = 1; n <= 60; n++)
  for (let f = 0; f <= n; f++)
    for (let h = 0; h <= n; h++)
      if (f * 3 + h * 2 >= n) assert.ok(portions(n).total <= f * 350 + h * 300, `${n}: ${f}F+${h}H is cheaper`);

const a = calcTeam(5); // 1 Full + 1 Half = 650
assert.deepEqual([a.full, a.half, a.total, a.perPerson, a.capacity, a.diff], [1, 1, 650, 130, 5, 0]);
assert.deepEqual([calcTeam(4).total, calcTeam(4).perPerson], [600, 150]); // 2 Half
assert.equal(calcTeam(1).diff, 1); // 1 Half for 1 person: 1 spare
assert.equal(calcTeam(0).perPerson, 0);
console.log('calc ok');
