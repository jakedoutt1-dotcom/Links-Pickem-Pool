import {createRequire} from 'node:module';
import {readFileSync,existsSync,mkdirSync} from 'node:fs';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright'),origin='https://playoff.test',root=resolve('public');
const browser=await chromium.launch({channel:'msedge',headless:true});
try{for(const width of [320,390,1280]){
 const entries=new Map(),writes=[],errors=[],counts={19:6,20:4,21:2,22:1};let failSave=false,failLoad=false,locked=false;
 const games=Object.fromEntries(Object.entries(counts).map(([week,count])=>[week,Array.from({length:count},(_,i)=>({eventId:week+'-'+i,away:'BUF',home:'KC',awayName:'Buffalo Bills',homeName:'Kansas City Chiefs',records:{BUF:'12-5',KC:'13-4'},kickoff:'2090-01-15T18:00:00Z',completed:false,status:'Scheduled'}))]));
 const page=await browser.newPage({viewport:{width,height:900}});page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>{window.LINKS_API_FETCH=(...args)=>fetch(...args)});
 await page.route('**/*',async route=>{
  const req=route.request(),u=new URL(req.url());
  if(u.hostname==='a.espncdn.com')return route.fulfill({path:resolve(root,'links-small-logo.png'),contentType:'image/png'});
  if(u.origin!==origin)return route.fulfill({json:{season:{type:3},week:{number:2},events:[]}});
  if(u.pathname.endsWith('/api/pool-format')){
   const week=u.searchParams.get('week')==='auto'?20:Number(u.searchParams.get('week'));if(req.method()==='GET'&&failLoad)return route.fulfill({status:503,json:{error:'Round unavailable. Your current card is still here.'}});
   if(req.method()==='POST'){
    const body=req.postDataJSON();if(failSave)return route.fulfill({status:503,json:{error:'Save failed. Your selections are still here.'}});
    writes.push(body);entries.set(body.entry.week,structuredClone(body.entry));return route.fulfill({json:{ok:true}});
   }
   return route.fulfill({json:{week,active:true,role:'player',viewer:'Alice',pool:{name:'Private playoff pool'},version:'test',settings:{wildCardPoints:1,divisionalPoints:2,conferencePoints:4,superBowlPoints:8},games:games[week]||[],myEntry:entries.get(week)||{},mySubmittedAt:entries.has(week)?'2089-12-01T10:00:00Z':null,locked,entryCount:entries.size,scores:[{rank:1,playerName:'Alice',score:30,correct:13,rounds:[19,20,21,22].map(w=>({week:w,score:counts[w],graded:counts[w],picks:counts[w]})),totalGuess:locked?52:null,winningGuess:locked?28:null},{rank:2,playerName:'Player <script>unsafe</script>',score:12,correct:8,rounds:[]}]}});
  }
  if(u.pathname.includes('/api/'))return route.fulfill({json:{}});
  const file=resolve(root,'.'+decodeURIComponent(u.pathname));if(!existsSync(file))return route.fulfill({status:404,body:''});
  let body=readFileSync(file);if(u.pathname.endsWith('/playoff.html'))body=body.toString().replace(/<script\b[^>]*>[\s\S]*?<\/script>/g,s=>/pool-formats\.mjs|site-navigation\.js/.test(s)?s:'');
  return route.fulfill({body,contentType:({'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml'}[extname(file)]||'application/octet-stream')});
 });
 await page.goto(origin+'/new-build/playoff.html?pool=1');await page.locator('#playoffEntry').waitFor();
 assert.equal(await page.locator('#playoffRound').inputValue(),'20','The current postseason round opens automatically');
 assert.equal(await page.locator('[data-playoff-week]').count(),4);assert.equal(await page.locator('.format-match').count(),4);
 assert(await page.locator('[data-playoff-week]').evaluateAll(nodes=>nodes.every(n=>n.getBoundingClientRect().right<=innerWidth&&n.getBoundingClientRect().left>=0)));
 assert((await page.locator('.format-hero').boundingBox()).height<(width<600?150:170));
 await page.locator('[data-playoff-week="19"]').click();await page.getByRole('heading',{name:'Wild Card',exact:true}).waitFor();assert.equal(await page.locator('.format-match').count(),6);mkdirSync('output/playoff-review',{recursive:true});await page.screenshot({path:'output/playoff-review/entry-'+width+'.png'});
 assert.match(await page.locator('.format-match').first().innerText(),/Buffalo Bills/);assert.match(await page.locator('.format-match').first().innerText(),/12-5/);
 assert.equal(await page.locator('.playoff-save').evaluate(el=>getComputedStyle(el).position),'static');
 for(let i=0;i<6;i++)await page.locator('[name="pick'+i+'"][value=BUF]').check();
 page.once('dialog',dialog=>dialog.dismiss());await page.locator('[data-playoff-week="20"]').click();assert.equal(await page.locator('#playoffRound').inputValue(),'19');assert.equal(await page.locator('input[type=radio]:checked').count(),6,'Cancelling navigation preserves picks');
 failSave=true;await page.getByRole('button',{name:'Save round picks',exact:true}).click();await page.locator('#pickSaveState').getByText('Save failed. Your selections are still here.',{exact:true}).waitFor();assert.equal(writes.length,0);assert.equal(await page.locator('input[type=radio]:checked').count(),6);
 failSave=false;await page.getByRole('button',{name:'Save round picks',exact:true}).click();await page.locator('#formatMessage').getByText('Saved to your pool.',{exact:true}).waitFor();assert.equal(writes.length,1);
 failLoad=true;await page.locator('[data-playoff-week="20"]').click();await page.locator('#formatMessage').getByText('Round unavailable. Your current card is still here.',{exact:true}).waitFor();assert.equal(await page.locator('#playoffRound').inputValue(),'19','A failed round change returns to the displayed card');assert.equal(await page.locator('input[type=radio]:checked').count(),6);failLoad=false;
 await page.reload();await page.locator('#playoffEntry').waitFor();assert.equal(await page.locator('#playoffRound').inputValue(),'19');assert.equal(await page.locator('input[type=radio]:checked').count(),6);
 for(const week of [20,21,22]){
  await page.locator('[data-playoff-week="'+week+'"]').click();await page.waitForFunction(w=>document.querySelector('#playoffRound')?.value===String(w)&&document.querySelectorAll('.format-match').length===({20:4,21:2,22:1}[w]),week);
  for(let i=0;i<counts[week];i++)await page.locator('[name="pick'+i+'"][value=BUF]').check();
  if(week===22){await page.locator('[name=championshipTotal]').fill('52');await page.locator('[name=championshipWinner]').fill('80');await page.getByRole('button',{name:'Save round picks',exact:true}).click();assert.equal(writes.length,3,'An impossible winning-team score cannot save');await page.locator('[name=championshipTotal]').fill('90');assert.equal(await page.locator('#playoffEntry').evaluate(form=>form.checkValidity()),true,'Correcting either score clears the relationship error');await page.locator('[name=championshipTotal]').fill('52');await page.locator('[name=championshipWinner]').fill('28')}
  await page.getByRole('button',{name:'Save round picks',exact:true}).click();await page.locator('#formatMessage').getByText('Saved to your pool.',{exact:true}).waitFor();
 }
 assert.equal(writes.length,4);assert.equal(writes.at(-1).entry.championshipWinner,28);
 await page.locator('#formatNav [data-view=results]').click();await page.locator('.playoff-leaderboard').waitFor();assert.equal(await page.locator('.playoff-leaderboard thead th').count(),4);assert.equal(await page.locator('#formatContent script').count(),0);
 await page.locator('.playoff-leaderboard details').first().locator('summary').click();assert.match(await page.locator('.playoff-leaderboard').innerText(),/Private \/ not entered/);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 mkdirSync('output/playoff-review',{recursive:true});await page.locator('.playoff-standings').screenshot({path:'output/playoff-review/standings-'+width+'.png'});
 locked=true;games[22][0]={...games[22][0],kickoff:'2020-01-15T18:00:00Z',completed:true,winner:'BUF',awayScore:28,homeScore:24,status:'Final'};
 await page.locator('#formatNav [data-view=play]').click();await page.locator('#formatRefresh').click();await page.locator('.playoff-winner').waitFor();assert.equal(await page.locator('input[type=radio]:enabled').count(),0);assert.match(await page.locator('.playoff-winner').innerText(),/Winner · 28/);assert.equal(await page.locator('.playoff-winner').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(22, 71, 53)','Final winner stays green even when selected');assert.match(await page.locator('.playoff-loser').innerText(),/Lost · 24/);
 await page.locator('.format-match').screenshot({path:'output/playoff-review/final-'+width+'.png'});assert.deepEqual(errors,[]);
 await page.close();console.log('PASS NFL '+width+'px current round, all 13 matchups, names/records, stationary save, failure recovery, dirty navigation, score predictions, compact private standings and final winners');
}}finally{await browser.close()}
