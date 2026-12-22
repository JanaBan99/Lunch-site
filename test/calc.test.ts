import assert from 'node:assert/strict';
import { calcTeam } from '../lib/calc.ts';

const v = (fullQuantity: number, halfQuantity: number) => ({ fullQuantity, halfQuantity });
// Spec example: Team A (5 members) vs Team B (4 members), same food -> separate per-person costs.
const a = calcTeam(5, [v(1, 0), v(0, 1), v(0, 0), v(0, 0)]);
assert.deepEqual([a.full, a.half, a.total, a.perPerson, a.capacity, a.diff], [1, 1, 650, 130, 5, 0]);
const b = calcTeam(4, [v(1, 1)]);
assert.deepEqual([b.total, b.perPerson, b.diff], [650, 162.5, 1]);
assert.equal(calcTeam(3, [v(0, 1)]).diff, -1); // shortage
assert.equal(calcTeam(0, []).perPerson, 0);
console.log('calc ok');
