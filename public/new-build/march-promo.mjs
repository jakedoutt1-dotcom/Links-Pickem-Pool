import {challengeSeason} from './march-challenge-core.mjs';
const promo=document.querySelector('.home-march-preview');
if(promo)try{
 const response=await fetch('./api/hosted-march?'+new URLSearchParams({season:challengeSeason()}),{cache:'no-store',signal:AbortSignal.timeout(10000)});
 if(response.ok){const state=await response.json();if(['draft','open','closed'].includes(state.status)){
  promo.querySelector('[data-challenge-status]').textContent=state.status==='open'?'FREE LINKS-HOSTED EVENT':state.status==='closed'?'LINKS MARCH CHALLENGE':'UPCOMING LINKS-HOSTED EVENT';
  promo.querySelector('[data-challenge-action]').textContent=state.status==='open'?'Enter Challenge →':'View Challenge →';
 }}
}catch{}
