import {createRequire} from 'node:module';
import {readFileSync,existsSync,mkdirSync} from 'node:fs';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
import {officialField} from '../functions/lib/cfp-auto-field.js';
import {SLOTS,bracketStandings} from '../public/new-build/cfp-bracket-core.mjs';
const {poll,games}=JSON.parse(readFileSync(new URL('./fixtures/cfp-2026-seedings.json',import.meta.url),'utf8'));
const field=officialField(games,2026,poll,Date.parse('2026-12-06T18:00Z'));
const {chromium}=createRequire(import.meta.url)('playwright'),root=resolve('public'),origin='https://cfp-final.test';
const browser=await chromium.launch({channel:'msedge',headless:true});
try{for(const width of [320,390,1280]){
 const page=await browser.newPage({viewport:{width,height:900}}),errors=[];let saved=null;
 const state={pool:26,season:2026,player:'Cowboy',admin:false,available:true,access:{unlocked:false},playerCount:13,entryCount:0,players:[],entrants:[],games,bracket:{config:{...field,revision:1},locked:false,entry:null,standings:bracketStandings(['Cowboy'],[],field.teams,games,false),shared:[]}};
 page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>{localStorage.setItem('links-token','fixture-only');localStorage.setItem('links-current-pool',JSON.stringify({id:26,name:'Private playoff pool'}))});
 await page.route('**/*',async route=>{
  const req=route.request(),u=new URL(req.url());if(u.hostname==='a.espncdn.com'){const id=u.pathname.match(/\/(\d+)\.png$/)?.[1];return id&&existsSync('output/cfp-selection-2026/logos/'+id+'.png')?route.fulfill({path:'output/cfp-selection-2026/logos/'+id+'.png',contentType:'image/png'}):route.abort()}
  if(u.origin!==origin)return route.abort();
  if(u.pathname.endsWith('/api/cfp')){if(req.method()==='POST'){const body=JSON.parse(req.postData());if(body.action==='playerAccess'){assert(state.admin);const player=state.access.players.find(p=>p.name===body.player);player.unlocked=body.unlocked;if(body.player===state.player)state.access.unlocked=body.unlocked;return route.fulfill({json:{ok:true}})}if(!state.access.unlocked)return route.fulfill({status:403,json:{code:'PICKS_ACCESS_LOCKED',error:'Contact your pool admin to unlock saving your playoff picks.'}});saved=JSON.parse(req.postData());assert.equal(saved.action,'bracketSave');state.bracket.entry={...saved,player:'Cowboy',submitted:saved.submit,version:1};return route.fulfill({json:{ok:true}})}return route.fulfill({json:state})}
  if(u.pathname.includes('/api/'))return route.fulfill({json:{}});
  const file=resolve(root,'.'+decodeURIComponent(u.pathname));return existsSync(file)?route.fulfill({body:readFileSync(file),contentType:({'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml'}[extname(file)]||'application/octet-stream')}):route.fulfill({status:404,body:''});
 });
 await page.clock.install();
 await page.goto(origin+'/new-build/cfp.html?pool=26');await page.locator('[data-slot=r8]').waitFor();
 assert.match(await page.locator('#cfpAccessLabel').innerText(),/Your picks: locked/);
 assert.match(await page.locator('#cfpDeadline').innerText(),/Dec 18.*7:00 PM Central/);
 assert.equal(await page.locator('#cfpDeadline').isVisible(),true,'Deadline stays visible before admin unlock');
 assert.equal(await page.locator('#bracketStatus').innerText(),'','No repeated unlock warning before picking');
 assert.equal(await page.locator('.cfp-scoring-help').count(),0,'Rules have one shared expandable section');
 const initialTeam=await page.locator('[data-slot=r8] [data-pick]').first().boundingBox();
 if(width<=390)assert(initialTeam.y<900,'First teams arrive sooner on a phone');
 const initialDock=await page.locator('#bracketSave').boundingBox();
 if(initialTeam.y+initialTeam.height>900-initialDock.height-20)assert.equal(await page.locator('#bracketSave').evaluate(el=>getComputedStyle(el).position),'static','Save bar never hides the first team before reaching the bracket');
 assert.equal(await page.locator('#cfpVenmo').isVisible(),true,'Mike’s existing shortcut remains visible in his pool');
 assert.equal(await page.locator('#cfpVenmo a').getAttribute('href'),'https://venmo.com/u/demeza');
 assert(await page.locator('#cfpVenmo').evaluate(el=>el.getBoundingClientRect().bottom<=document.querySelector('#tabs').getBoundingClientRect().top),'Mike’s button stays above the bracket instead of inside Pool tools');
 await page.getByRole('button',{name:'Tiebreakers',exact:true}).click();assert.equal(await page.locator('#championshipGuess').evaluate(el=>el===document.activeElement),true);
 await page.getByRole('button',{name:'Bracket view',exact:true}).click();await page.evaluate(()=>scrollTo(0,0));
 assert.equal(await page.locator('#fieldCountdown').count(),0);assert.equal(await page.locator('#cfpContenders li').count(),12);assert.match(await page.locator('.cfp-hero-art').getAttribute('src'),/cfp-official-field-2026-v1/);
 await page.waitForFunction(()=>[...document.querySelectorAll('#content .teams img,#cfpContenders img,.cfp-hero-art')].every(img=>img.complete&&img.naturalWidth>0));
 for(const t of field.teams){const row=page.locator('#cfpContenders li').filter({has:page.locator('img[src="'+t.logo+'"]')});assert.match(await row.innerText(),new RegExp(t.record));assert.equal(await row.count(),1)}
 const pairs={r8:['BYU','Indiana'],r5:['Texas','Boise State'],r7:['Miami','Texas Tech'],r6:['Tennessee','Iowa']};
 for(const [slot,names]of Object.entries(pairs))for(const name of names)assert((await page.locator('[data-slot='+slot+']').innerText()).includes(name));
 await page.getByRole('button',{name:'Live scores',exact:true}).click();await page.getByRole('heading',{name:'Official first-round matchups',exact:true}).waitFor();assert.equal(await page.locator('#content .cfp-entry').count(),4);assert.doesNotMatch(await page.locator('#content').innerText(),/TBD/);await page.getByRole('button',{name:'Full bracket',exact:true}).click();
 mkdirSync('output/cfp-selection-2026/browser',{recursive:true});await page.screenshot({path:'output/cfp-selection-2026/browser/official-'+width+'.png'});
 assert.equal(await page.locator('#playerAccess').isHidden(),true,'Players cannot see commissioner unlock controls');
 assert.equal(await page.locator('#cfpAccessStatus').getAttribute('data-unlocked'),'false');
 assert.equal(await page.locator('.cfp-access-light').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(255, 142, 142)');
 await page.locator('#cfpAccessStatus').click();await page.getByRole('dialog',{name:'Unlock to save your picks'}).waitFor();await page.getByRole('button',{name:'Keep picking',exact:true}).click();
 assert.equal(await page.locator('#cfpAccessNotice').isVisible(),false,'No popup interrupts choosing teams');
 await page.locator('[data-slot=r8] [data-pick="252"]').click();
 await page.getByRole('button',{name:'Save draft',exact:true}).click();
 await page.getByRole('dialog',{name:'Unlock to save your picks'}).waitFor();
 assert.equal(saved,null,'Admin access still gates draft saves');
 assert.equal(await page.getByRole('button',{name:'Keep picking',exact:true}).evaluate(el=>el===document.activeElement),true);
 mkdirSync('output/cfp-selection-2026/browser',{recursive:true});await page.screenshot({path:'output/cfp-selection-2026/browser/unlock-'+width+'.png'});
 await page.keyboard.press('Escape');
 await page.clock.fastForward(61000);
 assert.equal(await page.locator('[data-slot=r8] [data-pick="252"]').getAttribute('aria-pressed'),'true','Background refresh preserves unsaved locked-access choices');
 assert.equal(await page.locator('[data-slot=r8] [data-pick="84"]').isEnabled(),true);
 const colors=['rgb(105, 185, 255)','rgb(140, 244, 141)','rgb(209, 139, 255)','rgb(255, 213, 107)'];
 async function checkHighlight(slot){
  const chosen=page.locator('[data-slot='+slot.id+'] [data-pick][aria-pressed=true]');
  assert.equal(await chosen.count(),1,'Only one team is selected in '+slot.id);
  assert.equal(await chosen.evaluate(el=>getComputedStyle(el).outlineColor),colors[slot.round],'The team highlights in its round color');
  assert.equal(await page.locator('[data-slot='+slot.id+'] .cfp-team-check').count(),1);
  assert.equal(await page.locator('[data-slot='+slot.id+']').evaluate(el=>getComputedStyle(el).outlineStyle),'none','The matchup card itself is not selected');
 }
 for(const slot of SLOTS){await page.locator('[data-slot='+slot.id+'] [data-pick] img').first().click();await checkHighlight(slot)}
 await page.locator('#championshipGuess').fill('52');await page.locator('#championshipWinnerGuess').fill('28');
 await page.getByRole('button',{name:'Lock in my picks',exact:true}).click();await page.getByRole('dialog',{name:'Unlock to save your picks'}).waitFor();assert.equal(saved,null,'Locked players cannot submit');
 await page.getByRole('button',{name:'Keep picking',exact:true}).click();
 for(const slot of SLOTS)await checkHighlight(slot);
 assert.equal(await page.locator('#championshipGuess').inputValue(),'52');assert.equal(await page.locator('#championshipWinnerGuess').inputValue(),'28');
 state.access.unlocked=true;
 await page.clock.fastForward(30000);
 await page.waitForFunction(()=>document.querySelector('#cfpAccessStatus').dataset.unlocked==='true');
 assert.equal(await page.locator('.cfp-access-light').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(110, 231, 147)');
 assert.doesNotMatch(await page.locator('#bracketStatus').innerText(),/Contact your pool admin/);
 await page.locator('#cfpAccessStatus').click();await page.getByRole('dialog',{name:'Your picks are unlocked'}).waitFor();await page.getByRole('button',{name:'Got it',exact:true}).click();
 for(const slot of SLOTS)await checkHighlight(slot);

 await page.getByRole('button',{name:'Lock in my picks',exact:true}).click();await page.getByText('Your picks are saved and entered.',{exact:true}).waitFor();assert.equal(Object.keys(saved.picks).length,11);assert.equal(saved.pool,'26');
 await page.reload();await page.getByText('Your picks are saved and entered.',{exact:true}).waitFor();
 for(const slot of SLOTS)await checkHighlight(slot);
 await page.locator('[data-slot=r8] [aria-pressed=true]').click();assert.equal(await page.getByText('Your picks are saved and entered.',{exact:true}).count(),1,'Retapping a selected team keeps the entered bracket saved');
 await page.locator('[data-slot=r8] [data-pick="84"]').click();assert.equal(await page.locator('[data-slot=r8] [data-pick="252"]').getAttribute('aria-pressed'),'false');assert.equal(await page.locator('[data-slot=r8] [data-pick="84"]').getAttribute('aria-pressed'),'true');await checkHighlight(SLOTS[0]);
 await page.locator('[data-jump-round="3"]').click();
 await page.screenshot({path:'output/cfp-selection-2026/browser/championship-'+width+'.png'});
 state.poolLinks={venmo:'@My-Other-Pool'};state.admin=true;state.access.players=[{name:'Cowboy',unlocked:true},{name:'Buddy',unlocked:false}];
 await page.reload();await page.locator('#playerAccess summary').click();
 assert.equal(await page.locator('#playerAccess .cfp-access-tag[data-unlocked=true]').innerText(),'Unlocked');
 assert.equal(await page.locator('#playerAccess .cfp-access-tag[data-unlocked=false]').innerText(),'Locked');
 assert.equal(await page.getByRole('button',{name:'Unlock picks',exact:true}).count(),1,'Only admin view exposes unlock actions');
 await page.locator('[data-slot=r8] [data-pick="84"]').click();
 await page.getByRole('button',{name:'Lock picks',exact:true}).click();await page.getByText('Cowboy — picks locked.',{exact:true}).waitFor();
 assert.equal(await page.locator('#cfpAccessStatus').getAttribute('data-unlocked'),'false');
 assert.equal(await page.locator('[data-slot=r8] [data-pick="84"]').getAttribute('aria-pressed'),'true','Admin access changes also preserve their own unsaved picks');
 await page.locator('#playerAccess tr').filter({hasText:'Cowboy'}).getByRole('button',{name:'Unlock picks',exact:true}).click();await page.getByText('Cowboy — picks unlocked.',{exact:true}).waitFor();
 assert.equal(await page.locator('#cfpAccessStatus').getAttribute('data-unlocked'),'true');
 await page.getByText('Pool tools',{exact:true}).click();
 assert.equal(await page.locator('#cfpVenmo a').getAttribute('href'),'https://venmo.com/u/My-Other-Pool','Each pool opens its configured profile');
 assert.equal(await page.getByRole('button',{name:'Share pool & QR',exact:true}).isVisible(),true,'Admin can still share the pool and QR from tools');
 await page.screenshot({path:'output/cfp-selection-2026/browser/access-status-'+width+'.png'});
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);assert.deepEqual(errors,[]);await page.close();console.log('PASS '+width+'px actual 2026 seeds, names, records, loaded logos, official pairs and all-11-pick submission');
}}finally{await browser.close()}
