import {GAME_HEADERS} from './game-headers-config.mjs?v=1';
// Presentation only: never reads an account, changes a pick, submits a form, or starts a game.
export function mountGameHeader(){
 const page=location.pathname.replace(/\.html$|\/$/g,'').split('/').pop(),config=GAME_HEADERS[page];if(!config||document.querySelector('[data-links-game-hero]'))return;
 let hero=config.hero?document.querySelector(config.hero):null,entry=null;
 if(config.split){entry=document.querySelector(config.split.entry);const source=document.querySelector(config.split.copy),title=source?.querySelector('h1');if(!entry||!title)return;hero=document.createElement('section');hero.className='links-game-hero';const eyebrow=source.querySelector('.eyebrow'),description=title.nextElementSibling?.tagName==='P'?title.nextElementSibling:null,art=source.querySelector(':scope>img.challenge-art');if(art)hero.append(art);if(eyebrow)hero.append(eyebrow);hero.append(title);if(description)hero.append(description);if(config.split.outside)entry.before(hero);else entry.prepend(hero);}
 if(!hero)return;
 document.body.dataset.linksGameHeader=page;hero.dataset.linksGameHero=page;
 const nativeArt=config.art?document.querySelector(config.art):hero.querySelector('img');if(nativeArt){nativeArt.dataset.linksHeroArt='';if(page==='college')nativeArt.parentElement.dataset.linksHeroArtOnly='';}
 hero.querySelectorAll('.hero-shade,.hero-tags,.circuit-art').forEach(el=>el.dataset.linksHeroDecor='');
 const titleText=()=>page==='march-madness'&&new URLSearchParams(location.search).get('event')==='links'?'LINKS March Madness Challenge':config.title;
 let lastImage='';
 function sync(){
  const original=nativeArt?.getAttribute('src')||config.image;let art;try{art=new URL(original,location.href);if(art.origin!==location.origin)art=new URL(config.image,location.href)}catch{art=new URL(config.image,location.href)}
  if(lastImage!==art.href){lastImage=art.href;hero.style.setProperty('--links-game-art','url("'+art.href.replaceAll('"','%22')+'")');}
  const h1=hero.querySelector('h1');if(h1&&h1.textContent.trim()!==titleText())h1.textContent=titleText();
  const copy=hero.querySelector('.hero-copy,.cfp-hero-copy,.pool-hero-copy,.format-hero-inner>div,.game-heading>div,.lobby-hero>div')||hero;copy.dataset.linksHeroCopy='';
  let eyebrow=copy.querySelector('.eyebrow');if(!eyebrow){eyebrow=document.createElement('p');eyebrow.className='eyebrow';copy.prepend(eyebrow)}const kicker=page==='march-madness'&&titleText().includes('LINKS ')?'LINKS-HOSTED EVENT':config.title.toUpperCase()+' · GAME CENTER';if(eyebrow.textContent!==kicker)eyebrow.textContent=kicker;
  let desc=copy.querySelector('h1+p');if(!desc){desc=document.createElement('p');const title=copy.querySelector('h1');if(title)title.after(desc)}if(desc&&!desc.id&&desc.textContent!==config.description)desc.textContent=config.description;
  const artLink=nativeArt?.parentElement;if(artLink?.tagName==='A')artLink.dataset.linksHeroImageLink='';
 }
 sync();const observer=new MutationObserver(sync);observer.observe(hero,{childList:true,subtree:true,attributes:true,attributeFilter:['src']});if(nativeArt&&!hero.contains(nativeArt))observer.observe(nativeArt,{attributes:true,attributeFilter:['src']});
 const brand=document.querySelector('body>header');let createdBrand=null;if(brand){brand.dataset.linksGameBrand='';const legacyLogo=brand.querySelector('.logo');if(legacyLogo&&!legacyLogo.querySelector('img')){const logo=document.createElement('img');logo.src='/links-small-logo.png';logo.alt='LINKS';legacyLogo.replaceChildren(logo)}const logo=brand.querySelector('img');if(logo)logo.dataset.linksGameLogo=''}else if(page==='mini-golf'){createdBrand=document.createElement('header');createdBrand.dataset.linksGameBrand='';createdBrand.innerHTML='<a href="./game-room.html" aria-label="LINKS Game Room"><img data-links-game-logo src="/links-small-logo.png" alt="LINKS"></a>';document.getElementById('welcome')?.before(createdBrand)}
 const visibilityEntry=entry&&config.split?.outside?entry:page==='mini-golf'?document.getElementById('welcome'):null;let visibilityObserver;
 if(visibilityEntry){const visibility=()=>{const hidden=visibilityEntry.hidden||getComputedStyle(visibilityEntry).display==='none';if(config.split?.outside)hero.hidden=hidden;if(createdBrand)createdBrand.hidden=hidden};visibilityObserver=new MutationObserver(visibility);visibilityObserver.observe(visibilityEntry,{attributes:true,attributeFilter:['hidden','class','style']});visibility();}
 const screen=()=>document.documentElement.style.setProperty('--links-game-screen-width',document.documentElement.clientWidth+'px');screen();window.addEventListener('resize',screen,{passive:true});
 window.addEventListener('pagehide',()=>{observer.disconnect();visibilityObserver?.disconnect();window.removeEventListener('resize',screen)},{once:true});
}
mountGameHeader();
