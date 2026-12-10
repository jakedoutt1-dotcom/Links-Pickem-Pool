import {includedVenuePlayers,venueWriteGuardSQL} from './venue-hubs.js';
import {loadOfficialField} from './cfp-auto-field.js';
import {validateBracket,bracketClosed,bracketStandings} from '../../public/new-build/cfp-bracket-core.mjs';
const fail=(message,status=400)=>Object.assign(Error(message),{status});
export function cfpSaveAccess(actor,pool,season,player){return actor?.venueIncluded===true?{sql:venueWriteGuardSQL,args:[pool,player,String(actor.venueAccountId||'')]}:{sql:'EXISTS(SELECT 1 FROM links_cfp_access WHERE pool_id=? AND season=? AND player=? AND unlocked=1)',args:[pool,season,player]}}
export async function bracketState({db,pool,season,member,actor,games,b,post,available,hosted=false}){
 await db.batch([
  db.prepare('CREATE TABLE IF NOT EXISTS links_cfp_bracket_config(pool_id INTEGER,season INTEGER,teams TEXT NOT NULL,deadline TEXT NOT NULL,locked INTEGER NOT NULL DEFAULT 0,revision INTEGER NOT NULL DEFAULT 1,PRIMARY KEY(pool_id,season))'),
  db.prepare('CREATE TABLE IF NOT EXISTS links_cfp_brackets(pool_id INTEGER,season INTEGER,player TEXT,picks TEXT NOT NULL,guess INTEGER,winning_guess INTEGER,submitted INTEGER NOT NULL DEFAULT 0,version INTEGER NOT NULL DEFAULT 1,saved_at TEXT NOT NULL,PRIMARY KEY(pool_id,season,player))')
 ]);
 // Add the second prediction without modifying existing picks or submission state.
 const columns=(await db.prepare('PRAGMA table_info(links_cfp_brackets)').all()).results||[];
 if(!columns.some(column=>column.name==='winning_guess')){try{await db.prepare('ALTER TABLE links_cfp_brackets ADD COLUMN winning_guess INTEGER').run()}catch(error){const latest=(await db.prepare('PRAGMA table_info(links_cfp_brackets)').all()).results||[];if(!latest.some(column=>column.name==='winning_guess'))throw error;}}
 let config=await db.prepare('SELECT * FROM links_cfp_bracket_config WHERE pool_id=? AND season=?').bind(pool,season).first();if(config)config={...config,teams:JSON.parse(config.teams)};
 if(!config&&available){const field=await loadOfficialField(games,season);if(field){
  await db.prepare('INSERT OR IGNORE INTO links_cfp_bracket_config(pool_id,season,teams,deadline) VALUES(?,?,?,?)').bind(pool,season,JSON.stringify(field.teams),field.deadline).run();
  const row=await db.prepare('SELECT * FROM links_cfp_bracket_config WHERE pool_id=? AND season=?').bind(pool,season).first();config={...row,teams:JSON.parse(row.teams)};
 }}
 const closed=bracketClosed(config,games);
 if(config&&closed&&!config.locked){await db.prepare('UPDATE links_cfp_bracket_config SET locked=1 WHERE pool_id=? AND season=?').bind(pool,season).run();config.locked=1;}
 if(post){
  if(!available)throw fail('Refresh the playoff schedule before saving. Your saved bracket is unchanged.',503);
  if(b.action==='bracketSetup')throw fail('The official bracket opens automatically. Manual seed changes are disabled.',409);
  if(b.action!=='bracketSave')throw fail('Unknown bracket action.');
  if(!config||closed)throw fail('The entire bracket is locked, or the official field has not been published.',409);
  if(typeof b.submit!=='boolean'||!Number.isInteger(b.version)||!Number.isInteger(b.revision))throw fail('Refresh your bracket before saving.',409);
  let picks;try{picks=validateBracket(b.picks,config.teams,b.guess,b.submit,b.winningGuess??null)}catch(error){throw fail(error.message)}
  const access=cfpSaveAccess(actor,pool,season,member.name);
  const r=await db.prepare("INSERT INTO links_cfp_brackets(pool_id,season,player,picks,guess,winning_guess,submitted,version,saved_at) SELECT ?,?,?,?,?,?,?,1,? WHERE "+access.sql+" AND EXISTS(SELECT 1 FROM links_cfp_bracket_config WHERE pool_id=? AND season=? AND revision=? AND locked=0 AND julianday(deadline)>julianday('now')) AND NOT EXISTS(SELECT 1 FROM links_cfp_games WHERE season=? AND locked=1) AND (?=0 OR EXISTS(SELECT 1 FROM links_cfp_brackets WHERE pool_id=? AND season=? AND player=? AND version=?)) ON CONFLICT(pool_id,season,player) DO UPDATE SET picks=excluded.picks,guess=excluded.guess,winning_guess=excluded.winning_guess,submitted=excluded.submitted,version=links_cfp_brackets.version+1,saved_at=excluded.saved_at WHERE links_cfp_brackets.version=?").bind(pool,season,member.name,JSON.stringify(picks),b.guess,b.winningGuess??null,b.submit?1:0,new Date().toISOString(),...access.args,pool,season,b.revision,season,b.version,pool,season,member.name,b.version,b.version).run();
  if(!r.meta?.changes)throw fail('The bracket locked or changed in another tab. Refresh before saving.',409);return {ok:true};
 }
 const included=actor.venueIncluded===true?new Set(await includedVenuePlayers(db,pool)):null;
 const entries=((await db.prepare('SELECT * FROM links_cfp_brackets WHERE pool_id=? AND season=?').bind(pool,season).all()).results||[]).filter(e=>!included||included.has(e.player)).map(e=>({...e,picks:JSON.parse(e.picks)}));
 const roster=((await db.prepare('SELECT p.name FROM pool_players p WHERE pool_id=? AND (?=0 OR EXISTS(SELECT 1 FROM links_hosted_cfp_members m WHERE m.pool_id=p.pool_id AND m.player=p.name)) ORDER BY p.name').bind(pool,hosted?1:0).all()).results||[]).map(r=>r.name).filter(name=>!included||included.has(name));
 const standings=bracketStandings(roster,entries,config?.teams||[],games,closed);
 return {config,locked:closed,setupLocked:entries.length>0||!!config?.locked,entry:entries.find(e=>e.player===member.name)||null,shared:closed?entries.filter(e=>e.submitted):[],standings};
}
