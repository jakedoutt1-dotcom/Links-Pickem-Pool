import {challengeSeason} from './march-challenge-core.mjs';
const promo=document.querySelector('.home-march-preview'),locker=document.getElementById('lockerMarchChallenge');
if(promo||locker)try{
 const response=await fetch('./api/hosted-march?'+new URLSearchParams({season:challengeSeason()}),{cache:'no-store',signal:AbortSignal.timeout(10000)});
 if(response.ok){const state=await response.json();if(['draft','open','closed'].includes(state.status)){
  if(promo){promo.querySelector('.eyebrow').textContent=state.status==='open'?'FREE LINKS-HOSTED EVENT':state.status==='closed'?'LINKS MARCH CHALLENGE':'UPCOMING LINKS-HOSTED EVENT';promo.querySelector('a').textContent=state.status==='open'?'Join the March Challenge →':'See the March Challenge →';if(state.status!=='draft')promo.querySelector('p:not(.eyebrow)').textContent='Explore the event host, sponsors, prizes and shared leaderboard. A LINKS account is required to enter.';}
  if(locker)locker.textContent=state.status==='open'?'Join the LINKS March Challenge →':state.status==='closed'?'LINKS March Challenge · View event →':'LINKS March Challenge · Hosts & prizes coming soon →';
 }}
}catch{}
