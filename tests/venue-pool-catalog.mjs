import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './helpers/pool-format-fixture.mjs';
import {ensureVenueHubs,venuePoolActor,VENUE_GAMES} from '../functions/lib/venue-hubs.js';
import {digest} from '../functions/lib/commissioner-account.js';
import {poolGameKeys} from '../functions/lib/pool-games.js';
import {onRequest as admin} from '../functions/new-build/api/venue-admin.js';
import {onRequest as hub} from '../functions/new-build/api/venue-hubs.js';
import {onRequest as account} from '../functions/new-build/api/player-account.js';
import {onRequest as middleware} from '../functions/new-build/api/_middleware.js';
import {onRequest as nflAdmin} from '../functions/new-build/api/nfl-admin-week.js';
import {onRequestPost as gameSettings} from '../functions/new-build/api/game-settings.js';
import {onRequest as eventPool} from '../functions/new-build/api/event-pool.js';
import {onRequest as march} from '../functions/new-build/api/march.js';
import {onRequest as legacy} from '../functions/api/[[path]].js';
import {onRequest as format} from '../functions/new-build/api/pool-format.js';

test('Every venue pool game provisions in isolation; owner and current staff configure real game APIs without stored roles or personal slots',async()=>{
 const {db}=fixture(),originalFetch=globalThis.fetch,origin='https://links-pickem-test.pages.dev';
 try{
  globalThis.fetch=async()=>Response.json({events:[]});
  const initialized=await legacy({request:new Request(origin+'/api/session',{headers:{Authorization:'Bearer admin'}}),env:{DB:db}});assert.equal(initialized.status,200,'Initialize existing legacy schema and seed before private baseline');
  await ensureVenueHubs(db);const now=new Date().toISOString();
  for(const who of ['owner','staff','player']){db.raw.prepare('INSERT INTO links_id_accounts VALUES(?,?,?,?,?,?,?)').run(who,who,who+'@example.invalid',who,'fixture-salt','fixture-hash',now);db.raw.prepare('INSERT INTO links_id_sessions VALUES(?,?,?)').run(await digest('cookie-'+who),who,Date.now()+86400000)}
  db.raw.prepare('INSERT INTO links_partners VALUES(?,?,?,?,?,?,?,?,?,?,?,?)').run('pub','Community Pub','https://example.invalid/logo.png','1 Main Street',36,-86,75,'Tonight','https://example.invalid',0,1,now);
  db.raw.prepare('INSERT INTO links_venue_managers VALUES(?,?,?)').run('owner','pub',now);
  db.raw.prepare("INSERT INTO links_venue_hubs(venue_id,slug,published,service_status,created_at,updated_at) VALUES('pub','community-pub',1,'active',?,?)").run(now,now);
  const snapshot=()=>JSON.stringify({pools:db.raw.prepare('SELECT * FROM pools WHERE id IN (1,2) ORDER BY id').all(),players:db.raw.prepare('SELECT * FROM pool_players WHERE pool_id IN (1,2) ORDER BY pool_id,name').all(),sessions:db.raw.prepare('SELECT * FROM pool_sessions WHERE pool_id IN (1,2) ORDER BY token').all(),payments:db.raw.prepare('SELECT * FROM pool_payments ORDER BY pool_id,player_name').all()});const before=snapshot();
  const request=(path,who='owner',body=null,token='')=>new Request(origin+'/new-build/api/'+path,{method:body?'POST':'GET',headers:{Cookie:'__Host-links_identity=cookie-'+who,Origin:origin,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},...(body?{body:JSON.stringify(body)}:{})});
  const call=async(handler,path,who='owner',body=null,token='',guarded=false)=>{const req=request(path,who,body,token),context={request:req,env:{DB:db},next:()=>handler({request:req,env:{DB:db}})};const response=await(guarded?middleware(context):handler(context));return {status:response.status,...await response.json()}};
  const games=new Map(),poolIds=new Set();
  for(const definition of VENUE_GAMES.filter(game=>game.kind==='pool')){
   let r=await call(admin,'venue-admin','owner',{action:'create-competition',venue:'pub',game:definition.key,title:'Pub '+definition.key,status:'published',requestId:'catalog-'+definition.key});assert.equal(r.status,200,definition.key+' creation');const competition=r.competitions.find(row=>row.id===r.competitionId);assert(competition.poolId);assert(!['1','2'].includes(competition.poolId));assert(!poolIds.has(competition.poolId),'Each game has a separate competition pool');poolIds.add(competition.poolId);assert.deepEqual(await poolGameKeys(db,competition.poolId),[definition.key],definition.key+' navigation is active');
   r=await call(hub,'venue-hubs','owner',{action:'join',venue:'pub',competition:competition.id});assert.equal(r.status,200,definition.key+' join');assert.equal(r.poolId,competition.poolId);r=await call(account,'player-account','owner',{action:'open',pool:competition.poolId});assert.equal(r.status,200,definition.key+' real account bridge');assert.deepEqual(r.gameKeys,[definition.key]);assert.equal(r.pool.role,'player','Venue staff roles are never stored in a pool bridge');const token=r.token,actor=(await venuePoolActor(request('session','owner',null,token),db,competition.poolId)).actor;assert.equal(actor.role,'admin');assert.equal(actor.venueIncluded,true);assert.equal(actor.canWrite,true);games.set(definition.key,{...competition,token});
   assert.equal(db.raw.prepare("SELECT COUNT(*) n FROM sqlite_master WHERE name='links_pool_slots'").get().n?db.raw.prepare('SELECT COUNT(*) n FROM links_pool_slots WHERE pool_id=?').get(Number(competition.poolId)).n:0,0,'Venue games consume no private commissioner slot');assert.equal(db.raw.prepare('SELECT COUNT(*) n FROM pool_payments WHERE pool_id=?').get(Number(competition.poolId)).n,0);
  }
  const slate={events:[{id:'one',date:'2099-10-01T18:00:00Z',status:{type:{completed:false}},competitions:[{competitors:[{homeAway:'away',team:{id:'2',abbreviation:'BUF',displayName:'Bills'},score:'0'},{homeAway:'home',team:{id:'3',abbreviation:'MIA',displayName:'Dolphins'},score:'0'}]}]}],week:{number:5},season:{year:2026,type:2}};
  globalThis.fetch=async url=>new URL(url).pathname.includes('/basketball/')?Response.json({events:[],leagues:[{calendar:[]}]}):Response.json(slate);
  assert.equal((await call(admin,'venue-admin','owner',{action:'add-staff',venue:'pub',username:'staff'})).status,200);
  const nfl=games.get('nfl');let nflRead=await call(nflAdmin,'nfl-admin-week?week=5','owner',null,nfl.token,true);assert.equal(nflRead.status,200,'Fresh venue owner can open actual NFL admin helpers');assert.equal(nflRead.games.length,1);let nflSetup=await call(gameSettings,'game-settings','owner',{pool:nfl.poolId,game:'NFL Pick’em',period:5,title:'Pub week',settings:{}},nfl.token,true);assert.equal(nflSetup.status,200,'Owner can save NFL game settings without a stored admin role');await call(hub,'venue-hubs','staff',{action:'join',venue:'pub',competition:nfl.id});const nflStaff=await call(account,'player-account','staff',{action:'open',pool:nfl.poolId});assert.equal(nflStaff.status,200);assert.equal((await call(nflAdmin,'nfl-admin-week?week=5','staff',null,nflStaff.token,true)).status,200);
  const config={title:'Community Cup',year:2027,lockAt:'2099-01-01T00:00:00Z',pickCount:2,countBest:1,penalty:10,format:'best',field:['A','B','C','D','E','F'].map(name=>({name,tier:1})),scoring:'manual'};
  const staffBridges=[];
  for(const [key,game]of [['masters','golf'],['nascar','nascar']]){
   const c=games.get(key),settings={...config,format:game==='golf'?'best':'simple'};let r=await call(eventPool,'event-pool','owner',{pool:Number(c.poolId),game,event:'owner-event',action:'configure',config:settings},c.token,true);assert.equal(r.status,200,game+' owner configure via actual middleware');r=await call(eventPool,'event-pool?'+new URLSearchParams({pool:c.poolId,game,event:'owner-event'}),'owner',null,c.token,true);assert.equal(r.status,200);assert.equal(r.role,'admin');assert.equal(r.config.title,'Community Cup');
   await call(hub,'venue-hubs','staff',{action:'join',venue:'pub',competition:c.id});const opened=await call(account,'player-account','staff',{action:'open',pool:c.poolId});assert.equal(opened.status,200);assert.equal(db.raw.prepare('SELECT role FROM pool_sessions WHERE token=?').get(opened.token).role,'player');
   r=await call(eventPool,'event-pool','staff',{pool:Number(c.poolId),game,event:'staff-event',action:'configure',config:settings},opened.token,true);assert.equal(r.status,200,game+' current staff configuration');staffBridges.push({c,game,token:opened.token,settings});
  }
  const bracket=games.get('march');let r=await call(march,'march?'+new URLSearchParams({pool:bracket.poolId,season:2027}),'owner',null,bracket.token,true);assert.equal(r.status,200,'March owner can open actual waiting-field bracket');assert.equal(r.role,'admin');assert.equal(r.tournament,null);
  const squares=games.get('squares');r=await call(format,'pool-format?'+new URLSearchParams({pool:squares.poolId,game:'squares',action:'state'}),'owner',null,squares.token,true);assert.equal(r.status,200,'Actual Squares wrapper and legacy session agree');assert.equal(r.role,'admin');assert.deepEqual(r.boards,[]);
  r=await call(format,'pool-format','owner',{pool:Number(squares.poolId),game:'squares',action:'boards',week:5,eventId:'one',size:25,price:0,payoutPercentages:[25,25,25,25]},squares.token,true);assert.equal(r.status,200,'Fresh venue owner can create a free Squares board');assert(r.id);
  assert.equal((await call(admin,'venue-admin','owner',{action:'remove-staff',venue:'pub',accountId:'staff'})).status,200);
  assert.equal((await call(nflAdmin,'nfl-admin-week?week=5','staff',null,nflStaff.token,true)).status,403,'Revoked staff loses NFL helper access with the same bridge');assert.equal((await call(gameSettings,'game-settings','staff',{pool:nfl.poolId,game:'NFL Pick’em',period:5,title:'Denied',settings:{}},nflStaff.token,true)).status,403);assert.equal(db.raw.prepare('SELECT role FROM pool_sessions WHERE token=?').get(nflStaff.token).role,'player');
  for(const {c,game,token,settings}of staffBridges){r=await call(eventPool,'event-pool?'+new URLSearchParams({pool:c.poolId,game,event:'staff-event'}),'staff',null,token,true);assert.equal(r.status,200);assert.equal(r.role,'player','Revoked staff keeps their own player entry');r=await call(eventPool,'event-pool','staff',{pool:Number(c.poolId),game,event:'after-revocation',action:'configure',config:settings},token,true);assert.equal(r.status,403,'An existing bridge cannot retain revoked configuration authority');assert.equal(db.raw.prepare('SELECT role FROM pool_sessions WHERE token=?').get(token).role,'player');r=await call(eventPool,'event-pool','staff',{pool:Number(c.poolId),game,event:'owner-event',action:'save',version:1,card:{picks:['A','B']}},token,true);assert.equal(r.status,200,'Revoked staff still plays free as a verified member')}
  assert.equal(db.raw.prepare("SELECT COUNT(*) n FROM links_id_members WHERE pool_id NOT IN (1,2) AND role<>'player'").get().n,0);assert.equal(db.raw.prepare("SELECT COUNT(*) n FROM pool_settings WHERE key LIKE 'coadmin_account:%'").get().n,0);assert.equal(snapshot(),before,'All private pools, original admins, entries and financial rows are untouched');
 }finally{globalThis.fetch=originalFetch;db.raw.close()}
});
