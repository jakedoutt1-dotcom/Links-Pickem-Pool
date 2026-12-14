import assert from 'node:assert/strict';
import {fixture} from './helpers/pool-format-fixture.mjs';
import {onRequest as commissioner} from '../functions/new-build/api/nfl-admin-week.js';
import {onRequest as college} from '../functions/new-build/api/college.js';
import {nflPickGuard} from '../functions/lib/nfl-pick-guard.js';
const {db,runtime}=fixture(),originalFetch=fetch,originalNow=Date.now;
try{
 db.raw.exec("INSERT INTO pool_picks VALUES(1,'nfl','Alice',4,0,'BUF');INSERT INTO pool_picks VALUES(1,'college','Alice',4,0,'TEX')");
 const snapshot=()=>JSON.stringify(db.raw.prepare('SELECT * FROM pool_picks ORDER BY sport').all());const before=snapshot();
 global.fetch=async()=>{throw Error('Retired corrections must not fetch schedules')};
 for(const now of [Date.parse('2026-01-01'),Date.parse('2026-12-30')]){Date.now=()=>now;
  for(const token of ['alice','admin','outsider','owner'])for(const kind of ['pick','tie','result']){
   const body={pool:1,week:4,action:kind,kind,player:'Alice',eventId:'g1',team:'MIA',guess:47,reason:'Cached admin request'};
   const request=(url,b)=>new Request('https://test'+url,{method:'POST',headers:{Authorization:'Bearer '+token},body:JSON.stringify(b)});
   assert.equal((await commissioner({request:request('/new-build/api/nfl-admin-week',body),env:{DB:db}})).status,410);
   assert.equal((await college({request:request('/new-build/api/college',{...body,action:'correction'}),env:{DB:db}})).status,410);
  }
 }
 const req=new Request('https://test',{headers:{Authorization:'Bearer admin'}});
 assert.equal((await nflPickGuard(req,db,1,'Alice',4,{eventId:'g1',selection:'MIA'})).response.status,403,'Admin cannot edit another player');
 assert.equal((await nflPickGuard(req,db,1,'Owner',4,{commissionerCorrection:true})).response.status,410);
 runtime.session=db.raw.prepare("SELECT * FROM pool_sessions WHERE token='admin'").get();
 for(const path of ['admin/correction','admin/results']){
  const request=new Request('https://test/api/'+path+'?sport=nfl&week=4',{method:'POST',headers:{Authorization:'Bearer admin'},body:JSON.stringify({player:'Alice',gameIndex:0,team:'MIA'})});
  const response=await runtime.handler({request,env:{DB:db}});assert.equal(response.status,410,await response.text());
 }
 assert.equal(snapshot(),before);
 console.log('PASS NFL/college correction submissions and legacy routes reject before/after kickoff without changing saved picks');
}finally{global.fetch=originalFetch;Date.now=originalNow;db.raw.close()}
