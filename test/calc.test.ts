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

const auto = (n: number) => Array.from({ length: n }, () => ({ full: 0, half: 0 })); // n "count me in" votes
const a = calcTeam(auto(5)); // 1 Full + 1 Half = 650
assert.deepEqual([a.full, a.half, a.total, a.perPerson, a.capacity, a.diff], [1, 1, 650, 130, 5, 0]);
assert.deepEqual([calcTeam(auto(4)).total, calcTeam(auto(4)).perPerson], [600, 150]); // 2 Half
assert.equal(calcTeam(auto(1)).diff, 1); // 1 Half for 1 person: 1 spare
assert.equal(calcTeam([]).perPerson, 0);

// chosen portions are kept; only uncovered voters are topped up
const pick = (full: number, half: number) => ({ full, half });
let t = calcTeam([pick(0, 2), ...auto(4)]); // 2 Half feed 4 of 5 => +1 Half
assert.deepEqual([t.full, t.half, t.total, t.perPerson, t.diff], [0, 3, 900, 180, 1]);
t = calcTeam([pick(1, 0), ...auto(4)]); // 1 Full feeds 3 of 5 => +1 Half
assert.deepEqual([t.full, t.half, t.total], [1, 1, 650]);
t = calcTeam([pick(2, 0), pick(0, 1)]); // over-ordering is kept, no top-up
assert.deepEqual([t.full, t.half, t.total, t.perPerson, t.capacity, t.diff], [2, 1, 1000, 500, 8, 6]);
console.log('calc ok');
