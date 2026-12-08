import {branding,prizes,esc} from './march-challenge-ui.mjs';
import {challengeSeason,TO_BE_ANNOUNCED} from './march-challenge-core.mjs';
export function eventBrandingSeason(game,now=new Date()){return game==='march'?challengeSeason(now):now.getFullYear()-(now.getMonth()<2?1:0)}
export const poolBrandingToken=()=>localStorage.getItem('links-legacy-token')||localStorage.getItem('links-token')||'';
export const ownerBrandingToken=()=>sessionStorage.getItem('links-owner-admin-token')||'';
export async function eventBrandingRequest({pool,game,season},body=null,{owner=false}={}){
 const token=owner?ownerBrandingToken():poolBrandingToken();if(!pool||!['playoff','march'].includes(game)||!token)throw Error('Sign in to the pool or LINKS Admin before continuing.');
 const request=window.LINKS_API_FETCH||fetch,options={method:body?'POST':'GET',cache:'no-store',credentials:'same-origin',headers:{Authorization:'Bearer '+token,...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify({pool,game,season,...body})}:{})};
 const response=await request('./api/event-branding?'+new URLSearchParams({pool,game,season}),options),data=await response.json();if(!response.ok)throw Object.assign(new Error(data.error||'Event details are unavailable.'),{status:response.status});return data;
}
const named=business=>business?.name&&business.name!==TO_BE_ANNOUNCED;
export function renderEventBranding(top,bottom,state){
 top.replaceChildren();bottom.replaceChildren();top.hidden=bottom.hidden=true;
 const config=state.config,hasBusinesses=named(config.hostedBy)||named(config.presenting),hasPrizes=config.prizes.some(p=>p.title&&p.title!==TO_BE_ANNOUNCED||p.description),hasSupport=config.supporting.some(named);
 if(hasBusinesses){const wrap=document.createElement('div');wrap.innerHTML=branding(config);const businesses=wrap.querySelectorAll('.challenge-business');if(!named(config.hostedBy))businesses[0]?.remove();if(!named(config.presenting))businesses[1]?.remove();top.append(...wrap.childNodes);top.hidden=false;}
 if(hasPrizes||hasSupport){const wrap=document.createElement('div');wrap.innerHTML=prizes({...config,supporting:config.supporting.filter(named)});if(!hasPrizes)wrap.querySelector('.challenge-prizes')?.remove();else wrap.querySelector('.challenge-prizes>p')?.remove();if(!hasSupport)wrap.querySelector('.challenge-supporting')?.remove();bottom.append(...wrap.childNodes);bottom.hidden=false;}
 if(state.canManage){const link=document.createElement('a');link.className='event-branding-manage';link.href='./event-branding.html?'+new URLSearchParams({pool:state.pool.id,game:state.game,season:state.season});link.textContent=hasBusinesses||hasPrizes||hasSupport?'Edit host & prizes':'Set up host & prizes';top.append(link);top.hidden=false;}
}
export async function mountEventBranding(){
 const top=document.getElementById('eventBrandingTop'),bottom=document.getElementById('eventBrandingPrizes');if(!top||!bottom)return;
 const query=new URLSearchParams(location.search),game=document.body.dataset.game||(location.pathname.includes('march-madness')?'march':''),pool=query.get('pool');
 top.replaceChildren();bottom.replaceChildren();top.hidden=bottom.hidden=true;
 if(!pool||query.get('event')==='links'||!['playoff','march'].includes(game)||!poolBrandingToken())return;
 const selected=game==='march'?document.getElementById('season')?.value:null,season=Number(selected||query.get('season'))||eventBrandingSeason(game);
 try{renderEventBranding(top,bottom,await eventBrandingRequest({pool,game,season}))}catch(error){if(error.status!==401&&error.status!==403){top.innerHTML='<p class="event-branding-note">Host and prize details could not be refreshed.</p>';top.hidden=false;}}
}
if(typeof document!=='undefined'){
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mountEventBranding,{once:true});else void mountEventBranding();
 document.getElementById('season')?.addEventListener('change',()=>void mountEventBranding());
 window.addEventListener('pageshow',event=>{if(event.persisted)void mountEventBranding()});
}
