import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './helpers/pool-format-fixture.mjs';
import {playoffFixture} from './helpers/cfp-bracket-fixture.mjs';
import {onRequest as eventRequest} from '../functions/new-build/api/hosted-cfp.js';
import {onRequest as cfpRequest} from '../functions/new-build/api/cfp.js';
import {ensureHostedCFP} from '../functions/lib/hosted-cfp.js';
import {cfpSeason} from '../public/new-build/cfp-core.mjs';
test('Closed public challenge cannot open or accept joins through old links',async()=>{
 for(const body of [null,{action:'join'},{action:'publish'}]){
  const db={prepare(){throw Error('Closed event must not access storage')},batch(){throw Error('Closed event must not mutate storage')}};
  const response=await eventRequest({env:{DB:db},request:new Request('https://test/new-build/api/hosted-cfp',{method:body?'POST':'GET',headers:{Origin:'https://test'},...(body?{body:JSON.stringify(body)}:{})})});
  assert.equal(response.status,410);const result=await response.json();assert.equal(result.closed,true);assert.match(result.error,/from your pool in your Locker Room/);assert(!/challenge|sponsor|prize/i.test(result.error));
 }
});
test('Retiring hosted event preserves entries and keeps independent pool CFP working',async()=>{
 const {db}=fixture(),old=fetch,season=cfpSeason(),f=playoffFixture(season);global.fetch=async()=>Response.json({events:f.events});
 try{
  db.raw.prepare("INSERT INTO pool_active_games VALUES(1,'cfp',0,1,'2026-01-01')").run();
  const call=()=>cfpRequest({env:{DB:db},request:new Request('https://test/new-build/api/cfp?pool=1&season='+season,{headers:{Authorization:'Bearer alice'}})});
  const privateState=await call();assert.equal(privateState.status,200);assert.equal((await privateState.json()).player,'Alice');
  await ensureHostedCFP(db);
  db.raw.prepare("INSERT INTO pools(id,code,name,admin_salt,admin_hash,created_at) VALUES(30,'HOSTED','LINKS College Playoff Challenge','salt','hash','2026-01-01')").run();
  db.raw.prepare('INSERT INTO links_hosted_cfp_events VALUES(?,30,?)').run(season,'2026-01-01');
  db.raw.prepare('INSERT INTO links_hosted_cfp_members VALUES(30,?,?,?)').run('account-hash','Archived Player','2026-01-01');
  db.raw.prepare('INSERT INTO links_cfp_brackets VALUES(30,?,?,?,?,?,1,1,?)').run(season,'Archived Player',JSON.stringify(f.picks),52,28,'2026-01-01');
  const archived=db.raw.prepare('SELECT * FROM links_cfp_brackets WHERE pool_id=30').all();
  for(const body of [null,{pool:30,season,action:'bracketSave',picks:f.picks,guess:52,winningGuess:28,submit:true}]){
   const response=await cfpRequest({env:{DB:db},request:new Request('https://test/new-build/api/cfp?pool=30&season='+season,{method:body?'POST':'GET',headers:{Origin:'https://test',Authorization:'Bearer alice'},...(body?{body:JSON.stringify(body)}:{})})});
   assert.equal(response.status,410);
  }
  assert.deepEqual(db.raw.prepare('SELECT * FROM links_cfp_brackets WHERE pool_id=30').all(),archived);
  assert.equal(db.raw.prepare('SELECT COUNT(*) n FROM links_hosted_cfp_members').get().n,1);
  assert.equal(db.raw.prepare('SELECT COUNT(*) n FROM pool_players WHERE pool_id=1').get().n,3);
  assert.equal((await call()).status,200);
 }finally{global.fetch=old;db.raw.close()}
});
