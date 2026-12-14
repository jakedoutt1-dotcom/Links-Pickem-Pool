import assert from 'node:assert/strict';
import {fixture} from './helpers/pool-format-fixture.mjs';
import {onRequest} from '../functions/new-build/api/correction-review.js';
const {db}=fixture();
try{
 db.raw.exec("INSERT INTO pool_picks VALUES(1,'nfl','Alice',4,0,'BUF');INSERT INTO pool_ties VALUES(1,'nfl','Alice',4,42);CREATE TABLE links_pick_corrections(id TEXT,status TEXT);INSERT INTO links_pick_corrections VALUES('old-request','pending')");
 const before=db.raw.prepare('SELECT * FROM pool_picks').all(),ties=db.raw.prepare('SELECT * FROM pool_ties').all();
 for(const token of ['','alice','admin','owner'])for(const method of ['GET','POST']){
  const request=new Request('https://test/new-build/api/correction-review',{method,headers:{Authorization:'Bearer '+token},...(method==='POST'?{body:JSON.stringify({id:'old-request',decision:'approve',password:'owner-password'})}:{})});
  const result=await onRequest({request,env:{DB:db}});assert.equal(result.status,410);assert.match((await result.json()).error,/removed/);
 }
 assert.deepEqual(db.raw.prepare('SELECT * FROM pool_picks').all(),before);assert.deepEqual(db.raw.prepare('SELECT * FROM pool_ties').all(),ties);
 assert.equal(db.raw.prepare('SELECT status FROM links_pick_corrections').get().status,'pending','Historical audit rows are preserved but cannot be approved');
 console.log('PASS retired approval URL rejects all roles and preserves picks, tiebreakers and historical requests');
}finally{db.raw.close()}
