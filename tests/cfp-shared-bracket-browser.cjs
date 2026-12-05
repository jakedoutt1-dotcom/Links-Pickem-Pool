const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try{for(const width of [390,1280]){
  const page=await browser.newPage({viewport:{width,height:900}}),errors=[],requests=[];page.on('pageerror',error=>errors.push(error.message));
  await page.route('https://bracket.test/**',route=>{
   const u=new URL(route.request().url());if(u.pathname.includes('/api/')){requests.push(u.pathname);return route.abort()}
   if(u.pathname==='/test')return route.fulfill({contentType:'text/html',body:'<meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/new-build/cfp.css"><main><div id="viewer"></div></main>'});
   const file=path.join('public',u.pathname);return fs.existsSync(file)?route.fulfill({path:file,contentType:/\.m?js$/.test(file)?'text/javascript':file.endsWith('.css')?'text/css':undefined}):route.fulfill({status:404,body:''});
  });
  await page.goto('https://bracket.test/test');
  await page.evaluate(async()=>{
   const {mountSharedBracket}=await import('/new-build/cfp-bracket-ui.mjs'),{mountPoolResults}=await import('/new-build/cfp-pool-results.mjs'),{SLOTS,participants}=await import('/new-build/cfp-bracket-core.mjs');
   const teams=Array.from({length:12},(_,i)=>({id:String(i+1),seed:i+1,name:'Team '+(i+1),logo:'/new-build/assets/cfp-practice/61.png'})),picks={};for(const slot of SLOTS)picks[slot.id]={team:participants(slot,picks,teams)[0]};
   const rival=structuredClone(picks);rival.final.team='2';window.rivalName='Amanda <script>unsafe</script>';
   window.entries=[{player:'Alice',submitted:1,picks,guess:55,winningGuess:28},{player:rivalName,submitted:1,picks:rival,guess:50,winning_guess:24},{player:'Draft only',submitted:0,picks,guess:77}];
   window.data={available:true,bracket:{locked:false,config:{teams,deadline:'2099-01-01'},entry:entries[0],shared:entries,standings:{results:{r8:{winner:'8'},final:{winner:'1'}},rows:entries.map((entry,index)=>({player:entry.player,submitted:!!entry.submitted,rank:index+1,points:0,wins:0}))}}};
   const root=document.querySelector('#viewer');window.showBracket=player=>mountSharedBracket({root,data,player,showBracket,onBack:()=>showResults('standings')});
   window.showResults=view=>mountPoolResults({root,state:data.bracket,teams,view,showBracket,showPicks:()=>{}});showBracket(rivalName);
  });
  assert.match(await page.locator('#viewer').innerText(),/private until the first playoff kickoff/);assert.equal(await page.locator('[data-slot],#championshipGuess').count(),0,'Private data is not rendered even if a fixture supplies it');
  await page.evaluate(()=>showResults('standings'));assert.equal(await page.getByRole('button',{name:'View bracket',exact:true}).count(),0);
  await page.evaluate(()=>{data.bracket.locked=true;showResults('standings')});assert.equal(await page.locator('[data-player-bracket]').count(),2,'Only submitted players receive a view button');
  const viewButton=await page.locator('[data-player-bracket]').first().boundingBox();assert(viewButton.x+viewButton.width<=width,'View bracket is beside the player name and visible without scrolling across stats');
  await page.locator('[data-player-bracket="1"]').click();assert.equal(await page.locator('h2').innerText(),'Amanda <script>unsafe</script>’s bracket');assert.equal(await page.locator('#viewer script').count(),0);
  assert.equal(await page.locator('[data-slot]').count(),11);assert.equal(await page.locator('[data-pick][aria-pressed=true]').count(),11);assert.equal(await page.locator('[data-pick]:enabled').count(),0);assert.equal(await page.locator('#bracketSave,#saveDraft').count(),0);
  assert.equal(await page.locator('#championshipGuess').inputValue(),'50');assert.equal(await page.locator('#championshipWinnerGuess').inputValue(),'24');assert.equal(await page.locator('#championshipWinnerGuess').isDisabled(),true);
  assert.equal(await page.locator('#cfpBracketPlayer option').count(),2);assert.equal(await page.locator('.cfp-viewer-result.correct').count(),1);assert.equal(await page.locator('.cfp-viewer-result.incorrect').count(),1);assert.equal(await page.locator('.cfp-viewer-result.pending').count(),9);
  const snapshot=await page.evaluate(()=>JSON.stringify(data));
  await page.getByRole('button',{name:'Round by round',exact:true}).click();await page.getByRole('button',{name:'Bracket view',exact:true}).click();
  assert.equal(await page.locator('.cfp-round>h3').evaluateAll(nodes=>new Set(nodes.map(n=>getComputedStyle(n).color)).size),4);
  await page.locator('[data-pick]').first().evaluate(button=>button.dispatchEvent(new MouseEvent('click',{bubbles:true})));assert.equal(await page.evaluate(()=>JSON.stringify(data)),snapshot,'Read-only interactions do not mutate source entries');
  await page.locator('#cfpBracketPlayer').selectOption('Alice');assert.equal(await page.locator('h2').innerText(),'Alice’s bracket');assert.equal(await page.locator('#championshipGuess').inputValue(),'55');
  fs.mkdirSync('output/cfp-viewer',{recursive:true});await page.screenshot({path:'output/cfp-viewer/bracket-'+width+'.png',fullPage:true});
  await page.getByRole('button',{name:'Back to leaderboard',exact:true}).click();assert.equal(await page.locator('[data-player-bracket]').count(),2);
  await page.evaluate(()=>showResults('compare'));await page.locator('#cfpComparePlayer').selectOption(await page.evaluate(()=>rivalName));await page.getByRole('button',{name:'View bracket',exact:true}).click();assert.match(await page.locator('h2').innerText(),/Amanda/);
  await page.evaluate(()=>showBracket('Draft only'));assert.match(await page.locator('#viewer').innerText(),/not available/);assert.equal(await page.locator('[data-slot]').count(),0,'Drafts cannot be opened directly');
  await page.evaluate(()=>showBracket('Unknown player'));assert.equal(await page.locator('[data-slot]').count(),0);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);assert.deepEqual(requests,[],'The viewer does not make API requests');assert.deepEqual(errors,[]);
  await page.close();console.log('PASS '+width+'px private-before-lock, full colored read-only brackets, player switching, score guesses, results, draft exclusion, safe names, and no writes');
 }}finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
