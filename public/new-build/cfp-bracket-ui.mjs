import {mountPoolResults} from './cfp-pool-results.mjs?v=easy-bracket1';
import {SLOTS,ROUNDS,ROUND_POINTS,cleanBracket,validateBracket,BRACKET_RULES} from './cfp-bracket-core.mjs?v=compact-header1';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

export function mountSharedBracket({root,data,player,showBracket,onBack}){
 root._bracketCleanup?.();
 const state=data.bracket,entry=state?.locked&&state.shared?.find(e=>e.submitted&&e.player===player);
 if(!entry||!state.config){
  root.innerHTML='<h2>Player bracket</h2><p>'+(state?.locked?'This entered bracket is not available. Return to the leaderboard or refresh the page.':'Other players’ brackets stay private until the first playoff kickoff.')+'</p><button type="button" data-bracket-back>Back to leaderboard</button>';
  root.querySelector('[data-bracket-back]').onclick=onBack;return true;
 }
 return mountBracket({root,data:{...data,bracket:{...state,entry}},view:'picks',readOnly:true,bracketPlayer:player,showBracket,onBack});
}

export function mountBracket({root,data,view,api,reload,demo,navigation,showPicks,showBracket,notifyAccessLocked,readOnly=false,bracketPlayer,onBack}){
 root._bracketCleanup?.();
 const state=data.bracket;if(!state)return false;
 const pending=!state.config;
 const cfg=state.config||{teams:Array.from({length:12},(_,i)=>({id:'pending-seed-'+(i+1),seed:i+1,name:'Seed '+(i+1),placeholder:true})),deadline:null};
 let accessLocked=!demo&&data.access?.unlocked===false;
 const editingClosed=()=>readOnly||data.hostView||pending||state.locked||!data.available||(!demo&&Date.now()>=Date.parse(cfg.deadline));
 let disabled=editingClosed();
 const deadline=pending?'Not announced':new Intl.DateTimeFormat('en-US',{dateStyle:'medium',timeStyle:'short',timeZone:'America/Chicago'}).format(new Date(cfg.deadline))+' Central';
 if(['standings','compare'].includes(view)){mountPoolResults({root,state,teams:cfg.teams,view,showPicks,showBracket});return true;}
 if(view!=='picks')return false;
 let draft=structuredClone(state.entry?.picks||{}),guess=state.entry?.guess??'',winningGuess=state.entry?.winningGuess??state.entry?.winning_guess??'';
 let dirty=false,saving=false,layout='bracket',activeRound=0;
 const gameNumber=id=>SLOTS.findIndex(s=>s.id===id)+1;
 const teamFor=ref=>cfg.teams.find(t=>t.id===(typeof ref==='number'?cfg.teams.find(t=>t.seed===ref)?.id:draft[ref]?.team));
 const matchup=s=>s.from.map(ref=>teamFor(ref)?.name||(typeof ref==='number'?'Seed '+ref:'Winner of Game '+gameNumber(ref))).join(' vs. ');
 const validScore=value=>value!==''&&Number.isInteger(Number(value))&&Number(value)>=0&&Number(value)<=200;
 function completion(){
  const missing=SLOTS.find(s=>!draft[s.id]),totalOK=validScore(guess),winnerOK=validScore(winningGuess)&&(!totalOK||Number(winningGuess)<=Number(guess));
  return {count:SLOTS.filter(s=>draft[s.id]).length,scores:Number(totalOK)+Number(winnerOK),target:missing?.id||(!totalOK?'championshipGuess':!winnerOK?'championshipWinnerGuess':null)};
 }
 function statusText(){
  if(readOnly)return 'These are '+bracketPlayer+'’s saved picks and championship score predictions.';
  if(pending)return '';
  if(demo)return dirty?'Practice picks saved on this device.':'';
  if(dirty&&accessLocked)return 'Your choices are not saved. Contact your pool admin to unlock saving.';
  if(data.hostView)return 'Manage this event from LINKS Owner Admin. Sign in with your player account to enter your own bracket.';
  if(accessLocked)return 'Choose your teams now. Contact your pool admin to unlock saving. Your choices are not saved yet.';
  if(state.locked&&dirty)return 'Kickoff has passed. Unsaved changes were not entered.';
  if(dirty)return 'Unsaved changes — save a draft or lock in your updated picks.';
  if(state.entry?.submitted)return winningGuess===''&&!state.locked?'Your bracket is saved. Add the winning-team score and lock in your picks again.':'Your picks are saved and entered.';
  return state.entry?'Draft saved — submit the complete bracket before the deadline.':'';
 }
 function progressMarkup(){
  if(pending||readOnly)return '';
  const p=completion();
  return '<div class="cfp-progress"><div><strong id="cfpPickProgress">'+p.count+' of 11 winners picked</strong><span id="cfpScoreProgress">'+p.scores+' of 2 tiebreakers filled</span><progress id="cfpProgressMeter" max="13" value="'+(p.count+p.scores)+'" aria-label="Bracket completion"></progress></div>'+(!disabled?'<button type="button" id="bracketNext" '+(!p.target?'hidden':'')+'>Next missing pick →</button>':'')+'</div>';
 }
 function updateProgress(){
  const p=completion();
  if(root.querySelector('#cfpPickProgress')){
   root.querySelector('#cfpPickProgress').textContent=p.count+' of 11 winners picked';
   root.querySelector('#cfpScoreProgress').textContent=p.scores+' of 2 tiebreakers filled';
   root.querySelector('#cfpProgressMeter').value=p.count+p.scores;
   const next=root.querySelector('#bracketNext');if(next){next.hidden=!p.target;next.textContent=p.target?.startsWith('championship')?'Finish tiebreakers →':'Next missing pick →';}
  }
  const summary=root.querySelector('#cfpSaveSummary');if(summary){summary.textContent=!dirty&&state.entry?.submitted?'Saved & entered ✓':!dirty&&state.entry?'Draft saved · '+p.count+' / 11 picks':p.count===11&&p.scores===2?'All picks complete · Not saved':p.count+' / 11 picks · '+p.scores+' / 2 tiebreakers';summary.dataset.saved=String(!dirty&&!!state.entry?.submitted);}
  const status=root.querySelector('#bracketStatus');if(status){status.textContent=statusText();status.classList.toggle('cfp-saved-confirmation',!dirty&&!!state.entry?.submitted);}
 }
 function captureGuess(){
  guess=root.querySelector('#championshipGuess')?.value??guess;
  winningGuess=root.querySelector('#championshipWinnerGuess')?.value??winningGuess;
 }
 function card(s){
  const p=draft[s.id]||{},next=SLOTS.find(n=>n.from.includes(s.id)),winner=cfg.teams.find(t=>t.id===p.team),result=state.standings?.results?.[s.id];
  return '<article id="cfp-game-'+s.id+'" class="cfp-entry" data-slot="'+s.id+'" tabindex="-1"><p class="cfp-game-label">Game '+gameNumber(s.id)+' <span>· '+ROUND_POINTS[s.round]+' pts</span></p><h4>'+esc(matchup(s))+'</h4><div class="teams">'+s.from.map(ref=>{
   const t=teamFor(ref),source=typeof ref==='number'?(s.round===1?'First-round bye':'Seed '+ref):'Winner of Game '+gameNumber(ref);
   if(!t)return '<button type="button" class="cfp-feeder" data-go-slot="'+ref+'"><span>'+source+'</span><small>'+esc(matchup(SLOTS.find(g=>g.id===ref)))+'</small><b>Choose the advancing team</b></button>';
   return '<button type="button" title="'+esc(t.name+(t.placeholder?'':' · Record: '+(t.record||'Not posted')+(t.rank?' · Rank #'+t.rank:'')))+'" data-pick="'+esc(t.id)+'" aria-pressed="'+(p.team===t.id)+'" '+(disabled?'disabled':'')+'>'+(t.logo?'<img src="'+esc(t.logo)+'" alt="">':'')+'<span class="cfp-team-copy"><b>'+(t.placeholder?'':'<span class="cfp-team-seed">#'+t.seed+'</span> ')+esc(t.name)+(p.team===t.id?'<span class="cfp-team-check" aria-hidden="true"> ✓</span>':'')+'</b>'+(!t.placeholder?'<small>Record: '+esc(t.record||'Not posted')+(t.rank?' · Rank #'+t.rank:'')+'</small>':'')+'</span></button>';
  }).join('')+'</div><p class="cfp-round-points">'+ROUND_POINTS[s.round]+' points for the correct winner</p><div class="cfp-advancement">'+(winner?'<strong>'+esc(winner.name)+(next?' advances':' is your champion')+'</strong>':'<span>Tap a team to advance</span>')+'</div>'+(readOnly?'<p class="cfp-viewer-result '+(result?(result.winner===p.team?'correct':'incorrect'):'pending')+'">'+(result?(result.winner===p.team?'✓ Correct':'✕ Incorrect'):'Result pending')+'</p>':'')+(s.id==='final'?'<div class="cfp-tiebreaker"><h3>Tiebreakers</h3><label>Championship total points<input form="bracketSave" id="championshipGuess" type="number" min="0" max="200" step="1" inputmode="numeric" value="'+esc(guess)+'" '+(disabled?'disabled':'')+'></label><label>Winning-team score<input form="bracketSave" id="championshipWinnerGuess" type="number" min="0" max="200" step="1" inputmode="numeric" value="'+esc(winningGuess)+'" '+(disabled?'disabled':'')+'></label><p>Include overtime. Example: 28–24 = total 52, winner 28.</p><details><summary>How ties are broken</summary><p>Closest total, then closest winning-team score, then most correct picks. Still equal? Shared rank.</p></details></div>':'')+'</article>';
 }
 function drawConnections(){
  const board=root.querySelector('.cfp-bracket'),svg=board?.querySelector('.cfp-connections');if(!svg)return;
  svg.replaceChildren();if(layout!=='bracket')return;
  const bounds=board.getBoundingClientRect();svg.setAttribute('viewBox','0 0 '+bounds.width+' '+bounds.height);
  for(const target of SLOTS)for(const source of target.from.filter(ref=>typeof ref==='string')){
   const a=board.querySelector('[data-slot="'+source+'"]')?.getBoundingClientRect(),b=board.querySelector('[data-slot="'+target.id+'"]')?.getBoundingClientRect();if(!a||!b)continue;
   const backwards=b.left<a.left,x=(backwards?a.left:a.right)-bounds.left,y=a.top+a.height/2-bounds.top,end=(backwards?b.right:b.left)-bounds.left,endY=b.top+b.height/2-bounds.top,mid=(x+end)/2;
   const path=document.createElementNS('http://www.w3.org/2000/svg','path');path.setAttribute('d',`M ${x} ${y} H ${mid} V ${endY} H ${end}`);path.setAttribute('class',draft[source]?.team?'selected-path':'pending-path');svg.append(path);
  }
 }
 function roundJump(round){
  if(saving)return;captureGuess();layout='rounds';activeRound=round;render();
  root.querySelector('.cfp-round-shortcuts')?.scrollIntoView({block:'start'});
  root.querySelector('[data-jump-round="'+round+'"]')?.focus({preventScroll:true});
 }
 function nextMissing(){
  captureGuess();const target=completion().target;if(!target)return;
  const slot=SLOTS.find(s=>s.id===target);layout='rounds';activeRound=slot?.round??3;render();
  const el=slot?root.querySelector('[data-slot="'+slot.id+'"]'):root.querySelector('#'+target);
  el?.scrollIntoView({block:'center'});(slot?el?.querySelector('[data-pick]:enabled,[data-go-slot]'):el)?.focus({preventScroll:true});
 }
 function render(){
  disabled=editingClosed();
  root._bracketCleanup?.();const horizontal=root.querySelector('.cfp-board-viewport')?.scrollLeft||0;
  const columns=layout==='bracket'?[
   {round:0,side:'left',ids:['r8','r5']},{round:1,side:'left',ids:['q1','q4']},
   {round:2,side:'left',ids:['s1']},{round:3,side:'center',ids:['final']},
   {round:2,side:'right',ids:['s2']},{round:1,side:'right',ids:['q2','q3']},
   {round:0,side:'right',ids:['r7','r6']}
  ]:ROUNDS.map((_,round)=>({round,side:'list',ids:SLOTS.filter(s=>s.round===round).map(s=>s.id)}));
  const boardMarkup=columns.map(({round,side,ids})=>'<section class="cfp-round" data-round="'+round+'" data-side="'+side+'" '+(layout==='rounds'&&round!==activeRound?'hidden':'')+'><h3>'+ROUNDS[round]+'<small>'+ROUND_POINTS[round]+' points per correct winner</small></h3>'+ids.map(id=>card(SLOTS.find(s=>s.id===id))).join('')+'</section>').join('');
  const budget=readOnly?'Submitted bracket · Read only':pending?'':data.hostView?'LINKS host view':accessLocked?'Choose teams now · Admin unlock required to save.':disabled?(demo?'Practice results shown — clear sample results to edit':'Entire bracket locked'):demo?'Practice · Saves on this device':'Edits close: '+esc(deadline);
  root.innerHTML=(pending?'<p class="cfp-preview-note">Lineup coming soon. <a href="'+esc(navigation.practiceHref)+'">Try the practice bracket →</a></p>':'')+
   '<h2 class="cfp-bracket-heading">'+(readOnly?esc(bracketPlayer)+'’s bracket':pending?'Your playoff bracket':'Your full playoff bracket')+'</h2><p class="cfp-budget">'+budget+'</p><p id="bracketStatus" class="'+(!dirty&&state.entry?.submitted?'cfp-saved-confirmation':'')+'" role="status">'+esc(statusText())+'</p>'+progressMarkup()+
   (readOnly?'<div class="cfp-viewer-tools"><label>Player<select id="cfpBracketPlayer">'+state.shared.filter(e=>e.submitted).map(e=>'<option value="'+esc(e.player)+'" '+(e.player===bracketPlayer?'selected':'')+'>'+esc(e.player)+'</option>').join('')+'</select></label><button type="button" data-bracket-back>Back to leaderboard</button></div>':'')+
   '<div class="cfp-layout-nav" aria-label="Bracket layout"><button type="button" data-layout="bracket" aria-pressed="'+(layout==='bracket')+'">Bracket view</button><button type="button" data-layout="rounds" aria-pressed="'+(layout==='rounds')+'">Round by round</button></div>'+
   (!pending||layout==='rounds'?'<nav class="cfp-round-shortcuts" aria-label="Jump to a playoff round">'+ROUNDS.map((name,i)=>'<button type="button" data-jump-round="'+i+'" data-round="'+i+'" aria-pressed="'+(layout==='rounds'&&activeRound===i)+'">'+name+'</button>').join('')+'</nav>':'')+
   '<p class="cfp-swipe-hint">'+(layout==='bracket'?(readOnly?'Chosen teams are highlighted. Use a round shortcut or swipe across.':pending?'Swipe to explore, or choose Round by round.':'Tap a team to advance. Use a round shortcut or swipe across.'):'All '+ROUNDS[activeRound].toLowerCase()+' games. Choose a round above to continue.')+'</p>'+
   '<div class="cfp-board-viewport" data-layout="'+layout+'" tabindex="0" aria-label="Playoff bracket — scroll sideways for later rounds"><div class="cfp-bracket"><svg class="cfp-connections" aria-hidden="true"></svg>'+boardMarkup+'</div></div>'+
   (layout==='rounds'?'<div class="cfp-round-pager">'+(activeRound?'<button type="button" data-round-page="'+(activeRound-1)+'">← '+ROUNDS[activeRound-1]+'</button>':'<span></span>')+(activeRound<3?'<button type="button" data-round-page="'+(activeRound+1)+'">'+ROUNDS[activeRound+1]+' →</button>':'')+'</div>':'')+
   (readOnly?'':demo?'<div class="cfp-practice-next"><a class="action" href="'+esc(navigation.returnHref)+'">'+esc(navigation.returnLabel)+'</a><p>Practice only. Your practice picks do not enter the challenge.</p></div>':'<form id="bracketSave" class="cfp-savebar"><div class="cfp-save-copy"><strong id="cfpSaveSummary"></strong><small>'+(disabled?'Edits are unavailable.':accessLocked?'Not saved · Ask your pool admin to unlock saving.':'Edits allowed until the first playoff kickoff.')+'</small></div><div class="cfp-save-actions"><button type="button" id="saveDraft" '+(disabled?'disabled':'')+'>Save draft</button><button type="submit" '+(disabled?'disabled':'')+'>Lock in my picks</button></div><p role="status" id="saveStatus"></p></form>')+
   '<details class="cfp-scoring-help"><summary>How to play &amp; scoring</summary><p>Pick winners from the first round through the champion. Changing an earlier winner clears later picks that no longer fit. Points are automatic: 10 in the first round, 20 in the quarterfinals, 40 in the semifinals and 80 for the champion. Maximum: 280.</p><p>Save draft keeps unfinished picks. Lock in my picks saves and enters your complete bracket. You can update and lock in your picks again until the first playoff kickoff.</p><h3>How ties are broken</h3><ol><li>Closest championship combined score.</li><li>If still tied: closest winning-team score.</li><li>If still tied: most correct game picks.</li></ol><p>All scores include overtime. Equally close predictions stay tied, whether above or below the actual score.</p><p>'+esc(BRACKET_RULES)+'</p></details>';
  root.querySelector('.cfp-board-viewport').scrollLeft=horizontal;
  root.querySelectorAll('[data-layout]').forEach(b=>{if(b.tagName==='BUTTON')b.onclick=()=>{if(saving)return;captureGuess();layout=b.dataset.layout;render()}});
  root.querySelectorAll('[data-jump-round],[data-round-page]').forEach(b=>b.onclick=()=>roundJump(Number(b.dataset.jumpRound??b.dataset.roundPage)));
  root.querySelectorAll('[data-go-slot]').forEach(b=>b.onclick=()=>{
   const slot=SLOTS.find(s=>s.id===b.dataset.goSlot);if(!slot)return;
   if(layout==='rounds'){captureGuess();activeRound=slot.round;render();}
   const target=root.querySelector('[data-slot="'+slot.id+'"]');target?.scrollIntoView({block:'center'});target?.focus({preventScroll:true});
  });
  const observer=new ResizeObserver(drawConnections);observer.observe(root.querySelector('.cfp-bracket'));let frame=requestAnimationFrame(drawConnections);
  const unload=e=>{if(dirty&&!demo&&!editingClosed()){e.preventDefault();e.returnValue='';}};
  window.addEventListener('beforeunload',unload);
  root._bracketCleanup=()=>{observer.disconnect();cancelAnimationFrame(frame);window.removeEventListener('beforeunload',unload);root._bracketHasChanges=null;root._bracketRefreshAccess=null};
  root._bracketHasChanges=()=>dirty&&!demo&&!editingClosed();
  if(readOnly){root.querySelector('#cfpBracketPlayer').onchange=e=>showBracket(e.target.value);root.querySelector('[data-bracket-back]').onclick=onBack;return;}
  root._bracketRefreshAccess=()=>{
   accessLocked=!demo&&data.access?.unlocked===false;
   updateProgress();
   if(!editingClosed()){
    root.querySelector('.cfp-budget').textContent=accessLocked?'Choose teams now · Admin unlock required to save.':demo?'Practice · Saves on this device':'Edits close: '+deadline;
    const copy=root.querySelector('.cfp-save-copy small');if(copy)copy.textContent=accessLocked?'Not saved · Ask your pool admin to unlock saving.':'Edits allowed until the first playoff kickoff.';
   }
  };
  updateProgress();
  const next=root.querySelector('#bracketNext');if(next)next.onclick=nextMissing;
  root.querySelectorAll('[data-pick]').forEach(b=>b.onclick=()=>{
   const id=b.closest('[data-slot]').dataset.slot;
   if(editingClosed()||saving||draft[id]?.team===b.dataset.pick)return;captureGuess();draft[id]={team:b.dataset.pick};draft=cleanBracket(draft,cfg.teams);dirty=true;
   if(demo)void persistPractice();const top=scrollY;render();scrollTo({top,behavior:'instant'});root.querySelector('[data-slot="'+id+'"] [data-pick="'+draft[id].team+'"]')?.focus({preventScroll:true});
  });
  root.querySelectorAll('#championshipGuess,#championshipWinnerGuess').forEach(input=>input.oninput=()=>{if(editingClosed()||saving)return;captureGuess();dirty=true;updateProgress();if(demo)void persistPractice()});
  if(demo)return;
  root.querySelector('#saveDraft').onclick=()=>void save(false);
  root.querySelector('#bracketSave').onsubmit=e=>{e.preventDefault();void save(true)};
 }
 async function save(submit){
  if(editingClosed()||saving)return;captureGuess();
  const note=root.querySelector('#saveStatus'),controls=root.querySelectorAll('#bracketSave button,[data-pick],#championshipGuess,#championshipWinnerGuess');
  try{validateBracket(draft,cfg.teams,guess===''?null:Number(guess),submit,winningGuess===''?null:Number(winningGuess));}
  catch(error){if(submit&&completion().target)nextMissing();root.querySelector('#saveStatus').textContent=error.message;return;}
  saving=true;controls.forEach(b=>b.disabled=true);note.textContent='Saving your bracket…';
  try{
   await api({action:'bracketSave',picks:draft,guess:guess===''?null:Number(guess),winningGuess:winningGuess===''?null:Number(winningGuess),submit,revision:cfg.revision,version:state.entry?.version||0});
   dirty=false;await reload();
  }catch(error){note.textContent=error.message;if(error.code==='PICKS_ACCESS_LOCKED')notifyAccessLocked?.();controls.forEach(b=>b.disabled=disabled||state.locked||Date.now()>=Date.parse(cfg.deadline));}
  finally{saving=false;}
 }
 async function persistPractice(){
  captureGuess();const value=guess===''?null:Number(guess);let complete=false;
  try{validateBracket(draft,cfg.teams,value,true,winningGuess===''?null:Number(winningGuess));complete=true}catch{}
  try{await api({action:'bracketSave',picks:structuredClone(draft),guess:value,winningGuess:winningGuess===''?null:Number(winningGuess),submit:complete});}
  catch(error){root.querySelector('#bracketStatus').textContent=error.message}
 }
 render();return true;
}
