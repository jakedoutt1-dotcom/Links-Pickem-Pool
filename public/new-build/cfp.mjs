import {venmoLink} from './cfp-pool-links.mjs';
import {playoffNavigation} from './cfp-navigation.mjs?v=hosted-closed1';
import {hostedMode,hostedAdmin,eventHeaders,mountHostedEvent,shareHostedEvent} from './hosted-cfp.mjs?v=hosted-closed1';
import {mountBracket,mountSharedBracket} from './cfp-bracket-ui.mjs?v=static-save1';
import {SLOTS,participants,BRACKET_RULES,bracketStandings,cleanBracket} from './cfp-bracket-core.mjs?v=pool-return1';
import {cfpSeason} from './cfp-core.mjs';
const $=id=>document.getElementById(id),esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const q=new URLSearchParams(location.search),demo=q.get('demo')==='1';let selected={};try{selected=JSON.parse(localStorage.getItem('links-current-pool')||'{}')}catch{}
let pool=q.get('pool')||selected.id;const token=()=>localStorage.getItem('links-legacy-token')||localStorage.getItem('links-token');let season=Number(q.get('season')||q.get('returnSeason'))||cfpSeason(),view='picks',data,busy=false,demoEntry=null,demoFinal=false,demoSnapshot=null;let bracketPlayer='';const practiceKey='links-cfp-practice-v3';

$('cfpContenders').closest('main').querySelector('.workspace').after($('cfpContenders'));
if(demo||(pool&&!hostedMode))$('hostedEvent').hidden=true;
if(demo){const back=$('cfpBack'),nav=playoffNavigation(q,{season});back.href=nav.returnHref;back.textContent=nav.returnLabel;}
$('rules').innerHTML='<p>Pick all 11 winners, including the champion. Correct picks earn 10 / 20 / 40 / 80 points by round, up to 280.</p><p>Save draft keeps unfinished picks. Lock in my picks enters a complete bracket. You can edit and save again until the first playoff kickoff. Your admin must unlock saving first.</p><h3>Tiebreakers</h3><ol><li>Closest championship total points.</li><li>Closest winning-team score.</li><li>Most correct game picks.</li></ol><p>Include overtime. Equally close guesses tie. Still equal after all three? Players share rank. Brackets stay private until kickoff.</p><details><summary>Full rules &amp; examples</summary><p>'+esc(BRACKET_RULES)+'</p></details>';$('demoNotice').hidden=!demo;
for(let y=season-2;y<=season+1;y++)$('season').add(new Option(y+'-'+String(y+1).slice(-2),y));$('season').value=season;
function fixture(){
 const teams=demoSnapshot.teams;
 const config={teams,revision:1,deadline:new Date(Date.now()+86400000).toISOString(),locked:demoFinal},actual={},games=SLOTS.map(s=>{const ids=participants(s,actual,teams);actual[s.id]={team:ids[0]};return {id:s.id,title:['CFP First Round','CFP Quarterfinal','CFP Semifinal','CFP National Championship'][s.round],start:config.deadline,home:{...teams.find(t=>t.id===ids[0]),score:demoFinal?28:null},away:{...teams.find(t=>t.id===ids[1]),score:demoFinal?24:null},final:demoFinal,winner:demoFinal?ids[0]:null,status:demoFinal?'Final':'Scheduled'}});
 const entries=demoEntry?[demoEntry]:[];return {player:'You',admin:true,available:true,games,bracket:{config,locked:demoFinal,setupLocked:!!demoEntry,entry:demoEntry,shared:demoFinal?entries:[],standings:bracketStandings(['You','Demo Rival'],entries,teams,games,demoFinal)}};
}
async function api(body,counts=false){
 if(demo){if(body?.action==='bracketSave'){demoEntry={player:'You',picks:structuredClone(body.picks),guess:body.guess,winningGuess:body.winningGuess,submitted:body.submit,version:(demoEntry?.version||0)+1};try{localStorage.setItem(practiceKey,JSON.stringify({date:demoSnapshot.date,entry:demoEntry}))}catch{throw Error('Your browser could not save this practice bracket. Check its storage settings.')}return {ok:true}}throw Error('Setup changes are disabled in the demo.');}
 const r=await fetch('./api/cfp?'+new URLSearchParams({pool,season,...(counts?{counts:1}:{})}),{method:body?'POST':'GET',headers:hostedMode?eventHeaders():{Authorization:'Bearer '+token(),'Content-Type':'application/json'},cache:'no-store',signal:AbortSignal.timeout(20000),...(body?{body:JSON.stringify({pool,season,...body})}:{})}),j=await r.json();if(!r.ok)throw Object.assign(Error(j.error||'Unable to complete this request.'),{code:j.code});return j;
}
function showAccessNotice(unlocked=false){
 $('cfpAccessTitle').textContent=unlocked?'Your picks are unlocked':'Unlock to save your picks';
 $('cfpAccessDescription').textContent=unlocked?'Your pool admin has unlocked saving for you.':'Contact your pool admin to unlock your picks.';
 $('cfpAccessHelp').textContent=unlocked?'Choose your teams, then use Save draft or Lock in my picks. All edits close at the first playoff kickoff.':'Your choices are still on this page, but haven’t been saved. Once unlocked, try saving again before the first playoff kickoff.';
 $('cfpAccessDismiss').textContent=unlocked?'Got it':'Keep picking';
 if(!$('cfpAccessNotice').open)$('cfpAccessNotice').showModal();
}
function updateAccessStatus(unlocked){
 const button=$('cfpAccessStatus');
 button.hidden=demo||data?.hostView||typeof unlocked!=='boolean';
 if(button.hidden)return;
 data.access={...data.access,unlocked};
 button.dataset.unlocked=String(unlocked);
 $('cfpAccessLabel').textContent=unlocked?'Your picks: unlocked':'Your picks: locked';
 button.onclick=()=>showAccessNotice(data.access.unlocked);
 $('content')._bracketRefreshAccess?.();
}
function renderCounts(data){
 if(demo)return;
 if(data.access)updateAccessStatus(data.access.unlocked);
 $('cfpCounts').hidden=false;
 $('cfpJoinedCount').textContent=Number(data.playerCount??data.bracket?.standings?.rows.length??0);
 $('cfpEnteredCount').textContent=Number(data.entryCount??data.bracket?.standings?.rows.filter(r=>r.submitted).length??0);
 const players=data.players??data.bracket?.standings?.rows.map(r=>({name:r.player}));
 if(players)$('cfpJoinedNames').innerHTML=players.length?players.map(p=>'<li>'+esc(p.name)+'</li>').join(''):'<li>No players have joined yet.</li>';
 const entrants=data.entrants??data.bracket?.standings?.rows.filter(r=>r.submitted).map(r=>({name:r.player}));
 if(entrants)$('cfpEnteredNames').innerHTML=entrants.length?entrants.map(p=>'<li>'+esc(p.name)+'</li>').join(''):'<li>No playoff brackets have been submitted yet.</li>';
}
for(const prefix of ['cfpJoined','cfpEntered'])$(prefix+'Toggle').onclick=()=>{
 const panel=$(prefix+'Players');panel.hidden=!panel.hidden;
 $(prefix+'Toggle').setAttribute('aria-expanded',String(!panel.hidden));
 $(prefix+'Toggle').querySelector('small').textContent=panel.hidden?'Names':'Hide names';
};

