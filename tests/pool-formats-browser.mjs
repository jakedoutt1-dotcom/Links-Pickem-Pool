import vm from 'node:vm';
import {createRequire} from 'node:module';
import {readFileSync,mkdirSync} from 'node:fs';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
import {fixture} from './helpers/pool-format-fixture.mjs';
const require=createRequire(import.meta.url),{chromium}=require('playwright'),root=resolve('public'),origin='http://formats.test',output=process.env.FORMATS_SCREENSHOT_DIR;
if(output)mkdirSync(output,{recursive:true});
const browser=await chromium.launch({headless:true,channel:'msedge'});
try{for(const width of [1280,390]){
 const fx=fixture(),context=await browser.newContext({viewport:{width,height:900}}),errors=[];
 await context.addInitScript(()=>{const role=localStorage.getItem('test-role')||'admin';localStorage.setItem('links-current-pool',JSON.stringify({id:1,code:'POOL',name:'Test pool'}));localStorage.setItem('links-player-id',role==='admin'?'Owner':'Alice');localStorage.setItem('links-legacy-token',role);localStorage.setItem('links-token',role);localStorage.setItem('links-remember','1');for(const g of ['squares','props','playoff'])for(const who of ['Alice','Owner'])for(const kind of ['player','admin'])localStorage.setItem('links-guide:v1:POOL:'+who+':'+g+':'+kind,'1')});
 await context.route('**/*',async route=>{
  const req=route.request(),url=new URL(req.url());
  if(url.origin!==origin)return route.fulfill({json:{events:[]}});
  if(url.pathname.endsWith('/api/pool-format')){
   const token=(req.headers().authorization||'').replace('Bearer ',''),body=req.method()==='POST'?req.postDataJSON():null;
   try{const {status,...data}=await fx.call(url.searchParams.get('game'),url.searchParams.get('action'),body,token,url.searchParams.get('week')==='auto'?'auto':Number(url.searchParams.get('week')),{sport:url.searchParams.get('sport')||'nfl'});return route.fulfill({status,json:data})}catch(e){errors.push(e.stack);return route.fulfill({status:500,json:{error:e.message}})}
  }
  if(url.pathname.endsWith('/api/login-transition'))return route.fulfill({json:{phase:'off'}});
  if(url.pathname.endsWith('/api/pool-games'))return route.fulfill({json:{games:[{key:'squares',name:'Squares'},{key:'props',name:'Props'},{key:'playoff',name:'Playoffs'}]}});
  if(url.pathname==='/api/session'){const admin=(req.headers().authorization||'').includes('admin');return route.fulfill({json:{role:admin?'admin':'player',poolCode:'POOL',name:admin?'Owner':'Alice',access:{adFree:true}}})}
  if(url.pathname.endsWith('/api/pool-switcher'))return route.fulfill({json:{currentPool:'1',pools:[{id:'1',code:'POOL',name:'Test pool',playerName:'Owner',role:'admin',games:['squares','props','playoff']}]}});
  if(url.pathname.includes('/api/'))return route.fulfill({json:{}});
  try{return route.fulfill({body:readFileSync(resolve(root,'.'+url.pathname)),contentType:({'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.png':'image/png','.jpg':'image/jpeg'}[extname(url.pathname)]||'application/octet-stream')})}catch{return route.fulfill({status:404,body:'Not found'})}
 });
 const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
 const go=async game=>{await page.goto(origin+'/new-build/'+game+'.html?pool=1');await page.getByText('Your pool is up to date.',{exact:true}).waitFor()};
 const openTool=async title=>{await page.locator('.pool-admin-tool').filter({hasText:title}).click();await page.locator('.pool-admin-screen:visible').waitFor()};
 const saved=()=>page.getByText('Saved to your pool.',{exact:true}).waitFor();
 const role=async value=>page.evaluate(v=>localStorage.setItem('test-role',v),value);
 await go('squares');await page.getByRole('button',{name:'ADMIN',exact:true}).click();
 await openTool('Create a football board');await page.locator('#event option[value="one"]').waitFor({state:'attached'});
 await page.locator('#event').selectOption('one');await page.locator('#boardTitle').fill('Sunday Squares');await page.locator('#price').fill('10');
 await page.getByRole('button',{name:'Create board',exact:true}).click();await page.getByText('Board created. Players can now choose their squares.',{exact:true}).waitFor();assert.equal(await page.locator('#boardSelect').inputValue(),'1');assert.equal(await page.locator('[data-square]').count(),100);
 await role('alice');await go('squares');assert.equal(await page.getByRole('button',{name:'ADMIN',exact:true}).count(),0);
 // Selecting or deselecting a distant square keeps the existing grid and both scroll offsets.
 await page.locator('[data-square="78"]').evaluate(button=>button.scrollIntoView({block:'center',inline:'center'}));
 const position=await page.locator('[data-square="78"]').evaluate(button=>{window.originalSquare=button;window.originalGrid=button.closest('.format-scroll');return {x:originalGrid.scrollLeft,y:scrollY}});
 if(width===390)assert(position.x>0,'Phone board is scrolled sideways before selection');
 for(const selected of [true,false]){
  await page.locator('[data-square="78"]').click();
  const after=await page.locator('[data-square="78"]').evaluate(button=>({sameButton:button===window.originalSquare,sameGrid:button.closest('.format-scroll')===window.originalGrid,x:button.closest('.format-scroll').scrollLeft,y:scrollY,selected:button.getAttribute('aria-pressed')}));
  assert(after.sameButton&&after.sameGrid,'Square selection does not rebuild the board');assert.equal(after.x,position.x,'Horizontal position stays fixed');assert(Math.abs(after.y-position.y)<=1,'Vertical position stays fixed');assert.equal(after.selected,String(selected));
 }
 assert.equal(await page.locator('#saveSquares').isDisabled(),true,'Deselecting the last square disables Save');

 await page.locator('[data-square="12"]').click();assert.equal(fx.db.raw.prepare('SELECT COUNT(*) n FROM squares_claims').get().n,0);await page.locator('#saveSquares').click();await page.locator('#cancelSquares').click();assert.equal(fx.db.raw.prepare('SELECT COUNT(*) n FROM squares_claims').get().n,0);await page.locator('#saveSquares').click();await page.locator('#confirmSquares').click();await page.getByText(/Squares saved for Alice/).waitFor();assert.equal(await page.locator('[data-square="12"]').isDisabled(),true);await page.reload();await page.locator('[data-square="12"].mine').waitFor();
 if(output)await page.screenshot({path:resolve(output,'squares-'+width+'.png'),fullPage:true});
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'Grid scroll stays inside phone viewport');
 await role('admin');await go('squares');await page.getByRole('button',{name:'ADMIN',exact:true}).click();
 await openTool('Manage a board');assert.equal(await page.locator('#assignSquare,[data-release],#drawNumbers').count(),0,'Only payment tracking remains for saved claims');assert.equal(await page.locator('#deleteBoard').isDisabled(),true,'A board with saved claims cannot be deleted');await page.locator('[data-paid="12"]').check();await saved();await page.getByRole('button',{name:'Board',exact:true}).click();fx.db.raw.prepare("UPDATE squares_boards SET kickoff='2020-01-01' WHERE id=?").run(1);await page.waitForFunction(()=>document.querySelectorAll('[data-square]:enabled').length===0,{},{timeout:20000});
 await page.getByRole('button',{name:'Board',exact:true}).click();assert.equal(await page.locator('[data-square]:enabled').count(),0);
 await page.getByRole('button',{name:'Winners',exact:true}).click();await page.getByRole('heading',{name:'Quarter winners',exact:true}).waitFor();
 for(const size of [25,50]){
  await go('squares');await page.getByRole('button',{name:'ADMIN',exact:true}).click();await openTool('Create a football board');await page.locator('#event option[value="one"]').waitFor({state:'attached'});await page.locator('#event').selectOption('one');await page.locator('#boardSize').selectOption(String(size));await page.locator('#boardTitle').fill('Small '+size);await page.locator('#price').fill('2');await page.getByRole('button',{name:'Create board',exact:true}).click();await page.getByText('Board created. Players can now choose their squares.',{exact:true}).waitFor();assert.equal(await page.locator('[data-square]').count(),size);const smallId=await page.locator('#boardSelect').inputValue();
  await role('alice');await go('squares');await page.locator('#boardSelect').selectOption(smallId);assert.equal(await page.locator('[data-square]').count(),size);await page.locator('[data-square="'+(size-1)+'"]').click();await page.locator('#saveSquares').click();await page.locator('#confirmSquares').click();await page.getByText(/Squares saved for Alice/).waitFor();await page.reload();await page.getByText('Your pool is up to date.',{exact:true}).waitFor();await page.locator('#boardSelect').selectOption(smallId);assert.equal(await page.locator('[data-square="'+(size-1)+'"].mine').isDisabled(),true);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'Small grid stays within viewport scroll container');
  await role('admin');await go('squares');await page.getByRole('button',{name:'ADMIN',exact:true}).click();await openTool('Manage a board');await page.locator('#manageBoard').selectOption(smallId);assert.equal(await page.locator('#drawNumbers').count(),0);fx.db.raw.prepare("UPDATE squares_boards SET kickoff='2020-01-01' WHERE id=?").run(Number(smallId));await page.locator('#formatRefresh').click();await page.waitForFunction(()=>document.querySelector('#formatMessage').textContent.includes('up to date'));await page.getByRole('button',{name:'Board',exact:true}).click();assert.equal(await page.locator('[data-square]:enabled').count(),0);assert.equal(await page.locator('.square-grid > .axis').count(),size===25?10:15);assert.equal(await page.locator('.square-grid > .axis').evaluateAll(nodes=>nodes.filter(n=>n.textContent.includes(' / ')).length),size===25?10:5);await page.locator('#boardSelect').selectOption('1');assert.equal(await page.locator('[data-square]').count(),100,'Original board keeps its layout');
 }
