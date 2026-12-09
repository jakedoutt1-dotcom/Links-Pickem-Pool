import {hostedMarchActor} from '../../lib/hosted-march.js';
import {loadOfficialPairing} from '../../lib/march-official-pairing.js';
import {poolFor,sessionFor} from '../../lib/college.js';
import {poolGameKeys} from '../../lib/pool-games.js';
import {tournamentFeed,createTournament,refreshResults,ensureSchema} from '../../lib/march.js';
import {cleanPicks,validTie,rankEntries,scoreBracket} from '../../../public/new-build/march-core.mjs';
const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
const fail=(message,status=400)=>Object.assign(Error(message),{status});
const entryOf=row=>row?{player:row.player_name,picks:JSON.parse(row.picks_json),tie:row.tie,winningTie:row.winning_tie??null,submitted:!!row.submitted,version:row.version,savedAt:row.updated_at}:null;
export async function onRequest({request,env}) {
  if(!['GET','POST'].includes(request.method))return json({error:'Method not allowed.'},405);
  const db=env.DB;if(!db)return json({error:'Pool service unavailable.'},503);
  try {
    const q=new URL(request.url).searchParams;
    let b={};if(request.method==='POST')try{b=await request.json()}catch{throw fail('Invalid request.')}
    const pool=await poolFor(db,b.pool||q.get('pool'));if(!pool)throw fail('Pool not found.',404);
    const hosted=await hostedMarchActor(request,db,pool.id);
    const session=hosted.hosted?hosted.actor:await sessionFor(request,db,pool.id);if(!session)throw fail(hosted.hosted?'Sign in with your LINKS account and join this challenge.':'Sign in to this pool to continue.',401);
    const season=Number(b.season||q.get('season'));
    if(!Number.isInteger(season)||season<2025||season>new Date().getFullYear()+1)throw fail('Choose a valid tournament year.');
    if(hosted.hosted&&Number(hosted.season)!==season)throw fail('Choose this LINKS challenge tournament year.');
    await ensureSchema(db);
    let stored=await db.prepare('SELECT * FROM links_march_tournaments WHERE pool_id=? AND season=?').bind(pool.id,season).first();
    let tournament=stored?JSON.parse(stored.definition):null;
    if(!(await poolGameKeys(db,pool.id)).includes('march'))throw fail('March Madness is not active in this pool.',403);
    if(request.method==='POST'&&b.action==='publish')throw fail('The official tournament opens automatically. Manual field and pairing changes are disabled.',409);
    let warning='',feed=null;
    if(!tournament||request.method==='GET')try{
      feed=await tournamentFeed(season);
      if(!tournament&&feed.ready){const pairing=await loadOfficialPairing(season);if(pairing){
        const next=createTournament(feed,season,pairing);
        await db.prepare('INSERT OR IGNORE INTO links_march_tournaments(pool_id,season,definition,lock_at,revision) VALUES(?,?,?,?,1)').bind(pool.id,season,JSON.stringify(next),next.lockAt).run();
        stored=await db.prepare('SELECT * FROM links_march_tournaments WHERE pool_id=? AND season=?').bind(pool.id,season).first();tournament=JSON.parse(stored.definition);
      }}
      if(tournament){
        if(!feed.ready)throw Error('Tournament feed is incomplete.');
        // Keep a durable score snapshot for outages, without changing the
        // frozen field, deadline or the revision used by saved entries.
        if(!tournament.checkedAt||Date.parse(feed.checkedAt)>=Date.parse(tournament.checkedAt)){
          const refreshed=refreshResults(tournament,feed.events);
          if(refreshed.preserved.length)warning='Some live results are temporarily incomplete. Previously confirmed finals are preserved.';
          tournament={...tournament,results:refreshed.results,checkedAt:feed.checkedAt};
          const definition=JSON.stringify(tournament);
          if(definition!==stored.definition){
            const update=await db.prepare('UPDATE links_march_tournaments SET definition=? WHERE pool_id=? AND season=? AND revision=? AND definition=?').bind(definition,pool.id,season,stored.revision,stored.definition).run();
            if(!update.meta?.changes){
              const latest=await db.prepare('SELECT definition FROM links_march_tournaments WHERE pool_id=? AND season=?').bind(pool.id,season).first();
              if(latest)tournament=JSON.parse(latest.definition);
            }
          }
        }
      }
    }catch{warning=tournament?'Live results are temporarily unavailable. Showing the last confirmed tournament snapshot.':'Tournament data is temporarily unavailable. LINKS will check again automatically; no commissioner setup is needed.';}
    const deadlinePassed=!!stored&&Date.now()>=Date.parse(stored.lock_at);
    const closed=deadlinePassed||(hosted.hosted&&hosted.status!=='open');
    if(request.method==='GET') {
      const own=await db.prepare('SELECT * FROM links_march_entries WHERE pool_id=? AND season=? AND player_name=?').bind(pool.id,season,session.player_name||'').first();
      const count=await db.prepare('SELECT COUNT(*) AS total FROM links_march_entries WHERE pool_id=? AND season=? AND submitted=1').bind(pool.id,season).first();
      let rows=[];
      if(deadlinePassed&&tournament) {
        const all=(await db.prepare('SELECT * FROM links_march_entries WHERE pool_id=? AND season=? AND submitted=1').bind(pool.id,season).all()).results||[];
        rows=rankEntries(all.map(entryOf),tournament.games,tournament.results);
      }
      const entry=entryOf(own);
      return json({pool,season,role:session.role,player:session.player_name,hostView:!!session.viewOnly,eventStatus:hosted.hosted?hosted.status:null,canSave:hosted.hosted?hosted.canSave:true,tournament,revision:stored?.revision||0,closed,serverNow:new Date().toISOString(),entry,stats:entry&&tournament?scoreBracket(tournament.games,entry.picks,tournament.results):null,submittedCount:count?.total||0,rows,warning});
    }
    if(b.action!=='save')throw fail('Unknown bracket action.');
    if(hosted.hosted&&!hosted.canSave)throw fail(session.viewOnly?'The LINKS host view cannot submit a bracket. Join separately with your player account.':'The LINKS challenge is not accepting bracket changes right now.',403);
    if((hosted.hosted||b.expectedPlayer!==undefined)&&b.expectedPlayer!==session.player_name)throw fail('Your signed-in player changed. Reload this bracket before saving; your saved brackets are unchanged.',409);
    if(!tournament)throw fail('The official tournament field and regional paths are not available yet. The bracket opens automatically when they are confirmed.',409);
    if(closed)throw fail('Brackets locked at the first Round of 64 tip-off.',403);
    if(!session.player_name)throw fail('Sign in as a pool player to save a bracket.',403);
    const member=await db.prepare('SELECT name FROM pool_players WHERE pool_id=? AND lower(name)=lower(?)').bind(pool.id,session.player_name).first();
    if(!member)throw fail('You are not on this pool roster.',403);
    if(!b.picks||typeof b.picks!=='object'||Array.isArray(b.picks)||Object.keys(b.picks).length>63)throw fail('Invalid bracket.');
    const picks=cleanPicks(tournament.games,b.picks);
    if(Object.keys(picks).length!==Object.keys(b.picks).length)throw fail('A selection does not follow the tournament bracket. Refresh and try again.');
    const tie=b.tie===null?null:b.tie;
    const winningTie=b.winningTie??null;
    if(winningTie!==null&&(!validTie(winningTie)||tie===null||winningTie>tie))throw fail('Enter a winning-team score no greater than the combined score.');
    if(tie!==null&&!validTie(tie))throw fail('Enter a whole-number championship combined score from 0 to 400.');
    if(typeof b.submitted!=='boolean')throw fail('Choose draft or submit.');
    if(b.submitted&&(Object.keys(picks).length!==63||!validTie(tie)||!validTie(winningTie)))throw fail('Complete all 63 picks and both championship score predictions before submitting.');
    if(!Number.isInteger(b.version)||b.version<0||b.revision!==stored.revision)throw fail('Your bracket changed in another tab. Reload before saving.',409);
    const now=new Date().toISOString();
    const result=await db.prepare("INSERT INTO links_march_entries(pool_id,season,player_name,picks_json,tie,winning_tie,submitted,version,updated_at) SELECT ?,?,?,?,?,?,?,1,? WHERE EXISTS(SELECT 1 FROM links_march_tournaments WHERE pool_id=? AND season=? AND revision=? AND julianday(lock_at)>julianday('now')) AND (?=0 OR EXISTS(SELECT 1 FROM links_hosted_march_events WHERE pool_id=? AND season=? AND status='open')) AND (?=0 OR EXISTS(SELECT 1 FROM links_march_entries WHERE pool_id=? AND season=? AND player_name=?)) ON CONFLICT(pool_id,season,player_name) DO UPDATE SET picks_json=excluded.picks_json,tie=excluded.tie,winning_tie=excluded.winning_tie,submitted=excluded.submitted,version=links_march_entries.version+1,updated_at=excluded.updated_at WHERE links_march_entries.version=?").bind(pool.id,season,member.name,JSON.stringify(picks),tie,winningTie,b.submitted?1:0,now,pool.id,season,stored.revision,hosted.hosted?1:0,pool.id,season,b.version,pool.id,season,member.name,b.version).run();
    if(!result.meta?.changes)throw fail('The deadline passed or another tab saved newer picks. Reload; your saved bracket was not overwritten.',409);
    return json({success:true,version:b.version+1,submitted:b.submitted,savedAt:now});
  }catch(e){return json({error:e.status?e.message:'March Madness data is unavailable. Please try again; saved brackets are unchanged.'},e.status||503)}
}
