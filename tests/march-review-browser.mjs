import {createRequire} from 'node:module';
import {readFileSync,existsSync,mkdirSync} from 'node:fs';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
import {demoTournament,entrants} from '../public/new-build/march-core.mjs';
const {chromium}=createRequire(import.meta.url)('playwright'),root=resolve('public'),origin='https://march-review.test';
const browser=await chromium.launch({channel:'msedge',headless:true});
try{for(const width of [390,1280]){
 const tournament=demoTournament(),picks={};tournament.lockAt=new Date(Date.now()+3600000).toISOString();
 for(const game of tournament.games)picks[game.id]=entrants(game,picks)[game.id==='East-1-0'?1:0];
 const first=tournament.games.find(g=>g.id==='East-1-0');
 tournament.results[first.id]={completed:true,winner:first.teams[0].id,teams:first.teams.map((t,i)=>({...t,score:i?70:80}))};
 const response={pool:{id:1,name:'Bracket review'},player:'Alice',role:'player',tournament,revision:1,entry:{player:'Alice',picks,tie:145,winningTie:75,submitted:true,version:1,savedAt:new Date().toISOString()},rows:[],submittedCount:1,serverNow:new Date().toISOString(),closed:false};
 const page=await browser.newPage({viewport:{width,height:740}}),errors=[];let writes=0;
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',route=>{
  const req=route.request(),u=new URL(req.url());if(u.origin!==origin)return route.abort();
  if(u.pathname.endsWith('/api/march')){if(req.method()!=='GET')writes++;return route.fulfill({json:response})}
  if(u.pathname.includes('/api/'))return route.fulfill({json:{}});
  const file=resolve(root,'.'+decodeURIComponent(u.pathname));return existsSync(file)?route.fulfill({body:readFileSync(file),contentType:({'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml'}[extname(file)]||'application/octet-stream')}):route.fulfill({status:404,body:''});
 });
 await page.goto(origin+'/new-build/march-madness.html?pool=1');await page.getByRole('heading',{name:'Saved & entered ✓',exact:true}).waitFor();await page.locator('[data-region="East"]').click();
 assert.equal(await page.locator('.march-round-shortcuts button:visible').count(),6,'Every round is directly accessible');
 assert(await page.locator('.march-round-shortcuts button').evaluateAll(nodes=>nodes.every(n=>n.getBoundingClientRect().left>=0&&n.getBoundingClientRect().right<=innerWidth)),'Final Four and Championship shortcuts must fit on the phone');
 assert.equal(await page.locator('[data-match="national-6-0"]').count(),1,'The regional path reaches the championship');
 assert.equal(await page.locator('.submission').evaluate(el=>getComputedStyle(el).position),'static','Save controls never float over the bracket');
  if(width<=760)await page.locator('.march-layout-nav [data-layout="bracket"]').click();
 mkdirSync('output/march-review',{recursive:true});await page.locator('.march-round-shortcuts').scrollIntoViewIfNeeded();await page.screenshot({path:'output/march-review/round-navigation-'+width+'.png'});
 const eliminated=page.locator('[data-game="East-2-0"][aria-pressed=true]');
 assert.equal(await eliminated.evaluate(el=>el.classList.contains('result-eliminated')),true,'A later pick for an eliminated team must be red');
 assert.match(await page.locator('[data-match="East-2-0"] .march-advancement').innerText(),/eliminated/i,'An eliminated pick must not claim the team advances');
 await page.locator('[data-game="East-1-1"][aria-pressed=true]').click();assert.equal(await page.getByRole('heading',{name:'Saved & entered ✓',exact:true}).count(),1,'Retapping the selected winner must not mark a submitted bracket unsaved');
 await page.locator('.march-board-viewport').evaluate(el=>el.scrollLeft=el.scrollWidth);await page.locator('[data-region="West"]').click();
 assert.equal(await page.locator('.march-board-viewport').evaluate(el=>el.scrollLeft),0,'A new region must start at its first round');
 await page.locator('[data-region="Final Four"]').click();assert.match(await page.locator('[data-match="national-5-0"]').innerText(),/East/);assert.match(await page.locator('[data-match="national-5-0"]').innerText(),/West/);
 await page.locator('.march-layout-nav [data-layout="rounds"]').click();await page.locator('[data-jump-round="6"]').click();assert.equal(await page.locator('#tie').inputValue(),'145');
 await page.locator('[data-jump-round="4"]').click();assert.equal(await page.locator('.region-nav [aria-pressed=true]').getAttribute('data-region'),'West','Back from the national rounds returns to your last region');
 await page.locator('[data-jump-round="5"]').click();assert.equal(await page.locator('.round-column:visible').count(),1);assert.equal(await page.locator('.round-column:visible [data-match]').count(),2,'Both semifinal games are reachable from every region');
 await page.locator('[data-jump-round="6"]').click();
 mkdirSync('output/march-review',{recursive:true});await page.locator('[data-match="national-6-0"]').screenshot({path:'output/march-review/championship-'+width+'.png'});
 await page.getByRole('button',{name:'Live scores',exact:true}).click();assert.equal(await page.locator('.score-card').count(),32);await page.locator('#scoreRound').selectOption('6');assert.equal(await page.locator('.score-card').count(),1);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);assert.equal(writes,0);assert.deepEqual(errors,[]);
 await page.close();console.log('PASS '+width+'px eliminated-pick display, saved selection, region start, semifinal identities, championship scores and read-only score browsing');
}}finally{await browser.close()}
