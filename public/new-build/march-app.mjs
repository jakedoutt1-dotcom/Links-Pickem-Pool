import {hostedMarchMode,hostedMarchAdmin,hostedMarchHeaders} from './hosted-march-client.mjs';
import {mountHostedMarchPage} from './march-hosted-page.mjs?v=bracket-first2';
import {renderReveal} from './march-reveal.mjs?v=easy-bracket1';
import {bracketProgress} from './march-progress.mjs?v=easy-bracket1';
import {mountBracketLines} from './march-bracket-view.mjs?v=full-bracket1';
import {fullBracketMarkup} from './march-full-bracket.mjs?v=1';
import {REGIONS,POINTS,ROUNDS,teamMap,entrants,cleanPicks,selectTeam,scoreBracket,rankEntries,validTie,demoTournament} from './march-core.mjs?v=three-ties1';
const $=id=>document.getElementById(id), escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const q=new URLSearchParams(location.search);let pool=q.get('pool')||'';const demo=!pool&&!hostedMarchMode;
const currentYear=new Date().getFullYear(), nextSeason=currentYear+(new Date().getMonth()>=6?1:0);
let season=Number(q.get('season'))||nextSeason, view=['bracket','scores','standings','rules'].includes(q.get('view'))?q.get('view'):'bracket';
let data=null,picks={},tie=null,winningTie=null,version=0,submitted=false,savedAt=null,dirty=false,busy=false,region='All regions',round=1,viewing=null,scoreRound=1,clockOffset=0;
let bracketLayout='bracket',cleanupBracket=()=>{},saveError='',regionalRegion='All regions';
let bracketOwner=null,fitFullBracket=false;
const practiceKey='links-march-bracket-practice-v2';
const logo=team=>team?.logo&&/^https:\/\/a\.espncdn\.com\//.test(team.logo)?'<img src="'+escape(team.logo)+'" alt="" loading="lazy">':'';
const numberPicks=()=>Object.keys(picks).length;
const closed=()=>!demo&&!data?.preview&&(data?.closed===true||(hostedMarchMode&&data?.eventStatus&&data.eventStatus!=='open')||(!!data?.tournament?.lockAt&&Date.now()+clockOffset>=Date.parse(data.tournament.lockAt)));
const canEdit=()=>!!data?.tournament&&!closed()&&!viewing&&!busy&&!data?.hostView&&data?.canSave!==false;
const showMessage=(text,error=false)=>{$('message').textContent=text;$('message').className='message'+(error?' error':'');if($('marchSaveNote'))$('marchSaveNote').textContent=error||busy?text:'';};
const dateText=value=>value?new Date(value).toLocaleString([],{month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short',timeZone:'America/Chicago'}):'Not set';
async function api(options={}) {
  const tokens=hostedMarchMode?['']:[...new Set([localStorage.getItem('links-legacy-token'),localStorage.getItem('links-token')].filter(Boolean))];
  let response;for(const token of tokens.length?tokens:['']){response=await fetch('./api/march?'+new URLSearchParams({pool,season,...(options.query||{})}),{
    method:options.body?'POST':'GET',cache:'no-store',credentials:'same-origin',headers:{...(hostedMarchMode?hostedMarchHeaders():{Authorization:'Bearer '+token}),...(options.body?{'Content-Type':'application/json'}:{})},
    ...(options.body?{body:JSON.stringify({pool,season,...options.body})}:{})
  });
  if(response.status!==401)break;}
  const body=await response.json();
  if(!response.ok)throw Object.assign(Error(body.error||'The bracket service could not complete this request.'),{status:response.status});
  return body;
}
function showHostedReauth(){
 showMessage('Your LINKS account changed or signed out. Your unsaved choices are still here. Return to the original account before saving.',true);
 const link=document.createElement('a');link.href='./links-login.html?next=march-event&season='+season;link.target='_blank';link.rel='noopener';link.textContent='Open LINKS account in another tab →';$('message').append(document.createElement('br'),link);
}
function onHostedStatus(state){
 if(!data)return;
 const prior=data.canSave,previousStatus=data.eventStatus,identityOK=!!state.signedIn&&!!state.joined&&state.player===bracketOwner;
 data.eventStatus=state.status;
 data.closed=state.status!=='open'||(!!data.tournament?.lockAt&&Date.now()+clockOffset>=Date.parse(data.tournament.lockAt));
 data.canSave=state.status==='open'&&identityOK&&!data.hostView;
 if(prior!==data.canSave||previousStatus!==state.status){if(view==='bracket'&&!busy)renderBracket();navigation();}
 if(data.hostView)return;
 if(!identityOK)showHostedReauth();
 else if(state.status!=='open')showMessage('This event is closed. Saved brackets are preserved.');
 else if(prior===false)showMessage('Access restored. Your choices are still here.');
}
function practiceRows() {
  const t=data.tournament;
  data.rows=rankEntries(submitted?[{player:'Your practice bracket',picks,tie,winningTie,submitted:true}]:[],t.games,t.results);
  data.submittedCount=submitted?1:0;
}
async function load() {
  if(busy)return;
  saveError='';busy=true;$('refresh').disabled=true;$('season').disabled=true;showMessage('Loading tournament…');
  try {
    if(demo) {
      data={tournament:demoTournament(),player:'You',role:'player',pool:{name:'Practice bracket'},rows:[],submittedCount:0,closed:false};
      try{const saved=JSON.parse(localStorage.getItem(practiceKey)||'null');if(saved&&!dirty){picks=cleanPicks(data.tournament.games,saved.picks);tie=validTie(saved.tie)?saved.tie:null;winningTie=validTie(saved.winningTie)?saved.winningTie:null;submitted=!!saved.submitted&&Object.keys(picks).length===63&&validTie(tie)&&validTie(winningTie);savedAt=saved.savedAt;}}catch{}
      practiceRows();
    } else {
      const next=await api();
      if(!hostedMarchMode&&next.eventStatus){location.replace('./march-madness.html?event=links&season='+encodeURIComponent(next.season));return;}
      if(hostedMarchMode&&dirty&&bracketOwner!==null&&next.player!==bracketOwner){if(data)data.canSave=false;showHostedReauth();return;}
      if(hostedMarchMode&&!dirty)bracketOwner=next.player;
      clockOffset=Number.isFinite(Date.parse(next.serverNow))?Date.parse(next.serverNow)-Date.now():0;
      data=next;if(viewing)viewing=closed()?(data.rows||[]).find(row=>row.player===viewing.player)||null:null;
      if(!dirty){picks=cleanPicks(data.tournament?.games||[],data.entry?.picks||{});tie=data.entry?.tie??null;winningTie=data.entry?.winningTie??null;version=data.entry?.version||0;submitted=!!data.entry?.submitted;savedAt=data.entry?.savedAt||null;}
    }
    showMessage(data.warning||'');
  }catch(e){if(hostedMarchMode&&e.status===401){if(data)data.canSave=false;showHostedReauth()}else showMessage(e.message,true);if(!data)$('content').innerHTML='<section class="empty-panel"><h2>Unable to open this pool</h2><p>'+escape(e.message)+'</p><a href="'+(hostedMarchMode?'./links-login.html?next=march-event&season='+season:'./pool-login.html?code='+encodeURIComponent(pool))+'">Sign in to '+(hostedMarchMode?'LINKS':'your pool')+'</a></section>';}
  finally{busy=false;$('refresh').disabled=false;$('season').disabled=demo||hostedMarchMode;if(data)render();}
}
function navigation() {
  $('season').disabled=demo||hostedMarchMode||busy;$('refresh').disabled=busy;
  const tabs=[['bracket',data.preview?'Bracket':'My bracket'],['scores','Live scores'],['standings','Leaderboard'],['rules','How to play']];
  $('mainNav').innerHTML=tabs.map(([id,title])=>'<button data-view="'+id+'" class="'+(view===id?'active':'')+'" aria-current="'+(view===id?'page':'false')+'">'+title+'</button>').join('');
  $('mainNav').querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{if(busy)return;view=b.dataset.view;viewing=null;render();});
  if(!demo&&!hostedMarchMode&&data.role==='admin'){const share=document.createElement('button');share.type='button';share.textContent='Share pool';share.onclick=async()=>{share.disabled=true;try{await (await import('./invite-qr.mjs?v=bracket-events1')).openInviteQR(pool,{game:'march'})}catch(error){showMessage(error.message,true)}finally{share.disabled=false}};$('mainNav').append(share);}
  $('identity').textContent=data.pool.name+(demo?' · Sample field':(' · '+(data.player||'Commissioner')));
  $('modeBadge').dataset.view=data.hostView?'host':'player';
  $('modeBadge').textContent=data.preview?'OFFICIAL BRACKET · FIELD PENDING':data.hostView?'HOST VIEW':demo?'PRACTICE MODE':closed()?'BRACKETS LOCKED':hostedMarchMode&&data.canSave===false?'ACCOUNT ACCESS NEEDED':data.tournament?'BRACKETS OPEN':'AWAITING THE FIELD';
}
function empty(title,description,action='') {return '<section class="empty-panel"><span class="eyebrow">THE ROAD TO THE FINAL FOUR</span><h2>'+title+'</h2><p>'+description+'</p>'+action+'</section>';}
function render() {
  renderReveal($('marchReveal'),season,!demo&&!!data?.tournament);
  if(hostedMarchMode)$('marchPoolWorkspace').after($('marchReveal'));
  cleanupBracket();navigation();
  if(view==='rules')return renderRules();
  if(!data.tournament&&view==='bracket')return renderBracket();
  if(!data.tournament){$('content').innerHTML=empty(view==='scores'?'Live scores appear after tip-off':'No entered brackets yet',view==='scores'?'The official tournament schedule and results will appear here once confirmed.':'Completed entries will appear here. Other players’ brackets stay private until the first Round of 64 tip-off.');return;}
  if(view==='scores')return renderScores();
  if(view==='standings')return renderStandings();
  renderBracket();
}
function progressState(){return bracketProgress(data.tournament?.games||[],picks,tie,winningTie,region);}
function summary(displayPicks) {
  const total=viewing?viewing.tie:tie,winning=viewing?viewing.winningTie:winningTie;
  const p=bracketProgress(data.tournament.games,displayPicks,total,winning,region);
  return '<div class="march-progress"><div><strong id="marchPickProgress">'+p.picked+' of 63 winners picked</strong><span id="marchTieProgress">'+p.scores+' of 2 tiebreakers filled</span><progress id="marchProgressMeter" max="65" value="'+(p.picked+p.scores)+'" aria-label="Bracket completion"></progress></div>'+(!viewing&&!closed()&&!data.hostView&&data.canSave!==false?'<button id="nextPick" '+(busy?'disabled':'')+' '+(!p.target?'hidden':'')+'>'+(p.missingGame?'Next missing pick →':'Finish tiebreakers →')+'</button>':'')+'</div>';
}
function updateProgress(){
  const p=progressState();
  if($('marchTieProgress'))$('marchTieProgress').textContent=p.scores+' of 2 tiebreakers filled';
  if($('marchProgressMeter'))$('marchProgressMeter').value=p.picked+p.scores;
  if($('nextPick')){$('nextPick').hidden=!p.target;$('nextPick').textContent=p.missingGame?'Next missing pick →':'Finish tiebreakers →';}
  if($('finishTies'))$('finishTies').textContent='Tiebreakers '+p.scores+' / 2';
  if($('marchSubmissionProgress'))$('marchSubmissionProgress').textContent=p.picked+' of 63 picks · '+p.scores+' of 2 tiebreakers';
  if($('saveStatus')){$('saveStatus').textContent='Unsaved changes';$('saveStatus').className='';}
}
function tieMarkup(){
  const total=viewing?viewing.tie:tie,winning=viewing?viewing.winningTie:winningTie;
  return '<div class="tie-field"><h3>Tiebreakers</h3><label for="tie">Championship total points</label><input id="tie" type="number" inputmode="numeric" min="0" max="400" step="1" placeholder="e.g. 145" value="'+escape(total??'')+'" '+(!canEdit()?'disabled':'')+'><label for="winningTie">Winning-team score</label><input id="winningTie" type="number" inputmode="numeric" min="0" max="400" step="1" placeholder="e.g. 75" value="'+escape(winning??'')+'" '+(!canEdit()?'disabled':'')+'><small>Include overtime. Example: 75–70 = total 145, winner 75.</small><details><summary>How ties are broken</summary><p>Closest total, then closest winning-team score, then most correct picks. Still equal? Shared rank.</p></details></div>';
}
function matchMarkup(game,displayPicks,stats,teams) {
  const ids=entrants(game,displayPicks),ready=ids.every(Boolean),result=data.tournament?.results?.[game.id],pick=displayPicks[game.id],state=stats.states[game.id];
  const index=Number(game.id.split('-').at(-1)),span=2**(game.round>4?game.round-4:game.round);
  return '<div class="match" data-match="'+game.id+'" data-round="'+game.round+'" style="--slot-start:'+(index*span+1)+';--slot-span:'+span+'"><p class="march-game-label">Game '+(index+1)+'<span>'+POINTS[game.round-1]+' pts</span></p>'+ids.map((id,index)=>{
    const team=teams[id],selected=pick===id&&!!id;
    const outcome=id&&result?.completed&&result.winner?(id===result.winner?'winner':result.teams?.some(t=>t.id===id)?'loser':'eliminated'):selected&&state==='eliminated'?'eliminated':'';
    const outcomeLabel=outcome==='winner'?'Winner':outcome==='loser'?'Lost':outcome==='eliminated'?'Eliminated':'';
    const placeholder=game.round===5?game.sources[index].split('-')[0]+' champion':game.round===6?'Semifinal '+(index+1)+' winner':game.round>1?ROUNDS[game.round-2]+' game '+(Number(game.sources[index].split('-').at(-1))+1)+' winner':'Team not set';
    if(!id&&game.sources?.[index])return '<button type="button" class="team placeholder march-feeder" data-source-game="'+escape(game.sources[index])+'" '+(!data.tournament||busy?'disabled':'')+' aria-label="Choose earlier winner: '+escape(placeholder)+'"><span class="name">'+escape(placeholder)+'</span><span aria-hidden="true">↖</span></button>';
    const teamRegion=game.round>=5&&id?data.tournament?.games.find(g=>g.round===1&&g.teams.some(t=>t.id===id))?.region:'';
    return '<button class="team '+(!id?'placeholder':'')+(selected?' selected '+state:'')+(outcome?' result-'+outcome:'')+'" data-game="'+game.id+'" data-team="'+escape(id||'')+'" aria-pressed="'+selected+'" aria-label="'+escape(team?team.name+', seed '+team.seed+(teamRegion?', '+teamRegion:'')+', '+ROUNDS[game.round-1]+(selected?', selected':'')+(outcomeLabel?', '+outcomeLabel:''):placeholder)+'" '+(!ready||!canEdit()?'disabled':'')+'><span class="seed">'+(team?.seed||'—')+'</span>'+logo(team)+'<span class="name">'+escape(data.tournament?team?.name||placeholder:'Team to be announced')+(teamRegion?'<small class="march-source">'+escape(teamRegion)+' champion</small>':'')+(team?.record?'<small class="march-source">Record: '+escape(team.record)+'</small>':'')+(selected?'<small class="your-pick-label">'+(viewing?'Their pick':'Your pick')+'</small>':'')+(outcomeLabel?'<small class="outcome-label">'+outcomeLabel+'</small>':'')+'</span><span class="pick-mark">'+(selected?(state==='correct'?'✓':['incorrect','eliminated'].includes(state)?'×':'✓'):'')+'</span></button>';
  }).join('')+(pick?'<p class="march-advancement '+(['incorrect','eliminated'].includes(state)?'pick-out':'')+'">'+escape(teams[pick]?.name||'Your pick')+(['incorrect','eliminated'].includes(state)?' · '+(state==='eliminated'?'Eliminated':'Incorrect pick'):game.round===6?' is '+(viewing?'their':'your')+' champion':' advances in this bracket')+'</p>':'')+(result?.completed?'<div class="match-result"><b>FINAL</b> · '+escape(teams[result.winner]?.name||'Result pending')+(pick&&result.winner?' · '+(state==='correct'?'Correct +'+POINTS[game.round-1]:'Incorrect'):'')+'</div>':'')+(game.id==='national-6-0'?tieMarkup():'')+'</div>';
}
function jumpRound(nextRound,focusInput=null){
  if(busy)return;
  if(region==='All regions'&&bracketLayout==='bracket'&&!focusInput){round=nextRound;renderBracket();const target=$('content').querySelector('.full-tournament .round-column[data-round="'+round+'"] [data-match]');target?.scrollIntoView({block:'center',inline:'center'});return;}
  if(nextRound>=5)region='Final Four';else if(region==='Final Four')region=regionalRegion;
  round=nextRound;bracketLayout='rounds';renderBracket();
  if(focusInput){$(focusInput)?.scrollIntoView({block:'center'});$(focusInput)?.focus({preventScroll:true});}
  else{$('content').querySelector('.march-round-shortcuts')?.scrollIntoView({block:'start'});$('content').querySelector('[data-jump-round="'+round+'"]')?.focus({preventScroll:true});}
}
function jumpGame(game){
  if(busy||!game)return;region=game.region;if(region!=='Final Four')regionalRegion=region;round=game.round;bracketLayout='rounds';renderBracket();
  const button=$('content').querySelector('[data-game="'+game.id+'"]:not(:disabled),[data-match="'+game.id+'"] [data-source-game]');
  button?.scrollIntoView({block:'center'});button?.focus({preventScroll:true});
}
function renderBracket({resetScroll=false}={}) {
  cleanupBracket();const horizontal=resetScroll?0:$('content').querySelector('.march-board-viewport')?.scrollLeft||0;
  const waiting=!data.tournament,t=data.tournament||demoTournament(),displayPicks=viewing?.picks||picks,teams=teamMap(t.games),stats=scoreBracket(t.games,displayPicks,t.results);
  const rounds=[1,2,3,4,5,6],full=region==='All regions'&&bracketLayout==='bracket',layout=full?'full':bracketLayout;
  if(!rounds.includes(round))round=rounds[0];
  if(region==='Final Four'&&round<5)round=5;
  const count=Object.keys(displayPicks).length,p=waiting?null:progressState();
  const status=busy?'Saving your bracket…':dirty?(closed()?'Unsaved changes were not entered':'Unsaved changes'):submitted?(winningTie===null&&!closed()?'Bracket saved - add winning-team score and resubmit':'Saved & entered ✓'):savedAt?'Draft saved':'Start your bracket';
  const columns=region==='Final Four'&&bracketLayout==='bracket'?[{r:5,side:'left',index:0},{r:6,side:'center'},{r:5,side:'right',index:1}]:rounds.map(r=>({r,side:'list'}));
  const pathGames=t.games.filter(g=>region==='All regions'||g.region===region||g.round===6||g.round===5&&g.sources.includes(region+'-4-0'));
  const nextRegion=REGIONS.find(r=>r!==region&&t.games.some(g=>g.region===r&&!displayPicks[g.id]));
  const regionComplete=REGIONS.includes(region)&&t.games.filter(g=>g.region===region).every(g=>displayPicks[g.id]);
  $('content').innerHTML=(viewing?'<div class="review-banner"><div><strong>Viewing '+escape(viewing.player)+'’s bracket</strong><span class="muted">Read only</span></div><label>Player<select id="viewPlayer">'+(data.rows||[]).map((row,i)=>'<option value="'+i+'" '+(row.player===viewing.player?'selected':'')+'>'+escape(row.player)+'</option>').join('')+'</select></label><button id="backStandings">Back to leaderboard</button><button id="myBracket">Back to my bracket</button></div>':'')+
    '<div class="bracket-toolbar"><div><h2>'+escape(waiting?(data.preview&&data.eventStatus==='open'?'Challenge bracket · Join to play':'Official bracket · Field coming soon'):viewing?.player||'Your road to the title')+'</h2><p id="deadline">'+(waiting?'Official teams and seeds appear automatically when confirmed.':demo?'Practice · Seed placeholders, not the official field':closed()?(hostedMarchMode&&data.eventStatus!=='open'?'Event closed · Saved brackets preserved':'Locked · '+dateText(t.lockAt)):'Edits close: '+dateText(t.lockAt))+'</p></div></div>'+
    (waiting?'':summary(displayPicks))+
    '<div class="region-nav" aria-label="Bracket region">'+['All regions',...REGIONS,'Final Four'].map(r=>{const gs=t.games.filter(g=>r==='All regions'||g.region===r),n=gs.filter(g=>displayPicks[g.id]).length;return '<button data-region="'+r+'" class="'+(region===r?'active':'')+'" aria-pressed="'+(region===r)+'" '+(busy?'disabled':'')+'>'+(r==='All regions'?'Full bracket':r)+(waiting?'':'<small>'+n+' / '+gs.length+'</small>')+'</button>';}).join('')+'</div>'+
    '<div class="march-layout-nav" aria-label="Bracket layout"><button type="button" data-layout="bracket" aria-pressed="'+(bracketLayout==='bracket')+'" '+(busy?'disabled':'')+'>Bracket view</button><button type="button" data-layout="rounds" aria-pressed="'+(bracketLayout==='rounds')+'" '+(busy?'disabled':'')+'>Round by round</button></div>'+
    '<nav class="march-round-shortcuts" data-layout="'+bracketLayout+'" aria-label="Jump to a tournament round">'+rounds.map(r=>'<button type="button" data-jump-round="'+r+'" data-round="'+r+'" aria-pressed="'+((full||bracketLayout==='rounds')&&round===r)+'" '+(busy?'disabled':'')+'>'+ROUNDS[r-1]+'</button>').join('')+'</nav>'+
    '<p class="march-layout-help">'+(full?'All 63 games · Both sides meet in the championship. Swipe or use the buttons below.':bracketLayout==='bracket'?region+' region · Swipe across its path, or choose Full bracket for all 63 games.':region+' · '+ROUNDS[round-1]+'. Choose another region or round above.')+'</p>'+
    (full?'<div class="full-bracket-tools" aria-label="Move around the full bracket"><button data-bracket-side="left">← Left side</button><button data-bracket-side="center">Championship</button><button data-bracket-side="right">Right side →</button><button id="fitBracket" aria-pressed="'+fitFullBracket+'">'+(fitFullBracket?'Readable size':'Fit whole bracket')+'</button></div>':'')+
    '<div class="march-board-viewport" data-layout="'+layout+'" tabindex="0" aria-label="'+(full?'Complete tournament':region)+' bracket — scroll sideways for later rounds">'+(full?fullBracketMarkup(t,g=>matchMarkup(g,displayPicks,stats,teams),ROUNDS,POINTS):'<section class="bracket-board '+(region==='Final Four'?'national':'')+'" aria-label="'+region+' bracket"><svg class="march-connections" aria-hidden="true"></svg>'+columns.map(({r,side,index})=>'<section class="round-column '+(round===r?'mobile-active':'')+'" data-round="'+r+'" data-side="'+side+'"><h3 class="round-title">'+ROUNDS[r-1]+' <span>'+POINTS[r-1]+' pts per correct winner</span></h3><div class="round-matches">'+pathGames.filter(g=>g.round===r&&(index===undefined||Number(g.id.split('-').at(-1))===index)).map(g=>matchMarkup(g,displayPicks,stats,teams)).join('')+'</div></section>').join('')+'</section>')+'</div>'+
    (bracketLayout==='rounds'?'<div class="march-round-pager">'+(round>rounds[0]?'<button id="prevRound" '+(busy?'disabled':'')+'>← '+ROUNDS[round-2]+'</button>':'<span></span>')+(round<rounds.at(-1)?'<button id="nextRound" '+(busy?'disabled':'')+'>'+ROUNDS[round]+' →</button>':region!=='Final Four'?'<button id="nextRegion" '+(busy?'disabled':'')+'>Next region →</button>':'')+'</div>':'')+
    (regionComplete?'<div class="march-flow-next"><button id="continueBracket" type="button" '+(busy?'disabled':'')+' data-next-region="'+(nextRegion||'Final Four')+'">'+(nextRegion?'Next region: '+nextRegion+' →':'Continue to Final Four →')+'</button></div>':'')+
    (!waiting?'<section class="submission"><div><h3 id="saveStatus" aria-live="polite" class="'+(!dirty&&submitted?'saved-tag':'')+'">'+(viewing?'Submitted bracket':escape(status))+'</h3><p id="marchSubmissionProgress">'+count+' of 63 picks · '+(viewing?bracketProgress(t.games,displayPicks,viewing.tie,viewing.winningTie).scores:p.scores)+' of 2 tiebreakers</p><small>'+(closed()?'The entry deadline has passed.':viewing?'Read only':demo?'Practice saves stay on this device.':'Edits allowed until the first Round of 64 tip-off.')+'</small></div><div class="submit-actions">'+(!viewing&&!closed()&&!data.hostView&&data.canSave!==false?'<button id="saveDraft" '+(busy?'disabled':'')+'>Save draft</button><button id="submit" class="primary" '+(busy?'disabled':'')+'>Lock in my picks</button>':'<span class="badge">READ ONLY</span>')+'</div><p id="marchSaveNote" role="status">'+escape(saveError)+'</p></section>':'')+
    '<div class="march-support-tools">'+(waiting?'<a href="./march-madness.html?demo=1">Try practice while you wait →</a>':'')+(!waiting&&!viewing?'<button id="finishTies" '+(busy?'disabled':'')+'>Tiebreakers '+p.scores+' / 2</button>':'')+'<details><summary>Bracket tools &amp; results</summary><div class="toolbar-actions">'+(canEdit()?'<button id="reset">Reset bracket</button>':'')+(demo?'<button id="demoResults" '+(busy?'disabled':'')+'>'+(Object.keys(t.results).length?'Clear sample results':'Preview sample results')+'</button>':waiting?'':'<button id="reloadSaved" '+(busy?'disabled':'')+'>Reload saved bracket</button>')+'</div><p>'+stats.points+' points · '+stats.max+' maximum possible · '+stats.correct+' correct</p><p>Changing a winner clears affected later picks. Correct picks are green; incorrect or eliminated picks are red.</p></details></div>';
  $('content').querySelector('.march-board-viewport').scrollLeft=horizontal;
  const viewport=$('content').querySelector('.march-board-viewport'),board=viewport.querySelector('.bracket-board');
  if(full&&fitFullBracket)board.style.zoom=Math.min(1,(viewport.clientWidth-8)/board.offsetWidth);
  const cleanupLines=mountBracketLines($('content'),t.games,displayPicks,layout);
  cleanupBracket=cleanupLines;
  if($('fitBracket'))$('fitBracket').onclick=()=>{fitFullBracket=!fitFullBracket;renderBracket({resetScroll:true})};
  $('content').querySelectorAll('[data-bracket-side]').forEach(b=>b.onclick=()=>{const semis=t.games.filter(g=>g.round===5).sort((a,b)=>a.id.localeCompare(b.id)),targetId=b.dataset.bracketSide==='center'?'national-6-0':semis[b.dataset.bracketSide==='left'?0:1].sources[0].replace('-4-0','-1-0');$('content').querySelector('[data-match="'+targetId+'"]')?.scrollIntoView({block:'center',inline:'center'});});
  $('content').querySelectorAll('.march-layout-nav [data-layout]').forEach(b=>b.onclick=()=>{if(busy)return;bracketLayout=b.dataset.layout;renderBracket()});
  $('content').querySelectorAll('[data-region]').forEach(b=>b.onclick=()=>{if(busy)return;region=b.dataset.region;if(REGIONS.includes(region))regionalRegion=region;round=region==='Final Four'?5:1;renderBracket({resetScroll:true});});
  $('content').querySelectorAll('[data-jump-round]').forEach(b=>b.onclick=()=>jumpRound(Number(b.dataset.jumpRound)));
  $('content').querySelectorAll('[data-source-game]').forEach(b=>b.onclick=()=>jumpGame(t.games.find(g=>g.id===b.dataset.sourceGame)));
  if($('nextRound'))$('nextRound').onclick=()=>jumpRound(round+1);
  if($('prevRound'))$('prevRound').onclick=()=>jumpRound(round-1);
  if($('nextRegion'))$('nextRegion').onclick=()=>{if(busy)return;const order=[...REGIONS,'Final Four'];region=order[order.indexOf(region)+1]||'Final Four';round=region==='Final Four'?5:1;renderBracket();$('content').querySelector('.region-nav').scrollIntoView({block:'start'});};
  $('content').querySelectorAll('[data-game]').forEach(b=>b.onclick=()=>{
    if(!canEdit()||picks[b.dataset.game]===b.dataset.team)return;saveError='';const oldCount=numberPicks(),top=scrollY;picks=selectTeam(t.games,picks,b.dataset.game,b.dataset.team);dirty=true;submitted=false;renderBracket();scrollTo({top,behavior:'instant'});
    const cleared=oldCount-numberPicks();showMessage(cleared>0?cleared+' affected later pick(s) cleared. Choose the new path to the championship.':'');
    $('content').querySelector('[data-game="'+b.dataset.game+'"][data-team="'+b.dataset.team+'"]')?.focus({preventScroll:true});
  });
  if($('continueBracket'))$('continueBracket').onclick=()=>{if(busy)return;region=$('continueBracket').dataset.nextRegion;if(region!=='Final Four')regionalRegion=region;round=region==='Final Four'?5:1;renderBracket({resetScroll:true});$('content').querySelector('.region-nav').scrollIntoView({block:'start'});};
  if($('nextPick'))$('nextPick').onclick=nextPick;
  if($('finishTies'))$('finishTies').onclick=()=>jumpRound(6,!validTie(tie)?'tie':'winningTie');
  if($('reloadSaved'))$('reloadSaved').onclick=()=>{if(busy||dirty&&!confirm('Discard unsaved changes and reload your saved bracket?'))return;dirty=false;load();};
  if($('reset'))$('reset').onclick=()=>{if(!canEdit()||!confirm('Clear this bracket and both tiebreakers? Your saved pool bracket stays unchanged until you save or submit.'))return;picks={};tie=null;winningTie=null;dirty=true;submitted=false;renderBracket();showMessage('Bracket reset. Save to keep this change.');};
  for(const id of ['tie','winningTie'])if($(id))$(id).oninput=e=>{if(!canEdit())return;const value=e.target.value===''?null:Number(e.target.value);if(id==='tie')tie=value;else winningTie=value;dirty=true;submitted=false;updateProgress();};
  if($('saveDraft'))$('saveDraft').onclick=()=>save(false);
  if($('submit'))$('submit').onclick=()=>save(true);
  if($('myBracket'))$('myBracket').onclick=()=>{if(busy)return;viewing=null;renderBracket();};
  if($('backStandings'))$('backStandings').onclick=()=>{viewing=null;view='standings';render();};
  if($('viewPlayer'))$('viewPlayer').onchange=e=>{viewing=data.rows[Number(e.target.value)];renderBracket();};
  if($('demoResults'))$('demoResults').onclick=()=>{if(busy)return;if(Object.keys(t.results).length)t.results={};else{const actual={};for(const g of t.games){const ids=entrants(g,actual);actual[g.id]=[...ids].sort((a,b)=>teams[a].seed-teams[b].seed)[0];t.results[g.id]={completed:true,winner:actual[g.id],teams:ids.map(id=>({...teams[id],score:id===actual[g.id]?78:70})),detail:'Sample final'};}}practiceRows();renderBracket();showMessage('Practice only: '+(Object.keys(t.results).length?'sample outcomes are now displayed.':'sample outcomes cleared.'));};
}
function nextPick() {
  if(!canEdit())return;
  const p=progressState();if(p.missingGame)return jumpGame(p.missingGame);
  if(p.target)jumpRound(6,p.target);
}
async function save(final) {
  if(!canEdit())return;
  if(tie!==null&&!validTie(tie)){jumpRound(6,'tie');saveError='Enter a whole-number combined score from 0 to 400.';showMessage(saveError,true);return;}
  if(winningTie!==null&&(!validTie(winningTie)||tie===null||winningTie>tie)){jumpRound(6,'winningTie');saveError='Enter a winning-team score no greater than the combined score.';showMessage(saveError,true);return;}
  if(final&&!progressState().complete){nextPick();saveError='Complete all 63 picks and both championship score predictions before submitting.';showMessage(saveError,true);return;}
  saveError='';busy=true;renderBracket();showMessage(final?'Submitting your bracket…':'Saving your draft…');
  try {
    if(demo){const now=new Date().toISOString();localStorage.setItem(practiceKey,JSON.stringify({picks,tie,winningTie,submitted:final,savedAt:now}));savedAt=now;}
    else {const result=await api({body:{action:'save',picks,tie,winningTie,submitted:final,version,revision:data.revision,...(hostedMarchMode?{expectedPlayer:bracketOwner}:{})}});version=result.version;savedAt=result.savedAt;}
    submitted=final;dirty=false;
    if(demo)practiceRows();
    showMessage(final?(demo?'Practice bracket submitted on this device.':'Your bracket is submitted. You can revise and resubmit it until tip-off.'):'Draft saved. Submit your completed bracket before tip-off.');
  }catch(e){saveError=e.message;showMessage(e.message,true);}
  finally{busy=false;renderBracket();}
}
function renderScores() {
  const t=data.tournament,rows=t.games.filter(g=>g.round===scoreRound),teams=teamMap(t.games);
  $('content').innerHTML='<div class="bracket-toolbar"><div><h2>Tournament scores</h2><p>'+(demo?'Practice outcomes only':('ESPN results · Last checked '+dateText(t.checkedAt)))+'</p></div><select id="scoreRound" aria-label="Scoreboard round">'+ROUNDS.map((name,i)=>'<option value="'+(i+1)+'" '+(scoreRound===i+1?'selected':'')+'>'+name+'</option>').join('')+'</select></div><div class="score-grid">'+rows.map(g=>{const r=t.results[g.id],ts=r?.teams||g.teams||[];return '<article class="score-card"><small>'+escape(g.region)+' · '+escape(r?.detail||(ts.length?'Scheduled':'Matchup not set'))+'</small>'+(ts.length?ts.map(team=>'<div class="score-team '+(r?.winner===team.id?'winner':'')+'">'+logo(team)+'<small>'+escape(team.seed||'')+'</small><span>'+escape(team.name||teams[team.id]?.name||'TBD')+'</span><b>'+escape(r?.teams.find(x=>x.id===team.id)?.score??'—')+'</b></div>').join(''):'<p class="muted">Waiting for the previous round.</p>')+(r?.date?'<p class="muted"><small>'+dateText(r.date)+'</small></p>':'')+'</article>';}).join('')+'</div>';
  $('scoreRound').onchange=e=>{scoreRound=Number(e.target.value);renderScores();};
}
function renderStandings() {
  if(!demo&&!closed()){$('content').innerHTML=empty('The standings tip off with the tournament.',data.submittedCount+' bracket(s) submitted. Everyone’s picks stay private until '+dateText(data.tournament.lockAt)+'.');return;}
  const rows=data.rows||[],teams=teamMap(data.tournament.games);
  if(!rows.length){$('content').innerHTML=empty('No submitted brackets yet.',demo?'Complete and submit your practice bracket to try the standings.':'Only complete brackets submitted before the deadline count in the standings.');return;}
  $('content').innerHTML='<div class="bracket-toolbar"><div><h2>Pool standings</h2><p>Possible is the most points you can still finish with.</p></div><span class="badge">'+rows.length+' BRACKET'+(rows.length===1?'':'S')+'</span></div><div class="panel table-scroll march-leaderboard-wrap"><table class="march-leaderboard"><thead><tr><th scope="col">Rank</th><th scope="col">Player</th><th scope="col">Points</th><th scope="col">Possible</th></tr></thead><tbody>'+rows.map((row,i)=>'<tr><td class="rank">'+row.rank+'</td><th scope="row"><span class="march-player-name">'+escape(row.player)+'</span><button class="row-button" data-entry="'+i+'">View bracket</button><details class="march-player-details"><summary>Details</summary><dl><div><dt>Champion</dt><dd>'+escape(teams[row.picks['national-6-0']]?.name||'—')+'</dd></div><div><dt>Championship total guess</dt><dd>'+escape(row.tie??'—')+(row.tieDistance!=null?' · '+row.tieDistance+' off':'')+'</dd></div><div><dt>Winning-team score guess</dt><dd>'+escape(row.winningTie??'—')+(row.winningDistance!=null?' · '+row.winningDistance+' off':'')+'</dd></div><div><dt>Correct picks</dt><dd>'+row.correct+' / 63</dd></div></dl></details></th><td><b>'+row.points+'</b></td><td>'+row.max+'</td></tr>').join('')+'</tbody></table></div><details class="march-standings-rules"><summary>Scoring &amp; tiebreakers</summary><p>10 / 20 / 40 / 80 / 160 / 320 points by round, up to 1,920. After all games finish, ties use closest championship total, closest winning-team score, then most correct picks. Remaining exact ties share rank.</p></details>';
  $('content').querySelectorAll('[data-entry]').forEach(b=>b.onclick=()=>{viewing=rows[Number(b.dataset.entry)];view='bracket';render();$('content').scrollIntoView({block:'start'});});
}
function renderRules() {
  $('content').innerHTML='<div class="bracket-toolbar"><div><span class="eyebrow">THE GAME PLAN</span><h2>Easy to enter. Hard to predict.</h2><p>One bracket per player, per pool, per tournament year.</p></div></div><div class="rule-grid"><article class="panel"><span class="rule-number">01</span><h3>Pick the whole path.</h3><p>Choose the winner of every matchup, moving through the four regions to the Final Four and your national champion. Opening Round games are not scored.</p></article><article class="panel"><span class="rule-number">02</span><h3>Submit before tip-off.</h3><p>Save drafts as you go. Complete all 63 picks and both championship score predictions, then submit. All picks lock together at the first Round of 64 game.</p></article><article class="panel"><span class="rule-number">03</span><h3>Let the points build.</h3><p>Correct picks earn more each round. Follow the results on your bracket and compare submitted entries after the deadline.</p></article></div><section class="panel"><h2>Every round raises the stakes.</h2><div class="points-grid">'+ROUNDS.map((name,i)=>'<div><strong>'+POINTS[i]+'</strong><span>'+name+'</span></div>').join('')+'</div><p><strong>1,920 points</strong> for a perfect bracket. Maximum possible includes points earned plus points still available from your surviving selections. An eliminated team cannot earn future points.</p><h3>When brackets tie</h3><p>After all games are final: 1. Closest championship combined score. 2. Closest winning-team score. 3. Most correct picks. Overtime counts; over and under count equally. Remaining exact ties share rank. Before all results are final, equal points share rank.</p><h3>Changing your mind</h3><p>You may edit and resubmit until the deadline. Changing an early winner clears later picks that depend on that team. A saved draft is not an entry: remember to submit again after editing.</p><h3>Real pool, real results</h3><p>LINKS imports the official tournament field and NCAA Final Four regional paths automatically. No commissioner setup is needed. The published bracket stays fixed. Tournament scores refresh from ESPN when you open or refresh this page. Opening Round games are excluded; all 64 main-bracket teams must be resolved before picks open. Practice mode uses sample teams and stays separate from your pool.</p><p><a href="https://support.espn.com/hc/en-us/articles/360040324812-Your-Bracket-Explained" target="_blank" rel="noopener">Explore ESPN’s bracket guide ↗</a></p></section>';
}
$('practiceNotice').hidden=!demo;
$('season').innerHTML=[...new Set([nextSeason,currentYear,currentYear-1])].filter(y=>y>=2025).map(y=>'<option '+(season===y?'selected':'')+'>'+y+'</option>').join('');
if(![...$('season').options].some(o=>Number(o.value)===season))season=nextSeason;
$('season').value=String(season);$('season').disabled=demo||hostedMarchMode;
$('season').onchange=async e=>{if(busy){e.target.value=String(season);return;}if(dirty&&!confirm('Switch years and discard your unsaved changes?')){e.target.value=String(season);return;}season=Number(e.target.value);dirty=false;picks={};tie=null;winningTie=null;version=0;submitted=false;savedAt=null;data=null;viewing=null;await load();};
$('refresh').onclick=()=>load();
if(pool){$('poolLink').href='./control-center.html?pool='+encodeURIComponent(pool);$('poolLink').textContent='Back to Locker Room';const sharedReturn=document.querySelector('#linksSiteNavigation a[href="/new-build/control-center.html"]');if(sharedReturn)sharedReturn.href=$('poolLink').href;$('signOut').hidden=false;}
$('signOut').onclick=async()=>{if(dirty&&!confirm('Sign out and discard your unsaved changes?'))return;if(hostedMarchMode){try{const r=await fetch('./api/player-account',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'logout'})});if(!r.ok)throw Error('Sign out failed. Please try again.');dirty=false;location.replace('./march-challenge.html')}catch(error){showMessage(error.message,true)}return;}const token=localStorage.getItem('links-legacy-token')||localStorage.getItem('links-token')||'';const account=localStorage.getItem('links-account-token');await Promise.allSettled([fetch('/api/logout',{method:'POST',headers:{Authorization:'Bearer '+token}}),fetch('./api/home-session?pool='+encodeURIComponent(pool),{method:'DELETE'}),...(account?[fetch('./api/account',{method:'POST',headers:{'Content-Type':'application/json','x-links-account':account},body:JSON.stringify({action:'logout'})})]:[])]);for(const key of ['links-legacy-token','links-token','links-account-token','links-current-pool','links-player-id','links-player-name','links-player-role','links-current-role','links-session-v1'])localStorage.removeItem(key);try{sessionStorage.setItem('links-signed-out','1');sessionStorage.removeItem('links-playmaker-import');}catch{}dirty=false;location.href='./index.html';};
window.addEventListener('beforeunload',e=>{if(dirty&&!closed()){e.preventDefault();e.returnValue='';}});
let wasClosed=false;
setInterval(()=>{if(!data)return;renderReveal($('marchReveal'),season,!demo&&!!data?.tournament);const isClosed=closed();if(isClosed&&!wasClosed){wasClosed=true;render();showMessage(data.eventStatus&&data.eventStatus!=='open'?'This event is closed. Saved brackets remain available.':'The tournament has tipped off. Brackets are locked.');}wasClosed=isClosed;},1000);
if(hostedMarchMode){document.body.classList.add('hosted-march-page');$('marchPoolWorkspace').after(document.querySelector('.season-control'));const art=document.querySelector('.march-hero .hero-art');art.src='./assets/links-march-challenge-home-hero-v1.png?v=1';art.width=1774;art.height=887;art.alt='LINKS March Madness Challenge — your bracket, one shared leaderboard';const jump=document.createElement('a');jump.href='#content';jump.setAttribute('aria-label','Go to the Challenge bracket');art.replaceWith(jump);jump.append(art);document.querySelector('.march-hero .hero-copy').innerHTML='<h1>LINKS March Madness Challenge</h1>';$('season').disabled=true;await mountHostedMarchPage({season,onPreview:state=>{document.body.classList.add('march-pending');data={preview:true,pool:{name:'LINKS March Madness Challenge'},player:'',role:'visitor',tournament:null,rows:[],submittedCount:state.enteredCount||0,canSave:false,eventStatus:state.status,closed:false};render();$('refresh').onclick=()=>location.reload();},onReady:async event=>{document.body.classList.remove('march-pending');pool=String(event.id);season=event.season;$('refresh').onclick=()=>load();$('season').value=String(season);await load();$('poolLink').href=data?.hostView?'./links-admin.html':'./control-center.html';$('poolLink').textContent=data?.hostView?'Back to LINKS Admin':'Back to Locker Room';$('signOut').hidden=!!data?.hostView},onStatus:onHostedStatus})}else await load();

const autoRefresh=setInterval(()=>{if(!demo&&!document.hidden&&!busy&&!dirty&&data&&!data.preview&&(!data.tournament||closed()||view==='scores'||view==='standings'||viewing))void load()},60000);window.addEventListener('pagehide',()=>clearInterval(autoRefresh),{once:true});

window.addEventListener('pagehide',()=>cleanupBracket(),{once:true});
