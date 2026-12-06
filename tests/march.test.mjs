import {readFileSync} from 'node:fs';
import {officialPairing} from '../functions/lib/march-official-pairing.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {demoTournament,makeGames,entrants,selectTeam,cleanPicks,scoreBracket,rankEntries,validTie,PAIRINGS} from '../public/new-build/march-core.mjs';
import {parseEvent,mapResults,createTournament} from '../functions/lib/march.js';
import {onRequest} from '../functions/new-build/api/march.js';
const officialFixture=JSON.parse(readFileSync(new URL('./fixtures/march-ncaa-2026-paths.json',import.meta.url),'utf8'));
const demo=demoTournament();
function filled(games,choose=ids=>ids[0]) {const picks={};for(const g of games)picks[g.id]=choose(entrants(g,picks));return picks;}
const full=filled(demo.games);
test('63 games, six rounds, every team follows a unique seeded path',()=>{
  assert.deepEqual([1,2,3,4,5,6].map(r=>demo.games.filter(g=>g.round===r).length),[32,16,8,4,2,1]);
  assert.equal(new Set(demo.games.flatMap(g=>g.teams||[]).map(t=>t.id)).size,64);assert.ok(demo.field.every(g=>g.teams.every(t=>t.name==='Seed '+t.seed&&!t.logo)),'Practice does not reuse past school lineups');
  assert.equal(Object.keys(cleanPicks(demo.games,full)).length,63);
  assert.throws(()=>makeGames(demo.field,['East','East','South','West']));
});
test('early upset clears only downstream picks that depended on the old winner',()=>{
  const next=selectTeam(demo.games,full,'East-1-0',demo.games.find(g=>g.id==='East-1-0').teams[1].id);
  assert.ok(next['East-1-0']);assert.equal(next['East-2-0'],undefined);
  assert.equal(next['East-3-0'],undefined);assert.equal(next['East-4-0'],undefined);
  assert.equal(next['national-5-0'],undefined);assert.equal(next['national-6-0'],undefined);
  assert.equal(next['East-2-1'],full['East-2-1']);assert.equal(next['West-4-0'],full['West-4-0']);
  assert.deepEqual(cleanPicks(demo.games,{'national-6-0':'forged'}),{});
});
test('perfect bracket is 1920 and eliminated champions lose remaining potential',()=>{
  const results={};
  for(const g of demo.games)results[g.id]={completed:true,winner:full[g.id],teams:entrants(g,full).map(id=>({id,score:id===full[g.id]?80:70}))};
  const score=scoreBracket(demo.games,full,results);
  assert.equal(score.points,1920);assert.equal(score.max,1920);assert.equal(score.correct,63);
  const g=demo.games.find(g=>g.id==='East-1-0'),result={completed:true,winner:g.teams[1].id,teams:g.teams};
  const eliminated=scoreBracket(demo.games,full,{[g.id]:result});
  assert.equal(eliminated.max,1920-630);assert.equal(eliminated.states['national-6-0'],'eliminated');
});
test('tiebreakers apply after the final; equal point totals share a rank beforehand',()=>{
  const entries=[{player:'A',picks:full,tie:140,submitted:true},{player:'B',picks:full,tie:150,submitted:true},{player:'C',picks:full,tie:152,submitted:true},{player:'Draft',picks:full,tie:151,submitted:false}];
  assert.deepEqual(rankEntries(entries,demo.games,{}).map(x=>x.rank),[1,1,1]);
  const final={'national-6-0':{completed:true,winner:full['national-6-0'],teams:entrants(demo.games.at(-1),full).map((id,i)=>({id,score:i?71:80}))}};
  assert.deepEqual(rankEntries(entries,demo.games,final).map(x=>x.rank),[1,1,1]);
  for(const g of demo.games)if(!final[g.id])final[g.id]={completed:true,winner:full[g.id],teams:entrants(g,full).map(id=>({id,score:80}))};
  const rows=rankEntries(entries,demo.games,final);assert.deepEqual(rows.map(x=>x.player),['B','C','A']);assert.deepEqual(rows.map(x=>x.rank),[1,1,3]);
  for(const value of ['',null,NaN,-1,401,1.5,'100'])assert.equal(validTie(value),false);
});
function event(g,round=1) {
  return {id:g.eventId,date:g.date,status:{type:{state:'pre',completed:false,shortDetail:'Scheduled'}},competitions:[{notes:[{headline:"NCAA Men's Basketball Championship - "+g.region+" Region - "+(round===1?'1st Round':'2nd Round')}],competitors:g.teams.map(t=>({team:{id:t.id,shortDisplayName:t.name,logo:''},curatedRank:{current:t.seed},score:'0'}))}]};
}
test('ESPN parser excludes First Four and non-tournament games',()=>{
  const g={...demo.field[0],eventId:'1',date:'2027-03-18T16:00:00Z'},e=event(g),parsed=parseEvent(e);
  assert.equal(parsed.region,'East');assert.equal(parsed.round,1);assert.equal(parsed.teams[0].seed,1);
  e.competitions[0].notes[0].headline="NCAA Men's Basketball Championship - First Four";assert.equal(parseEvent(e),null);
  e.competitions[0].notes[0].headline='NIT - 1st Round';assert.equal(parseEvent(e),null);
});
test('real results attach to bracket paths rather than feed array order',()=>{
  const games=demo.games,second=games.find(g=>g.id==='East-2-0');
  const event={round:2,eventId:'live',teams:entrants(second,full).map(id=>({id})),completed:true,winner:full[second.id]};
  assert.equal(mapResults(demo,[event])[second.id].winner,full[second.id]);
  assert.equal(Object.keys(mapResults(demo,[event])).length,1);
});
class D1 {
  constructor(){this.raw=new DatabaseSync(':memory:');}
  prepare(sql){const raw=this.raw;return {all:async()=>({results:raw.prepare(sql).all()}),bind(...args){return {first:async()=>raw.prepare(sql).get(...args)||null,all:async()=>({results:raw.prepare(sql).all(...args)}),run:async()=>({meta:raw.prepare(sql).run(...args)})};},run:async()=>({meta:raw.prepare(sql).run()})};}
  async batch(stmts){this.raw.exec('BEGIN');try{const out=[];for(const s of stmts)out.push(await s.run());this.raw.exec('COMMIT');return out;}catch(e){this.raw.exec('ROLLBACK');throw e;}}
}
test('authenticated API: complete entry lifecycle, privacy, revisions, field freeze and global deadline',async()=>{
  const db=new D1(),season=new Date().getFullYear()+1;
  db.raw.exec("CREATE TABLE pools(id INTEGER PRIMARY KEY,code TEXT,name TEXT);CREATE TABLE pool_sessions(token TEXT,pool_id INTEGER,player_name TEXT,role TEXT,expires_at TEXT);CREATE TABLE pool_players(pool_id INTEGER,name TEXT);CREATE TABLE pool_settings(pool_id INTEGER,key TEXT,value TEXT);CREATE TABLE pool_active_games(pool_id INTEGER,game_type TEXT,active INTEGER,is_primary INTEGER);INSERT INTO pools VALUES(1,'LINKS','Links Test'),(2,'OTHER','Other');INSERT INTO pool_players VALUES(1,'Jake');INSERT INTO pool_sessions VALUES('player',1,'Jake','player','2099-01-01'),('admin',1,'Jake','admin','2099-01-01'),('other',2,'Other','player','2099-01-01');INSERT INTO pool_active_games VALUES(1,'march',1,1);");
  const field=demo.field.map((g,i)=>({...g,eventId:String(100+i),date:season+'-03-18T16:00:00Z',teams:g.teams.map((t,j)=>({...t,id:String(i*2+j+1)}))}));
  const events=field.map(g=>event(g)),originalFetch=globalThis.fetch;
  globalThis.fetch=async url=>{if(String(url).includes('sdataprod.ncaa.com')){const source=structuredClone(officialFixture);source.data.championships[0].year=season;return Response.json(source)}return Response.json({leagues:[{calendar:[season+'-03-18T00:00Z']}],events})};
  const call=async(token,body=null,query='')=>{const response=await onRequest({env:{DB:db},request:new Request('https://links.test/new-build/api/march?pool=LINKS&season='+season+query,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},...(body?{body:JSON.stringify({pool:'LINKS',season,...body})}:{})})});return {status:response.status,data:await response.json()};};
  try {
    assert.equal((await call('bad')).status,401);assert.equal((await call('other')).status,401);
    assert.equal((await call('player',{action:'publish',pairing:PAIRINGS[0],revision:0})).status,409);
    assert.equal((await call('admin',{action:'publish',pairing:PAIRINGS[0],revision:0})).status,409);
    const start=await call('player'),games=start.data.tournament.games,picks=filled(games);
    assert.equal(games.length,63,'Player visit automatically opens the full bracket');assert.deepEqual(start.data.tournament.pairing,['East','South','West','Midwest']);
    assert.equal(start.data.revision,1);assert.deepEqual(start.data.rows,[]);
    const invalid=await call('player',{action:'save',picks:{'national-6-0':'1'},tie:140,submitted:false,version:0,revision:1});assert.equal(invalid.status,400);
    assert.equal((await call('player',{action:'save',picks:{},tie:140,submitted:true,version:0,revision:1})).status,400);
    const draft=await call('player',{action:'save',picks:{[games[0].id]:picks[games[0].id]},tie:null,submitted:false,version:0,revision:1});assert.equal(draft.status,200);
    assert.equal((await call('admin',{action:'publish',pairing:PAIRINGS[1],revision:1})).status,409);
    const saved=await call('player',{action:'save',player:'Someone else',picks,tie:145,winningTie:75,submitted:true,version:1,revision:1});assert.equal(saved.status,200,JSON.stringify(saved.data));
    const stale=await call('player',{action:'save',picks,tie:146,winningTie:75,submitted:true,version:1,revision:1});assert.equal(stale.status,409);
    const before=await call('player');assert.equal(before.data.entry.player,'Jake');assert.equal(before.data.submittedCount,1);assert.deepEqual(before.data.rows,[]);
    assert.equal(before.data.entry.version,2);assert.equal(Object.keys(before.data.entry.picks).length,63);
    db.raw.exec("UPDATE links_march_tournaments SET lock_at='2020-01-01T00:00:00.000Z'");
    const late=await call('player',{action:'save',picks,tie:180,submitted:true,version:2,revision:1,start:'2099-01-01'});assert.equal(late.status,403);
    const after=await call('player');assert.equal(after.data.closed,true);assert.equal(after.data.rows.length,1);assert.equal(after.data.entry.tie,145);
    assert.equal((await call('admin',{action:'publish',pairing:PAIRINGS[0],revision:1})).status,409);
  }finally{globalThis.fetch=originalFetch;db.raw.close();}
});

