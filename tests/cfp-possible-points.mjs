import test from 'node:test';
import assert from 'node:assert/strict';
import {possiblePoints} from '../public/new-build/cfp-pool-results.mjs';
import {SLOTS,participants} from '../public/new-build/cfp-bracket-core.mjs';
const teams=Array.from({length:12},(_,i)=>({id:String(i+1),seed:i+1}));
const picks={};for(const slot of SLOTS)picks[slot.id]={team:participants(slot,picks,teams)[0]};
test('Possible points includes earned points and removes eliminated later picks',()=>{
 const entry={submitted:1,picks};
 assert.equal(possiblePoints(entry,teams,{}),280);
 assert.equal(possiblePoints(entry,teams,{r8:{winner:'9'}}),270);
 const champion8=structuredClone(picks);champion8.q1={team:'8'};champion8.s1={team:'8'};champion8.final={team:'8'};
 assert.equal(possiblePoints({submitted:1,picks:champion8},teams,{r8:{winner:'9'}}),130,'A first-round loss also removes that team’s quarterfinal, semifinal and title points');
 const results=Object.fromEntries(SLOTS.map(s=>[s.id,{winner:picks[s.id].team}]));
 assert.equal(possiblePoints(entry,teams,results),280);
 assert.equal(possiblePoints({...entry,submitted:0},teams,results),null);
 assert.equal(possiblePoints(null,teams,results),null);
});
