import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './helpers/pool-format-fixture.mjs';
import {playoffFixture} from './helpers/cfp-bracket-fixture.mjs';
import {onRequest} from '../functions/new-build/api/cfp.js';
import {cfpSeason,normalizePlayoff} from '../public/new-build/cfp-core.mjs';
import {SLOTS,cleanBracket,validateBracket,bracketStandings,bracketResults,participants} from '../public/new-build/cfp-bracket-core.mjs';
import {officialField} from '../functions/lib/cfp-auto-field.js';
import {readFileSync} from 'node:fs';
test('Full CFP bracket: official seeds, atomic entry, privacy, stale saves, full lock and tiebreaker',async()=>{
 let ready=false;const {db}=fixture(),old=globalThis.fetch,year=cfpSeason()+1,f=playoffFixture(year);db.raw.exec("INSERT INTO pool_active_games VALUES(1,'cfp',0,1,'2026-01-01')");globalThis.fetch=async()=>Response.json({events:ready?f.events:[]});
 const call=async(body=null,token='alice')=>{const r=await onRequest({env:{DB:db},request:new Request('https://test/new-build/api/cfp?pool=1&season='+year,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+token,Origin:'https://test'},...(body?{body:JSON.stringify({pool:1,season:year,...body})}:{})})});return {status:r.status,...await r.json()}};
 const setup={action:'bracketSetup',official:true,teams:f.teams},save={action:'bracketSave',picks:f.picks,guess:50,winningGuess:28,submit:true,version:0,revision:1};
 try{
  for(const player of ['Alice','Bob'])assert.equal((await call({action:'playerAccess',player,unlocked:true},'admin')).status,200);
  assert.equal((await call()).bracket.config,null);ready=true;
  let automatic=await call();assert.equal(automatic.bracket.config.teams.length,12,'A player visit opens the official bracket automatically');assert.equal(automatic.bracket.config.deadline,f.events[0].date);
  assert.equal((await call(setup)).status,409);assert.equal((await call(setup,'admin')).status,409,'Commissioners cannot change official seeds');
  assert.equal((await call({action:'pick',eventId:'r8',team:'8',bonus:0,revision:0})).status,409,'Old per-game page cannot silently save a different contest');
  assert.equal((await call({...save,picks:{r8:f.picks.r8},submit:false})).status,200);
  assert.equal((await call()).bracket.entry.submitted,0);assert.equal((await call()).bracket.standings.rows.find(r=>r.player==='Alice').submitted,false);
  assert.equal((await call(setup,'admin')).status,409,'Setup cannot invalidate a saved draft');assert.equal((await call(save)).status,409,'Old tab cannot overwrite draft');
  const invalid=structuredClone(f.picks);invalid.q1.team='12';assert.equal((await call({...save,picks:invalid,version:1})).status,400,'Later rounds must follow selected winners');
  assert.equal((await call({...save,guess:null,version:1})).status,400);assert.equal((await call({...save,revision:0,version:1})).status,409);
  assert.equal((await call({...save,version:1})).status,200);assert.equal((await call({...save,guess:54},'bob')).status,200);
  let state=await call();assert.equal(state.bracket.entry.version,2);assert.equal(state.bracket.shared.length,0);assert.equal(state.bracket.standings.rows.find(r=>r.player==='Bob').guess,null);
  assert.equal((await call({...save,guess:55,version:1},'bob')).status,200);
  f.events[0].competitions[0].status.type.state='in';state=await call();assert.equal(state.bracket.locked,true);assert.equal(state.bracket.shared.length,2);assert.equal((await call({...save,version:2})).status,409,'All rounds and tiebreaker lock at first live game');
  f.events[0].competitions[0].status.type.state='pre';assert.equal((await call()).bracket.locked,true,'Provider regression never reopens entries');
  f.finish();state=await call();const a=state.bracket.standings.rows.find(r=>r.player==='Alice'),b=state.bracket.standings.rows.find(r=>r.player==='Bob');assert.equal(a.points,280);assert.equal(a.rank,1);assert.equal(a.difference,2);assert.equal(b.rank,2);assert.equal(state.bracket.standings.actualTotal,52);
  globalThis.fetch=async()=>new Response('',{status:503});assert.equal((await call()).bracket.standings.rows.find(r=>r.player==='Alice').points,280);assert.equal((await call({...save,version:2})).status,503);
 }finally{globalThis.fetch=old;db.raw.close()}
});
test('Bracket paths, eliminated teams, shared ties, private guesses and no premature tiebreaking',()=>{
 const f=playoffFixture(cfpSeason()+1);validateBracket(f.picks,f.teams,52,true,28);assert.deepEqual(SLOTS.find(s=>s.id==='q1').from,[1,'r8']);assert.deepEqual(SLOTS.find(s=>s.id==='s1').from,['q1','q4']);
 const changed=structuredClone(f.picks);changed.r8.team='9';const cleaned=cleanBracket(changed,f.teams);assert.ok(cleaned.q1,'A bye winner remains valid after changing its opponent');changed.q1.team='8';assert.equal(cleanBracket(changed,f.teams).q1,undefined);
 assert.throws(()=>validateBracket(changed,f.teams,52),/previous game/);assert.throws(()=>validateBracket(f.picks,f.teams,''),/combined score/);
 f.finish();const games=f.events.map(normalizePlayoff),entries=[{player:'A',picks:f.picks,submitted:1,guess:50},{player:'B',picks:f.picks,submitted:1,guess:54}];let state=bracketStandings(['A','B'],entries,f.teams,games,true);assert.equal(state.rows[0].rank,1);assert.equal(state.rows[1].rank,1);
 const before=bracketStandings(['A','B'],entries,f.teams,[],false);assert.equal(before.rows[0].guess,null);assert.equal(before.rows[1].rank,1);assert.equal(before.resolved,false);
 const losing=structuredClone(f.picks);losing.final.team='2';assert.equal(bracketStandings(['A'],[{...entries[0],picks:losing}],f.teams,games,true).rows[0].points,200);
 const rematch=structuredClone(games);rematch[0].title='Regular Bowl';assert.equal(bracketResults(f.teams,rematch).r8,undefined,'No guessing results from a different round');
});
test('Automatic field rejects weekly projections, missing teams, duplicate seeds, and mismatched first-round games',()=>{
 const f=playoffFixture(2026),now=Date.parse('2026-12-07T20:00Z'),games=f.events.map(normalizePlayoff);
 assert.equal(officialField(games,2026,null,now).teams.length,12,'Explicit schedule seeds open automatically');
 const missing=structuredClone(games);missing[0].home.id='0';missing[0].tbd=true;assert.equal(officialField(missing,2026,null,now),null);
 const conflicted=structuredClone(games);conflicted[4].home.seed=8;assert.equal(officialField(conflicted,2026,null,now),null);
 const unseeded=structuredClone(games);for(const g of unseeded)for(const t of [g.home,g.away])t.seed=null;
 const poll={type:'cfp',season:{year:2026},date:'2026-12-06T20:00Z',ranks:f.teams.map(t=>({current:t.seed===12?20:t.seed,team:{id:t.id,displayName:t.name},recordSummary:t.record}))};
 assert.equal(officialField(unseeded,2026,{...poll,date:'2026-11-24T08:00Z'},now),null,'Weekly top 12 never become the official field');
 assert.equal(officialField(unseeded,2026,{...poll,season:{year:2025}},now),null,'A stale season cannot open this bracket');
 assert.equal(officialField(unseeded,2026,poll,Date.parse('2026-12-01')),null,'Future-dated rankings cannot open early');
 const field=officialField(unseeded,2026,poll,now);assert.equal(field.teams.length,12);assert.equal(field.teams[11].id,'12');assert.equal(field.teams[11].rank,20,'A qualifying team outside the ranked top 12 retains its official seed');
 const mismatch=structuredClone(unseeded);[mismatch[0].home,mismatch[0].away]=[mismatch[0].away,mismatch[0].home];assert.equal(officialField(mismatch,2026,poll,now),null,'Published host/visitor pairings must corroborate seeds');
 const duplicate=structuredClone(poll);duplicate.ranks[1].current=1;assert.equal(officialField(unseeded,2026,duplicate,now),null);
});