test('final scores resolve a missing winner flag, but live and tied scores do not',()=>{
 const raw={id:'final',date:'2027-04-05T20:00:00Z',status:{type:{completed:true}},competitions:[{notes:[{headline:"NCAA Men's Basketball Championship - National Championship"}],competitors:[{team:{id:'1'},score:'80'},{team:{id:'2'},score:'70'}]}]};
 assert.equal(parseEvent(raw).winner,'1');raw.status.type.completed=false;assert.equal(parseEvent(raw).winner,'');raw.status.type.completed=true;raw.competitions[0].competitors[1].score='80';assert.equal(parseEvent(raw).winner,'');raw.competitions[0].competitors[1].score=null;assert.equal(parseEvent(raw).winner,'');
});

test('Official NCAA regional paths are read from bracket links, never commissioner guesses',()=>{
 assert.deepEqual(officialPairing(officialFixture,2026),['East','South','West','Midwest']);
 assert.equal(officialPairing(officialFixture,2027),null);
 const wrong=structuredClone(officialFixture);wrong.data.championships[0].sportUrl='basketball-women';assert.equal(officialPairing(wrong,2026),null);
 const partial=structuredClone(officialFixture);partial.data.championships[0].games.pop();assert.equal(officialPairing(partial,2026),null);
 const missing=structuredClone(officialFixture);missing.data.championships[0].regions=missing.data.championships[0].regions.filter(r=>r.title.trim()!=='EAST');assert.equal(officialPairing(missing,2026),null);
 const shuffled=structuredClone(officialFixture);shuffled.data.championships[0].games.reverse();shuffled.data.championships[0].regions.reverse();assert.deepEqual(officialPairing(shuffled,2026),['East','South','West','Midwest']);
});

