import {SLOTS,ROUNDS,ROUND_POINTS,participants} from './cfp-bracket-core.mjs?v=compact-header1';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pageSize=8;
// Maximum still reachable: earned points plus unresolved picks whose teams remain alive.
export function possiblePoints(entry,teams,results={}){
 if(!entry?.submitted)return null;
 const actual={},eliminated=new Set();let earned=0,remaining=0;
 for(const slot of SLOTS){
  const result=results[slot.id];if(!result)continue;
  const ids=participants(slot,actual,teams);for(const id of ids)if(id!==result.winner)eliminated.add(id);
  actual[slot.id]={team:result.winner};
 }
 for(const slot of SLOTS){
  const pick=entry.picks?.[slot.id]?.team;if(!pick)continue;
  if(results[slot.id]){if(results[slot.id].winner===pick)earned+=ROUND_POINTS[slot.round];}
  else if(!eliminated.has(pick))remaining+=ROUND_POINTS[slot.round];
 }
 return earned+remaining;
}
export function mountPoolResults({root,state,teams,view,showPicks,showBracket}){
 const rows=state.standings.rows.filter(r=>r.submitted),team=id=>teams.find(t=>t.id===id);
 if(view==='standings'){
  root.innerHTML='<h2>Pool leaderboard</h2><p class="cfp-results-note">10 / 20 / 40 / 80 points by round · 280 maximum. Possible includes points earned plus picks still alive.</p>'+(rows.length?'<div class="table-wrap cfp-leaderboard-wrap"><table class="cfp-leaderboard"><thead><tr><th scope="col">Rank</th><th scope="col">Player</th><th scope="col">Points</th><th scope="col">Possible</th></tr></thead><tbody>'+rows.map((r,i)=>{
   const entry=state.locked?state.shared?.find(e=>e.submitted&&e.player===r.player):null,possible=possiblePoints(entry,teams,state.standings.results);
   return '<tr><td>'+r.rank+'</td><th scope="row"><span class="cfp-leader-name">'+esc(r.player)+'</span>'+(state.locked&&showBracket?'<button type="button" data-player-bracket="'+i+'">View bracket</button>':'')+'<details class="cfp-leader-details"><summary>Details</summary><dl><div><dt>Correct picks</dt><dd>'+r.wins+'/11</dd></div>'+(state.locked?'<div><dt>Championship total guess</dt><dd>'+esc(r.guess??'—')+'</dd></div><div><dt>Total difference</dt><dd>'+esc(r.difference??'—')+'</dd></div><div><dt>Winning-team score guess</dt><dd>'+esc(r.winningGuess??'—')+'</dd></div><div><dt>Winner difference</dt><dd>'+esc(r.winningDifference??'—')+'</dd></div>':'')+'</dl>'+(state.locked?'<button type="button" data-player-picks="'+i+'">View picks</button>':'<p>Brackets and score predictions are private until kickoff.</p>')+'</details></th><td><strong>'+r.points+'</strong></td><td>'+esc(possible??'—')+'</td></tr>';
  }).join('')+'</tbody></table></div>':'<p>No playoff brackets have been entered yet. Players appear here after submitting a complete bracket. After the first kickoff, use View bracket to open their full bracket.</p>')+(!state.locked?'<p>Everyone’s picks and score predictions stay private until the first playoff kickoff.</p>':'')+'<details class="cfp-results-note"><summary>Scoring &amp; tiebreakers</summary><p>Only entered brackets count. After all games finish, ties use closest championship total, closest winning-team score, then most correct picks. Remaining exact ties share rank.</p></details>';
  root.querySelectorAll('[data-player-bracket]').forEach(b=>b.onclick=()=>showBracket(rows[Number(b.dataset.playerBracket)].player));
  root.querySelectorAll('[data-player-picks]').forEach(b=>b.onclick=()=>showPicks(rows[Number(b.dataset.playerPicks)].player));return;
 }
 if(!state.locked){root.innerHTML='<h2>Everyone’s picks</h2><p>Brackets and score predictions stay private until the first playoff kickoff. After that, compare everyone’s entered picks here.</p>';return;}
 const entries=state.shared.filter(e=>e.submitted);
 if(!entries.length){root.innerHTML='<h2>Everyone’s picks</h2><p>No entered playoff brackets yet. Submitted brackets appear here after the first playoff kickoff.</p>';return;}
 if(!entries.some(e=>e.player===root._comparePlayer))root._comparePlayer='';
 const selected=root._comparePlayer||'',pages=Math.ceil(entries.length/pageSize),page=Math.min(Math.max(0,root._comparePage||0),pages-1),shown=selected?entries.filter(e=>e.player===selected):entries.slice(page*pageSize,(page+1)*pageSize);
 root.innerHTML='<h2>Everyone’s picks</h2><label class="cfp-player-filter">Player<select id="cfpComparePlayer"><option value="">All players</option>'+entries.map(e=>'<option value="'+esc(e.player)+'" '+(e.player===selected?'selected':'')+'>'+esc(e.player)+'</option>').join('')+'</select></label><p class="cfp-results-note">Correct picks are green; incorrect picks are red. Unfinished games stay ungraded. Swipe the table to see more players.</p>'+(!selected&&pages>1?'<div class="cfp-compare-pages"><button data-page="prev" '+(page===0?'disabled':'')+'>Previous players</button><span>Players '+(page*pageSize+1)+'–'+Math.min((page+1)*pageSize,entries.length)+' of '+entries.length+'</span><button data-page="next" '+(page===pages-1?'disabled':'')+'>Next players</button></div>':'')+'<div class="table-wrap cfp-compare-wrap" tabindex="0" aria-label="Everyone’s playoff picks; scroll horizontally"><table class="cfp-compare-table"><thead><tr><th scope="col">Round / game</th>'+shown.map(e=>'<th scope="col">'+esc(e.player)+(showBracket?'<button type="button" data-entry-bracket="'+entries.indexOf(e)+'">View bracket</button>':'')+'</th>').join('')+'</tr></thead><tbody>'+SLOTS.map((s,i)=>{
  const result=state.standings.results[s.id],winner=result&&team(result.winner);
  return '<tr><th scope="row">'+ROUNDS[s.round]+' · Game '+(i+1)+'<small>'+(winner?'Final: '+esc(winner.name):'Result pending')+'</small></th>'+shown.map(e=>{const pick=team(e.picks[s.id]?.team),graded=!!result&&!!pick,correct=graded&&result.winner===pick.id;return '<td class="'+(graded?(correct?'cfp-pick-correct':'cfp-pick-incorrect'):'')+'">'+(pick?'<span class="cfp-compare-team">'+(pick.logo?'<img src="'+esc(pick.logo)+'" alt="" width="24" height="24">':'')+esc(pick.name)+'</span>':'No pick')+(graded?'<small>'+(correct?'✓ Correct':'✕ Incorrect')+'</small>':'<small>Pending</small>')+'</td>';}).join('')+'</tr>';
 }).join('')+'<tr><th scope="row">Championship total</th>'+shown.map(e=>'<td>'+esc(e.guess??'—')+'</td>').join('')+'</tr><tr><th scope="row">Winning-team score</th>'+shown.map(e=>'<td>'+esc(e.winningGuess??e.winning_guess??'—')+'</td>').join('')+'</tr></tbody></table></div>';
 root.querySelectorAll('[data-entry-bracket]').forEach(b=>b.onclick=()=>showBracket(entries[Number(b.dataset.entryBracket)].player));
 const redraw=()=>mountPoolResults({root,state,teams,view,showPicks,showBracket});root.querySelector('#cfpComparePlayer').onchange=e=>{root._comparePlayer=e.target.value;root._comparePage=0;redraw();};root.querySelectorAll('[data-page]').forEach(b=>b.onclick=()=>{root._comparePage=page+(b.dataset.page==='next'?1:-1);redraw();});
}