test('Final ESPN CFP Seedings open the complete bracket while matchup placeholders catch up',()=>{
 const {poll,games}=JSON.parse(readFileSync(new URL('./fixtures/cfp-2026-seedings.json',import.meta.url),'utf8'));
 const now=Date.parse('2026-12-06T17:45Z'),field=officialField(games,2026,poll,now);
 assert.equal(field.teams.length,12);assert.equal(field.deadline,'2026-12-19T01:00Z');
 assert.deepEqual(field.teams.map(t=>t.id),['61','254','87','154','251','2633','2390','252','84','2641','2294','68']);
 assert.equal(field.teams[0].name,'Georgia');assert.equal(field.teams[11].name,'Boise State');assert.equal(field.teams[11].record,'11-2');assert.equal(field.teams[11].rank,null,'A seed is not an invented top-25 rank');
 const early=Date.parse('2026-12-06T16:59Z');assert.equal(officialField(games,2026,poll,early),null);
 for(const invalid of [{...poll,type:'ap'},{...poll,date:'2026-12-01T08:00Z'},{...poll,season:{year:2025}},{...poll,ranks:poll.ranks.slice(0,11)},{...poll,name:'Projected CFP Seedings'}])assert.equal(officialField(games,2026,invalid,now),null);
 const duplicate=structuredClone(poll);duplicate.ranks[11].team.id=duplicate.ranks[0].team.id;assert.equal(officialField(games,2026,duplicate,now),null);
 const bad=structuredClone(games);bad[0].tbd=false;bad[0].home={id:'61',name:'Georgia'};bad[0].away={id:'254',name:'Utah'};assert.equal(officialField(bad,2026,poll,now),null,'A contradictory posted matchup must prevent an import');
 const unknown=structuredClone(games);unknown[0].start='TBD';assert.equal(officialField(unknown,2026,poll,now),null,'Never invent the lock deadline');
});

