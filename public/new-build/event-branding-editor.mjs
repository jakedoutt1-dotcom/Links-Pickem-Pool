import {eventBrandingRequest,eventBrandingSeason,poolBrandingToken,ownerBrandingToken} from './event-branding.mjs';
import {validateChallengeConfig} from './march-challenge-core.mjs';
import {esc} from './march-challenge-ui.mjs';
import {editorFields,readEditor,renderEditorPreview,wireLogoUploads} from './challenge-editor.mjs';
const root=document.getElementById('eventBrandingEditor'),note=document.getElementById('eventBrandingStatus'),query=new URLSearchParams(location.search),titles={playoff:'NFL Playoff Challenge',march:'March Madness'};
let context={pool:query.get('pool')||'',game:query.get('game')||'playoff',season:0},state=null,dirty=false,useOwner=false;
context.season=Number(query.get('season'))||eventBrandingSeason(context.game);
const gameURL=()=> './'+(context.game==='march'?'march-madness.html':'playoff.html')+'?'+new URLSearchParams({pool:context.pool,...(context.game==='march'?{season:context.season}:{})});
function login(){root.innerHTML='<p>Sign in as this pool’s commissioner or LINKS Owner Admin to manage host and prize details.</p><div class="challenge-actions"><a href="./control-center.html">Open my Locker Room</a><a href="./links-admin.html">Open LINKS Admin</a></div>'}
async function choosePool(){
 if(ownerBrandingToken()){
  try{const response=await fetch('./api/links-admin',{headers:{Authorization:'Bearer '+ownerBrandingToken()},cache:'no-store'}),data=await response.json();if(!response.ok)throw Error(data.error||'Owner access required.');
   const pools=data.pools||[];root.innerHTML='<form class="challenge-form event-pool-choice"><label>Event game<select name="game"><option value="playoff">NFL Playoff Challenge</option><option value="march">March Madness</option></select></label><label>Pool<select name="pool" required></select></label><button type="submit" class="challenge-primary">Manage host &amp; prizes →</button><p data-pool-note></p></form>';
   const form=root.querySelector('form');form.elements.game.value=['playoff','march'].includes(context.game)?context.game:'playoff';const update=()=>{const game=form.elements.game.value,select=form.elements.pool;select.replaceChildren();const available=pools.filter(pool=>(pool.games||[]).some(entry=>typeof entry==='string'?entry===game:entry.game_type===game&&Number(entry.active)!==0));for(const pool of available)select.add(new Option(pool.name+' · '+pool.code,pool.id));form.querySelector('button').disabled=!available.length;form.querySelector('[data-pool-note]').textContent=available.length?'Choose the pool whose event you want to brand.':'No active pools for this game are available.'};form.elements.game.onchange=update;update();
   form.onsubmit=event=>{event.preventDefault();location.assign('./event-branding.html?'+new URLSearchParams({pool:form.elements.pool.value,game:form.elements.game.value,season:eventBrandingSeason(form.elements.game.value)}))};return;
  }catch(error){note.textContent=error.message;}
 }
 if(poolBrandingToken()){let current=null;try{current=JSON.parse(localStorage.getItem('links-current-pool')||'null')}catch{}if(current?.id){context.pool=String(current.id);history.replaceState(null,'','./event-branding.html?'+new URLSearchParams(context));await load();return}}
 login();
}
async function load(){
 if(!context.pool)return choosePool();if(!poolBrandingToken()&&!ownerBrandingToken())return login();
 try{
  useOwner=!poolBrandingToken()&&!!ownerBrandingToken();
  try{state=await eventBrandingRequest(context,null,{owner:useOwner})}catch(error){if(!useOwner&&ownerBrandingToken()&&[401,403].includes(error.status)){useOwner=true;state=await eventBrandingRequest(context,null,{owner:true})}else throw error;}
  if(!state.canManage&&ownerBrandingToken()&&!useOwner){useOwner=true;state=await eventBrandingRequest(context,null,{owner:true})}
  context={pool:String(state.pool.id),game:state.game,season:state.season};if(!state.canManage){root.innerHTML='<p>Only this pool’s commissioner can manage its host, sponsors and prizes.</p><a href="'+esc(gameURL())+'">Back to the event →</a>';return}render();
 }catch(error){note.textContent=error.message;root.innerHTML='<p>Event details could not be opened.</p><div class="challenge-actions"><button type="button" id="brandingRetry">Try again</button><a href="./control-center.html">My Locker Room</a><a href="./links-admin.html">LINKS Admin</a></div>';document.getElementById('brandingRetry').onclick=load;}
}
function render(){
 root.innerHTML='<h2>'+esc(titles[context.game])+' · '+context.season+'</h2><p>'+esc(state.pool.name)+'</p><div class="challenge-actions"><a href="'+esc(gameURL())+'">Open event →</a>'+(state.canInvite?'<button type="button" id="brandingShare">Share event &amp; QR</button>':'<span>Open this pool as its commissioner to share an invitation.</span>')+'</div><form id="eventBrandingForm" class="challenge-form">'+editorFields(state.config)+'<small>Save the host, sponsor and prize details to show them to this pool’s players.</small><div class="challenge-actions"><button type="submit" class="challenge-primary">Save host &amp; prizes</button><button type="button" id="brandingReload">Reload saved details</button></div></form><section class="event-preview"><h2>Preview</h2><div id="eventBrandingPreview"></div></section>';
 const form=document.getElementById('eventBrandingForm'),preview=document.getElementById('eventBrandingPreview');renderEditorPreview(preview,state.config);wireLogoUploads(form,()=>useOwner?ownerBrandingToken():poolBrandingToken());
 form.oninput=()=>{dirty=true;try{renderEditorPreview(preview,validateChallengeConfig(readEditor(form)))}catch{}};
 document.getElementById('brandingReload').onclick=async()=>{if(dirty&&!confirm('Reload saved host and prize details and discard your unsaved changes?'))return;dirty=false;await load();};
 document.getElementById('brandingShare')?.addEventListener('click',async()=>{try{await (await import('./invite-qr.mjs?v=bracket-events1')).openInviteQR(context.pool,{game:context.game})}catch(error){note.textContent=error.message}});
 form.onsubmit=async event=>{event.preventDefault();const buttons=[...form.querySelectorAll('button')];buttons.forEach(button=>button.disabled=true);try{const config=validateChallengeConfig(readEditor(form));state=await eventBrandingRequest(context,{action:'save',version:state.version,config},{owner:useOwner});dirty=false;render();note.textContent='Host, sponsors and prizes saved for this pool’s event.'}catch(error){note.textContent=error.message;buttons.forEach(button=>button.disabled=false)}};
}
window.addEventListener('beforeunload',event=>{if(dirty){event.preventDefault();event.returnValue=''}});await load();
