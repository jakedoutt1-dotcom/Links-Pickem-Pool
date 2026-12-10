import {ownerSession} from '../../lib/owner-auth.js';
import {ensureVenueHubs,venueDTO,json,fail} from '../../lib/venue-hubs.js';
// Billing remains unconfigured until the owner chooses a price and confirms
// PayPal. Free pilot trials are explicit owner operations, never purchases.
export async function onRequest({request,env}){try{
 if(!env.DB)return json({error:'Venue service is unavailable.'},503);if(!['GET','POST'].includes(request.method))return json({error:'Method not allowed.'},405);
 if(!await ownerSession(request,env.DB))return json({error:'Sign in to LINKS Owner Admin.'},401);
 if(request.method==='POST'&&request.headers.get('Origin')!==new URL(request.url).origin)return json({error:'Open LINKS Owner Admin before making changes.'},403);
 const db=env.DB;await ensureVenueHubs(db);
 if(request.method==='POST'){
  const raw=await request.text();if(raw.length>3000)throw fail('Request too large.',413);let body;try{body=JSON.parse(raw)}catch{throw fail('Invalid venue service request.')}
  if(!body||typeof body!=='object'||Array.isArray(body))throw fail('Invalid venue service request.');if(body.confirm!==true)throw fail('Confirm the venue service change.');if(!Number.isInteger(body.version)||body.version<0||!['trial','pause'].includes(body.action))throw fail('Choose a free pilot trial or pause.');
  const row=await db.prepare('SELECT * FROM links_venue_hubs WHERE venue_id=?').bind(String(body.venue||'')).first();if(!row)throw fail('Venue hub not found.',404);if(row.version!==body.version)throw fail('Venue details changed. Refresh before continuing.',409);
  let expires=row.service_expires_at,status='paused';if(body.action==='trial'){if(!Number.isInteger(body.days)||body.days<1||body.days>90)throw fail('Choose 1–90 free trial days.');if(row.service_status==='active')throw fail('Manage an active paid subscription through its billing provider.',409);status='trial';expires=new Date(Date.now()+body.days*86400000).toISOString()}
  const saved=await db.prepare('UPDATE links_venue_hubs SET service_status=?,service_expires_at=?,version=version+1,updated_at=? WHERE venue_id=? AND version=?').bind(status,expires,new Date().toISOString(),row.venue_id,body.version).run();if(!saved.meta?.changes)throw fail('Venue service changed. Refresh before trying again.',409);
 }
 const rows=(await db.prepare('SELECT h.*,p.name,p.logo,p.address,p.website,p.offer,p.active AS partner_active FROM links_venue_hubs h JOIN links_partners p ON p.id=h.venue_id ORDER BY p.name').all()).results||[];
 return json({venues:rows.map(row=>venueDTO(row)),billing:{provider:'paypal',configured:false,checkoutReady:false,price:null},message:'Monthly PayPal billing is not active. Choose the price and confirm the receiving account before enabling checkout.'});
}catch(error){return json({error:error.status?error.message:'Venue service could not load. Please try again.'},error.status||503)}}