test('Seedings-format import preserves commissioner access, revisions, saved picks and private entries',async()=>{
 const {poll,games}=JSON.parse(readFileSync(new URL('./fixtures/cfp-2026-seedings.json',import.meta.url),'utf8'));
 const {db}=fixture(),old=globalThis.fetch,oldNow=Date.now;db.raw.exec("INSERT INTO pool_active_games VALUES(1,'cfp',0,1,'2026-01-01')");Date.now=()=>Date.parse('2026-12-06T17:45Z');
 const events=games.map(g=>({id:g.id,date:g.start,season:{type:3},competitions:[{notes:[{headline:g.title}],status:{type:{state:'pre'}},competitors:[{homeAway:'home',team:{id:'-1',displayName:'TBD'}},{homeAway:'away',team:{id:'-2',displayName:'TBD'}}]}]}));
 globalThis.fetch=async url=>Response.json(String(url).includes('/rankings')?{rankings:[poll]}:{events});
 const call=async(body=null,token='alice')=>{const r=await onRequest({env:{DB:db},request:new Request('https://test/new-build/api/cfp?pool=1&season=2026',{method:body?'POST':'GET',headers:{Authorization:'Bearer '+token},...(body?{body:JSON.stringify({pool:1,season:2026,...body})}:{})})});return {status:r.status,...await r.json()}};
 try{
  const state=await call();assert.equal(state.status,200);assert.equal(state.bracket.config.teams.length,12);assert.equal(state.bracket.locked,false);assert.equal(state.access.unlocked,false);
  const picks={};for(const slot of SLOTS)picks[slot.id]={team:participants(slot,picks,state.bracket.config.teams)[0]};
  const save={action:'bracketSave',picks,guess:52,winningGuess:28,submit:true,version:0,revision:1};assert.equal((await call(save)).status,403);
  assert.equal((await call({action:'playerAccess',player:'Alice',unlocked:true},'admin')).status,200);assert.equal((await call(save)).status,200);
  const reloaded=await call();assert.deepEqual(reloaded.bracket.entry.picks,picks);assert.equal(reloaded.bracket.entry.version,1);assert.equal(reloaded.bracket.config.revision,1);assert.deepEqual(reloaded.bracket.shared,[]);
  assert.equal((await call({action:'bracketSetup',official:true,teams:[]} ,'admin')).status,409);
 }finally{globalThis.fetch=old;Date.now=oldNow;db.raw.close()}
});
test('A regular player opens an unseeded schedule from the final CFP poll with no admin action',async()=>{
 const {db}=fixture(),old=globalThis.fetch,oldNow=Date.now,f=playoffFixture(2026);for(const e of f.events)for(const t of e.competitions[0].competitors)delete t.seed;
 const poll={type:'cfp',season:{year:2026},date:'2026-12-06T20:00Z',ranks:f.teams.map(t=>({current:t.seed,team:{id:t.id,displayName:t.name},recordSummary:t.record}))};
 db.raw.exec("INSERT INTO pool_active_games VALUES(1,'cfp',0,1,'2026-01-01')");Date.now=()=>Date.parse('2026-12-07T20:00Z');let pollCalls=0;
 globalThis.fetch=async url=>{if(String(url).includes('/rankings')){pollCalls++;return Response.json({rankings:[poll]})}assert.equal(new URL(url).searchParams.get('week'),'999');return Response.json({events:f.events})};
 const get=async()=>{const r=await onRequest({env:{DB:db},request:new Request('https://test/new-build/api/cfp?pool=1&season=2026',{headers:{Authorization:'Bearer alice'}})});assert.equal(r.status,200);return r.json()};
 try{const state=await get();assert.equal(state.bracket.config.teams.length,12);assert.equal(state.bracket.locked,false);await get();assert.equal(pollCalls,1,'Published field persists without repeated ranking fetches');}finally{Date.now=oldNow;globalThis.fetch=old;db.raw.close()}
});

