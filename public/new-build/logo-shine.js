// One shared, decorative shine. Existing images, links and layout stay intact.
(()=>{
 if(window.LINKS_LOGO_SHINE_READY)return;
 window.LINKS_LOGO_SHINE_READY=true;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const masks=new Map(),logos=new Map();let frame=0,needsScan=true;
 const style=document.createElement('style');style.id='linksLogoShineStyle';
 style.textContent=`
 .links-logo-glint-layer{position:fixed;display:block;overflow:hidden;pointer-events:none!important;user-select:none;-webkit-mask-image:var(--links-logo-mask);mask-image:var(--links-logo-mask);-webkit-mask-repeat:no-repeat;mask-repeat:no-repeat;-webkit-mask-size:100% 100%;mask-size:100% 100%;mask-mode:alpha;mix-blend-mode:screen}
 .links-logo-glint-layer[hidden]{display:none!important}
 .links-logo-glint-layer::after,.locker-logo-shine::after{content:'';position:absolute;inset:0;pointer-events:none;background:linear-gradient(110deg,transparent 40%,#fff0cf35 46%,#ffffffed 50%,#fff4ca45 54%,transparent 60%);animation:links-metal-sweep 4.2s linear infinite;will-change:transform}
 @keyframes links-metal-sweep{0%{transform:translateX(-105%);opacity:0}8%{opacity:var(--links-shine-strength,.88)}92%{opacity:var(--links-shine-strength,.88)}100%{transform:translateX(105%);opacity:0}}
 @media(prefers-reduced-motion:reduce){.links-logo-glint-layer,.locker-logo-shine{display:none!important}.links-logo-glint-layer::after,.locker-logo-shine::after{animation:none!important;will-change:auto}}
 @media print{.links-logo-glint-layer,.locker-logo-shine{display:none!important}}
 `;document.head.append(style);
 // Build real alpha once for dark-backed brand art, so Safari highlights
 // the logo shape rather than a rectangle around the image.
 function alphaMask(source){
  const url=new URL(source,location.href);if(url.origin!==location.origin)return Promise.reject(Error('Local brand images only'));
  const key=url.href;if(masks.has(key))return masks.get(key);
  const promise=new Promise((resolve,reject)=>{
   const image=new Image();image.onload=()=>{try{
    const sw=image.naturalWidth,sh=image.naturalHeight;
    const scale=Math.min(1,768/sw),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(sw*scale));canvas.height=Math.max(1,Math.round(sh*scale));
    const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(image,0,0,sw,sh,0,0,canvas.width,canvas.height);
    const pixels=ctx.getImageData(0,0,canvas.width,canvas.height),low=.12,high=.8;
    for(let i=0;i<pixels.data.length;i+=4){
     const light=(pixels.data[i]*.2126+pixels.data[i+1]*.7152+pixels.data[i+2]*.0722)/255,t=Math.max(0,Math.min(1,(light-low)/(high-low)));
     pixels.data[i+3]=Math.round(pixels.data[i+3]*t*t*(3-2*t));pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=255;
    }
    ctx.putImageData(pixels,0,0);resolve(canvas.toDataURL('image/png'));
   }catch(error){reject(error)}};image.onerror=reject;image.src=url.href;
  });masks.set(key,promise);return promise;
 }
 function brandImage(img){
  let src=img.getAttribute('src')||'';try{src=decodeURIComponent(src)}catch{}
  return /(?:^|\/)links-(?:small-)?logo(?:[.-]|$)/i.test(src)||/\/brand\/.*logo/i.test(src)||/^(?:links(?:\s*(?:home|—.*|–.*|-.*|playmaker))?)$/i.test((img.alt||'').trim());
 }
 function schedule(scan=false){needsScan=needsScan||scan;if(!frame)frame=requestAnimationFrame(render)}
 const resize=new ResizeObserver(()=>schedule());
 function scan(){
  for(const [img,entry] of logos)if(!img.isConnected||!brandImage(img)){entry.layer.remove();resize.unobserve(img);logos.delete(img)}
  for(const img of document.querySelectorAll('img')){
   if(logos.has(img)||!brandImage(img))continue;
   const layer=document.createElement('span');layer.className='links-logo-glint-layer';layer.hidden=true;layer.setAttribute('aria-hidden','true');
   logos.set(img,{layer,source:'',mask:null});resize.observe(img);
  }
 }
 function visibleBox(img){
  const box=img.getBoundingClientRect();if(!box.width||!box.height||box.bottom<=0||box.top>=innerHeight||box.right<=0||box.left>=innerWidth)return null;
  if(img.checkVisibility&&!img.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}))return null;
  let left=box.left,top=box.top,right=box.right,bottom=box.bottom,z=1;
  for(let parent=img.parentElement;parent&&parent!==document.documentElement;parent=parent.parentElement){
   const css=getComputedStyle(parent),bounds=parent.getBoundingClientRect(),level=Number.parseInt(css.zIndex,10);if(Number.isFinite(level))z=Math.max(z,level+1);
   if(/hidden|clip|scroll|auto/.test(css.overflowX)){left=Math.max(left,bounds.left+parent.clientLeft);right=Math.min(right,bounds.left+parent.clientLeft+parent.clientWidth)}
   if(/hidden|clip|scroll|auto/.test(css.overflowY)){top=Math.max(top,bounds.top+parent.clientTop);bottom=Math.min(bottom,bounds.top+parent.clientTop+parent.clientHeight)}
  }
  return left<right&&top<bottom?{box,left,top,right,bottom,z}:null;
 }
 function render(){
  frame=0;if(needsScan){needsScan=false;scan()}
  for(const [img,entry] of logos){
   const bounds=!reduced.matches&&visibleBox(img);if(!bounds){entry.layer.hidden=true;continue}
   const source=img.currentSrc||img.src;
   if(entry.source!==source){entry.source=source;entry.mask=null;entry.layer.hidden=true;alphaMask(source).then(mask=>{if(entry.source===source){entry.mask=mask;schedule()}}).catch(()=>{});}
   if(!entry.mask)continue;
   const parent=img.closest('dialog[open]')||(document.fullscreenElement?.contains(img)?document.fullscreenElement:document.body);
   if(entry.layer.parentElement!==parent)parent.append(entry.layer);
   const {box,left,top,right,bottom,z}=bounds;
   Object.assign(entry.layer.style,{left:box.left+'px',top:box.top+'px',width:box.width+'px',height:box.height+'px',zIndex:String(z),clipPath:`inset(${top-box.top}px ${box.right-right}px ${box.bottom-bottom}px ${left-box.left}px)`});
   const css=getComputedStyle(img),fit=css.objectFit==='contain'||css.objectFit==='cover'?css.objectFit:css.objectFit==='scale-down'?'contain':'100% 100%';
   entry.layer.style.maskSize=entry.layer.style.webkitMaskSize=fit;entry.layer.style.maskPosition=entry.layer.style.webkitMaskPosition=css.objectPosition;
   entry.layer.style.setProperty('--links-logo-mask',`url("${entry.mask}")`);entry.layer.hidden=false;
  }
 }
 function start(){
  schedule(true);resize.observe(document.body);
  new MutationObserver(records=>{
   if(records.some(record=>{
    if(record.target.closest?.('.links-logo-glint-layer'))return false;
    if(record.type==='attributes')return true;
    return [...record.addedNodes,...record.removedNodes].some(node=>node.nodeType===1&&!node.matches('.links-logo-glint-layer'));
   }))schedule(true);
  }).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['src','alt','hidden','class','open']});
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
 addEventListener('load',event=>{if(event.target instanceof HTMLImageElement)schedule(true)},true);
 addEventListener('resize',()=>schedule());addEventListener('scroll',()=>schedule(),{capture:true,passive:true});
 addEventListener('pageshow',()=>schedule(true));addEventListener('fullscreenchange',()=>schedule());
 reduced.addEventListener('change',()=>schedule());
})();
