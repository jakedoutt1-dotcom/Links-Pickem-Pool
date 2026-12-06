const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try{for(const width of [320,390,1280]){
  const page=await browser.newPage({viewport:{width,height:900}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('https://easier.test/**',route=>{
   const u=new URL(route.request().url());if(u.pathname==='/test')return route.fulfill({contentType:'text/html',body:'<meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/new-build/cfp.css"><main><section class="workspace"><p>Private pool · Layout test</p><div id="content"></div></section></main>'});
   const file=path.join('public',u.pathname);return fs.existsSync(file)?route.fulfill({path:file,contentType:/\.m?js$/.test(file)?'text/javascript':file.endsWith('.css')?'text/css':undefined}):route.fulfill({status:404,body:''});
  });
  await page.goto('https://easier.test/test');
  await page.evaluate(async()=>{
   const {mountBracket}=await import('/new-build/cfp-bracket-ui.mjs');const {SLOTS}=await import('/new-build/cfp-bracket-core.mjs');window.slots=SLOTS;
   const names=['Georgia','Utah','Texas','Notre Dame','Tennessee','Alabama','Miami','Wake Forest','UCLA','BYU','Texas Tech','Oregon'];
   window.data={available:true,access:{unlocked:true},bracket:{config:{teams:names.map((name,i)=>({id:String(i+1),seed:i+1,name,record:'10–2',logo:'/new-build/assets/cfp-practice/61.png'})),revision:1,deadline:'2099-12-18T01:00:00Z'},entry:null,locked:false,standings:{results:{},rows:[]}}};
   window.saved=[];window.failSave=false;
   const api=async body=>{if(failSave)throw Error('Save failed — please try again.');saved.push(structuredClone(body));data.bracket.entry={...body,submitted:body.submit,version:saved.length};return {ok:true}};
   window.paint=()=>mountBracket({root:document.querySelector('#content'),data,view:'picks',api,reload:async()=>paint(),navigation:{practiceHref:'?demo=1'}});paint();
  });
  assert.match(await page.locator('#cfpPickProgress').innerText(),/0 of 11/);
  assert.equal(await page.locator('[data-jump-round]').count(),4);
  await page.locator('[data-slot=r8]').evaluate(el=>el.scrollIntoView({block:'center'}));
  assert.equal(await page.locator('#bracketSave').evaluate(el=>getComputedStyle(el).position),'static','Save controls stay below the bracket while scrolling');
  const saveTop=await page.locator('#bracketSave').evaluate(el=>el.getBoundingClientRect().top+scrollY),boardBottom=await page.locator('.cfp-board-viewport').evaluate(el=>el.getBoundingClientRect().bottom+scrollY);assert(saveTop>=boardBottom,'Save controls follow the bracket in normal page flow');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  assert.equal(await page.locator('[data-slot=r8] [data-pick="8"] b').evaluate(el=>getComputedStyle(el).textOverflow),'clip','Names wrap instead of being truncated');
  await page.locator('#bracketNext').click();assert.equal(await page.locator('.cfp-board-viewport').getAttribute('data-layout'),'rounds');assert.equal(await page.locator('.cfp-round:not([hidden]) [data-slot]').count(),4);
  for(let round=0;round<4;round++){
   await page.locator('[data-jump-round="'+round+'"]').click();
   for(const slot of await page.evaluate(round=>slots.filter(s=>s.round===round).map(s=>s.id),round))await page.locator('[data-slot='+slot+'] [data-pick]').first().click();
  }
  assert.match(await page.locator('#cfpPickProgress').innerText(),/11 of 11/);
  await page.locator('#bracketNext').click();assert.equal(await page.locator('#championshipGuess').evaluate(el=>el===document.activeElement),true);
  await page.locator('#championshipGuess').fill('52');assert.match(await page.locator('#cfpScoreProgress').innerText(),/1 of 2/);
  await page.locator('#championshipWinnerGuess').fill('60');assert.match(await page.locator('#cfpScoreProgress').innerText(),/1 of 2/);
  await page.locator('#bracketNext').click();assert.equal(await page.locator('#championshipWinnerGuess').evaluate(el=>el===document.activeElement),true);
  await page.locator('#championshipWinnerGuess').fill('28');assert.match(await page.locator('#cfpSaveSummary').innerText(),/All picks complete/);assert.equal(await page.locator('#bracketNext').isHidden(),true);
  await page.getByRole('button',{name:'Bracket view',exact:true}).click();assert.equal(await page.locator('#championshipGuess').inputValue(),'52');
  await page.evaluate(()=>failSave=true);await page.getByRole('button',{name:'Save draft',exact:true}).click();await page.getByText('Save failed — please try again.',{exact:true}).waitFor();
  assert.equal(await page.locator('[data-pick]:enabled').count(),22,'Save failure keeps editing available');assert.equal(await page.evaluate(()=>saved.length),0);assert.match(await page.locator('#bracketStatus').innerText(),/Unsaved changes/);
  await page.evaluate(()=>failSave=false);await page.getByRole('button',{name:'Lock in my picks',exact:true}).click();await page.getByText('Your picks are saved and entered.',{exact:true}).waitFor();
  assert.equal(await page.evaluate(()=>saved[0].submit),true);assert.match(await page.locator('#cfpSaveSummary').innerText(),/Saved & entered/);assert.equal(await page.locator('#championshipGuess').isEnabled(),true,'Entered picks remain editable before kickoff');
  await page.locator('[data-jump-round="3"]').click();await page.locator('#championshipWinnerGuess').fill('29');assert.match(await page.locator('#bracketStatus').innerText(),/Unsaved changes/);
  await page.getByRole('button',{name:'Lock in my picks',exact:true}).click();await page.getByText('Your picks are saved and entered.',{exact:true}).waitFor();assert.equal(await page.evaluate(()=>saved[1].winningGuess),29);
  await page.locator('[data-jump-round="0"]').click();await page.locator('[data-slot=r8] [data-pick="9"]').click();await page.locator('[data-jump-round="1"]').click();await page.locator('[data-slot=q1] [data-pick="9"]').click();await page.locator('[data-jump-round="0"]').click();await page.locator('[data-slot=r8] [data-pick="8"]').click();assert.match(await page.locator('#cfpPickProgress').innerText(),/of 11/);assert.equal(await page.locator('[data-slot=q1] [aria-pressed=true]').count(),0,'Earlier changes clear invalid later picks');
  await page.getByRole('button',{name:'Lock in my picks',exact:true}).click();assert.match(await page.locator('#saveStatus').innerText(),/Complete all 11/);assert.equal(await page.locator('[data-slot=q1]').isVisible(),true,'Incomplete submit jumps to its missing matchup');
  fs.mkdirSync('output/cfp-easier',{recursive:true});await page.locator('[data-jump-round="0"]').click();await page.screenshot({path:'output/cfp-easier/round-'+width+'.png'});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);assert.deepEqual(errors,[]);
  await page.evaluate(()=>data.bracket.locked=true);await page.locator('[data-jump-round="3"]').click();assert.equal(await page.locator('[data-pick]:enabled').count(),0,'Changing rounds cannot reopen edits after kickoff');assert.equal(await page.locator('#championshipGuess').isDisabled(),true);assert.equal(await page.getByRole('button',{name:'Lock in my picks',exact:true}).isDisabled(),true);
  // Avoid a deliberate unsaved-change warning when disposing the fixture.
  await page.close({runBeforeUnload:false});console.log('PASS '+width+'px round shortcuts, readable teams, progress, missing-pick navigation, stationary save buttons, failed-save recovery, resubmission and cascade');
 }}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
