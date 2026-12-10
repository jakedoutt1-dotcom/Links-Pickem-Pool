import {commissionerSession} from './commissioner-auth.js';
import {competitionForPool,venuePoolActor} from './venue-hubs.js';
// A narrow adapter for game setup endpoints. Existing private-pool authorization
// stays in its original helper; venue authority is verified without stored roles.
export async function venueGameAdminSession(request,db,pool,game=null){
 const token=(request.headers.get('authorization')||'').replace(/^Bearer /,'');
 if(!token)return commissionerSession(request,db,pool);
 const stored=await db.prepare('SELECT pool_id,expires_at FROM pool_sessions WHERE token=?').bind(token).first();
 const competition=stored&&await competitionForPool(db,stored.pool_id);
 if(!competition?.id||!competition?.venue_id||!competition?.game)return commissionerSession(request,db,pool);
 if(pool!=null&&String(stored.pool_id)!==String(pool)||game&&competition.game!==game)return null;
 const scoped=await venuePoolActor(request,db,stored.pool_id);
 if(scoped.actor?.role!=='admin')return null;
 if(!['GET','HEAD'].includes(request.method)&&(!scoped.canWrite||request.headers.get('Origin')!==new URL(request.url).origin))return null;
 return scoped.actor;
}
export const nflGameAdminSession=(request,db,pool)=>venueGameAdminSession(request,db,pool,'nfl');
