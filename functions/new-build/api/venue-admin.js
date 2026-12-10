import {ensureVenueHubs,venueAccount,managedRows,managedVenue,venueDTO,venueRole,competitions,staffList,saveHub,createCompetition,saveCompetition,changeStaff,VENUE_GAMES,json,fail} from '../../lib/venue-hubs.js';
export async function onRequest({request,env}){try{
 if(!['GET','POST'].includes(request.method))return json({error:'Method not allowed.'},405);if(!env.DB)return json({error:'Venue service is unavailable.'},503);if(request.method==='POST'&&request.headers.get('Origin')!==new URL(request.url).origin)fail('Open your venue dashboard before continuing.',403);
 const db=env.DB;await ensureVenueHubs(db);const account=await venueAccount(request,db);if(!account)fail('Sign in with your LINKS account to manage your venue.',401);
 let body={};if(request.method==='POST'){const raw=await request.text();if(raw.length>40000)fail('Venue update is too large.',413);try{body=JSON.parse(raw)}catch{fail('Invalid venue update.')}if(!body||typeof body!=='object'||Array.isArray(body))fail('Invalid venue update.')}
 let rows=await managedRows(db,account),id=body.venue||new URL(request.url).searchParams.get('venue')||rows[0]?.venue_id;
 if(!id){if(request.method==='POST')fail('Create your venue profile first.',404);return json({venues:[],venue:null,competitions:[],catalog:VENUE_GAMES,role:null,staff:[]})}
 let manager=await managedVenue(request,db,id);if(!manager)fail('You can only manage your own venue.',403);let competitionId;
 if(request.method==='POST'){
  if(body.action==='save-hub')await saveHub(db,manager,body);
  else if(body.action==='create-competition')competitionId=await createCompetition(db,manager,body,request);
  else if(body.action==='save-competition')await saveCompetition(db,manager,body,request);
  else if(['add-staff','remove-staff'].includes(body.action))await changeStaff(db,manager,body);
  else fail('Choose a venue action.');manager=await managedVenue(request,db,id);rows=await managedRows(db,account);
 }
 return json({ok:true,...(competitionId?{competitionId}:{}),venues:await Promise.all(rows.map(async row=>venueDTO(row,await venueRole(db,row,account)))),venue:manager.venue,competitions:await competitions(db,manager.row.venue_id,true),catalog:VENUE_GAMES,role:manager.role,staff:await staffList(db,manager.row)});
 }catch(error){return json({error:error.status?error.message:/UNIQUE constraint.*slug/i.test(String(error))?'That venue link is already in use. Choose another link.':'Your venue update could not finish. Refresh before trying again.'},error.status||(/UNIQUE constraint.*slug/i.test(String(error))?409:503))}}
