import {onRequest as marchRequest} from '../functions/new-build/api/march.js';
import {ensureSchema} from '../functions/lib/march.js';
import {demoTournament,entrants} from '../public/new-build/march-core.mjs';
import {identityRequest} from '../functions/lib/player-identity.js';
import {ownerPoolDelete} from '../functions/lib/owner-pool-delete.js';
import {ownerHash} from '../functions/lib/owner-auth.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './helpers/pool-format-fixture.mjs';
import {onRequest} from '../functions/new-build/api/hosted-march.js';
import {ensureHostedMarch,hostedMarchActor} from '../functions/lib/hosted-march.js';
import {ensureIdentity} from '../functions/lib/player-identity.js';
import {ensureOwner} from '../functions/lib/owner-auth.js';
import {digest} from '../functions/lib/commissioner-account.js';
import {challengeSeason,defaultChallengeConfig,validateChallengeConfig,validChallengeSeason} from '../public/new-build/march-challenge-core.mjs';
async function setup(){
 const {db}=fixture(),batch=db.batch.bind(db);let queue=Promise.resolve();db.batch=statements=>{const pending=queue.then(()=>batch(statements));queue=pending.catch(()=>{});return pending};
 await ensureIdentity(db);await ensureOwner(db);await ensureHostedMarch(db);
 for(const who of ['a','b']){db.raw.prepare('INSERT INTO links_id_accounts VALUES(?,?,?,?,?,?,?)').run(who,'user'+who,who+'@example.test','Same Name','salt','hash','2026-01-01');db.raw.prepare('INSERT INTO links_id_sessions VALUES(?,?,?)').run(await digest('cookie-'+who),who,Date.now()+86400000)}
 db.raw.prepare('INSERT INTO links_admin_sessions VALUES(?,?)').run('site-owner','2099-01-01');
 const season=challengeSeason();
 async function call(body=null,{cookie='',token='',origin='https://test',year=season,method}={}){const request=new Request('https://test/new-build/api/hosted-march?season='+year,{method:method||(body?'POST':'GET'),headers:{Origin:origin,'Content-Type':'application/json',...(cookie?{Cookie:'__Host-links_identity=cookie-'+cookie}:{}),...(token?{Authorization:'Bearer '+token}:{})},...(body?{body:typeof body==='string'?body:JSON.stringify({season,...body})}:{})});const response=await onRequest({request,env:{DB:db}});return {status:response.status,data:await response.json()}}
 const owner=body=>call(body,{token:'site-owner'});
 const actor=(pool,cookie='',token='',year=season,method='GET',origin='https://test')=>hostedMarchActor(new Request('https://test/new-build/api/march',{method,headers:{Origin:origin,...(cookie?{Cookie:'__Host-links_identity=cookie-'+cookie}:{}),...(token?{Authorization:'Bearer '+token}:{})}}),db,pool,year);
 return {db,call,owner,actor,season};
}
test('Challenge branding validates host, sponsor URLs and exactly three prizes',()=>{
 const base=defaultChallengeConfig();assert.equal(base.hostedBy.name,'To be announced');assert.equal(base.presenting.name,'To be announced');assert.equal(base.prizes.length,3);
 assert.notEqual(defaultChallengeConfig().prizes,base.prizes);
 const valid=validateChallengeConfig({...base,hostedBy:{name:'The Restaurant',logo:'https://example.test/logo.png',website:'https://example.test'},supporting:[{name:'Sponsor'}]});assert.equal(valid.hostedBy.name,'The Restaurant');assert.equal(valid.supporting[0].logo,'');
 for(const bad of [null,[],{presenting:{name:'x'.repeat(101)}},{hostedBy:{logo:'javascript:alert(1)'}},{hostedBy:{website:'https://user:pass@example.test'}},{supporting:Array(13).fill({name:'x'})},{prizes:[]},{prizes:[{place:1},{place:1},{place:3}]},{prizes:[{place:1,title:'x'.repeat(161)},{place:2},{place:3}]},{presenting:{logo:'https://example.test/\nlogo'}}])assert.throws(()=>validateChallengeConfig(bad));
 assert.equal(validChallengeSeason(2027,new Date('2026-12-08')),true);assert.equal(validChallengeSeason(2028,new Date('2026-12-08')),false);assert.equal(validChallengeSeason(2024),false);assert.equal(validChallengeSeason(2027.5),false);
});
test('Public read stays upcoming; owner saves draft before provisioning, CAS protects branding',async()=>{
 const {db,call,owner}=await setup();try{
 const before=db.raw.prepare('SELECT * FROM pools ORDER BY id').all();let r=await call();assert.equal(r.status,200);assert.equal(r.data.event,null);assert.equal(r.data.status,'draft');assert.equal(r.data.participants,0);assert.deepEqual(db.raw.prepare('SELECT * FROM pools ORDER BY id').all(),before);
 assert.equal((await call({action:'publish',version:0})).status,403);assert.equal((await call({action:'publish',version:0},{token:'admin'})).status,403);
 r=await owner({action:'save',version:0,config:defaultChallengeConfig(),status:'draft'});assert.equal(r.status,200);assert.equal(r.data.event.id,null);assert.equal(r.data.version,1);assert.deepEqual(db.raw.prepare('SELECT * FROM pools ORDER BY id').all(),before);
 assert.equal((await owner({action:'publish',version:0})).status,409);assert.equal((await owner({action:'save',version:1,status:'open'})).status,409);
 r=await owner({action:'publish',version:1});assert.equal(r.status,200);assert.equal(r.data.status,'open');assert.equal(r.data.version,2);assert(db.raw.prepare('SELECT * FROM pool_active_games WHERE pool_id=? AND game_type=?').get(r.data.event.id,'march'));
 assert.deepEqual(db.raw.prepare('SELECT * FROM pools WHERE id IN (1,2) ORDER BY id').all(),before);
 assert.equal(db.raw.prepare("SELECT COUNT(*) n FROM pool_settings WHERE pool_id=? AND key='commissioner_email'").get(r.data.event.id).n,0);
 }finally{db.raw.close()}
});
test('Join requires account; repeat and concurrent joins create one canonical membership per account',async()=>{
 const {db,call,owner,actor,season}=await setup();try{
 assert.equal((await call({action:'join'})).status,401);assert.equal((await call({action:'join'},{cookie:'a'})).status,409);
 const opened=await owner({action:'publish',version:0});assert.equal(opened.status,200);const pool=opened.data.event.id;
 assert.equal((await call({action:'join'},{token:'alice'})).status,401);
 const responses=await Promise.all(Array.from({length:8},()=>call({action:'join'},{cookie:'a'})));assert(responses.every(r=>r.status===200),JSON.stringify(responses));
 assert.equal(db.raw.prepare('SELECT COUNT(*) n FROM links_hosted_march_members').get().n,1);assert.equal(db.raw.prepare('SELECT COUNT(*) n FROM links_id_members WHERE pool_id=?').get(pool).n,1);assert.equal(db.raw.prepare('SELECT COUNT(*) n FROM pool_players WHERE pool_id=?').get(pool).n,1);
 const r=await call({action:'join',accountId:'a'},{cookie:'b'});assert.equal(r.status,200);assert.equal(r.data.participants,2);assert.notEqual(r.data.player,responses[0].data.player);assert(!JSON.stringify(r.data).includes('@example.test'));assert(!JSON.stringify(r.data).includes('account_id'));
 const member=await actor(pool,'a');assert.equal(member.actor.role,'player');assert.equal(member.canSave,true);assert.equal((await actor(pool,'','alice')).actor,null);assert.equal((await actor(pool,'a','',season-1)).actor,null);assert.equal((await actor(1)).hosted,false);
 const host=await actor(pool,'a','site-owner');assert.equal(host.actor.viewOnly,true);assert.equal(host.actor.player_name,'');assert.equal(host.canSave,false);
 const access=db.raw.prepare('SELECT * FROM newbuild_player_access WHERE pool_id=?').all(pool);assert(access.every(x=>x.status==='active'));
 db.raw.prepare('CREATE TABLE links_march_entries(pool_id INTEGER,season INTEGER,player_name TEXT,submitted INTEGER)').run();db.raw.prepare('INSERT INTO links_march_entries VALUES(?,?,?,1)').run(pool,season,member.actor.player_name);assert.equal((await call()).data.enteredCount,1);
 db.raw.prepare('UPDATE links_id_sessions SET expires_at=0 WHERE account_id=?').run('a');assert.equal((await actor(pool,'a')).actor,null);assert.equal((await call({action:'join'},{cookie:'a'})).status,401);
 }finally{db.raw.close()}
});
test('Closure preserves members and private data, blocks joins and hosted saves; reopening preserves pool',async()=>{
 const {db,call,owner,actor}=await setup();try{
 let r=await owner({action:'publish',version:0});const pool=r.data.event.id;await call({action:'join'},{cookie:'a'});
 const players=db.raw.prepare('SELECT * FROM pool_players ORDER BY pool_id,name').all();r=await owner({action:'save',version:1,status:'closed'});assert.equal(r.status,200);assert.equal((await call({action:'join'},{cookie:'b'})).status,409);assert.equal((await call({action:'join'},{cookie:'a'})).status,409);
 const closed=await actor(pool,'a');assert.equal(closed.hosted,true);assert(closed.actor);assert.equal(closed.canSave,false);assert.equal((await call(null,{cookie:'a'})).data.joined,true);assert.deepEqual(db.raw.prepare('SELECT * FROM pool_players ORDER BY pool_id,name').all(),players);
 r=await owner({action:'publish',version:2});assert.equal(r.status,200);assert.equal(r.data.event.id,pool);assert.equal(r.data.participants,1);assert.equal(db.raw.prepare('SELECT COUNT(*) n FROM pools').get().n,3);
 db.raw.prepare("UPDATE newbuild_player_access SET status='pending' WHERE pool_id=?").run(pool);assert.equal((await actor(pool,'a')).actor,null);assert.equal((await call({action:'join'},{cookie:'a'})).status,403);assert.equal((await call(null,{cookie:'a'})).data.joined,false);assert.equal((await actor(pool,'a')).actor,null,'Joining again cannot override an explicit suspension');
 }finally{db.raw.close()}
});
test('Concurrent provisioning creates one pool and rejects stale config; invalid requests do not provision',async()=>{
 const {db,call,owner,actor}=await setup();try{
 const results=await Promise.all([owner({action:'publish',version:0}),owner({action:'publish',version:0})]);assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);assert.equal(db.raw.prepare('SELECT COUNT(*) n FROM pools').get().n,3);
 const pool=results.find(r=>r.status===200).data.event.id;
 assert.equal((await call({action:'join'},{cookie:'a',origin:'https://other.test'})).status,403);assert.equal((await actor(pool,'a','','', 'POST','https://other.test')).actor,null);
 assert.equal((await call({action:'publish',version:1,config:{hostedBy:{logo:'data:image/svg+xml,evil'}}},{token:'site-owner'})).status,400);
 for(const year of ['2024','0','NaN',String(new Date().getFullYear()+2),'2027.5'])assert.equal((await call(null,{year})).status,400);
 assert.equal((await call(null,{method:'DELETE'})).status,405);assert.equal((await call('bad json')).status,400);assert.equal((await call('x'.repeat(50001))).status,413);assert.equal((await call({action:'whatever'})).status,400);
 }finally{db.raw.close()}
});


