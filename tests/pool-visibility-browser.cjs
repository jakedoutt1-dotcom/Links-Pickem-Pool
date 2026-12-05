const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try{for(const width of [390,1280]){
  const page=await browser.newPage({viewport:{width,height:900}}),errors=[],opens=[];let failSave=true;
  const pools=[{id:'1',code:'CREW',name:'Weekly crew',playerName:'Cowboy',role:'admin',games:['nfl'],allGames:['nfl'],leftGames:[],hidden:false},{id:'2',code:'TEST',name:'Test',playerName:'Cowboy',role:'admin',games:['cfp'],allGames:['cfp'],leftGames:[],hidden:false}];
  const account={id:'cowboy-account',username:'cowboy',displayName:'Cowboy'},state=()=>({account,pools,currentPool:pools.find(p=>!p.hidden)?.id||'',verified:true});
  page.on('pageerror',error=>errors.push(error.message));
  await page.route('https://visibility.test/**',route=>{
   const u=new URL(route.request().url());
   if(u.pathname.endsWith('/api/login-transition'))return route.fulfill({json:{phase:'transition'}});
   if(u.pathname.endsWith('/api/player-account')){
    const b=route.request().postDataJSON();
    if(b?.action==='connection-choices')return route.fulfill({json:{pools:pools.map(p=>({...p,connected:true}))}});
    if(b?.action==='connect-selected'){
     assert.equal(b.updateVisibility,true);assert(b.pools.every(id=>['1','2'].includes(id)));
     if(failSave){failSave=false;return route.fulfill({status:503,json:{error:'Could not save right now. Please try again.'}})}
     for(const pool of pools)pool.hidden=!b.pools.includes(pool.id);
     return route.fulfill({json:{ok:true}});
    }
    if(b?.action==='open'){opens.push(b.pool);const pool=pools.find(p=>p.id===b.pool);return route.fulfill({json:{pool,playerId:pool.playerName,token:'bridge-'+pool.id,gameKeys:pool.games}})}
    assert(!b,'No leave or membership-deletion action is used');return route.fulfill({json:state()});
   }
   if(u.pathname.endsWith('/api/pool-switcher'))return route.fulfill({json:state()});
   if(u.pathname.endsWith('/api/members'))return route.fulfill({json:{members:[{playerId:'Cowboy',displayName:'Cowboy',status:'active'}]}});
   if(u.pathname.includes('/api/'))return route.fulfill({json:{}});
   const file=path.join('public',decodeURIComponent(u.pathname));
   return fs.existsSync(file)?route.fulfill({path:file,contentType:/\.(m?js)$/.test(file)?'text/javascript':file.endsWith('.css')?'text/css':undefined}):route.fulfill({status:404,body:''});
  });
  await page.goto('https://visibility.test/new-build/links-login.html?find=1');
  const choice=id=>page.locator('#connectionChoices input[value="'+id+'"]');
  await choice('1').waitFor();assert.equal(await choice('1').isDisabled(),false);assert.equal(await choice('2').isDisabled(),false);
  await choice('2').uncheck();await page.getByRole('button',{name:'Save pool choices',exact:true}).click();await page.getByText('Could not save right now. Please try again.',{exact:true}).waitFor();
  assert.equal(await choice('2').isChecked(),false,'A failed save preserves the selection');assert.equal(pools[1].hidden,false,'Failed save does not apply changes');
  fs.mkdirSync('output/pool-visibility',{recursive:true});await page.screenshot({path:'output/pool-visibility/choices-'+width+'.png',fullPage:true});
  await page.getByRole('button',{name:'Save pool choices',exact:true}).click();await page.waitForURL('**/control-center.html');
  await page.getByRole('button',{name:'Weekly crew · NFL Pick’em',exact:true}).waitFor();assert.equal(await page.locator('#topGameGrid .game-plaque').count(),1);assert.equal(await page.locator('#managePools').isVisible(),true);
  await page.reload();await page.getByRole('button',{name:'Weekly crew · NFL Pick’em',exact:true}).waitFor();assert.equal(await page.locator('#topGameGrid .game-plaque').count(),1,'Visibility survives reloading');
  await page.getByRole('link',{name:'Connect My Pools',exact:true}).click();await choice('2').waitFor();assert.equal(await choice('2').isChecked(),false);
  await choice('1').uncheck();await choice('2').check();await page.getByRole('button',{name:'Save pool choices',exact:true}).click();
  await page.getByRole('button',{name:'Test · College Playoff Pick’em',exact:true}).waitFor();assert.equal(await page.locator('#topGameGrid .game-plaque').count(),1);assert.equal(opens.at(-1),'2','Hiding the current pool selects a visible pool');
  await page.getByRole('link',{name:'Connect My Pools',exact:true}).click();await choice('2').uncheck();await page.getByRole('button',{name:'Save pool choices',exact:true}).click();
  await page.getByText('All your pools are hidden. Use Connect My Pools to show them again.',{exact:true}).waitFor();assert.equal(await page.locator('#topGameGrid .game-plaque').count(),0);assert.equal(await page.locator('#jerseyNames').innerText(),'');
  assert.equal(await page.getByRole('heading',{name:'Cowboy’s Locker Room',exact:true}).isVisible(),true);assert.equal(await page.locator('#managePools').isVisible(),true,'Hidden pools retain admin management');
  await page.getByRole('link',{name:'Connect My Pools',exact:true}).click();await choice('1').check();await choice('2').check();await page.getByRole('button',{name:'Save pool choices',exact:true}).click();
  await page.getByRole('button',{name:'Weekly crew · NFL Pick’em',exact:true}).waitFor();assert.equal(await page.locator('#topGameGrid .game-plaque').count(),2);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);assert.deepEqual(errors,[]);
  await page.close();console.log('PASS '+width+'px per-pool hide/show, editable admin checkboxes, failed-save retry, persistence, current-pool switch, all-hidden restore, and unchanged roles');
 }}finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
