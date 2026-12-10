import {ensureVenueHubs,venueAccount,venueRow,venueDTO,venueRole,venueSubscription,managedRows,joinedVenueEntries,competitions,competitionRow,competitionForPool,competitionDTO,joinCompetition,venuePoolActor,VENUE_GAMES,json,fail} from '../../lib/venue-hubs.js';
export async function onRequest({request,env}){try{
 if(!['GET','POST'].includes(request.method))return json({error:'Method not allowed.'},405);if(!env.DB)return json({error:'Venue service unavailable.'},503);if(request.method==='POST'&&request.headers.get('Origin')!==new URL(request.url).origin)fail('Open the venue page before continuing.',403);
 const db=env.DB;await ensureVenueHubs(db);const account=await venueAccount(request,db),q=new URL(request.url).searchParams;let body={};
 if(request.method==='POST'){
  const raw=await request.text();if(raw.length>6000)fail('Request too large.',413);try{body=JSON.parse(raw)}catch{fail('Invalid venue request.')}if(!body||typeof body!=='object'||Array.isArray(body))fail('Invalid venue request.');if(!account)fail('Create a LINKS account or sign in to continue.',401);
  const venue=await venueRow(db,body.venue);if(!venue)fail('Venue not found.',404);
  if(body.action==='join'){const competition=await competitionRow(db,body.competition);if(!competition||competition.venue_id!==venue.venue_id)fail('Competition not found in this venue.',404);return json(await joinCompetition(request,db,venue,competition,account,body))}
  if(!venue.published||!venue.partner_active)fail('Venue not found.',404);
  if(body.action==='follow')await db.prepare('INSERT OR IGNORE INTO links_venue_followers VALUES(?,?,?)').bind(venue.venue_id,account.id,new Date().toISOString()).run();
  else if(body.action==='unfollow')await db.prepare('DELETE FROM links_venue_followers WHERE venue_id=? AND account_id=?').bind(venue.venue_id,account.id).run();else fail('Choose a venue action.');return json({ok:true,following:body.action==='follow'});
 }
 if(q.has('competition')||q.has('pool')){
  const c=q.get('competition')?await competitionRow(db,q.get('competition')):await competitionForPool(db,q.get('pool'));if(!c)fail('Competition not found.',404);
  if(q.has('pool')){const mapped=await competitionForPool(db,q.get('pool'));if(!mapped||mapped.id!==c.id)fail('Competition does not match this pool.',404)}
  const venue=await venueRow(db,c.venue_id);if(!venue)fail('Competition not found.',404);const role=await venueRole(db,venue,account);let historical=false;if(!role&&c.pool_id&&c.status!=='draft'&&account){const access=await venuePoolActor(request,db,c.pool_id);historical=!!access.actor}if(!role&&!historical&&(!venue.published||!venue.partner_active||!venueSubscription(venue).active||c.status!=='published'))fail('Competition not found.',404);
  return json({venue:venueDTO(venue,role),competition:competitionDTO(c,!!role),signedIn:!!account,role});
 }
 if(q.has('venue')){
  const venue=await venueRow(db,q.get('venue'));if(!venue)fail('Venue not found.',404);const role=await venueRole(db,venue,account),joined=(await joinedVenueEntries(db,account)).filter(c=>c.venueId===venue.venue_id);if(!role&&!joined.length&&(!venue.published||!venue.partner_active))fail('Venue not found.',404);
  const following=account?!!await db.prepare('SELECT account_id FROM links_venue_followers WHERE venue_id=? AND account_id=?').bind(venue.venue_id,account.id).first():false;
  let visible=await competitions(db,venue.venue_id,!!role);if(!role&&joined.length){const ids=new Set(joined.map(c=>c.competitionId));const paused=(await db.prepare("SELECT * FROM links_venue_competitions WHERE venue_id=? AND status='paused'").bind(venue.venue_id).all()).results||[];visible.push(...paused.filter(c=>ids.has(c.id)).map(c=>competitionDTO(c)))}
  return json({venue:venueDTO(venue,role),competitions:visible,catalog:VENUE_GAMES,signedIn:!!account,role,following});
 }
 const managed=await managedRows(db,account),joinedEntries=await joinedVenueEntries(db,account),joinedIds=new Set(joinedEntries.map(c=>c.venueId)),followed=account?(await db.prepare('SELECT venue_id FROM links_venue_followers WHERE account_id=?').bind(account.id).all()).results||[]:[],followSet=new Set(followed.map(x=>x.venue_id));let venues=[];
 for(const item of (await db.prepare('SELECT venue_id FROM links_venue_hubs ORDER BY updated_at DESC LIMIT 500').all()).results||[]){const row=await venueRow(db,item.venue_id);if(row?.published&&row.partner_active&&venueSubscription(row).active)venues.push(row)}
 const text=String(q.get('q')||'').toLowerCase().trim().slice(0,120),game=q.get('game');if(text)venues=venues.filter(v=>[v.name,v.city,v.address].join(' ').toLowerCase().includes(text));
 if(game){const ids=new Set(((await db.prepare("SELECT DISTINCT venue_id FROM links_venue_competitions WHERE game=? AND status='published'").bind(game).all()).results||[]).map(x=>x.venue_id));venues=venues.filter(v=>ids.has(v.venue_id))}
 if(q.get('mine')==='1'){const own=new Set(managed.map(v=>v.venue_id));venues=venues.filter(v=>own.has(v.venue_id)||followSet.has(v.venue_id)||joinedIds.has(v.venue_id))}
 const decorate=async row=>({...venueDTO(row,await venueRole(db,row,account)),following:followSet.has(row.venue_id),games:[...new Set((await competitions(db,row.venue_id)).map(c=>c.game))]});
 const joined=await Promise.all((await Promise.all([...joinedIds].map(id=>venueRow(db,id)))).filter(Boolean).map(async row=>({...await decorate(row),competitionPools:joinedEntries.filter(c=>c.venueId===row.venue_id).map(c=>({...c,poolId:c.poolId==null?null:String(c.poolId)}))})));
 return json({venues:await Promise.all(venues.map(decorate)),managed:await Promise.all(managed.map(decorate)),followed:await Promise.all((await Promise.all([...followSet].map(id=>venueRow(db,id)))).filter(row=>row?.published&&row.partner_active).map(decorate)),joined,signedIn:!!account,catalog:VENUE_GAMES});
 }catch(error){return json({error:error.status?error.message:'Venues could not load. Please try again.'},error.status||503)}}
