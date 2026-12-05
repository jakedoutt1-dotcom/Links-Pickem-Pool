import assert from 'node:assert/strict';
import {fixture} from './helpers/pool-format-fixture.mjs';
import {identityRequest} from '../functions/lib/player-identity.js';
const {db}=fixture(),origin='https://links-pickem-test.pages.dev';let cookie='';
async function call(body=null,{token='alice',badOrigin=false,auth=cookie}={}){
 const r=await identityRequest({env:{DB:db},request:new Request(origin+'/new-build/api/player-account',{method:body?'POST':'GET',headers:{Origin:badOrigin?'https://other.invalid':origin,Cookie:auth,Authorization:'Bearer '+token},...(body?{body:JSON.stringify(body)}:{})})});
 if(r.headers.get('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0];return {status:r.status,...await r.json()};
}
try{
 const pending=await call({action:'register',username:'visibility-test',email:'visibility@example.invalid',displayName:'Visibility Test',password:'strong-password-123'});
 await call({action:'confirm',challenge:pending.challenge,code:pending.testCode});const me=await call(),account=me.account.id;
 db.raw.exec("INSERT INTO pool_players VALUES(2,'Alice','hash','salt');INSERT INTO pool_settings VALUES(1,'commissioner_player_name','Owner');INSERT INTO pool_picks VALUES(1,'nfl','Owner',1,0,'BUF');");
 db.raw.prepare('INSERT INTO links_id_members VALUES(?,?,?,?,?)').run('owner-membership',1,'Owner',account,'admin');
 db.raw.prepare('INSERT INTO links_id_members VALUES(?,?,?,?,?)').run('player-membership',2,'Alice',account,'player');
 const snapshot=()=>JSON.stringify({members:db.raw.prepare('SELECT * FROM links_id_members ORDER BY id').all(),players:db.raw.prepare('SELECT * FROM pool_players ORDER BY pool_id,name').all(),picks:db.raw.prepare('SELECT * FROM pool_picks').all(),roles:db.raw.prepare('SELECT * FROM pool_settings ORDER BY pool_id,key').all()});
 const before=snapshot();
 const save=pools=>call({action:'connect-selected',pools,updateVisibility:true});
 assert.equal((await save(['2'])).status,200,'Commissioners may hide their own pool');
 let state=await call();assert.equal(state.pools.length,2);assert.equal(state.pools.find(p=>p.id==='1').hidden,true);assert.equal(state.pools.find(p=>p.id==='1').role,'admin');assert.equal(state.currentPool,'2');
 assert.equal((await call({action:'open',pool:'1'})).pool.role,'commissioner','Hidden pools retain admin access');
 let choices=await call({action:'connection-choices'});assert.equal(choices.pools.find(p=>p.id==='1').connected,true);assert.equal(choices.pools.find(p=>p.id==='1').hidden,true);
 assert.equal((await save(['1'])).status,200);state=await call();assert.equal(state.currentPool,'1');assert.equal(state.pools.find(p=>p.id==='1').hidden,false);assert.equal(state.pools.find(p=>p.id==='2').hidden,true);
 assert.equal((await save([])).status,200,'Hiding all pools is a valid preference');state=await call();assert.equal(state.currentPool,'');assert(state.pools.every(p=>p.hidden));
 assert.equal((await call({action:'connect-selected',pools:[]})).status,200);assert((await call()).pools.every(p=>p.hidden),'Older additive linking requests do not change visibility');
 const hiddenBefore=JSON.stringify(db.raw.prepare('SELECT * FROM links_id_hidden_pools ORDER BY membership_id').all());
 assert.equal((await save(['999'])).status,403);assert.equal((await call({action:'connect-selected',pools:['1'],updateVisibility:'true'})).status,400);
 assert.equal((await call({action:'connect-selected',pools:['1'],updateVisibility:true},{badOrigin:true})).status,403);
 assert.equal((await call({action:'connect-selected',pools:['1'],updateVisibility:true},{auth:''})).status,401);
 assert.equal(JSON.stringify(db.raw.prepare('SELECT * FROM links_id_hidden_pools ORDER BY membership_id').all()),hiddenBefore,'Invalid requests do not change preferences');
 assert.equal(snapshot(),before,'Hiding does not change membership IDs, admin roles, credentials, picks, or pool settings');
 const firstCookie=cookie;
 const other=await call({action:'register',username:'other-visibility',email:'other@example.invalid',displayName:'Other',password:'strong-password-123'});await call({action:'confirm',challenge:other.challenge,code:other.testCode});const otherAccount=(await call()).account.id;
 db.raw.prepare('INSERT INTO links_id_members VALUES(?,?,?,?,?)').run('other-membership',1,'Bob',otherAccount,'player');
 assert.equal((await call()).pools[0].hidden,false,'Visibility belongs to a membership, not the whole pool');
 await save([]);assert((await call()).pools[0].hidden);cookie=firstCookie;await save(['1','2']);
 assert((await call()).pools.every(p=>!p.hidden));assert.equal(db.raw.prepare('SELECT COUNT(*) n FROM links_id_hidden_pools WHERE membership_id=?').get('other-membership').n,1,'Restoring one account does not affect another');
 console.log('PASS per-pool hide/restore, commissioner roles, all-hidden recovery, account isolation, current-pool selection, atomic validation, and unchanged picks/membership');
}finally{db.raw.close()}
