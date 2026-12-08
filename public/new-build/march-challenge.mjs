import {hostedMarchAPI,shareMarchChallenge} from './hosted-march-client.mjs';
import {branding,prizes,campaign} from './march-challenge-ui.mjs';
import {challengeSeason} from './march-challenge-core.mjs';
const root=document.getElementById('challengeContent'),season=challengeSeason(),admin=new URLSearchParams(location.search).get('admin')==='1';
async function load(body){try{const state=await hostedMarchAPI(body,season,admin);root.innerHTML=branding(state.config)+campaign(state,{admin:state.admin})+prizes(state.config);root.querySelector('[data-share-challenge]').onclick=()=>shareMarchChallenge(season);root.querySelector('[data-join-challenge]')?.addEventListener('click',async e=>{e.currentTarget.disabled=true;try{await load({action:'join'})}catch(error){root.querySelector('[data-challenge-note]').textContent=error.message}})}catch(error){root.replaceChildren();const p=document.createElement('p');p.textContent=error.message;const retry=document.createElement('button');retry.textContent='Try again';retry.onclick=()=>load();root.append(p,retry)}}
await load();
