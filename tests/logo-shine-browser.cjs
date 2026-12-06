const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try{for(const width of [390,1440]){
  const page=await browser.newPage({viewport:{width,height:1000}}),errors=[];let writes=0;
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('https://shine.test/**',route=>{
   const u=new URL(route.request().url());if(route.request().method()!=='GET')writes++;
   if(u.pathname==='/preview')return route.fulfill({contentType:'text/html',body:'<meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/new-build/locker-room.css"><style>header{display:flex;justify-content:space-between;padding:12px}#home img{width:110px;height:auto}#home{display:inline-block}.spacer{height:600px}.footer-brand{width:120px}</style><header><a id="home" href="#" onclick="event.preventDefault();window.clicked=true"><img src="/links-small-logo.png" alt="LINKS"></a><img src="/other.png" alt="Other team" width="60"></header><section class="locker-room"><div class="locker-team"><span class="locker-logo-shine" aria-hidden="true"></span></div></section><div class="spacer"></div><footer><img class="footer-brand" src="/links-small-logo.png" alt="LINKS"></footer><dialog id="dialog"><img src="/links-small-logo.png" alt="LINKS" width="120"><button onclick="this.closest(\'dialog\').close()">Close</button></dialog>'});
   const file=u.pathname==='/other.png'?'public/links-small-logo.png':path.join('public',u.pathname);return fs.existsSync(file)?route.fulfill({path:file,contentType:/\.js$/.test(file)?'text/javascript':file.endsWith('.css')?'text/css':'image/png'}):route.fulfill({status:404,body:''});
  });
  await page.goto('https://shine.test/preview');
  const before=await page.locator('#home img').boundingBox();
  await page.addScriptTag({url:'https://shine.test/new-build/logo-shine.js'});
  await page.waitForFunction(()=>[...document.querySelectorAll('.links-logo-glint-layer')].some(el=>!el.hidden));
  assert.deepEqual(await page.locator('#home img').boundingBox(),before,'Logo sizing and original layout stay unchanged');
  assert.equal(await page.locator('#home>img').count(),1,'Logo is not rewrapped');assert.equal(await page.locator('.links-logo-glint-layer:not([hidden])').count(),1,'Other team artwork is not animated');
  assert.equal(await page.locator('.links-logo-glint-layer').evaluate(el=>getComputedStyle(el).maskMode),'alpha');
  assert.equal(await page.locator('.links-logo-glint-layer:not([hidden])').evaluate(el=>getComputedStyle(el,'::after').animationIterationCount),'infinite');
  await page.locator('#home img').click();assert.equal(await page.evaluate(()=>window.clicked),true,'Shine never blocks the logo link');
  await page.addScriptTag({url:'https://shine.test/new-build/logo-shine.js?again=1'});assert.equal(await page.locator('#linksLogoShineStyle').count(),1);
  await page.waitForTimeout(150);await page.evaluate(()=>{window.shineFrames=0;const raf=window.requestAnimationFrame;window.requestAnimationFrame=(...args)=>{shineFrames++;return raf(...args)}});await page.waitForTimeout(150);assert(await page.evaluate(()=>shineFrames<4),'The observer must not create an idle render loop');
  await page.locator('.locker-team').scrollIntoViewIfNeeded();
  for(const [name,time] of [['before',0],['center',2100],['right',2700],['repeat',10500]]){
   await page.locator('.locker-logo-shine').evaluate((el,time)=>{const a=el.getAnimations({subtree:true})[0];a.pause();a.currentTime=time},time);
   fs.mkdirSync('output/logo-shine/sitewide',{recursive:true});await page.locator('.locker-room').screenshot({path:'output/logo-shine/sitewide/'+width+'-carpet-'+name+'.png'});
  }
  await page.locator('.footer-brand').scrollIntoViewIfNeeded();await page.waitForFunction(()=>[...document.querySelectorAll('.links-logo-glint-layer:not([hidden])')].some(el=>Math.abs(el.getBoundingClientRect().top-document.querySelector('.footer-brand').getBoundingClientRect().top)<2));
  await page.evaluate(()=>document.querySelector('#dialog').showModal());await page.waitForFunction(()=>!!document.querySelector('dialog .links-logo-glint-layer:not([hidden])'));
  await page.getByRole('button',{name:'Close',exact:true}).click();
  await page.evaluate(()=>{const img=document.createElement('img');img.id='dynamicLogo';img.alt='LINKS';img.src='/links-small-logo.png';img.style.width='90px';document.querySelector('footer').append(img)});
  await page.locator('#dynamicLogo').scrollIntoViewIfNeeded();await page.waitForFunction(()=>[...document.querySelectorAll('.links-logo-glint-layer:not([hidden])')].some(el=>Math.abs(el.getBoundingClientRect().width-90)<1));
  await page.emulateMedia({reducedMotion:'reduce'});assert.equal(await page.locator('.links-logo-glint-layer:visible').count(),0);assert.equal(await page.locator('.locker-logo-shine:visible').count(),0);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);assert.equal(writes,0);assert.deepEqual(errors,[]);
  await page.close();console.log('PASS '+width+'px whole-carpet sweep, alpha-masked brand logos, stable sizing, clickable links, scrolling, dialogs, dynamic logos, duplicate guard and reduced motion');
 }
 for(const file of ['index.html','game-room.html','links-login.html','commissioner-hub.html','cfp.html?demo=1','march-madness.html?demo=1','trivia-night.html','trivia-tv.html','playmaker/account.html']){
  const page=await browser.newPage({viewport:{width:390,height:900}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('https://pages.test/**',route=>{const u=new URL(route.request().url());if(u.pathname.includes('/api/'))return route.fulfill({json:u.pathname.endsWith('login-transition')?{phase:'off'}:{}});const local=path.join('public',decodeURIComponent(u.pathname));return fs.existsSync(local)&&fs.statSync(local).isFile()?route.fulfill({path:local,contentType:/\.m?js$/.test(local)?'text/javascript':local.endsWith('.css')?'text/css':local.endsWith('.svg')?'image/svg+xml':local.endsWith('.html')?'text/html':'image/png'}):route.fulfill({status:404,body:''})});
  await page.goto('https://pages.test/new-build/'+file);await page.waitForFunction(()=>window.LINKS_LOGO_SHINE_READY&&!!document.querySelector('.links-logo-glint-layer:not([hidden])'));
  assert.equal(await page.locator('#linksLogoShineStyle').count(),1);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);assert.deepEqual(errors,[]);await page.close();console.log('PASS shared logo effect on '+file);
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
