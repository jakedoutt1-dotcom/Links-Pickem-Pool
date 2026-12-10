import {SCORE_GAMES} from './party-scoreboard.js';
import {triviaHostIdentity} from './trivia-host-identity.js';
import {ensureVenue} from './venue-scoreboard.js';
import {emailKey} from './commissioner-account.js';
import {findVenueGame} from '../../public/new-build/venue-game-catalog.mjs';
const fail=(message,status=400)=>{throw Object.assign(Error(message),{status})};
const hash=async value=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))),n=>n.toString(16).padStart(2,'0')).join('');
// Venue managers still need proof that they host the actual game room. A room
// code alone never grants ownership or permits attaching another venue's game.
export async function assertVenueRoom(db,{request,venueId,game,roomCode,roomToken=''}){
 const cfg=game==='trivia-night'?{table:'links_trivia_night_rooms'}:SCORE_GAMES[game];
 if(!cfg||findVenueGame(game)?.kind!=='room')fail('Choose an available hosted venue game.');
 const room=String(roomCode||'').trim().toUpperCase();if(!/^[A-F0-9]{10}$/.test(room))fail('Enter the 10-character room code from your host.');
 let row;try{row=await db.prepare('SELECT * FROM '+cfg.table+' WHERE '+(cfg.column||'code')+'=? AND expires>?').bind(room,Date.now()).first()}catch(error){if(!/no such table/i.test(String(error)))throw error}
 if(!row)fail('This room is unavailable or expired. Open the game and create a new room first.',404);
 let state;try{state=JSON.parse(row.state)}catch{fail('The game room could not be read. Try again.',503)}
 let host=false;
 if(game==='trivia-night'){
  const actor=await triviaHostIdentity(request,db);
  host=!!actor&&Number(actor.pool_id)===Number(row.pool_id)&&actor.player_name===row.host_name;
  if(!host&&actor?.verifiedHost&&Number(row.pool_id)>0){
   const owner=await db.prepare('SELECT email FROM links_pool_owners WHERE pool_id=?').bind(row.pool_id).first();
   const contact=await db.prepare("SELECT value FROM pool_settings WHERE pool_id=? AND key='commissioner_email'").bind(row.pool_id).first();
   host=emailKey(owner?.email||contact?.value||'')===emailKey(actor.email||'');
  }
 }else{
  const token=String(roomToken||'');if(token.length>=32&&token.length<=200){const key=await hash(token);host=game==='poker-night'&&state.hostHash?key===state.hostHash:game==='mini-golf'?state.host===key:key===(state.owner||Object.keys(state.players||{})[0])}
 }
 if(!host)fail('Open this game on the host device, then connect the room to your venue.',403);
 if(game==='poker-night'&&state.mode==='practice')fail('Create Poker Night with friends or a hosted tournament for a venue competition.');
 if(state.phase!=='lobby')fail('Connect the room while it is waiting for players, before the game starts.',409);
 await ensureVenue(db);
 const existing=await db.prepare('SELECT partner FROM links_venue_rooms WHERE game=? AND room=?').bind(game,room).first();
 if(existing&&String(existing.partner)!==String(venueId))fail('This room is already connected to another venue. Create a new room for this event.',409);
 if(!existing)await db.prepare('INSERT OR IGNORE INTO links_venue_rooms(game,room,partner,created) SELECT ?,?,?,? WHERE EXISTS(SELECT 1 FROM '+cfg.table+' WHERE '+(cfg.column||'code')+'=? AND state=? AND expires>?)').bind(game,room,String(venueId),Date.now(),room,row.state,Date.now()).run();
 const saved=await db.prepare('SELECT partner FROM links_venue_rooms WHERE game=? AND room=?').bind(game,room).first();
 if(String(saved?.partner)!==String(venueId))fail('The room was connected elsewhere. Refresh before trying again.',409);
 if(!await db.prepare('SELECT 1 AS current FROM '+cfg.table+' WHERE '+(cfg.column||'code')+'=? AND state=? AND expires>?').bind(room,row.state,Date.now()).first())fail('The game room changed. Connect it again before starting play.',409);
 return room;
}
