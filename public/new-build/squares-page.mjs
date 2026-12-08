// Squares keeps real venue offers below the game. Matching and opt-out remain
// owned by the shared partner banner; empty location placeholders stay hidden.
const main=document.querySelector('body[data-game="squares"] main');
const content=document.getElementById('formatContent');
if(main&&content){
 const place=()=>{const banner=document.getElementById('linksPartnerBanner');if(banner&&(banner.parentElement!==main||banner.previousElementSibling!==content))content.after(banner);const tools=main.querySelector('.links-guide-tools'),anchor=banner||content;if(tools&&(tools.parentElement!==main||tools.previousElementSibling!==anchor))anchor.after(tools)};
 const observer=new MutationObserver(place);observer.observe(main,{childList:true,subtree:true});place();
 window.addEventListener('pagehide',()=>observer.disconnect(),{once:true});
}
