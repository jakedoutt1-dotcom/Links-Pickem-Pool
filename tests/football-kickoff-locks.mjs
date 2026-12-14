import assert from 'node:assert/strict';
import {nflPickGuard} from '../functions/lib/nfl-pick-guard.js';
const realNow=Date.now;let now=Date.now(),role='player';Date.now=()=>now;const events=[['one',now-1000,'BUF','MIA'],['two',now+3600000,'KC','DEN']].map(([id,time,home,away])=>({id,date:new Date(time).toISOString(),competitions:[{competitors:[{homeAway:'home',team:{abbreviation:home}},{homeAway:'away',team:{abbreviation:away}}]}]}));
const original=global.fetch;global.fetch=async()=>Response.json({events});
const db={prepare(sql){return{bind(){return this},async first(){return sql.includes('pool_sessions')?{pool_id:1,player_name:'Jake',role,expires_at:'2099-01-01'}:null}}}};
const request=new Request('https://test',{headers:{Authorization:'Bearer test'}});
try{
const started=await nflPickGuard(request,db,1,'Jake',4,{eventId:'one',selection:'BUF',start:'2099-01-01'});assert.equal(started.response.status,403);
const future=await nflPickGuard(request,db,1,'Jake',4,{eventId:'two',selection:'KC'});assert.equal(future.response,undefined);assert.equal(future.team,'KC');
assert.equal((await nflPickGuard(request,db,1,'Jake',4,{eventId:'__TIEBREAKER__'})).response,undefined);
role='admin';assert.equal((await nflPickGuard(request,db,1,'Jake',4,{eventId:'one',selection:'BUF'})).response.status,403);assert.equal((await nflPickGuard(request,db,1,'Jake',4,{eventId:'two',selection:'KC'})).response,undefined);now+=7200000;assert.equal((await nflPickGuard(request,db,1,'Jake',4,{eventId:'two',selection:'DEN'})).response.status,403);
assert.equal((await nflPickGuard(request,db,1,'Jake',4,{eventId:'__TIEBREAKER__'})).response.status,403);
console.log('PASS NFL per-game locks, later-game edits, server schedule enforcement and tiebreaker cutoff');
}finally{global.fetch=original;Date.now=realNow}