function discardEdits(){return !$('content')._bracketHasChanges?.()||confirm('You have unsaved bracket changes. Leave without saving?');}
function showPlayerBracket(player){if(busy)return;bracketPlayer=player;view='player-bracket';render();$('content').scrollIntoView({block:'start'});}
function render(){
 const field=$('cfpContenders'),confirmed=!demo&&data.bracket?.config?.teams;field.hidden=!confirmed;
 if(confirmed){field.innerHTML='<div class="contender-title"><h2>OFFICIAL PLAYOFF LINEUP</h2><p>The confirmed tournament seeds.</p></div><ol class="cfp-team-standings">'+confirmed.map(t=>'<li><span class="cfp-team-rank">#'+t.seed+'</span><img src="'+esc(t.logo)+'" alt="" width="28" height="28"><span class="cfp-team-full">'+esc(t.name)+'</span><abbr class="cfp-team-short" title="'+esc(t.name)+'">'+esc(t.name.slice(0,4).toUpperCase())+'</abbr><span class="cfp-team-record">'+esc(t.record||'')+'</span></li>').join('')+'</ol>';}else field.replaceChildren();
 $('identity').textContent=(demo?'Practice bracket — example teams, not the official field':selected.name||'College playoff pool')+(hostedMode?'': ' — '+data.player);
 if(hostedMode){$('identity').textContent='Your bracket · '+data.player;$('identity').title=selected.name||'LINKS College Playoff Challenge';}
 const deadline=data.bracket?.config?.deadline;
 $('cfpDeadline').hidden=demo||!deadline;
 $('cfpDeadline').textContent=deadline?(data.bracket.locked?'Bracket closed · ':'Picks close: ')+new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZone:'America/Chicago'}).format(new Date(deadline))+' Central':'';
 const venmo=!demo&&!hostedMode&&venmoLink(data.poolLinks?.venmo||(Number(pool)===26?'@demeza':''));
 $('cfpVenmo').hidden=!venmo;
 const venmoAnchor=$('cfpVenmo').querySelector('a');venmoAnchor.removeAttribute('href');venmoAnchor.textContent='';
 if(venmo){venmoAnchor.href=venmo.href;venmoAnchor.textContent='Open in Venmo · @'+venmo.handle;}

 renderCounts(data);
 const views={picks:'Full bracket',scores:demo?'Sample results':'Live scores',standings:'Leaderboard',compare:'Everyone’s picks'};$('tabs').innerHTML=Object.entries(views).map(([key,label])=>'<button data-view="'+key+'" class="'+((view==='player-bracket'?'standings':view)===key?'active':'')+'">'+label+'</button>').join('');$('tabs').querySelectorAll('button').forEach(b=>b.onclick=()=>{if(busy||!discardEdits())return;view=b.dataset.view;render()});
 const share=$('cfpShare');share.hidden=demo||!data.admin||hostedMode;share.onclick=async()=>{share.disabled=true;try{await (await import('./invite-qr.mjs?v=cfp-share1')).openInviteQR(pool,{game:'cfp'})}catch(error){$('message').textContent=error.message}finally{share.disabled=false}};
 const accessPanel=$('playerAccess');accessPanel.hidden=demo||!data.admin||hostedMode;
 if(!accessPanel.hidden){
  accessPanel.innerHTML='<details><summary>Manage player access</summary><p>Unlock each player when they are ready to enter this playoff pool. Access applies to this season only. Unlocking does not extend the first-kickoff deadline.</p><div class="table-wrap"><table><thead><tr><th>Player</th><th>Access</th><th>Action</th></tr></thead><tbody>'+(data.access?.players||[]).map((p,i)=>'<tr><td>'+esc(p.name)+'</td><td><span class="cfp-access-tag" data-unlocked="'+p.unlocked+'">'+(p.unlocked?'Unlocked':'Locked')+'</span></td><td><button type="button" data-access-index="'+i+'">'+(p.unlocked?'Lock picks':'Unlock picks')+'</button></td></tr>').join('')+'</tbody></table></div><p id="accessStatus" role="status"></p></details>';
  accessPanel.querySelectorAll('[data-access-index]').forEach(button=>button.onclick=async()=>{
   const player=data.access.players[Number(button.dataset.accessIndex)];
   accessPanel.querySelectorAll('button').forEach(b=>b.disabled=true);
   const unlocked=!player.unlocked;
   try{
    await api({action:'playerAccess',player:player.name,unlocked});
    if($('content')._bracketHasChanges?.()){
     player.unlocked=unlocked;
     if(player.name===data.player)updateAccessStatus(unlocked);
     const tag=button.closest('tr').querySelector('.cfp-access-tag');tag.dataset.unlocked=String(unlocked);tag.textContent=unlocked?'Unlocked':'Locked';
     button.textContent=unlocked?'Lock picks':'Unlock picks';accessPanel.querySelectorAll('button').forEach(b=>b.disabled=false);
    }else await load();
    accessPanel.querySelector('details').open=true;accessPanel.querySelector('#accessStatus').textContent=player.name+' — picks '+(unlocked?'unlocked.':'locked.');
   }
   catch(error){accessPanel.querySelector('#accessStatus').textContent=error.message;accessPanel.querySelectorAll('button').forEach(b=>b.disabled=false);}
  });
 }
 if(view==='player-bracket'){mountSharedBracket({root:$('content'),data,player:bracketPlayer,showBracket:showPlayerBracket,onBack:()=>{view='standings';render()}});return;}
 if(mountBracket({root:$('content'),data,view,api,reload:load,demo,notifyAccessLocked:()=>{updateAccessStatus(false);showAccessNotice(false)},showBracket:showPlayerBracket,navigation:playoffNavigation(q,{pool,season}),showPicks:player=>{view='compare';$('content')._comparePlayer=player;render();}}))return;
 if(!demo&&!data.bracket?.config){$('content').innerHTML='<h2>Waiting for the official lineup</h2><p>The confirmed teams and schedule will appear automatically.</p>';return;}
 if(!demo&&data.games.some(g=>/first round/i.test(g.title)&&g.tbd)){
  const teams=data.bracket.config.teams;
  $('content').innerHTML='<h2>Official first-round matchups</h2><p>The teams are confirmed. Individual kickoff assignments are updating.</p>'+SLOTS.filter(s=>s.round===0).map(s=>'<article class="cfp-entry"><h3>'+s.from.map(seed=>{const t=teams.find(t=>t.seed===seed);return '<img src="'+esc(t.logo)+'" alt="" width="28" height="28" style="background:white;border-radius:5px;padding:2px;object-fit:contain;vertical-align:middle"> #'+seed+' '+esc(t.name)}).join(' vs. ')+'</h3></article>').join('');return;
 }
 $('content').innerHTML='<h2>'+(demo?'Simulated playoff results':'Official playoff results')+'</h2>'+(data.games.length?data.games.map(g=>'<article class="cfp-entry"><h3>'+esc(g.title)+'</h3><p>'+esc(g.away.name)+' '+esc(g.away.score??'')+' vs. '+esc(g.home.name)+' '+esc(g.home.score??'')+'</p><p>'+esc(g.status)+' · '+(demo?'Practice matchup':esc(new Date(g.start).toLocaleString()))+'</p></article>').join(''):'<p>No playoff schedule is posted yet.</p>')+(demo?'<button id="demoResults">'+(demoFinal?'Reset demo results':'Simulate final results')+'</button>':'');
 if($('demoResults'))$('demoResults').onclick=()=>{demoFinal=!demoFinal;void load()};
}
async function load(){
 if(busy)return;busy=true;$('message').textContent='Loading playoff bracket…';
 try{
  if(demo&&!demoSnapshot){
   demoSnapshot={date:'seed-preview-v1',teams:[['Georgia',61],['Utah',254],['Texas',251],['Notre Dame',87],['Tennessee',2633],['Alabama',333],['Miami',2390],['Wake Forest',154],['UCLA',26],['BYU',252],['Texas Tech',2641],['Oregon',248]].map(([name,logoId],i)=>({id:'practice-seed-'+(i+1),seed:i+1,name,record:'Practice',logo:'./assets/cfp-practice/'+logoId+'.png'}))};
   try{const saved=JSON.parse(localStorage.getItem(practiceKey)||'null');if(saved?.date===demoSnapshot.date&&saved.entry)demoEntry={...saved.entry,picks:cleanBracket(saved.entry.picks,demoSnapshot.teams)};}catch{}
   $('demoNotice').textContent='PRACTICE ONLY — example teams. Saves stay on this device.';$('season').disabled=true;
  }
  data=demo?fixture():await api();render();$('message').textContent=data.warning||'';
 }catch(error){$('message').textContent=error.message;$('content').querySelectorAll('button,select,input').forEach(b=>b.disabled=true)}finally{busy=false}
}
$('refresh').onclick=()=>{if(discardEdits())void load()};$('season').onchange=()=>{if(busy||!discardEdits()){$('season').value=season;return}season=Number($('season').value);demoEntry=null;demoFinal=false;void load()};
if(hostedMode)void mountHostedEvent($('hostedEvent'),async event=>{pool=event.id;season=event.season;selected={name:event.name};$('season').value=season;$('season').disabled=true;await load()});else if(demo||(pool&&token()))void load();else $('message').innerHTML='Sign in through <a href="./control-center.html">your Locker Room</a>, or <a href="'+esc(playoffNavigation(q,{pool,season}).practiceHref)+'">try the demo</a>.';
const timer=setInterval(()=>{if(!demo&&data?.bracket?.config&&Date.now()>=Date.parse(data.bracket.config.deadline)){data.bracket.locked=true;$('content').querySelectorAll('#bracketSave button,#bracketSave input,#championshipGuess,#championshipWinnerGuess,[data-slot] button,[data-slot] select').forEach(b=>b.disabled=true);const note=$('bracketStatus');if(note&&view!=='player-bracket')note.textContent='The entire bracket is locked. No more edits can be saved.';$('content')._bracketHasChanges=()=>false;const saveCopy=$('content').querySelector('.cfp-save-copy small');if(saveCopy)saveCopy.textContent='The bracket is locked.';}},1000);
const countTimer=setInterval(()=>{if(!demo&&data&&!busy&&!document.hidden)void api(null,true).then(renderCounts).catch(()=>{})},30000);window.addEventListener('pagehide',e=>{if(!e.persisted)clearInterval(countTimer)},{once:true});
const refreshTimer=setInterval(()=>{if(!document.hidden&&!busy&&data&&!$('content')._bracketHasChanges?.()&&(['scores','standings','compare','player-bracket'].includes(view)||!data?.bracket?.config||data?.access?.unlocked===false))void load()},60000);window.addEventListener('pagehide',e=>{if(!e.persisted){clearInterval(timer);clearInterval(refreshTimer)}},{once:true});