test('Commissioner unlock is isolated by pool and season and enforced on every bracket write',async()=>{
 const {db}=fixture(),old=globalThis.fetch,year=cfpSeason()+1,f=playoffFixture(year);
 db.raw.exec("INSERT INTO pool_active_games VALUES(1,'cfp',0,1,'2026-01-01')");
 globalThis.fetch=async()=>Response.json({events:f.events});
 const call=async(body=null,token='alice',season=year)=>{const r=await onRequest({env:{DB:db},request:new Request('https://test/new-build/api/cfp?pool=1&season='+season,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+token,Origin:'https://test'},...(body?{body:JSON.stringify({pool:1,season,...body})}:{})})});return {status:r.status,...await r.json()}};
 const access={action:'playerAccess',player:'Alice',unlocked:true},save={action:'bracketSave',picks:f.picks,guess:50,winningGuess:28,submit:true,version:0,revision:1};
 try{
  let state=await call();assert.equal(state.access.unlocked,false);assert.equal(state.access.players,undefined);
  assert.equal((await call(save)).status,403);assert.equal((await call({...save,submit:false})).status,403);
  assert.equal((await call({action:'pick',eventId:'r8',team:'8'})).status,403);
  assert.equal((await call(access)).status,403);assert.equal((await call(access,'outsider')).status,401);
  assert.equal((await call({...access,unlocked:'true'},'admin')).status,400);
  assert.equal((await call({...access,player:'Unknown'},'admin')).status,404);
  // Access controls stay usable even when the sports provider is unavailable.
  globalThis.fetch=async()=>{throw Error('offline')};assert.equal((await call({...access,player:'aLiCe'},'admin')).status,200);
  globalThis.fetch=async()=>Response.json({events:f.events});
  assert.equal((await call()).access.unlocked,true);assert.equal((await call(null,'bob')).access.unlocked,false);
  assert.equal((await call(null,'alice',year-1)).access.unlocked,false);
  state=await call(null,'admin');assert.equal(state.access.players.find(p=>p.name==='Alice').unlocked,true);
  assert.equal((await call(save)).status,200);
  assert.equal((await call({...access,unlocked:false},'admin')).status,200);
  assert.equal((await call({...save,version:1})).status,403);assert.equal((await call()).bracket.entry.submitted,1,'Locking preserves existing entries');
  // Revoke between the initial access read and the write: SQL must also guard it.
  await call(access,'admin');const originalPrepare=db.prepare.bind(db);let race=true;
  db.prepare=q=>{if(race&&q.startsWith('INSERT INTO links_cfp_brackets')){race=false;db.raw.prepare('UPDATE links_cfp_access SET unlocked=0 WHERE pool_id=1 AND season=? AND player=?').run(year,'Alice');}return originalPrepare(q)};
  assert.equal((await call({...save,version:1})).status,409);db.prepare=originalPrepare;
  assert.equal((await call()).bracket.entry.version,1);
  f.events[0].competitions[0].status.type.state='in';await call();await call(access,'admin');
  assert.equal((await call({...save,version:1})).status,409,'Unlocking never bypasses first-kickoff lock');
 }finally{globalThis.fetch=old;db.raw.close()}
});

test('Round scoring grows 40, 120, 200, 280 and ignores client-supplied point values',()=>{
 const f=playoffFixture(2026);f.finish();const games=f.events.map(normalizePlayoff);
 const hostile=structuredClone(f.picks);for(const p of Object.values(hostile))p.confidence=999999;
 const entry={player:'Alice',picks:hostile,guess:52,submitted:true};
 const rounds=['first round','quarterfinal','semifinal','national championship'];
 for(const [index,total] of [40,120,200,280].entries()){
  const finals=games.filter(g=>rounds.slice(0,index+1).some(r=>g.title.toLowerCase().includes(r)));
  assert.equal(bracketStandings(['Alice'],[entry],f.teams,finals,true).rows[0].points,total);
 }
 const normalized=validateBracket(hostile,f.teams,52,true,28);assert(Object.values(normalized).every(p=>Object.keys(p).join()==='team'));
});


