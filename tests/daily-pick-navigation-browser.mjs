import {createRequire} from 'node:module';
import {readFileSync,existsSync} from 'node:fs';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
import {slateDate} from '../public/new-build/daily-pick-navigation.mjs';
const {chromium}=createRequire(import.meta.url)('playwright'),root=resolve('public'),origin='https://daily-context.test';
assert.equal(slateDate('2028-02-29','fallback'),'2028-02-29');
for(const value of ['2027-02-29','2026-13-01','2026-04-31','not-a-date','2026-1-01','',null])assert.equal(slateDate(value,'fallback'),'fallback');
const browser=await chromium.launch({channel:'msedge',headless:true});
try{for(const width of (process.env.DAILY_CONTEXT_QUICK?[390]:[390,1280])){for(const sport of (process.env.DAILY_CONTEXT_QUICK?['nba']:['nba','nhl','mlb'])){
 const page=await browser.newPage({viewport:{width,height:900}}),errors=[],writes=[],reads=[],picks={};let failDate='';
 page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>{localStorage.setItem('links-legacy-token','fixture-player');localStorage.setItem('links-current-pool',JSON.stringify({id:1,name:'Family pool'}));});
 await page.route('**/*',async route=>{const req=route.request(),u=new URL(req.url());if(u.origin!==origin)return route.fulfill({status:204,body:''});
  if(u.pathname.endsWith('/api/'+sport)){
   const date=u.searchParams.get('date');reads.push(date);if(date===failDate)return route.fulfill({status:503,json:{error:'Schedule temporarily unavailable.'}});
   if(req.method()==='POST'){const body=req.postDataJSON();writes.push(body);picks[date]??={};picks[date][body.eventId]=body.team;return route.fulfill({json:{ok:true}})}
   const side=(id,name)=>({id,name,abbr:name,record:'12–8',logo:'/links-small-logo.png',score:null});
   return route.fulfill({json:{date,player:'Alice',active:true,admin:true,games:[{id:date+'-one',day:date,start:'2099-01-01T19:00:00Z',home:side('home','Home team'),away:side('away','Away team'),status:'Scheduled',final:false,live:false,voided:false}],picks:picks[date]||{},shared:[],standings:[],season:[],members:[{name:'Bob',active:true}],updatedAt:new Date().toISOString()}});
  }
  if(u.pathname.includes('/api/'))return route.fulfill({json:{data:[],phase:'off'}});
  const file=resolve(root,'.'+decodeURIComponent(u.pathname));if(!file.startsWith(root)||!existsSync(file))return route.fulfill({status:404,body:''});
  return route.fulfill({body:readFileSync(file),contentType:({'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml'}[extname(file)]||'application/octet-stream')});
 });
 const waitDate=async date=>{await page.waitForFunction(date=>document.querySelector('[data-game]')?.dataset.game===date+'-one',date);await page.waitForFunction(()=>document.getElementById('message').textContent.includes('Picks save when tapped'));assert.equal(await page.locator('#date').inputValue(),date);assert.equal(new URL(page.url()).searchParams.get('date'),date);assert.equal(new URL(page.url()).searchParams.get('pool'),'1');assert.equal(new URL(page.url()).searchParams.get('source'),'friends');assert.equal(new URL(page.url()).hash,'#slate');};
 await page.goto(origin+'/new-build/'+sport+'.html?pool=1&date=2026-12-09&source=friends#slate');await waitDate('2026-12-09');
 await page.locator('#next').click();await waitDate('2026-12-10');
 await page.locator('[data-team=away]').click();await page.waitForFunction(()=>document.querySelector('[data-team=away]')?.getAttribute('aria-pressed')==='true');assert.equal(writes[0].date,'2026-12-10');assert.equal(writes[0].eventId,'2026-12-10-one');
 await page.reload();await waitDate('2026-12-10');assert.equal(await page.locator('[data-team=away]').getAttribute('aria-pressed'),'true');
 await page.locator('#previous').click();await waitDate('2026-12-09');assert.equal(await page.locator('[data-team=away]').getAttribute('aria-pressed'),'false','A different day does not display another slate\'s pick');
 await page.locator('#date').fill('2026-12-14');await page.locator('#date').dispatchEvent('change');await waitDate('2026-12-14');
 await page.reload();await waitDate('2026-12-14');
 failDate='2026-12-15';await page.locator('#date').fill(failDate);await page.locator('#date').dispatchEvent('change');await page.getByText('Schedule temporarily unavailable.',{exact:true}).waitFor();assert.equal(await page.locator('[data-game]').count(),0,'Failed date switch never displays the old slate');assert.equal(await page.locator('#tabs button').count(),0,'Old-slate tabs cannot reenable old picks');assert.equal(new URL(page.url()).searchParams.get('date'),failDate);assert.match(await page.locator('#content').innerText(),/Use Refresh to try again/);failDate='';await page.locator('#refresh').click();await waitDate('2026-12-15');
 await page.getByRole('button',{name:'Admin',exact:true}).click();failDate='2026-12-15';await page.locator('#refresh').click();await page.getByText('Schedule temporarily unavailable.',{exact:true}).waitFor();assert.equal(await page.locator('[data-access]:enabled').count(),0,'Access controls immediately reflect a failed refresh');assert.equal(await page.locator('[data-game]:enabled').count(),0,'Failed same-day refresh leaves retained picks read-only');await page.getByRole('button',{name:'Live Scores',exact:true}).click();await page.getByRole('button',{name:'Picks',exact:true}).click();assert.equal(await page.locator('[data-game]:enabled').count(),0,'Switching tabs cannot re-enable picks after a failed refresh');assert.match(await page.locator('#lockClock').innerText(),/Refresh games to resume picking/);await page.getByRole('button',{name:'Admin',exact:true}).click();assert.equal(await page.locator('[data-access]:enabled').count(),0,'Failed refresh also keeps access controls read-only');await page.locator('[data-access]').evaluate(button=>{button.disabled=false;button.click()});await page.getByRole('button',{name:'Picks',exact:true}).click();assert.equal(writes.length,1,'A failed slate never creates another pick');failDate='';await page.locator('#refresh').click();await waitDate('2026-12-15');assert((await page.locator('[data-game]:enabled').count())>0,'Only a successful refresh restores editing');
 await page.locator('#today').click();await page.waitForFunction(()=>document.getElementById('message').textContent.includes('Picks save when tapped'));const today=await page.locator('#date').inputValue();await waitDate(today);
 await page.goto(origin+'/new-build/'+sport+'.html?pool=1&date=2026-02-31&source=friends#slate');await waitDate(today);assert(!reads.includes('2026-02-31'),'Malformed deep link never reaches the schedule API');
 assert.equal(writes.length,1,'Changing or reloading dates never creates another pick');assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);assert.deepEqual(errors,[]);await page.close();console.log('PASS '+sport.toUpperCase()+' '+width+'px selected-day refresh/share context, matching save, per-day picks, failed-date recovery, Today and malformed dates');
}}}finally{await browser.close()}
