import {hostedMarchAPI,hostedMarchAdmin,shareMarchChallenge} from './hosted-march-client.mjs';
import {branding,prizes,campaign} from './march-challenge-ui.mjs?v=bracket-first2';
export async function mountHostedMarchPage({season,onReady,onStatus=()=>{},onPreview=()=>{}}){
 const root=document.getElementById('hostedMarchEvent'),brand=document.getElementById('hostedMarchBrand'),recognition=document.getElementById('marchEventPrizes'),workspace=document.getElementById('marchPoolWorkspace');let entered=false,state;
 root.hidden=false;workspace.hidden=true;brand.hidden=false;recognition.hidden=false;workspace.after(brand);brand.after(recognition);
 async function refresh(body){
  state=await hostedMarchAPI(body,season);brand.innerHTML=branding(state.config);recognition.innerHTML=prizes(state.config);
  const canOpen=!!state.event?.id&&(state.joined||(hostedMarchAdmin&&state.admin));
  if(canOpen){
   root.innerHTML='<div class="challenge-intro compact"><div class="challenge-counts"><span><strong data-hosted-joined>'+state.participants+'</strong> joined</span><span><strong data-hosted-entered>'+state.enteredCount+'</strong> brackets entered</span></div><div class="challenge-actions"><button type="button" data-share-challenge>Share event &amp; QR</button><a href="#hostedMarchBrand">Event host, sponsors &amp; prizes →</a>'+(hostedMarchAdmin?'<a href="./march-challenge-admin.html">Manage challenge</a>':'')+'</div><p class="challenge-small">'+(state.joined?'You’ve joined this LINKS event.':'Host view — sign in with your player account to compete.')+'</p></div>';
   workspace.hidden=false;workspace.after(root);root.querySelector('[data-share-challenge]').onclick=()=>shareMarchChallenge(season);
   if(!entered){entered=true;await onReady(state.event,state)}else onStatus(state);
  }else{
   root.innerHTML=campaign(state,{compact:true,admin:state.admin});const meta=document.createElement('div');meta.className='challenge-event-meta';meta.append(root.querySelector('.challenge-counts'),root.querySelector('[data-share-challenge]'));brand.prepend(meta);workspace.hidden=false;onPreview(state);meta.querySelector('[data-share-challenge]').onclick=()=>shareMarchChallenge(season);
   root.querySelector('[data-join-challenge]')?.addEventListener('click',async e=>{const button=e.currentTarget;button.disabled=true;try{await refresh({action:'join'})}catch(error){root.querySelector('[data-challenge-note]').textContent=error.message;button.disabled=false}});
  }
 }
 try{await refresh()}catch(error){root.replaceChildren();const p=document.createElement('p');p.textContent=error.message;const retry=document.createElement('button');retry.type='button';retry.textContent='Try again';retry.onclick=()=>refresh().catch(e=>p.textContent=e.message);root.append(p,retry)}
 const timer=setInterval(()=>{if(!document.hidden&&entered)void hostedMarchAPI(null,season).then(next=>{state=next;const count=root.querySelector('[data-hosted-joined]'),entries=root.querySelector('[data-hosted-entered]');if(count)count.textContent=next.participants;if(entries)entries.textContent=next.enteredCount;onStatus(next)}).catch(()=>{})},30000);
 window.addEventListener('pagehide',()=>clearInterval(timer),{once:true});
}
