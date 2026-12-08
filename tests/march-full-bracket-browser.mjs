import {createRequire} from 'node:module';
import {readFileSync,existsSync,mkdirSync} from 'node:fs';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright'),root=resolve('public'),origin='https://full-march.test';
const browser=await chromium.launch({channel:'msedge',headless:true});
try{for(const width of [390,1280]){
 const page=await browser.newPage({viewport:{width,height:900}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',route=>{const u=new URL(route.request().url());if(u.origin!==origin)return route.abort();if(u.pathname.includes('/api/'))return route.fulfill({json:{}});const f=resolve(root,'.'+u.pathname);return existsSync(f)?route.fulfill({body:readFileSync(f),contentType:({'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.png':'image/png'}[extname(f)]||'application/octet-stream')}):route.fulfill({status:404,body:''})});
 await page.goto(origin+'/new-build/march-madness.html?demo=1');await page.locator('.full-tournament').waitFor();await page.waitForFunction(()=>document.querySelectorAll('.march-connections path').length===62);
 const counts=await page.locator('[data-match]').evaluateAll(ns=>[1,2,3,4,5,6].map(r=>ns.filter(n=>n.dataset.round===String(r)).length));assert.deepEqual(counts,[32,16,8,4,2,1]);
 const ids=await page.locator('[data-match]').evaluateAll(ns=>ns.map(n=>n.dataset.match));assert.equal(new Set(ids).size,63);
 const centers=await page.locator('.full-national-lane [data-match]').evaluateAll(ns=>Object.fromEntries(ns.map(n=>[n.dataset.match,n.getBoundingClientRect().left+n.getBoundingClientRect().width/2])));assert(centers['national-5-0']<centers['national-6-0']&&centers['national-6-0']<centers['national-5-1']);
 for(const r of [3,4]){await page.locator('[data-jump-round="'+r+'"]').click();assert.equal(await page.locator('[data-match]').count(),63,'Round navigation keeps both sides');const target=await page.locator('.full-tournament .round-column[data-round="'+r+'"] [data-match]').first().boundingBox();assert(target.x>=0&&target.x<width&&target.y>=0&&target.y<900,'Round shortcut brings a real matchup into view');}
 await page.locator('[data-bracket-side="right"]').click();assert((await page.locator('.march-board-viewport').evaluate(e=>e.scrollLeft))>1500);await page.locator('[data-bracket-side="center"]').click();const center=await page.locator('[data-match="national-6-0"]').boundingBox();assert(center.x>=0&&center.x<width);
 await page.locator('#fitBracket').click();assert((await page.locator('.full-tournament').boundingBox()).width<=width);assert.equal(await page.locator('[data-match]').count(),63);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 mkdirSync('output/march-full-bracket',{recursive:true});await page.locator('.full-tournament').screenshot({path:'output/march-full-bracket/complete-'+width+'.png'});await page.locator('#fitBracket').click();await page.locator('.march-layout-nav [data-layout="rounds"]').click();await page.locator('[data-jump-round="3"]').click();assert.equal(await page.locator('.round-column:visible [data-match]').count(),8);await page.locator('[data-jump-round="4"]').click();assert.equal(await page.locator('.round-column:visible [data-match]').count(),4);
 assert.deepEqual(errors,[]);await page.close();console.log('PASS '+width+'px all 63 games, 62 connectors, eight Sweet 16 / four Elite Eight, mirrored sides, centered title, pan and fit controls');
}}finally{await browser.close()}
