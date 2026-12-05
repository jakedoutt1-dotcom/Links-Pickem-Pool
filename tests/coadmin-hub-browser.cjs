const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
(async()=>{const browser=await chromium.launch({channel:'msedge',headless:true});try{for(const width of [390,1280]){
 const context=await browser.newContext({viewport:{width,height:900}}),page=await context.newPage(),errors=[],calls=[];let added=false;
 page.on('pageerror',e=>errors.push(e.message));await context.addInitScript(width=>{if(width===390)localStorage.setItem('links-account-token','verified-cowboy')},width);
 if(width===1280)await context.addCookies([{name:'__Host-links_identity',value:'synthetic-cowboy-cookie',url:'https://fixture/',secure:true,httpOnly:true,sameSite:'Lax'}]);
 const snapshot=()=>({email:'cowboy@example.invalid',plan:{plan:'testing',testing:true,slots:999},used:1,managedGameCount:added?3:2,remaining:998,purchases:[],plans:{},games:{nfl:'NFL Pick’em',cfp:'College Playoff Pick’em'},availableGames:['nfl','cfp'],pools:[{id:'27',name:'Test',code:'TEST',managementRole:'owner',games:[{key:'cfp',name:'College Playoff Pick’em',active:true}]},{id:'26',name:'2026 NFL $10 Weekly Pick\'em',code:'LINK-EA1F2BE8',managementRole:'coadmin',games:[{key:'nfl',name:'NFL Pick’em',active:true},...(added?[{key:'cfp',name:'College Playoff Pick’em',active:true}]:[])]}]});
 await page.route('**/*',async route=>{const request=route.request(),url=new URL(request.url());
  if(url.pathname.endsWith('/api/account')){
   if(request.method()==='GET')return route.fulfill({json:snapshot()});
   const body=request.postDataJSON();calls.push(body);
   if(body.action==='add-game'){assert.deepEqual(body,{action:'add-game',pool:'26',game:'cfp'});added=true;return route.fulfill({json:{ok:true}})}
   if(body.action==='open'){assert.equal(body.pool,'26');return route.fulfill({json:{token:'cowboy-pool-session',playerId:'Cowboy',pool:{id:'26',name:'2026 NFL $10 Weekly Pick\'em',code:'LINK-EA1F2BE8',managementRole:'coadmin',role:'commissioner',games:['NFL Pick’em','College Playoff Pick’em']}}})}
   return route.fulfill({status:400,json:{error:'Unexpected action'}});
  }
  if(url.pathname.endsWith('/cfp.html'))return route.fulfill({contentType:'text/html',body:'<h1>Pool playoff bracket</h1>'});
  if(url.pathname.includes('/api/'))return route.fulfill({json:{}});
  const file=path.resolve('public','.'+url.pathname);if(fs.existsSync(file)&&fs.statSync(file).isFile())return route.fulfill({path:file,contentType:({'.js':'text/javascript','.mjs':'text/javascript','.html':'text/html','.css':'text/css','.png':'image/png','.svg':'image/svg+xml'}[path.extname(file)]||'application/octet-stream')});return route.fulfill({status:404,body:''});
 });
 await page.goto('https://fixture/new-build/commissioner-hub.html');
 const weekly=page.locator('.hub-pool').filter({has:page.getByRole('heading',{name:'2026 NFL $10 Weekly Pick\'em',exact:true})});await weekly.waitFor();
 assert.equal(await page.locator('.hub-pool').count(),2);assert.match(await weekly.innerText(),/Co-admin access/);
 await weekly.locator('select[name=game]').selectOption('cfp');await weekly.locator('form[data-add="26"] button').click();
 const playoff=weekly.locator('.hub-game-row').filter({hasText:'College Playoff Pick’em'});await playoff.waitFor();assert.equal(calls.length,1);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
 fs.mkdirSync('output/coadmin-hub',{recursive:true});await weekly.screenshot({path:'output/coadmin-hub/pool-'+width+'.png'});
 await playoff.getByRole('button',{name:'OPEN GAME',exact:true}).click();await page.waitForURL('**/cfp.html?pool=26');
 assert.equal(await page.evaluate(()=>localStorage.getItem('links-player-id')),'Cowboy');assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('links-current-pool')).id),'26');
 assert.deepEqual(errors,[]);await context.close();console.log('PASS co-admin hub '+width+'px: both pools visible, add CFP to correct pool, open as Cowboy, no overflow');
 }}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
