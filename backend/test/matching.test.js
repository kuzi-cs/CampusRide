import {test} from 'node:test';import assert from 'node:assert/strict';import {match} from '../src/services/matching.js';
const d={id:'D1',day:'Monday',area:'A',arrival:'08:45',seats:1};
const p={id:'P1',day:'Monday',area:'A',earliestArrival:'08:30',latestArrival:'09:00'};
test('matches compatible schedule',()=>assert.equal(match({drivers:[d],passengers:[p]}).matchedCount,1));
test('rejects late arrival',()=>assert.equal(match({drivers:[{...d,arrival:'09:15'}],passengers:[p]}).matchedCount,0));
test('enforces capacity',()=>assert.equal(match({drivers:[d],passengers:[p,{...p,id:'P2'}]}).matchedCount,1));
test('rejects different day and area',()=>assert.equal(match({drivers:[d],passengers:[{...p,day:'Tuesday'},{...p,id:'P2',area:'B'}]}).matchedCount,0));
test('rejects invalid time',()=>assert.throws(()=>match({drivers:[{...d,arrival:'25:00'}],passengers:[p]})));
test('rejects duplicate IDs',()=>assert.throws(()=>match({drivers:[d],passengers:[p,p]})));