test('Actual March API saves only the signed-in member, hides rivals until tipoff and blocks host/closed/legacy writes',async()=>{
 const {db,call,owner,actor,season}=await setup(),originalFetch=globalThis.fetch;
 globalThis.fetch=async()=>{throw Error('No external requests in hosted integration tests')};
 try{
 const opened=await owner({action:'publish',version:0}),pool=opened.data.event.id;await call({action:'join'},{cookie:'a'});await call({action:'join'},{cookie:'b'});
 await ensureSchema(db);const tournament={...demoTournament(),season,lockAt:'2099-03-18T16:00:00Z',results:{}};
 db.raw.prepare('INSERT INTO links_march_tournaments VALUES(?,?,?,?,1)').run(pool,season,JSON.stringify(tournament),tournament.lockAt);
 const picks={};for(const game of tournament.games)picks[game.id]=entrants(game,picks)[0];
 const request=async(cookie,body=null,token='')=>{const response=await marchRequest({env:{DB:db},request:new Request('https://test/new-build/api/march?pool='+pool+'&season='+season,{method:body?'POST':'GET',headers:{Origin:'https://test','Content-Type':'application/json',...(cookie?{Cookie:'__Host-links_identity=cookie-'+cookie}:{}),...(token?{Authorization:'Bearer '+token}:{})},...(body?{body:JSON.stringify({pool,season,...body})}:{})})});return {status:response.status,data:await response.json()}};
 const save={action:'save',expectedPlayer:(await actor(pool,'a')).actor.player_name,picks,tie:150,winningTie:80,submitted:true,revision:1,version:0};
 assert.equal((await request('b',save)).status,409,'A stale open tab cannot save player A choices into newly signed-in player B');assert.equal((await request('a',{...save,expectedPlayer:undefined})).status,409);assert.equal((await request('',save,'admin')).status,401);assert.equal((await request('a',save,'site-owner')).status,403);assert.equal((await request('')).status,401);
 const draft=await request('a',{...save,picks:{[tournament.games[0].id]:picks[tournament.games[0].id]},tie:null,winningTie:null,submitted:false});assert.equal(draft.status,200,JSON.stringify(draft));
 const submitted=await request('a',{...save,version:1,player:'Forged rival'});assert.equal(submitted.status,200,JSON.stringify(submitted));assert.equal((await request('a',{...save,version:1})).status,409);
 const own=await request('a'),rival=await request('b');assert.equal(own.data.entry.player,(await actor(pool,'a')).actor.player_name);assert.equal(Object.keys(own.data.entry.picks).length,63);assert.equal(rival.data.entry,null);assert.equal(rival.data.submittedCount,1);assert.deepEqual(rival.data.rows,[]);assert.equal((await request('a',null,'site-owner')).data.hostView,true);
 await owner({action:'save',version:1,status:'closed'});assert.equal((await request('a',{...save,version:2})).status,403);const paused=await request('b');assert.equal(paused.data.closed,true);assert.deepEqual(paused.data.rows,[],'Administrative closure cannot reveal pre-tipoff brackets');
 await owner({action:'publish',version:2});
 const prepare=db.prepare.bind(db);db.prepare=sql=>{const statement=prepare(sql);if(!sql.startsWith('INSERT INTO links_march_entries'))return statement;const bind=statement.bind;statement.bind=(...args)=>{const bound=bind.call(statement,...args),run=bound.run;bound.run=async()=>{db.raw.prepare("UPDATE links_hosted_march_events SET status='closed' WHERE pool_id=?").run(pool);return run()};return bound};return statement};
 assert.equal((await request('a',{...save,version:2})).status,409,'Closure crossing the initial access check is enforced by atomic write');db.prepare=prepare;
 assert.equal(db.raw.prepare('SELECT version FROM links_march_entries WHERE pool_id=?').get(pool).version,2);
 db.raw.prepare("UPDATE links_march_tournaments SET lock_at='2020-03-18T16:00:00Z' WHERE pool_id=?").run(pool);
 const after=await request('b');assert.equal(after.status,200);assert.equal(after.data.rows.length,1);assert.equal(Object.keys(after.data.rows[0].picks).length,63);
 assert.equal(db.raw.prepare('SELECT COUNT(*) n FROM pool_players WHERE pool_id=1').get().n,3);
 }finally{globalThis.fetch=originalFetch;db.raw.close()}
});
test('Hosted roster rename/removal, logout and owner pool deletion preserve identity isolation and clean scoped data',async()=>{
 const {db,call,owner,actor,season}=await setup();try{
 const published=await owner({action:'publish',version:0}),pool=published.data.event.id;await call({action:'join'},{cookie:'a'});await ensureSchema(db);
 const member=await actor(pool,'a');db.raw.prepare('INSERT INTO links_march_entries(pool_id,season,player_name,picks_json,submitted,version,updated_at) VALUES(?,?,?,?,0,1,?)').run(pool,season,member.actor.player_name,'{}','2026-01-01');
 db.raw.prepare('UPDATE pool_players SET name=? WHERE pool_id=? AND name=?').run('Renamed canonical player',pool,member.actor.player_name);
 assert.equal((await actor(pool,'a')).actor.player_name,'Renamed canonical player');assert.equal(db.raw.prepare('SELECT player_name FROM links_march_entries WHERE pool_id=?').get(pool).player_name,'Renamed canonical player');
 const left=await identityRequest({env:{DB:db},request:new Request('https://links-pickem-test.pages.dev/new-build/api/player-account',{method:'POST',headers:{Origin:'https://links-pickem-test.pages.dev',Cookie:'__Host-links_identity=cookie-a'},body:JSON.stringify({action:'leave',pool:String(pool)})})});assert.equal(left.status,200);assert.equal((await actor(pool,'a')).actor,null);assert.equal((await call(null,{cookie:'a'})).data.joined,false,'Leaving cannot trap the player behind a stale joined flag');assert.equal(db.raw.prepare('SELECT COUNT(*) n FROM links_march_entries WHERE pool_id=?').get(pool).n,1);
 const rejoined=await call({action:'join'},{cookie:'a'});assert.equal(rejoined.status,200);assert.equal(rejoined.data.joined,true);assert.equal((await actor(pool,'a')).actor.player_name,'Renamed canonical player');assert.equal(db.raw.prepare('SELECT COUNT(*) n FROM links_hosted_march_members WHERE pool_id=?').get(pool).n,1);assert.equal(db.raw.prepare('SELECT COUNT(*) n FROM links_march_entries WHERE pool_id=?').get(pool).n,1);
 const logout=await identityRequest({env:{DB:db},request:new Request('https://links-pickem-test.pages.dev/new-build/api/player-account',{method:'POST',headers:{Origin:'https://links-pickem-test.pages.dev',Cookie:'__Host-links_identity=cookie-a'},body:JSON.stringify({action:'logout'})})});assert.equal(logout.status,200);assert.equal((await actor(pool,'a')).actor,null);assert.equal(db.raw.prepare('SELECT COUNT(*) n FROM links_march_entries WHERE pool_id=?').get(pool).n,1);
 await call({action:'join'},{cookie:'b'});const second=(await actor(pool,'b')).actor.player_name;db.raw.prepare('DELETE FROM pool_players WHERE pool_id=? AND name=?').run(pool,second);assert.equal((await actor(pool,'b')).actor,null);assert.equal(db.raw.prepare('SELECT COUNT(*) n FROM links_hosted_march_members WHERE pool_id=?').get(pool).n,1);
 const salt='test-salt';db.raw.prepare('INSERT INTO links_owner_password VALUES(1,?,?)').run(salt,await ownerHash('synthetic-owner-password',salt));const row=db.raw.prepare('SELECT * FROM pools WHERE id=?').get(pool),request=new Request('https://test/new-build/api/links-admin',{method:'POST',headers:{Authorization:'Bearer site-owner'}});
 const preview=await ownerPoolDelete(request,db,{action:'delete-preview',pool});const counts=(await preview.json()).counts;assert.equal(counts.links_hosted_march_events,1);assert.equal(counts.links_hosted_march_members,1);assert.equal(counts.links_march_entries,1);
 const deleted=await ownerPoolDelete(request,db,{action:'delete-pool',pool,confirmCode:row.code,confirmName:row.name,acknowledge:true,password:'synthetic-owner-password'});assert.equal(deleted.status,200);
 for(const table of ['links_hosted_march_events','links_hosted_march_members','links_march_entries','links_id_members','pool_players'])assert.equal(db.raw.prepare('SELECT COUNT(*) n FROM '+table+' WHERE pool_id=?').get(pool).n,0,table+' cleaned on pool deletion');
 assert.equal(db.raw.prepare('SELECT COUNT(*) n FROM pool_players WHERE pool_id=1').get().n,3);assert.equal(db.raw.prepare('SELECT COUNT(*) n FROM links_id_accounts').get().n,2,'Deleting one pool preserves the accounts');
 }finally{db.raw.close()}
});
