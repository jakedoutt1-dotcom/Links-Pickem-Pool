// Local production-handler exercise: all accounts, email and sports data are synthetic.
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {fixture} from '../helpers/pool-format-fixture.mjs';
import {identityRequest} from '../../functions/lib/player-identity.js';
import {ensureTransition} from '../../functions/lib/login-transition.js';
import {ensureOwner} from '../../functions/lib/owner-auth.js';
import {ensureSchema} from '../../functions/lib/march.js';
import {onRequest as eventRequest} from '../../functions/new-build/api/hosted-march.js';
import {onRequest as marchRequest} from '../../functions/new-build/api/march.js';
import {challengeSeason} from '../../public/new-build/march-challenge-core.mjs';
import {demoTournament,entrants} from '../../public/new-build/march-core.mjs';
const users=Number(process.env.LINKS_LOAD_USERS||150),concurrency=Number(process.env.LINKS_LOAD_CONCURRENCY||100);
assert(Number.isInteger(users)&&users>=1&&users<=1000);assert(Number.isInteger(concurrency)&&concurrency>=1&&concurrency<=250);
const {db:base}=fixture();let tail=Promise.resolve(),queries=0;
const enqueue=fn=>{const next=tail.then(fn);tail=next.catch(()=>{});return next};
const db={prepare(sql){const inner=base.prepare(sql),out={inner,bind(...args){inner.bind(...args);return out},first(){queries++;return enqueue(()=>inner.first())},all(){queries++;return enqueue(()=>inner.all())},run(){queries++;return enqueue(()=>inner.run())}};return out},batch(statements){queries+=statements.length;return enqueue(()=>base.batch(statements.map(s=>s.inner)))}};
const originalFetch=globalThis.fetch,origin='https://load.invalid',mail=new Map(),env={DB:db,RESEND_API_KEY:'LOCAL-MOCK-NOT-A-REAL-KEY'},stats={};let messages=0,verificationMessages=0,welcomeMessages=0,feeds=0;
globalThis.fetch=async(url,options)=>{
 if(String(url)==='https://api.resend.com/emails'){const body=JSON.parse(options.body);assert(body.to.every(to=>to.endsWith('@load.invalid')));if(body.subject==='Your LINKS verification code'){mail.set(body.to[0],body.text.match(/code is (\d{6})/)[1]);verificationMessages++;}else{assert.match(body.subject,/Welcome to LINKS/);welcomeMessages++;}messages++;return Response.json({id:'simulated-march-'+messages})}
 if(/^https:\/\/(site\.api|cdn)\.espn\.com\//.test(String(url))){feeds++;return Response.json({events:[],leagues:[{calendar:[]}]})}
 throw Error('External network forbidden: '+url);
};
const clients=Array.from({length:users},(_,i)=>({i,username:'march_volume_'+i,email:'march'+i+'@load.invalid',cookie:'',challenge:''}));
async function request(client,handler,path,body,token=''){const started=performance.now(),response=await handler({env,request:new Request(origin+'/new-build/api/'+path,{method:body?'POST':'GET',headers:{Origin:origin,'Content-Type':'application/json',Cookie:client.cookie,'CF-Connecting-IP':'198.51.'+Math.floor(client.i/250)+'.'+client.i%250,...(token?{Authorization:'Bearer '+token}:{})},...(body?{body:JSON.stringify(body)}:{})})}),data=await response.json(),cookie=response.headers.get('set-cookie');if(cookie)client.cookie=cookie.split(';')[0];return {status:response.status,data,ms:performance.now()-started};}
async function phase(name,list,fn){let index=0;const times=[],statuses={};await Promise.all(Array.from({length:Math.min(concurrency,list.length)},async()=>{while(index<list.length){const client=list[index++],result=await fn(client);times.push(result.ms);statuses[result.status]=(statuses[result.status]||0)+1;assert.equal(result.status,200,name+': '+JSON.stringify(result.data));}}));times.sort((a,b)=>a-b);const at=q=>Math.round(times[Math.min(times.length-1,Math.floor(times.length*q))]*100)/100;stats[name]={requests:times.length,statuses,p50Ms:at(.5),p95Ms:at(.95),p99Ms:at(.99)};console.log(name,JSON.stringify(stats[name]));}
try{
 await ensureTransition(db);base.raw.exec("UPDATE links_login_rollout SET phase='transition'");await ensureOwner(db);base.raw.prepare('INSERT INTO links_admin_sessions VALUES(?,?)').run('synthetic-owner','2099-01-01');await ensureSchema(db);
 const season=challengeSeason(),started=performance.now(),opened=await request({i:999,cookie:''},eventRequest,'hosted-march',{action:'publish',season,version:0},'synthetic-owner');assert.equal(opened.status,200,JSON.stringify(opened.data));const pool=opened.data.event.id;
 const tournament={...demoTournament(),season,lockAt:'2099-03-18T16:00:00Z',results:{}};base.raw.prepare('INSERT INTO links_march_tournaments VALUES(?,?,?,?,1)').run(pool,season,JSON.stringify(tournament),tournament.lockAt);
 const picks={};for(const game of tournament.games)picks[game.id]=entrants(game,picks)[0];const query='march?pool='+pool+'&season='+season;
 await phase('signup',clients,async client=>{const result=await request(client,identityRequest,'player-account',{action:'register',username:client.username,email:client.email,displayName:'March Load Player '+client.i,password:'Synthetic-password-123!',connect:false});assert(!result.data.testCode);client.challenge=result.data.challenge;return result});
 assert.equal(verificationMessages,users);assert.equal(base.raw.prepare('SELECT COUNT(*) n FROM links_id_accounts').get().n,0);
 await phase('verify_email',clients,client=>request(client,identityRequest,'player-account',{action:'confirm',challenge:client.challenge,code:mail.get(client.email)}));assert.equal(welcomeMessages,users);
 await phase('password_signin',clients,client=>request(client,identityRequest,'player-account',{action:'login',login:client.username,password:'Synthetic-password-123!',remember:false}));
 await phase('join',clients,async client=>{const result=await request(client,eventRequest,'hosted-march',{action:'join',season});client.player=result.data.player;return result});
 await phase('repeat_join',clients,client=>request(client,eventRequest,'hosted-march',{action:'join',season}));assert.equal(base.raw.prepare('SELECT COUNT(*) n FROM links_hosted_march_members').get().n,users);
 await phase('draft_saves',clients,client=>request(client,marchRequest,query,{action:'save',expectedPlayer:client.player,pool,season,picks:{[tournament.games[0].id]:picks[tournament.games[0].id]},tie:null,winningTie:null,submitted:false,version:0,revision:1}));
 await phase('submit_brackets',clients,client=>request(client,marchRequest,query,{action:'save',expectedPlayer:client.player,pool,season,picks,tie:140+client.i%80,winningTie:75,submitted:true,version:1,revision:1}));
 await phase('private_entry_reads',clients,async client=>{const result=await request(client,marchRequest,query);assert(result.data.player.startsWith('March Load Player '+client.i+' · '));assert.equal(result.data.entry.player,result.data.player);assert.equal(result.data.entry.tie,140+client.i%80);assert.equal(result.data.entry.version,2);assert.equal(result.data.rows.length,0);assert.equal(result.data.submittedCount,users);return result});
 await phase('counter_polling',clients,async client=>{const result=await request(client,eventRequest,'hosted-march?season='+season);assert.equal(result.data.participants,users);assert.equal(result.data.enteredCount,users);return result});
 const saved=base.raw.prepare('SELECT COUNT(*) n FROM links_march_entries WHERE pool_id=? AND submitted=1').get(pool).n;assert.equal(saved,users);assert.equal(base.raw.prepare('SELECT COUNT(*) n FROM pool_players WHERE pool_id=1').get().n,3);
 const report={type:'LOCAL_CONCURRENT_MARCH_SIGNUP_AND_ENTRY_NOT_PRODUCTION_CAPACITY',users,concurrency,requests:Object.values(stats).reduce((n,s)=>n+s.requests,0),simulatedVerificationEmails:verificationMessages,simulatedWelcomeEmails:welcomeMessages,realEmailsSent:0,savedBrackets:saved,queries,mockedSportsRequests:feeds,durationMs:Math.round(performance.now()-started),phases:stats,limitations:['In-memory SQLite with serialized DB operations, not Cloudflare D1','Email provider and sports feed are simulated; no external network','Synthetic stored bracket fixture exercises save/scoring/privacy paths, not real tournament import','Does not establish production throughput, email delivery or provider quotas','No live accounts, event publication, real entries, prizes or payments']};
 mkdirSync('output/scale-readiness',{recursive:true});writeFileSync('output/scale-readiness/signup-hosted-march.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
}finally{globalThis.fetch=originalFetch;base.raw.close()}
