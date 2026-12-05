import {createRequire} from 'node:module';
import {readFileSync,existsSync,mkdirSync} from 'node:fs';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright'),root=resolve('public'),origin='https://hosted.test';
for(const file of ['index.html','control-center.html','links-admin.html']){
 const html=readFileSync(resolve(root,'new-build',file),'utf8');
 assert(!html.includes('cfp.html?event=links'),file+' must not promote the retired challenge');
 assert(!html.includes('links-hosted-callout'),file+' must not show its event banner');
}
const browser=await chromium.launch({channel:'msedge',headless:true});
try{for(const width of [390,1280]){
 const context=await browser.newContext({viewport:{width,height:900}}),errors=[];let apiCalls=0;
 await context.addInitScript(()=>{localStorage.setItem('links-account-token','old-member');localStorage.setItem('links-legacy-token','alice');});
 await context.route('**/*',async route=>{
  const u=new URL(route.request().url());if(u.origin!==origin)return route.abort();
  if(u.pathname.includes('/api/')){apiCalls++;return route.fulfill({json:{}})}
  const file=resolve(root,'.'+u.pathname);if(existsSync(file))return route.fulfill({body:readFileSync(file),contentType:({'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml'}[extname(file)]||'application/octet-stream')});return route.fulfill({status:404,body:''});
 });
 const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));await page.goto(origin+'/new-build/cfp.html?event=links');
 await page.locator('#hostedEvent').getByRole('heading',{name:'College Playoff Pick’em',exact:true}).waitFor();
 assert.match(await page.locator('#hostedEvent').innerText(),/from your pool in your Locker Room/);
 assert(!/challenge|sponsor|prize|not running|unavailable/i.test(await page.locator('#hostedEvent').innerText()),'The page must not discuss the retired event');
 assert.equal(await page.locator('#hostedEvent a').getAttribute('href'),'./control-center.html');
 assert.equal(await page.locator('.workspace').isHidden(),true);
 assert.equal(await page.locator('#fieldCountdown').isHidden(),true);
 assert.equal(await page.locator('[data-join], [data-publish], [data-share-event], #shareChallengeTop, .cfp-presenting-sponsor, #hostedEventRecognition').count(),0);
 assert.equal(apiCalls,0,'Old event links must not create or fetch a hosted event');
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);assert.deepEqual(errors,[]);
 mkdirSync('output/hosted-cfp',{recursive:true});await page.screenshot({path:'output/hosted-cfp/closed-'+width+'.png'});
 await context.close();console.log('PASS retired hosted challenge '+width+'px: clear notice and no joining, sponsor promises or API requests');
}}finally{await browser.close()}
