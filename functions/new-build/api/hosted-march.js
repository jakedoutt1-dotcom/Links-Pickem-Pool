import {ownerSession} from '../../lib/owner-auth.js';
import {ensureHostedMarch,hostedMarchEvent,hostedMarchConfig,hostedMarchAccount} from '../../lib/hosted-march.js';
import {CHALLENGE_NAME,challengeSeason,validChallengeSeason,defaultChallengeConfig,validateChallengeConfig} from '../../../public/new-build/march-challenge-core.mjs';
const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
const fail=(message,status=400)=>{throw Object.assign(new Error(message),{status})};
const versionOf=b=>{if(!Number.isInteger(b.version)||b.version<0)fail('Refresh the challenge settings before saving.',409);return b.version};
async function manage(db,b,event,season){
 const version=versionOf(b);if((event?.version??0)!==version)fail('Challenge settings changed in another tab. Reload before saving.',409);
 const config=validateChallengeConfig(b.config??hostedMarchConfig(event)),status=b.action==='publish'?'open':b.status??event?.status??'draft';
 if(!['draft','open','closed'].includes(status))fail('Choose draft, open or closed challenge status.');
 if(status==='open'&&!event?.pool_id&&b.action!=='publish')fail('Publish the challenge to create its dedicated pool.',409);
 const now=new Date().toISOString(),code='LMARCH'+crypto.randomUUID().replaceAll('-','').slice(0,14),secret=crypto.randomUUID()+crypto.randomUUID();
 const statements=[db.prepare("INSERT OR IGNORE INTO links_hosted_march_events(season,pool_id,status,config_json,version,created_at,updated_at) VALUES(?,NULL,'draft',?,0,?,?)").bind(season,JSON.stringify(defaultChallengeConfig()),now,now)];
 if(b.action==='publish')statements.push(
  db.prepare('INSERT INTO pools(code,name,admin_salt,admin_hash,created_at) SELECT ?,?,?,?,? WHERE EXISTS(SELECT 1 FROM links_hosted_march_events WHERE season=? AND version=? AND pool_id IS NULL)').bind(code,CHALLENGE_NAME,secret,secret,now,season,version),
  db.prepare('UPDATE links_hosted_march_events SET pool_id=(SELECT id FROM pools WHERE code=?) WHERE season=? AND version=? AND pool_id IS NULL').bind(code,season,version)
 );
 statements.push(db.prepare('UPDATE links_hosted_march_events SET config_json=?,status=?,version=version+1,updated_at=? WHERE season=? AND version=?').bind(JSON.stringify(config),status,now,season,version));
 const updateIndex=statements.length-1;
 if(b.action==='publish')statements.push(
  db.prepare("INSERT OR IGNORE INTO pool_active_games(pool_id,game_type,is_primary,active,added_at) SELECT pool_id,'march',1,1,? FROM links_hosted_march_events WHERE season=? AND version=? AND pool_id IS NOT NULL").bind(now,season,version+1),
  db.prepare("INSERT OR IGNORE INTO pool_settings(pool_id,key,value) SELECT pool_id,'game_type','march' FROM links_hosted_march_events WHERE season=? AND version=? AND pool_id IS NOT NULL").bind(season,version+1)
 );
 const results=await db.batch(statements);if(!results[updateIndex].meta?.changes)fail('Challenge settings changed in another tab. Reload before saving.',409);
}
async function join(db,account,event){
 if(!account)fail('Create a LINKS account or sign in before joining.',401);
 if(!event?.pool_id||event.status!=='open')fail('The challenge is not accepting entries right now.',409);
 const existing=await db.prepare('SELECT m.player,x.status FROM links_hosted_march_members m LEFT JOIN newbuild_player_access x ON x.pool_id=m.pool_id AND x.player_name=m.player WHERE m.pool_id=? AND m.account_id=?').bind(event.pool_id,account.id).first();if(existing?.status==='pending')fail('Your access to this challenge is not active. Contact LINKS for help.',403);
 const suffix=crypto.randomUUID().replaceAll('-','').slice(0,12),base=String(account.display_name||account.username||'Player').replace(/[\x00-\x1f<>]/g,'').trim().slice(0,40),player=(base.includes('@')?'Player':base||'Player')+' · '+suffix;
 const stamp=new Date().toISOString(),secret=crypto.randomUUID()+crypto.randomUUID();
 await db.batch([
  db.prepare("INSERT OR IGNORE INTO links_hosted_march_members(pool_id,account_id,player,created_at) SELECT pool_id,?,?,? FROM links_hosted_march_events WHERE season=? AND pool_id=? AND status='open'").bind(account.id,player,stamp,event.season,event.pool_id),
  db.prepare("INSERT OR IGNORE INTO pool_players(pool_id,name,password_hash,salt) SELECT m.pool_id,m.player,?,? FROM links_hosted_march_members m JOIN links_hosted_march_events e ON e.pool_id=m.pool_id WHERE m.pool_id=? AND m.account_id=? AND e.status='open'").bind(secret,secret,event.pool_id,account.id),
  db.prepare("INSERT OR IGNORE INTO links_id_members(id,pool_id,player_name,account_id,role) SELECT ?,m.pool_id,m.player,m.account_id,'player' FROM links_hosted_march_members m JOIN links_hosted_march_events e ON e.pool_id=m.pool_id WHERE m.pool_id=? AND m.account_id=? AND e.status='open'").bind(crypto.randomUUID(),event.pool_id,account.id),
  db.prepare("INSERT OR IGNORE INTO newbuild_player_access(pool_id,player_name,status) SELECT m.pool_id,m.player,'active' FROM links_hosted_march_members m JOIN links_hosted_march_events e ON e.pool_id=m.pool_id WHERE m.pool_id=? AND m.account_id=? AND e.status='open'").bind(event.pool_id,account.id)
 ]);
 const latest=await hostedMarchEvent(db,event.season);if(latest?.status!=='open')fail('The challenge is not accepting entries right now.',409);
}
export async function onRequest({request,env}){try{
 if(!['GET','POST'].includes(request.method))return json({error:'Method not allowed.'},405);
 if(request.method==='POST'&&request.headers.get('Origin')!==new URL(request.url).origin)return json({error:'Open the LINKS challenge before continuing.'},403);
 const db=env.DB;if(!db)return json({error:'Challenge service unavailable. Try again shortly.'},503);
 let b={};if(request.method==='POST'){const raw=await request.text();if(raw.length>50000)return json({error:'Request too large.'},413);try{b=JSON.parse(raw)}catch{return json({error:'Invalid request.'},400)}if(!b||typeof b!=='object'||Array.isArray(b))fail('Invalid request.');}
 const q=new URL(request.url).searchParams,rawSeason=b.season??q.get('season'),season=rawSeason===null||rawSeason===undefined?challengeSeason():Number(rawSeason);
 if(!validChallengeSeason(season))fail('Choose a valid challenge year.');
 await ensureHostedMarch(db);let event=await hostedMarchEvent(db,season);
 const admin=!!await ownerSession(request,db),account=await hostedMarchAccount(request,db);
 if(request.method==='POST'){
  if(['publish','save'].includes(b.action)){if(!admin)fail('LINKS Owner Admin sign-in required.',403);await manage(db,b,event,season);}
  else if(b.action==='join')await join(db,account,event);
  else fail('Unknown challenge action.');
  event=await hostedMarchEvent(db,season);
 }
 const member=account&&event?.pool_id?await db.prepare("SELECT m.player FROM links_hosted_march_members m JOIN pool_players p ON p.pool_id=m.pool_id AND p.name=m.player JOIN links_id_members i ON i.pool_id=m.pool_id AND i.player_name=m.player AND i.account_id=m.account_id LEFT JOIN newbuild_player_access x ON x.pool_id=m.pool_id AND x.player_name=m.player WHERE m.pool_id=? AND m.account_id=? AND COALESCE(x.status,'active')='active'").bind(event.pool_id,account.id).first():null;
 const participants=event?.pool_id?(await db.prepare('SELECT COUNT(*) n FROM links_hosted_march_members WHERE pool_id=?').bind(event.pool_id).first()).n:0;
 let enteredCount=0;if(event?.pool_id)try{enteredCount=(await db.prepare('SELECT COUNT(*) n FROM links_march_entries x JOIN links_hosted_march_members m ON m.pool_id=x.pool_id AND m.player=x.player_name WHERE x.pool_id=? AND x.season=? AND x.submitted=1').bind(event.pool_id,season).first()).n}catch(error){if(!/no such table/i.test(String(error)))throw error;}
 const config=hostedMarchConfig(event),status=event?.status||'draft',version=event?.version||0;
 return json({event:event?{id:event.pool_id,name:CHALLENGE_NAME,season,status,version,config}:null,season,config,status,version,signedIn:!!account,joined:!!member,admin,participants,enteredCount,...(member?{player:member.player}:{}),sharePath:'/new-build/march-madness.html?event=links&season='+season});
 }catch(error){return json({error:error.status?error.message:'The LINKS challenge could not finish this request. Refresh before trying again.'},error.status||503)}}
