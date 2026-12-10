import {venuePoolActor,competitionForPool} from './venue-hubs.js';
const response=(error,status=403,extra={})=>Response.json({error,...extra},{status,headers:{'Cache-Control':'no-store'}});
const independent=new Set(['venue-hubs','venue-admin','venue-service','venue-manager','venue-scoreboard','venue-leaderboard','event-branding','player-account','login-transition','account','links-admin','partners','partner-logo','pool-switcher','logout','game-room','game-feedback','game-invites','party-grants','party-pack','party-scoreboard','host-question-sets','poker-night','poker-profile','poker-avatar','trivia-night','trivia-rally','million-point','friend-challenge','daily-shot','mini-golf','circuit-rush','daily-challenge','football-trivia','captain-clash','check-please','dead-air','last-alibi','mystery-phone','say-what','sketchy-business','home-session','goal-line-score','playmaker-ai','playmaker-public','playmaker-odds','playmaker-logos','live-scores','golf-schedule','nascar-schedule','email-status']);
const normalize=value=>{const game=String(value||'').trim().toLowerCase();return ({'nfl pick’em':'nfl',"nfl pick'em":'nfl','nfl pickem':'nfl','college pick’em':'college',"college pick'em":'college','march madness':'march','golf':'masters','home-run':'homerun','game 33':'33','super bowl props':'props','playoffs':'playoff'}[game]||game)};
// Fixed game endpoints cannot be repurposed by supplying a different game query.
export function venueRouteGame(path,url,body={}){
 const first=path.split('/')[0],value=body.gameType||body.game||url.searchParams.get('gameType')||url.searchParams.get('game');
 if(['cfp','college','march','nba','nhl','mlb','nascar','masters','squares','fantasy','dynasty','33'].includes(first))return first;
 if(first==='home-run')return 'homerun';if(first==='game33')return '33';
 if(['pool-format','event-pool','game-settings','special'].includes(first)||path==='admin/game-settings'||/^admin\/special-/.test(path))return normalize(value);
 if(['football','picks','projection-picks'].includes(first))return normalize(value||'nfl');
 if(first.startsWith('nfl-')||['compare-picks','standings-v649','season-standings','my-nfl-projection','projection','correction-review'].includes(first))return 'nfl';
 if(['scores','standings','compare','pick-page','paid','market','default-week','lock-status','college-selection','college-player-lock','college-candidates','college-top25-scores'].includes(first)||['admin/results','admin/lock','admin/finalize','admin/unfinalize','admin/correction','admin/college-games'].includes(path))return first.startsWith('college-')||path==='admin/college-games'||/college/i.test(body.sport||url.searchParams.get('sport')||'')?'college':'nfl';
 return null;
}
async function optionalFirst(db,sql,...args){try{return await db.prepare(sql).bind(...args).first()}catch(error){if(/no such table/i.test(String(error)))return null;throw error}}
// Verify venue identity and service entitlement only for pool APIs. Multiplayer
// rooms and arcade APIs authenticate their own seats/hosts, independently of a
// stale pool Bearer retained in the browser after playing another competition.
export async function venueRequestGuard(request,env){
 if(!env.DB||request.method==='OPTIONS')return null;const db=env.DB,url=new URL(request.url),path=url.pathname.replace(/^\/(?:new-build\/)?api\//,'').replace(/\/$/,'').replace(/\.js$/,'');
 if(independent.has(path.split('/')[0]))return null;
 let body={};if(!['GET','HEAD'].includes(request.method))try{const parsed=await request.clone().json();if(parsed&&typeof parsed==='object'&&!Array.isArray(parsed))body=parsed}catch{}
 const refs=[url.searchParams.get('pool'),body.pool,body.poolId,body.poolCode];if(/^(?:login|admin-login|signup|register|join)$/.test(path))refs.push(body.code);
 const token=(request.headers.get('authorization')||'').replace(/^Bearer /,''),session=token?await optionalFirst(db,'SELECT * FROM pool_sessions WHERE token=? AND expires_at>?',token,new Date().toISOString()):null,ids=new Set();
 for(const raw of refs.filter(value=>value!==null&&value!==undefined&&value!=='')){const pool=await optionalFirst(db,'SELECT id FROM pools WHERE CAST(id AS TEXT)=? OR upper(code)=upper(?)',String(raw),String(raw));if(pool)ids.add(Number(pool.id))}
 if(session)ids.add(Number(session.pool_id));
 // Old invite tokens hide their pool ID. Resolve them before allowing legacy
 // handlers to create a password account or a paid/unlock row in a venue pool.
 if(['invite','invite/join','qr-invite'].includes(path)){
  const invite=body.qr||url.searchParams.get('qr')||body.token||url.searchParams.get('token');
  if(invite){for(const sql of ['SELECT pool_id FROM pool_invites WHERE token=?','SELECT pool_id FROM pool_qr_invites WHERE token=?','SELECT p.pool_id FROM links_partner_invites i JOIN links_partners p ON p.id=i.partner_id WHERE i.token=?']){const row=await optionalFirst(db,sql,String(invite));if(row)ids.add(Number(row.pool_id))}}
 }
 for(const pool of ids){const competition=await competitionForPool(db,pool);if(!competition)continue;const venueUrl='/new-build/venue-hub.html?'+new URLSearchParams({venue:competition.venue_id}),extra={venueUrl};
  if(/^(?:login|admin-login|signup|register|join|invite(?:\/join)?|qr-invite|player-setup(?:\/complete)?)$/.test(path)||/^admin\/(?:invite|text-invite|player-setup-invite)$/.test(path))return response('Join this competition from its venue hub with your LINKS account.',409,{...extra,code:'VENUE_HUB_JOIN_REQUIRED'});
  const scoped=await venuePoolActor(request,db,pool,session);if(!scoped.actor)return response(scoped.error||'Join this competition from its venue hub.',401,{...extra,code:'VENUE_ACCOUNT_REQUIRED'});
  const game=venueRouteGame(path,url,body);if(game!==null&&game!==normalize(competition.game))return response('This game does not belong to this venue competition. Open the game from its venue hub.',409,{...extra,code:'VENUE_GAME_MISMATCH'});
  if(['GET','HEAD'].includes(request.method))continue;
  if(request.headers.get('Origin')!==url.origin)return response('Open this venue game on LINKS before making changes.');
  if(!scoped.canWrite)return response(scoped.error||'This venue competition is paused. Saved entries are unchanged.',403,{...extra,code:'VENUE_SERVICE_PAUSED'});
  if(/^(?:payment(?:\/|$)|admin\/payment|squares\/paid$|nfl-player-access$|testing-access$|access-default$|password$|pool-password-recovery$|delete-player$|pool-games$|pool-manifest$|admin\/(?:player|transfer-commissioner|pool-games|game-instance)$)/.test(path)||['playerAccess','access','setPassword','resetPassword','bulkAddPlayers','paid'].includes(body.action))return response('Venue players join and play free with their LINKS accounts. Manage games and prizes from the venue hub.',409,{...extra,code:'VENUE_INCLUDED'});
  if((path==='squares/boards'||path==='pool-format'&&game==='squares'&&body.action==='boards')&&Number(body.price)>0)return response('Venue squares are free for players. Add venue-provided prizes in Manage Venue.',409,{...extra,code:'VENUE_INCLUDED'});
  if(path==='admin/settings'&&(Number(body.fee)>0||Number(body.potContribution)>0||body.paypal||body.venmo||body.cashapp))return response('Venue competitions are free for players. Add venue-provided prizes in Manage Venue.',409,{...extra,code:'VENUE_INCLUDED'});
 }
 return null;
}
