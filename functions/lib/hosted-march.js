import {ensureIdentity,identitySession} from './player-identity.js';
import {ownerSession} from './owner-auth.js';
import {defaultChallengeConfig} from '../../public/new-build/march-challenge-core.mjs';
export async function ensureHostedMarch(db){await db.batch([
 db.prepare("CREATE TABLE IF NOT EXISTS links_hosted_march_events(season INTEGER PRIMARY KEY,pool_id INTEGER UNIQUE,status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','open','closed')),config_json TEXT NOT NULL,version INTEGER NOT NULL DEFAULT 0,created_at TEXT NOT NULL,updated_at TEXT NOT NULL)"),
 db.prepare('CREATE TABLE IF NOT EXISTS links_hosted_march_members(pool_id INTEGER NOT NULL,account_id TEXT NOT NULL,player TEXT NOT NULL COLLATE NOCASE,created_at TEXT NOT NULL,PRIMARY KEY(pool_id,account_id),UNIQUE(pool_id,player))'),
 db.prepare('CREATE TRIGGER IF NOT EXISTS links_hosted_march_member_rename AFTER UPDATE OF name ON pool_players BEGIN UPDATE links_hosted_march_members SET player=NEW.name WHERE pool_id=OLD.pool_id AND player=OLD.name; END'),
 db.prepare('CREATE TRIGGER IF NOT EXISTS links_hosted_march_member_remove AFTER DELETE ON pool_players BEGIN DELETE FROM links_hosted_march_members WHERE pool_id=OLD.pool_id AND player=OLD.name; END')
]);}
export async function hostedMarchEvent(db,season){await ensureHostedMarch(db);return db.prepare('SELECT e.*,p.name FROM links_hosted_march_events e LEFT JOIN pools p ON p.id=e.pool_id WHERE e.season=?').bind(season).first()}
export function hostedMarchConfig(event){return event?JSON.parse(event.config_json):defaultChallengeConfig()}
export async function hostedMarchAccount(request,db){if(!['GET','HEAD'].includes(request.method)&&request.headers.get('Origin')!==new URL(request.url).origin)return null;if(!(request.headers.get('cookie')||'').includes('__Host-links_identity='))return null;await ensureIdentity(db);return identitySession(request,db)}
// Hosted pools never fall back to a pool password/session, including after closure.
export async function hostedMarchActor(request,db,poolId,season){
 await ensureHostedMarch(db);const event=await db.prepare('SELECT season,status FROM links_hosted_march_events WHERE pool_id=?').bind(poolId).first();if(!event)return {hosted:false};
 const state={hosted:true,season:event.season,status:event.status,actor:null,canSave:false};
 if(season!==undefined&&Number(season)!==Number(event.season))return state;
 if(await ownerSession(request,db))return {...state,actor:{pool_id:Number(poolId),player_name:'',role:'admin',isHosted:true,viewOnly:true}};
 const account=await hostedMarchAccount(request,db);if(!account)return state;
 const member=await db.prepare("SELECT m.player FROM links_hosted_march_members m JOIN pool_players p ON p.pool_id=m.pool_id AND p.name=m.player JOIN links_id_members i ON i.pool_id=m.pool_id AND i.player_name=m.player AND i.account_id=m.account_id LEFT JOIN newbuild_player_access x ON x.pool_id=m.pool_id AND x.player_name=m.player WHERE m.pool_id=? AND m.account_id=? AND COALESCE(x.status,'active')='active'").bind(poolId,account.id).first();
 return member?{...state,actor:{pool_id:Number(poolId),player_name:member.player,role:'player',isHosted:true,viewOnly:false},canSave:event.status==='open'}:state;
}
