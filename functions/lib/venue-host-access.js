import {competitionRow,venueRow,venueRole,venueSubscription,venueAccount} from './venue-hubs.js';
import {findVenueGame} from '../../public/new-build/venue-game-catalog.mjs';
// A context header identifies which entitlement to check; it never grants one.
// Existing personal/guest requests without this header do no venue database work.
export async function venueHostAccess(request,db,expectedGame=null){
 const id=request.headers.get('x-links-venue-competition');if(!id||!db||id.length>80)return null;
 const origin=new URL(request.url);if(!['GET','HEAD'].includes(request.method)&&request.headers.get('Origin')!==origin.origin)return null;
 const game=expectedGame||origin.pathname.split('/').pop().replace(/\.js$/,'');if(findVenueGame(game)?.kind!=='room')return null;
 let competition;try{competition=await competitionRow(db,id)}catch(error){if(/no such table: (?:\w+\.)?links_venue_competitions/i.test(String(error)))return null;throw error}
 if(!competition||competition.game!==game||!['draft','published'].includes(competition.status))return null;
 const venue=await venueRow(db,competition.venue_id);if(!venue||!venueSubscription(venue).active)return null;
 const account=await venueAccount(request,db);if(!account||!await venueRole(db,venue,account))return null;
 return {active:true,venueIncluded:true,venueId:venue.venue_id,competitionId:competition.id,game,accountId:account.id,email:account.email};
}
