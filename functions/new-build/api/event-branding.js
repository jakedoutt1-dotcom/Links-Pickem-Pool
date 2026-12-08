import {poolFor,sessionFor} from '../../lib/college.js';
import {poolGameKeys} from '../../lib/pool-games.js';
import {ownerSession} from '../../lib/owner-auth.js';
import {challengeSeason,validChallengeSeason,defaultChallengeConfig,validateChallengeConfig} from '../../../public/new-build/march-challenge-core.mjs';
const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
const fail=(message,status=400)=>{throw Object.assign(new Error(message),{status})};
export function eventBrandingSeason(game,now=new Date()){return game==='march'?challengeSeason(now):now.getFullYear()-(now.getMonth()<2?1:0)}
export async function onRequest({request,env}){try{
 if(!['GET','POST'].includes(request.method))return json({error:'Method not allowed.'},405);
 if(request.method==='POST'&&request.headers.get('Origin')!==new URL(request.url).origin)return json({error:'Open this pool before saving event details.'},403);
 const db=env.DB;if(!db)return json({error:'Pool service unavailable.'},503);
 let b={};if(request.method==='POST'){const raw=await request.text();if(raw.length>65000)return json({error:'Request too large.'},413);try{b=JSON.parse(raw)}catch{return json({error:'Invalid request.'},400)}if(!b||typeof b!=='object'||Array.isArray(b))fail('Invalid request.');}
 const q=new URL(request.url).searchParams,game=String(b.game??q.get('game')??'');if(!['playoff','march'].includes(game))fail('Choose NFL Playoffs or March Madness.');
 const value=b.season??q.get('season'),season=value===undefined||value===null?eventBrandingSeason(game):Number(value);if(!validChallengeSeason(season))fail('Choose a valid event year.');
 const pool=await poolFor(db,b.pool??q.get('pool'));if(!pool)fail('Pool not found.',404);
 const session=await sessionFor(request,db,pool.id),owner=!!await ownerSession(request,db);if(!owner&&!session)fail('Sign in to this pool to view its event details.',401);
 if(session?.role!=='admin'&&!owner){if(!await db.prepare('SELECT name FROM pool_players WHERE pool_id=? AND lower(name)=lower(?)').bind(pool.id,session.player_name||'').first())fail('This player is no longer on the pool roster.',403);try{const access=await db.prepare('SELECT status FROM newbuild_player_access WHERE pool_id=? AND player_name=?').bind(pool.id,session.player_name).first();if(access?.status==='pending')fail('This pool access is not active.',403)}catch(error){if(!/no such table/i.test(String(error)))throw error;}}
 if(!(await poolGameKeys(db,pool.id)).includes(game))fail('This game is not active in the selected pool.',403);
 if(game==='march'){let hosted=null;try{hosted=await db.prepare('SELECT season FROM links_hosted_march_events WHERE pool_id=?').bind(pool.id).first()}catch(error){if(!/no such table/i.test(String(error)))throw error;}if(hosted)fail('Manage the public LINKS March Challenge in its dedicated owner screen.',409);}
 const key='event_branding_'+game+'_'+season,canManage=owner||session?.role==='admin';
 if(request.method==='POST'){
  if(!canManage)fail('This pool commissioner or LINKS Owner Admin must save event details.',403);
  if(b.action!==undefined&&b.action!=='save')fail('Unknown event details action.');
  if(!Number.isInteger(b.version)||b.version<0)fail('Reload event details before saving.',409);
  const config=validateChallengeConfig(b.config),value=JSON.stringify({version:b.version+1,config});
  const result=await db.prepare("INSERT INTO pool_settings(pool_id,key,value) SELECT ?,?,? WHERE ?=0 OR EXISTS(SELECT 1 FROM pool_settings WHERE pool_id=? AND key=?) ON CONFLICT(pool_id,key) DO UPDATE SET value=excluded.value WHERE CAST(json_extract(pool_settings.value,'$.version') AS INTEGER)=?").bind(pool.id,key,value,b.version,pool.id,key,b.version).run();
  if(!result.meta?.changes)fail('Event details changed in another tab. Reload before saving.',409);
 }
 const stored=await db.prepare('SELECT value FROM pool_settings WHERE pool_id=? AND key=?').bind(pool.id,key).first(),state=stored?JSON.parse(stored.value):{version:0,config:defaultChallengeConfig()};
 if(!Number.isInteger(state.version)||state.version<0)throw Error('Invalid stored branding version');
 return json({pool,game,season,version:state.version,config:validateChallengeConfig(state.config),configured:!!stored,canManage,canInvite:session?.role==='admin'});
 }catch(error){return json({error:error.status?error.message:'Event details could not be loaded or saved. Refresh and try again.'},error.status||503)}}
