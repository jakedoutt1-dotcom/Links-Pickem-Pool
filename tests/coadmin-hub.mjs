import assert from 'node:assert/strict';
import {fixture} from './helpers/pool-format-fixture.mjs';
import {onRequest} from '../functions/new-build/api/account.js';
import {ensureAccounts,digest} from '../functions/lib/commissioner-account.js';
import {ensureIdentity} from '../functions/lib/player-identity.js';
import {ensureOwner} from '../functions/lib/owner-auth.js';
import {ownerCoadmin} from '../functions/lib/owner-coadmin.js';
const {db}=fixture(),origin='https://test';
await ensureAccounts(db);await ensureIdentity(db);await ensureOwner(db);
db.raw.exec("DELETE FROM pool_active_games WHERE pool_id=1;INSERT INTO pool_active_games VALUES(1,'nfl',1,1,'2026-01-01');INSERT INTO pool_players VALUES(1,'Cowboy','cowboy-hash','cowboy-salt');INSERT INTO pool_players VALUES(2,'Cowboy','test-hash','test-salt');INSERT INTO pools VALUES(3,'PRIVATE','Unrelated pool','salt','hash','2026-01-01');INSERT INTO links_pool_owners VALUES(1,'mike@example.invalid'),(2,'cowboy@example.invalid'),(3,'other@example.invalid');INSERT INTO pool_settings VALUES(1,'commissioner_email','mike@example.invalid'),(1,'commissioner_player_name','Owner'),(2,'commissioner_email','cowboy@example.invalid'),(2,'commissioner_player_name','Cowboy');INSERT INTO pool_sessions VALUES('cowboy',1,'Cowboy','player','2099-01-01');INSERT INTO links_admin_sessions VALUES('site-owner','2099-01-01');INSERT INTO pool_picks VALUES(1,'nfl','Cowboy',13,0,'BUF');");
for(const [id,email,player,pool,role] of [['cowboy-id','cowboy@example.invalid','Cowboy',1,'player'],['mike-id','mike@example.invalid','Owner',1,'admin']]){
 db.raw.prepare('INSERT INTO links_id_accounts VALUES(?,?,?,?,?,?,?)').run(id,id,email,player,'salt','hash','2026-01-01');
 db.raw.prepare('INSERT INTO links_id_members VALUES(?,?,?,?,?)').run(id,pool,player,id,role);
 db.raw.prepare('INSERT INTO links_account_sessions VALUES(?,?,?)').run(await digest(id+'-token'),email,'2099-01-01');
}
db.raw.prepare('INSERT INTO links_id_sessions VALUES(?,?,?)').run(await digest('cowboy-cookie'),'cowboy-id',Date.now()+3600000);
db.raw.prepare('INSERT INTO links_account_plans VALUES(?,?,?,?)').run('mike@example.invalid','plus','2099-01-01','fixture');
const call=async(body=null,{token='cowboy-id-token',cookie=''}={})=>{const response=await onRequest({env:{DB:db},request:new Request(origin+'/new-build/api/account',{method:body?'POST':'GET',headers:{Origin:origin,'x-links-account':token,Cookie:cookie},...(body?{body:JSON.stringify(body)}:{})})});return {status:response.status,...await response.json()}};
try{
 let before=await call();assert.equal(before.status,200);assert.deepEqual(before.pools.map(p=>p.id),['2'],'An ordinary player sees only their owned Test pool');
 assert.equal((await call({action:'add-game',pool:1,game:'cfp'})).status,403);
 assert.equal((await call({action:'open',pool:1})).status,403);
 const owners=db.raw.prepare('SELECT * FROM links_pool_owners ORDER BY pool_id').all(),primary=db.raw.prepare("SELECT value FROM pool_settings WHERE pool_id=1 AND key='commissioner_player_name'").get(),ownerSession=db.raw.prepare("SELECT * FROM pool_sessions WHERE token='admin'").get(),picks=db.raw.prepare('SELECT * FROM pool_picks').all();
 const grant=await ownerCoadmin(new Request(origin+'/new-build/api/links-admin',{method:'POST',headers:{Origin:origin,Authorization:'Bearer site-owner'}}),db,{action:'coadmin-add',pool:1,accountId:'cowboy-id',confirm:true});assert.equal(grant.status,200);
 for(const auth of [{},{token:'',cookie:'__Host-links_identity=cowboy-cookie'}]){
  const snapshot=await call(null,auth);assert.equal(snapshot.status,200);assert.deepEqual(snapshot.pools.map(p=>p.id).sort(),['1','2']);
  const delegated=snapshot.pools.find(p=>p.id==='1');assert.equal(delegated.managementRole,'coadmin');assert.deepEqual(delegated.games.map(g=>g.key),['nfl']);assert(!('ownerEmail' in delegated));
  assert.equal(snapshot.used,1,'Delegated games do not consume the co-admin account allowance');assert.equal(snapshot.managedGameCount,2);
 }
 assert.equal((await call({action:'open',pool:3})).status,403);
 assert.equal((await call({action:'add-game',pool:3,game:'cfp'})).status,403);
 assert.equal((await call({action:'choose-free',pool:1,game:'nfl'})).status,403,'Co-admin cannot change owner account preferences');
 assert.equal((await call({action:'add-game',pool:1,game:'cfp'})).status,200);
 assert.equal((await call({action:'add-game',pool:1,game:'cfp'})).status,200);
 assert.equal(db.raw.prepare("SELECT email FROM links_pool_slots WHERE pool_id=1 AND game_type='cfp'").get().email,'mike@example.invalid','New game stays with the original owner allowance');
 assert.equal(db.raw.prepare("SELECT email FROM links_pool_slots WHERE pool_id=1 AND game_type='nfl'").get().email,'mike@example.invalid','Existing legacy games remain attached to the original owner too');
 assert.equal(db.raw.prepare("SELECT COUNT(*) n FROM links_pool_slots WHERE pool_id=1 AND game_type='cfp'").get().n,1);
 const opened=await call({action:'open',pool:1,playerId:'Owner'});assert.equal(opened.status,200);assert.equal(opened.playerId,'Cowboy','Co-admin opens as themself, never as the primary commissioner');
 const openedSession=db.raw.prepare('SELECT * FROM pool_sessions WHERE token=?').get(opened.token);assert.equal(openedSession.player_name,'Cowboy');assert.equal(openedSession.role,'admin');assert(!('ownerEmail' in opened.pool));assert(opened.pool.games.includes('College Playoff Pick’em'));
 assert.equal((await call({action:'archive',pool:1,game:'cfp'})).status,200);assert.equal(db.raw.prepare("SELECT active FROM pool_active_games WHERE pool_id=1 AND game_type='cfp'").get().active,0);
 assert.equal((await call({action:'add-game',pool:1,game:'cfp'})).status,200);assert.equal(db.raw.prepare("SELECT active FROM pool_active_games WHERE pool_id=1 AND game_type='cfp'").get().active,1);
 assert.deepEqual(db.raw.prepare('SELECT * FROM links_pool_owners ORDER BY pool_id').all(),owners);
 assert.deepEqual(db.raw.prepare("SELECT value FROM pool_settings WHERE pool_id=1 AND key='commissioner_player_name'").get(),primary);
 assert.deepEqual(db.raw.prepare("SELECT * FROM pool_sessions WHERE token='admin'").get(),ownerSession);
 assert.deepEqual(db.raw.prepare('SELECT * FROM pool_picks').all(),picks);
 db.raw.prepare("UPDATE pool_settings SET value='0' WHERE pool_id=1 AND key='coadmin_account:cowboy-id'").run();
 assert(!(await call()).pools.some(p=>p.id==='1'),'Revoked delegation disappears on refresh');
 assert.equal((await call({action:'open',pool:1})).status,403);assert.equal((await call({action:'add-game',pool:1,game:'nhl'})).status,403);
 assert.equal((await call({action:'open',pool:1},{token:'mike-id-token'})).playerId,'Owner');
 console.log('PASS co-admin hub: owned and delegated list, cookie and verified-email auth, own-player opening, CFP add/archive/restore, owner allowance, no ownership or pick changes, unrelated access denied and revocation');
}finally{db.raw.close()}
