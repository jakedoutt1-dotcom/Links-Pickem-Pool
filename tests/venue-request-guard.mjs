import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './helpers/pool-format-fixture.mjs';
import {ensureVenueHubs} from '../functions/lib/venue-hubs.js';
import {initializeWeeklyAccess} from '../functions/lib/weekly-access-default.js';
import {onRequest as weeklyDefault} from '../functions/new-build/api/access-default.js';
import {digest} from '../functions/lib/commissioner-account.js';
import {venueRequestGuard,venueRouteGame} from '../functions/lib/venue-request-guard.js';

test('Venue pool middleware verifies game, identity, origin and service without legacy mutations',async()=>{
 const {db}=fixture(),origin='https://guard.test';
 try{
  await ensureVenueHubs(db);const now=new Date().toISOString(),identity='guard-identity';
  db.raw.prepare('INSERT INTO links_id_accounts VALUES(?,?,?,?,?,?,?)').run('person','person','person@example.invalid','Person','salt','hash',now);
  const hash=await digest(identity);db.raw.prepare('INSERT INTO links_id_sessions VALUES(?,?,?)').run(hash,'person',Date.now()+86400000);
  db.raw.prepare('INSERT INTO links_partners VALUES(?,?,?,?,?,?,?,?,?,?,?,?)').run('pub','Our Pub','https://example.invalid/logo.png','Main Street',36,-86,75,'Welcome','https://example.invalid',0,1,now);
  db.raw.prepare('INSERT INTO links_venue_managers VALUES(?,?,?)').run('person','pub',now);
  db.raw.prepare("INSERT INTO links_venue_hubs(venue_id,slug,published,service_status,created_at,updated_at) VALUES('pub','our-pub',1,'active',?,?)").run(now,now);
  db.raw.prepare("INSERT INTO pools(id,code,name,admin_salt,admin_hash,created_at) VALUES(99,'PUB-NFL','Pub NFL','salt','hash',?)").run(now);
  db.raw.prepare("INSERT INTO links_venue_competitions(id,venue_id,game,title,status,pool_id,created_at,updated_at) VALUES('comp','pub','nfl','NFL','published',99,?,?)").run(now,now);
  db.raw.prepare("INSERT INTO pool_players VALUES(99,'Person','hash','salt')").run();db.raw.prepare("INSERT INTO links_id_members VALUES('membership',99,'Person','person','player')").run();
  db.raw.prepare("INSERT INTO links_venue_competition_members(competition_id,pool_id,account_id,player,created_at) VALUES('comp',99,'person','Person',?)").run(now);
  db.raw.prepare("INSERT INTO pool_sessions VALUES('bridge',99,'Person','player','2099-01-01')").run();db.raw.prepare('INSERT INTO links_id_bridges VALUES(?,?,?)').run('bridge',hash,'person');
  db.raw.exec("INSERT INTO pool_invites(token,pool_id,email,status,created_at) VALUES('old-invite',99,'','PENDING','2026-01-01');CREATE TABLE IF NOT EXISTS pool_qr_invites(pool_id INTEGER,token TEXT,expires_at TEXT);INSERT INTO pool_qr_invites VALUES(99,'old-qr','2099-01-01');INSERT INTO pool_payments(pool_id,sport,player_name,week,paid) VALUES(1,'nfl','Alice',5,1)");
  const snapshot=()=>JSON.stringify({paid:db.raw.prepare('SELECT * FROM pool_payments ORDER BY pool_id,sport,player_name,week').all(),members:db.raw.prepare('SELECT * FROM links_id_members ORDER BY id').all(),sessions:db.raw.prepare('SELECT * FROM pool_sessions ORDER BY token').all(),players:db.raw.prepare('SELECT * FROM pool_players ORDER BY pool_id,name').all()});const before=snapshot();
  const req=(path,{body,token='bridge',cookie=identity,source=origin}={})=>new Request(origin+path,{method:body?'POST':'GET',headers:{...(token?{Authorization:'Bearer '+token}:{}),...(cookie?{Cookie:'__Host-links_identity='+cookie}:{}),...(source?{Origin:source}:{}),'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});
  const guard=request=>venueRequestGuard(request,{DB:db});
  db.raw.prepare("INSERT INTO pool_settings(pool_id,key,value) VALUES(99,'nfl_weekly_access_default',?)").run(JSON.stringify({season:2026,startWeek:1,active:true}));const oldFetch=globalThis.fetch;globalThis.fetch=()=>{throw Error('Venue access initialization must not fetch a legacy NFL week')};try{await initializeWeeklyAccess({request:req('/new-build/api/picks?pool=99'),env:{DB:db}});const r=await weeklyDefault({request:req('/new-build/api/access-default',{body:{active:true}}),env:{DB:db}});assert.equal(r.status,409);assert.equal((await r.json()).venueIncluded,true)}finally{globalThis.fetch=oldFetch}assert.equal(db.raw.prepare('SELECT COUNT(*) n FROM pool_payments WHERE pool_id=99').get().n,0,'Even a stale legacy default cannot materialize venue paid-week rows');
  assert.equal(await guard(req('/new-build/api/picks?pool=1',{token:'alice',cookie:'',body:{pool:1,action:'access',venueIncluded:true}})),null,'Ordinary private pool keeps existing guards');
  assert.equal(await guard(req('/new-build/api/picks?pool=99&game=NFL')),null);for(const body of ['null','[]','bad-json'])assert.equal(await guard(new Request(origin+'/new-build/api/picks?pool=99',{method:'POST',headers:{Authorization:'Bearer bridge',Cookie:'__Host-links_identity='+identity,Origin:origin,'Content-Type':'application/json'},body})),null,'Malformed bodies remain the owning handler’s validation responsibility');
  assert.equal(await guard(req('/api/scores?pool=PUB-NFL')),null,'Pool codes resolve to the same isolated competition');
  assert.equal(await guard(req('/new-build/api/picks',{body:{pool:99,game:'NFL',eventId:'event',selection:'BUF'}})),null);
  for(const path of ['/new-build/api/college?pool=99','/new-build/api/cfp?pool=99','/new-build/api/march?pool=99','/new-build/api/event-pool?pool=99&game=nascar','/new-build/api/pool-format?pool=99&game=squares','/api/march/state?pool=99','/api/special/state?pool=99&gameType=playoff'])assert.equal((await guard(req(path))).status,409,path);
  assert.equal((await guard(req('/new-build/api/college?pool=99&game=nfl'))).status,409,'Query cannot disguise a fixed-game endpoint');
  for(const options of [{cookie:''},{cookie:'someone-else'},{token:'alice'}])assert.equal((await guard(req('/new-build/api/picks?pool=99',options))).status,401,'Both verified identity and its matching bridge are required');
  for(const source of ['', 'https://other.test'])assert.equal((await guard(req('/new-build/api/picks',{body:{pool:99,game:'NFL'},source}))).status,403,'Venue writes require same origin');
  for(const path of ['/api/login','/api/admin-login','/api/invite/join','/new-build/api/qr-invite']){const body=path.endsWith('/qr-invite')?{qr:'old-qr',action:'join'}:path.endsWith('/invite/join')?{token:'old-invite'}:{poolCode:'PUB-NFL'};const response=await guard(req(path,{body,token:'',cookie:''}));assert.equal(response.status,409,path);assert.equal((await response.json()).code,'VENUE_HUB_JOIN_REQUIRED')}
  assert.equal((await guard(req('/api/invite?token=old-invite',{token:'',cookie:''}))).status,409);
  for(const [path,body]of [['/api/admin/payment',{pool:99,paid:true}],['/new-build/api/testing-access',{pool:99}],['/new-build/api/access-default',{pool:99,active:true}],['/new-build/api/college',{pool:99,action:'access'}],['/api/admin/player',{pool:99,role:'admin'}],['/new-build/api/pool-games',{pool:99,game:'nfl'}]])assert.equal((await guard(req(path,{body}))).status,409,path);
  db.raw.exec("UPDATE links_venue_competitions SET game='squares'");assert.equal((await guard(req('/new-build/api/pool-format',{body:{pool:99,game:'squares',action:'boards',price:10}}))).status,409,'Venue boards cannot introduce a player fee');db.raw.exec("UPDATE links_venue_competitions SET game='nfl'");
  db.raw.exec("UPDATE links_venue_hubs SET service_status='paused'");assert.equal(await guard(req('/new-build/api/picks?pool=99')),null,'Paused service keeps saved data readable');assert.equal((await guard(req('/new-build/api/picks',{body:{pool:99,game:'NFL'}}))).status,403);
  db.raw.exec("UPDATE links_venue_hubs SET service_status='active',service_expires_at='2000-01-01'");assert.equal((await guard(req('/new-build/api/picks',{body:{pool:99,game:'NFL'}}))).status,403,'Expired venue cannot write');
  db.raw.exec("UPDATE links_venue_hubs SET service_expires_at=NULL;UPDATE links_venue_competition_members SET blocked=1");assert.equal((await guard(req('/new-build/api/picks?pool=99'))).status,401,'Moderated membership cannot use a cached bridge');db.raw.exec('UPDATE links_venue_competition_members SET blocked=0');
  assert.equal(snapshot(),before,'No payment, role, member, player or session records mutated by guard checks');
 }finally{db.raw.close()}
});

test('Independent room, arcade and platform requests ignore stale competition Bearers',async()=>{
 const db={prepare(){throw Error('Must not inspect pool credentials for independent APIs')}};
 for(const path of ['poker-night','trivia-night','million-point','friend-challenge','circuit-rush','daily-challenge','football-trivia','party-pack','game-room','venue-hubs','player-account']){
  assert.equal(await venueRequestGuard(new Request('https://guard.test/new-build/api/'+path+'?pool=99',{method:'POST',headers:{Authorization:'Bearer stale-venue','Content-Type':'application/json'},body:JSON.stringify({pool:99,action:'host'})}),{DB:db}),null,path);
 }
 const url=new URL('https://guard.test/new-build/api/college?game=nfl');assert.equal(venueRouteGame('college',url),'college');assert.equal(venueRouteGame('picks',url,{game:'Confidence'}),'confidence');assert.equal(venueRouteGame('event-pool',url,{game:'golf'}),'masters');
});
