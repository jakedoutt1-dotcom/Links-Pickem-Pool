import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './helpers/pool-format-fixture.mjs';
import {onRequest} from '../functions/new-build/api/cfp.js';
import {ensureLoginNames} from '../functions/lib/player-login-name.js';
import {cfpSeason} from '../public/new-build/cfp-core.mjs';

test('Joined names use pool display names, require membership, and refresh without sports requests or private data',async()=>{
 const {db}=fixture(),oldFetch=globalThis.fetch;let feedCalls=0;
 globalThis.fetch=async()=>{feedCalls++;return Response.json({events:[]})};
 const get=async(token='alice',pool=1,counts=true)=>{
  const response=await onRequest({env:{DB:db},request:new Request('https://test/new-build/api/cfp?'+new URLSearchParams({pool,season:cfpSeason(),...(counts?{counts:1}:{})}),{headers:token?{Authorization:'Bearer '+token}:{}})});
  return {status:response.status,headers:response.headers,data:await response.json()};
 };
 try{
  db.raw.exec("INSERT INTO pool_active_games VALUES(1,'cfp',0,1,'2026-01-01'),(2,'cfp',0,1,'2026-01-01');INSERT INTO pool_players VALUES(2,'Other','secret','salt')");
  await ensureLoginNames(db);
  db.raw.prepare('INSERT INTO pool_display_names VALUES(?,?,?)').run(1,'Owner','Mike D');
  const state=await get('alice',1,false);
  assert.equal(state.status,200);assert.deepEqual(state.data.players,[{name:'Alice'},{name:'Bob'},{name:'Mike D'}]);
  assert.equal(state.data.playerCount,3);assert.equal(state.data.entryCount,0,'Members are listed even before entering');
  assert.equal(state.data.access.unlocked,false,'Joining does not unlock picks');
  assert.deepEqual(state.data.poolLinks,{venmo:''},'Other pools never inherit Mike’s profile');
  db.raw.prepare("INSERT INTO pool_settings(pool_id,key,value) VALUES(1,'venmo',?)").run('@My-Pool-Admin');
  assert.deepEqual((await get('alice',1,false)).data.poolLinks,{venmo:'@My-Pool-Admin'},'The link comes from this pool’s setting');
  const before=feedCalls,counts=await get();
  assert.equal(counts.status,200);assert.deepEqual(counts.data.players,state.data.players);assert.equal(feedCalls,before,'Roster polling never calls the sports provider');
  assert.deepEqual(Object.keys(counts.data).sort(),['access','entrants','entryCount','playerCount','players']);assert.deepEqual(counts.data.entrants,[]);assert.deepEqual(counts.data.access,{unlocked:false},'Polling exposes only the current player’s admin access');
  assert.equal(counts.headers.get('Cache-Control'),'no-store');
  assert.deepEqual(await get(null).then(r=>r.status),401);assert.equal((await get('outsider')).status,401);
  assert.deepEqual((await get('outsider',2)).data.players,[{name:'Other'}],'No cross-pool names');
  const unsafe='New <script>alert(1)</script> player';
  db.raw.prepare('INSERT INTO pool_players VALUES(?,?,?,?)').run(1,unsafe,'secret','salt');
  const updated=await get();assert.equal(updated.data.playerCount,4);assert(updated.data.players.some(p=>p.name===unsafe));
  assert(updated.data.players.every(p=>Object.keys(p).join()==='name'),'Only display names are returned');
  db.raw.prepare('DELETE FROM pool_players WHERE pool_id=? AND name=?').run(1,unsafe);
  assert.equal((await get()).data.playerCount,3,'Removed members disappear on refresh');
  globalThis.fetch=async()=>{throw Error('offline')};
  assert.deepEqual((await get('alice',1,false)).data.players,state.data.players,'Names stay available during a schedule outage');
 }finally{globalThis.fetch=oldFetch;db.raw.close()}
});

test('Playoff entrants are submitted brackets in this pool and season, separate from members and drafts',async()=>{
 const {db}=fixture(),oldFetch=globalThis.fetch,season=cfpSeason();
 globalThis.fetch=async()=>Response.json({events:[]});
 const get=async(counts=false)=>{
  const r=await onRequest({env:{DB:db},request:new Request('https://test/new-build/api/cfp?'+new URLSearchParams({pool:1,season,...(counts?{counts:1}:{})}),{headers:{Authorization:'Bearer alice'}})});
  assert.equal(r.status,200);return r.json();
 };
 try{
  db.raw.exec("INSERT INTO pool_active_games VALUES(1,'cfp',0,1,'2026-01-01')");
  await get();await ensureLoginNames(db);db.raw.prepare('INSERT INTO pool_display_names VALUES(?,?,?)').run(1,'Alice','Amanda');
  const insert=db.raw.prepare('INSERT INTO links_cfp_brackets(pool_id,season,player,picks,guess,winning_guess,submitted,version,saved_at) VALUES(?,?,?,?,?,?,?,1,?)');
  for(const [pool,year,player,submitted] of [[1,season,'Alice',1],[1,season,'Bob',0],[1,season-1,'Owner',1],[2,season,'Owner',1],[1,season,'Removed member',1]])insert.run(pool,year,player,'{}',55,28,submitted,'2026-12-01');
  for(const counts of [false,true]){
   const state=await get(counts);assert.equal(state.playerCount,3);assert.equal(state.entryCount,1);
   assert.deepEqual(state.players,[{name:'Amanda'},{name:'Bob'},{name:'Owner'}]);assert.deepEqual(state.entrants,[{name:'Amanda'}]);
   assert(state.entrants.every(p=>Object.keys(p).join()==='name'),'No bracket picks or score predictions in the entrant list');
  }
  db.raw.prepare('UPDATE links_cfp_brackets SET submitted=1 WHERE pool_id=? AND season=? AND player=?').run(1,season,'Bob');
  let state=await get(true);assert.equal(state.entryCount,2);assert.deepEqual(state.entrants,[{name:'Amanda'},{name:'Bob'}]);
  db.raw.prepare('UPDATE links_cfp_brackets SET submitted=0 WHERE pool_id=? AND season=? AND player=?').run(1,season,'Alice');
  state=await get(true);assert.equal(state.playerCount,3);assert.equal(state.entryCount,1);assert.deepEqual(state.entrants,[{name:'Bob'}]);
 }finally{globalThis.fetch=oldFetch;db.raw.close()}
});