test('a feed outage keeps the latest confirmed scores and standings',async()=>{
 const db=new D1(),season=2025;
 db.raw.exec("CREATE TABLE pools(id INTEGER PRIMARY KEY,code TEXT,name TEXT);CREATE TABLE pool_sessions(token TEXT,pool_id INTEGER,player_name TEXT,role TEXT,expires_at TEXT);CREATE TABLE pool_players(pool_id INTEGER,name TEXT);CREATE TABLE pool_active_games(pool_id INTEGER,game_type TEXT,active INTEGER,is_primary INTEGER);INSERT INTO pools VALUES(1,'CACHE','Score fallback');INSERT INTO pool_sessions VALUES('reader',1,'Jake','player','2099-01-01');INSERT INTO pool_players VALUES(1,'Jake');INSERT INTO pool_active_games VALUES(1,'march',1,1);");
 await (await import('../functions/lib/march.js')).ensureSchema(db);
 const field=demo.field.map((g,i)=>({...g,eventId:String(200+i),date:'2025-03-20T16:00:00Z',teams:g.teams.map((t,j)=>({...t,id:String(i*2+j+1)}))}));
 const tournament=createTournament({ready:true,field,events:[],checkedAt:'2025-03-19T00:00:00Z'},season,PAIRINGS[0]);
 db.raw.prepare('INSERT INTO links_march_tournaments VALUES(?,?,?,?,1)').run(1,season,JSON.stringify(tournament),tournament.lockAt);
 const selections=filled(tournament.games);
 db.raw.prepare('INSERT INTO links_march_entries(pool_id,season,player_name,picks_json,tie,winning_tie,submitted,version,updated_at) VALUES(?,?,?,?,?,?,1,1,?)').run(1,season,'Jake',JSON.stringify(selections),145,75,new Date().toISOString());
 const events=field.map(g=>event(g));events[0].status.type={completed:true,shortDetail:'Final'};events[0].competitions[0].competitors[0].score='80';events[0].competitions[0].competitors[1].score='70';
 const originalFetch=globalThis.fetch,originalNow=Date.now;
 globalThis.fetch=async()=>Response.json({events,leagues:[{calendar:[]}]});
 const call=async()=>{const r=await onRequest({env:{DB:db},request:new Request('https://links.test/new-build/api/march?pool=CACHE&season='+season,{headers:{Authorization:'Bearer reader'}})});assert.equal(r.status,200);return r.json()};
 try{
  const live=await call();assert.equal(live.rows[0].points,10);assert.equal(live.tournament.results['East-1-0'].completed,true);
  const revision=db.raw.prepare('SELECT revision FROM links_march_tournaments').get().revision;
  Date.now=()=>originalNow()+180000;globalThis.fetch=async()=>{throw Error('Feed offline')};
  const stale=await call();assert.match(stale.warning,/last confirmed/);assert.equal(stale.rows[0].points,10,'Points must not disappear during a feed outage');assert.deepEqual(stale.tournament.results,live.tournament.results);
  assert.equal(db.raw.prepare('SELECT revision FROM links_march_tournaments').get().revision,revision,'Score refresh must not change the entry revision');
 }finally{globalThis.fetch=originalFetch;Date.now=originalNow;db.raw.close()}
});

 test('second and third tiebreakers resolve equal points, preserving exact shared ranks and old entries',()=>{
 const results=Object.fromEntries(demo.games.map(g=>[g.id,{completed:true,winner:full[g.id],teams:entrants(g,full).map((id,i)=>({id,score:i?71:80}))}]));
 const entries=[{player:'A',picks:full,tie:151,winningTie:77,submitted:true},{player:'B',picks:full,tie:151,winningTie:80,submitted:true},{player:'C',picks:full,tie:151,winningTie:80,submitted:true},{player:'Legacy',picks:full,tie:151,submitted:true}];
 assert.deepEqual(rankEntries(entries,demo.games,results).map(r=>[r.player,r.rank]),[['B',1],['C',1],['A',3],['Legacy',4]]);
 const fewer={...full},more={...full};delete more[demo.games.find(g=>g.round===2).id];for(const g of demo.games.filter(g=>g.round===1).slice(0,2))delete fewer[g.id];
 const rows=rankEntries([{...entries[0],player:'Fewer',picks:fewer},{...entries[0],player:'More',picks:more}],demo.games,results);
 assert.equal(rows[0].points,rows[1].points);assert.equal(rows[0].player,'More');assert.equal(rows[0].correct,rows[1].correct+1);assert.equal(rows[1].rank,2);
 });