fx.runtime.collegeSlate=[{...fx.runtime.slate[0],id:'college-one',eventId:'college-one',away:'ALA',home:'UGA',awayId:'333',homeId:'61',awayName:'Alabama',homeName:'Georgia',awayRank:5,homeRank:4,records:{ALA:'11-1',UGA:'12-0'}}];vm.runInContext('fetchCollegeWeek=async()=>collegeSlate',fx.runtime);
 await role('admin');await go('squares');await page.getByRole('button',{name:'ADMIN',exact:true}).click();await openTool('Create a football board');await page.locator('#squareSport').selectOption('college');await page.waitForFunction(()=>document.querySelector('#event').value==='college-one');await page.locator('#boardSize').selectOption('25');await page.getByRole('button',{name:'Create board',exact:true}).click();await page.getByText('Board created. Players can now choose their squares.',{exact:true}).waitFor();assert.equal(await page.locator('.squares-away-label img').getAttribute('src'),'https://a.espncdn.com/i/teamlogos/ncaa/500/333.png');assert.match(await page.locator('.squares-away-label').innerText(),/11-1/);assert.match(await page.locator('.squares-away-label').innerText(),/#5/);
  await go('props');await page.getByRole('button',{name:'ADMIN',exact:true}).click();
 await openTool('Set up your questions');await page.locator('#propsDeadline').fill('2090-10-01T18:00');await page.locator('#questionsEditor input').fill('Will the first score be a touchdown?');await page.locator('#propsPoints').fill('3');
 await page.getByRole('button',{name:'Save setup',exact:true}).click();await saved();
 await role('alice');await go('props');await page.locator('[name="answer0"][value="Yes"]').check();await page.getByRole('button',{name:'Save answers',exact:true}).click();await saved();
 await page.reload();await page.locator('[name="answer0"]:checked').waitFor();assert.equal(await page.locator('[name="answer0"]:checked').inputValue(),'Yes');
 if(output)await page.screenshot({path:resolve(output,'props-'+width+'.png'),fullPage:true});
 const settings=JSON.parse(fx.db.raw.prepare("SELECT value FROM pool_settings WHERE key='game_settings_props'").get().value);settings.lockTime=settings.deadline='2020-01-01T00:00:00Z';fx.db.raw.prepare("UPDATE pool_settings SET value=? WHERE key='game_settings_props'").run(JSON.stringify(settings));
 await role('admin');await go('props');await page.getByRole('button',{name:'ADMIN',exact:true}).click();await openTool('Grade official answers');await page.locator('[name="official0"][value="Yes"]').check();await page.getByRole('button',{name:'Publish official answers',exact:true}).click();await saved();
 await page.getByRole('button',{name:'Standings',exact:true}).click();assert.match(await page.locator('tbody').textContent(),/Alice3FINAL/);
 await go('playoff');await page.getByRole('button',{name:'ADMIN',exact:true}).click();await openTool('Playoff round scoring');await page.locator('[name="divisionalPoints"]').fill('2');await page.getByRole('button',{name:'Save round scoring',exact:true}).click();await saved();
 await role('alice');await go('playoff');await page.locator('#playoffRound').selectOption('20');await page.getByRole('heading',{name:'Divisional',exact:true}).waitFor();await page.locator('[name="pick0"][value="BUF"]').check();await page.getByRole('button',{name:'Save round picks',exact:true}).click();await saved();
 await page.reload();await page.getByText('Your pool is up to date.',{exact:true}).waitFor();assert.equal(await page.locator('#playoffRound').inputValue(),'20');assert.equal(await page.locator('[name="pick0"]:checked').inputValue(),'BUF');assert.equal(await page.locator('#pickProgress').textContent(),'1 / 1 picks selected');assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 if(output)await page.screenshot({path:resolve(output,'playoff-'+width+'.png'),fullPage:true});
 await page.locator('#playoffRound').selectOption('22');await page.getByRole('heading',{name:'Super Bowl',exact:true}).waitFor();await page.locator('[name="pick0"][value="BUF"]').check();await page.locator('[name="championshipTotal"]').fill('52');await page.locator('[name="championshipWinner"]').fill('28');await page.getByRole('button',{name:'Save round picks',exact:true}).click();await saved();await page.reload();await page.getByText('Your pool is up to date.',{exact:true}).waitFor();assert.equal(await page.locator('[name="championshipTotal"]').inputValue(),'52');assert.equal(await page.locator('[name="championshipWinner"]').inputValue(),'28');
 fx.runtime.slate=[{...fx.runtime.slate[0],kickoff:'2020-01-01',completed:true,winner:'BUF',awayScore:20,homeScore:10}];
 await page.getByRole('button',{name:'Refresh',exact:true}).click();await page.getByText('Your pool is up to date.',{exact:true}).waitFor();assert.equal(await page.locator('[name="pick0"]:enabled').count(),0);
 await page.getByRole('button',{name:'Leaderboard',exact:true}).click();assert.match(await page.locator('tbody').textContent(),/Alice/);assert.equal(await page.locator('.playoff-leaderboard tbody tr').first().locator('td').nth(1).textContent(),'3');
 await page.goto(origin+'/new-build/control-center.html?pool=1');await page.locator('#topGameGrid .game-plaque').first().waitFor();assert.equal(await page.getByRole('button',{name:'Test pool · Squares',exact:true}).isEnabled(),true);assert.equal(await page.getByRole('button',{name:'Test pool · Playoffs',exact:true}).isEnabled(),true);assert.equal(await page.getByRole('button',{name:'Test pool · Props',exact:true}).isEnabled(),true);
 assert.deepEqual(errors,[]);fx.db.raw.close();await context.close();console.log('PASS '+width+'px complete Squares, Props and Playoffs player/commissioner flows against database handlers');
 }}finally{await browser.close()}
