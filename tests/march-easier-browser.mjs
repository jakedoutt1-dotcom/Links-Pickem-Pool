import {createRequire} from 'node:module';
import {readFileSync,existsSync,mkdirSync} from 'node:fs';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
import {demoTournament,entrants,rankEntries} from '../public/new-build/march-core.mjs';
const {chromium}=createRequire(import.meta.url)('playwright'),origin='https://march.test',root=resolve('public');
const browser=await chromium.launch({channel:'msedge',headless:true});
try{for(const width of [320,390,1280]){
 const tournament=demoTournament();tournament.lockAt=new Date(Date.now()+3600000).toISOString();
 tournament.games[0].teams[0].name='North Carolina Asheville';tournament.games[0].teams[0].logo='https://a.espncdn.com/test-team.png';
 let response={pool:{id:1,name:'Private pool · Layout test'},player:'Alice',role:'player',tournament,revision:1,entry:null,rows:[],submittedCount:0,serverNow:new Date().toISOString(),closed:false},failSave=false;
 const writes=[],errors=[],page=await browser.newPage({viewport:{width,height:900}});
 page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>localStorage.setItem('links-token','fixture-token'));
 await page.route('**/*',async route=>{
  const req=route.request(),u=new URL(req.url());
  if(u.hostname==='a.espncdn.com')return route.fulfill({path:resolve(root,'new-build/assets/cfp-practice/61.png'),contentType:'image/png'});
  if(u.origin!==origin)return route.abort();
  if(u.pathname.endsWith('/api/march')){
   if(req.method()==='POST'){
    const body=JSON.parse(req.postData());if(failSave)return route.fulfill({status:503,json:{error:'Save failed. Try again; your previous bracket is unchanged.'}});
    writes.push(body);response.entry={player:'Alice',picks:body.picks,tie:body.tie,winningTie:body.winningTie,submitted:body.submitted,version:(response.entry?.version||0)+1,savedAt:new Date().toISOString()};
    return route.fulfill({json:{success:true,version:response.entry.version,savedAt:response.entry.savedAt}});
   }
   return route.fulfill({json:response});
  }
  if(u.pathname.includes('/api/'))return route.fulfill({json:{}});
  const file=resolve(root,'.'+decodeURIComponent(u.pathname));return existsSync(file)?route.fulfill({body:readFileSync(file),contentType:({'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml'}[extname(file)]||'application/octet-stream')}):route.fulfill({status:404,body:''});
 });
 await page.goto(origin+'/new-build/march-madness.html?pool=1');await page.locator('#marchPickProgress').waitFor();await page.locator('[data-region="East"]').click();
 assert.match(await page.locator('#marchPickProgress').innerText(),/0 of 63/);assert((await page.locator('[data-match="East-1-0"]').boundingBox()).width>=240,'Matchups fill their bracket columns instead of shrinking around short names');
 assert.equal(await page.locator('.region-nav [data-region]:visible').count(),6);
 assert(await page.locator('.region-nav button').evaluateAll(nodes=>nodes.every(n=>n.getBoundingClientRect().left>=0&&n.getBoundingClientRect().right<=innerWidth)),'Every region, including Final Four, fits on the phone');
 assert((await page.locator('.march-hero').boundingBox()).height<(width<760?300:330));
 assert.equal(await page.locator('.march-board-viewport').getAttribute('data-layout'),'bracket');
 await page.locator('[data-match="East-1-0"]').scrollIntoViewIfNeeded();assert.equal(await page.locator('.submission').evaluate(el=>getComputedStyle(el).position),'static','Save controls stay in document flow');
 assert.equal(new URL(await page.locator('#linksSiteNavigation a').last().getAttribute('href'),origin).searchParams.get('pool'),'1','The shared Locker Room return preserves pool context');
 assert.equal(await page.locator('[data-game="East-1-0"] .name').first().evaluate(el=>getComputedStyle(el).textOverflow),'clip');
 await page.locator('[data-jump-round="2"]').click();assert.equal(await page.locator('.round-column:visible').count(),1);await page.locator('[data-source-game="East-1-0"]').click();assert.equal(await page.locator('[data-jump-round="1"]').getAttribute('aria-pressed'),'true');
 for(const g of tournament.games.filter(g=>g.region==='East'&&g.round===1))await page.locator('[data-game="'+g.id+'"]').first().click();
 mkdirSync('output/march-easier',{recursive:true});await page.screenshot({path:'output/march-easier/bracket-'+width+'.png'});await page.locator('#nextPick').click();assert.equal(await page.locator('[data-jump-round="2"]').getAttribute('aria-pressed'),'true');assert.equal(await page.locator('.region-nav [aria-pressed=true]').getAttribute('data-region'),'East','Finish the current region before jumping to another one');
 await page.locator('#finishTies').click();assert.equal(await page.locator('[data-jump-round="6"]').getAttribute('aria-pressed'),'true');
 await page.locator('#tie').fill('145');await page.locator('#winningTie').fill('180');assert.match(await page.locator('#marchTieProgress').innerText(),/1 of 2/);assert.match(await page.locator('#marchSubmissionProgress').innerText(),/1 of 2/);
 await page.getByRole('button',{name:'Save draft',exact:true}).click();assert.equal(await page.locator('#winningTie').evaluate(el=>document.activeElement===el),true);assert.match(await page.locator('#marchSaveNote').innerText(),/no greater/);assert.equal(writes.length,0);
 await page.locator('#winningTie').fill('75');failSave=true;await page.getByRole('button',{name:'Save draft',exact:true}).click();await page.getByRole('heading',{name:'Unsaved changes',exact:true}).waitFor();assert.match(await page.locator('#marchSaveNote').innerText(),/Save failed/);assert.equal(writes.length,0);
 failSave=false;await page.getByRole('button',{name:'Save draft',exact:true}).click();await page.getByRole('heading',{name:'Draft saved',exact:true}).waitFor();assert.equal(writes.length,1);assert.equal(Object.keys(writes[0].picks).length,8);
 await page.reload();await page.locator('#marchPickProgress').waitFor();assert.match(await page.locator('#marchPickProgress').innerText(),/8 of 63/);
 const full={};for(const g of tournament.games)full[g.id]=entrants(g,full)[0];
 response.entry={player:'Alice',picks:full,tie:145,winningTie:75,submitted:true,version:2,savedAt:new Date().toISOString()};
 response.rows=rankEntries([{...response.entry,player:'Alice'},{...response.entry,player:'Amanda <script>unsafe</script>',tie:null,winningTie:null}],tournament.games,{});response.submittedCount=2;
 await page.reload();await page.getByRole('heading',{name:'Saved & entered ✓',exact:true}).waitFor();
 await page.getByRole('button',{name:'Leaderboard',exact:true}).click();assert.equal(await page.locator('[data-entry]').count(),0,'Other brackets stay private before tip-off even if supplied by the fixture');
 await page.getByRole('button',{name:'My bracket',exact:true}).click();await page.locator('#finishTies').click();await page.locator('#winningTie').fill('76');await page.getByRole('button',{name:'Lock in my picks',exact:true}).click();await page.getByRole('heading',{name:'Saved & entered ✓',exact:true}).waitFor();assert.equal(writes.at(-1).winningTie,76,'Entered picks can still be edited and resubmitted');
 const beforeLock=writes.length;
 response.tournament.lockAt=new Date(Date.now()+60000).toISOString();response.serverNow=new Date().toISOString();await page.clock.install({time:new Date()});await page.reload();await page.locator('#marchPickProgress').waitFor();response.closed=true;response.serverNow=new Date(Date.now()+61000).toISOString();await page.clock.fastForward(61000);await page.getByText('READ ONLY',{exact:true}).waitFor();
 await page.locator('[data-region="West"]').click();await page.locator('[data-jump-round="2"]').click();assert.equal(await page.locator('[data-game]:enabled').count(),0,'Round changes cannot reopen edits after tip-off');
 response.closed=true;response.rows=rankEntries([{...response.entry,player:'Alice'},{...response.entry,player:'Amanda <script>unsafe</script>',tie:null,winningTie:null}],tournament.games,{});
 await page.locator('#refresh').click();await page.getByText('READ ONLY',{exact:true}).waitFor();await page.getByRole('button',{name:'Leaderboard',exact:true}).click();await page.locator('.march-leaderboard').waitFor();assert.equal(await page.locator('.march-leaderboard thead th').count(),4);
 const button=await page.locator('[data-entry="1"]').boundingBox();assert(button.x+button.width<=width,'View bracket is visible without scrolling across stats');
 mkdirSync('output/march-easier',{recursive:true});await page.screenshot({path:'output/march-easier/leaderboard-'+width+'.png'});
 await page.locator('[data-entry="1"]').click();await page.locator('#viewPlayer').waitFor();assert.equal(await page.locator('#content script').count(),0);assert.equal(await page.locator('[data-game]:enabled').count(),0);
 await page.locator('[data-region="Final Four"]').click();await page.locator('[data-jump-round="6"]').click();assert.equal(await page.locator('#tie').inputValue(),'','A missing rival guess never falls back to your guess');assert.equal(await page.locator('#winningTie').inputValue(),'');assert.equal(await page.locator('#winningTie').isDisabled(),true);
 await page.locator('#viewPlayer').selectOption('0');assert.equal(await page.locator('#tie').inputValue(),'145');assert.equal(await page.locator('#winningTie').inputValue(),'76');
 await page.getByRole('button',{name:'Back to leaderboard',exact:true}).click();assert.equal(await page.locator('[data-entry]').count(),2);assert.equal(writes.length,beforeLock,'Viewing other brackets never writes picks');
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);assert.deepEqual(errors,[]);
 await page.close();console.log('PASS March '+width+'px visible regions, shortcuts, progress, missing-game/tiebreaker navigation, stationary saves, failure recovery, edits, privacy, deadline lock and read-only viewing');
}}finally{await browser.close()}