test('All three tiebreakers resolve in sequence, remain private before lock, and preserve exact shared ties',()=>{
 const f=playoffFixture(2026);f.finish();const games=f.events.map(normalizePlayoff);
 const a={player:'A',picks:f.picks,submitted:1,guess:50,winningGuess:28},b={...a,player:'B',guess:54,winningGuess:35};
 let result=bracketStandings(['A','B'],[b,a],f.teams,games,true);
 assert.equal(result.actualWinningScore,28);assert.deepEqual(result.rows.map(r=>[r.player,r.rank]),[['A',1],['B',2]]);
 result=bracketStandings(['A','B'],[{...a,guess:52,winningGuess:35},{...b,guess:50,winningGuess:28}],f.teams,games,true);
 assert.equal(result.rows[0].player,'A','Combined total takes priority over winning-team score');
 result=bracketStandings(['A','B'],[a,{...b,winningGuess:28}],f.teams,games,true);assert.equal(result.rows[1].rank,1,'Equally close predictions share rank if correct picks also match');
 const pending=bracketStandings(['A','B'],[a,b],f.teams,games.slice(0,10),false);assert.equal(pending.rows[0].winningGuess,null);assert.equal(pending.rows[0].winningDifference,null);assert.equal(pending.rows[1].rank,1,'No final tiebreaking before all games finish');
 const byPoints=new Map();let pair;
 for(let mask=0;mask<2048&&!pair;mask++){
  const picks={};SLOTS.forEach((slot,i)=>picks[slot.id]={team:participants(slot,picks,f.teams)[(mask>>i)&1]});
  const row=bracketStandings(['X'],[{...a,player:'X',picks}],f.teams,games,true).rows[0],old=byPoints.get(row.points);
  if(old&&old.wins!==row.wins)pair=[old,{...row,picks}];else byPoints.set(row.points,{...row,picks});
 }
 assert(pair,'There are valid equal-point brackets with different correct-pick counts');
 const entries=pair.map((r,i)=>({...a,player:String(i),picks:r.picks}));result=bracketStandings(['0','1'],entries,f.teams,games,true);
 assert(result.rows[0].wins>result.rows[1].wins,'Correct-pick count breaks ties only after both prediction distances match');assert.equal(result.rows[1].rank,2);
 assert.throws(()=>validateBracket(f.picks,f.teams,52,true,null),/winning-team score/);
 assert.throws(()=>validateBracket(f.picks,f.teams,52,true,53),/exceed/);
 for(const invalid of [-1,201,3.5,'28',NaN])assert.throws(()=>validateBracket(f.picks,f.teams,52,true,invalid),/winning-team score/);
});

test('Existing bracket rows gain the second prediction column without losing picks, versions or submission state',async()=>{
 const {db}=fixture(),old=globalThis.fetch,year=cfpSeason()+1,f=playoffFixture(year);
 db.raw.exec("INSERT INTO pool_active_games VALUES(1,'cfp',0,1,'2026-01-01');CREATE TABLE links_cfp_brackets(pool_id INTEGER,season INTEGER,player TEXT,picks TEXT NOT NULL,guess INTEGER,submitted INTEGER NOT NULL DEFAULT 0,version INTEGER NOT NULL DEFAULT 1,saved_at TEXT NOT NULL,PRIMARY KEY(pool_id,season,player))");
 db.raw.prepare('INSERT INTO links_cfp_brackets VALUES(?,?,?,?,?,?,?,?)').run(1,year,'Alice',JSON.stringify(f.picks),52,1,7,'2026-11-27');
 globalThis.fetch=async()=>Response.json({events:f.events});
 try{const r=await onRequest({env:{DB:db},request:new Request('https://test/new-build/api/cfp?pool=1&season='+year,{headers:{Authorization:'Bearer alice'}})});assert.equal(r.status,200);const j=await r.json();assert.deepEqual(j.bracket.entry.picks,f.picks);assert.equal(j.bracket.entry.version,7);assert.equal(j.bracket.entry.submitted,1);assert.equal(j.bracket.entry.winning_guess,null);}finally{globalThis.fetch=old;db.raw.close()}
});
