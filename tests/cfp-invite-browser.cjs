const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try{for(const width of [390,1280]){
  const page=await browser.newPage({viewport:{width,height:844}}),errors=[],origin='https://test',invite=origin+'/new-build/join.html?qr=abcdefghij';
  page.on('pageerror',e=>errors.push(e.message));
  await page.route(origin+'/**',route=>{
   const u=new URL(route.request().url());
   if(u.pathname.endsWith('/api/qr-invite')){
    if(route.request().method()==='GET')assert.equal(u.searchParams.get('qr'),'abcdefghij');
    else assert.deepEqual(route.request().postDataJSON(),{pool:26,action:'show'});
    return route.fulfill({json:{poolName:"2026 NFL $10 Weekly Pick'em",poolCode:'LINK-TEST',email:'anyone invited by the commissioner',expiresAt:'2099-01-01',url:invite}});
   }
   if(u.pathname==='/harness')return route.fulfill({contentType:'text/html',body:'<meta name="viewport" content="width=device-width,initial-scale=1"><button id="open">Share playoff</button><script type="module">import {openInviteQR} from "/new-build/invite-qr.mjs";document.getElementById("open").onclick=()=>openInviteQR(26,{game:"cfp"})</script>'});
   const file=path.join('public',u.pathname);
   if(!fs.existsSync(file))return route.fulfill({status:404,body:''});
   if(u.pathname.endsWith('/join.html'))return route.fulfill({contentType:'text/html',body:fs.readFileSync(file,'utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/g,'')});
   return route.fulfill({path:file,contentType:file.endsWith('.mjs')||file.endsWith('.js')?'text/javascript':file.endsWith('.css')?'text/css':undefined});
  });
  await page.goto(origin+'/harness');
  await page.evaluate(()=>{
   Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>window.copied=text}});
   Object.defineProperty(navigator,'share',{configurable:true,value:async data=>window.shared=data});
  });
  await page.locator('#open').click();await page.getByText('Ready to scan',{exact:true}).waitFor();
  assert.match(await page.locator('dialog h2').innerText(),/College Football Playoff Pick’em/);
  assert.doesNotMatch(await page.locator('dialog').innerText(),/NFL|\$10/);
  await page.getByRole('button',{name:'Copy Invite',exact:true}).click();
  const copied=await page.evaluate(()=>window.copied);assert(copied.startsWith('Join our College Football Playoff Pick’em on LINKS!\n'));assert(copied.endsWith(invite+'&game=cfp'));assert.doesNotMatch(copied,/NFL|\$/);
  await page.getByRole('button',{name:'Share Invite',exact:true}).click();
  const shared=await page.evaluate(()=>window.shared);
  assert.equal(shared.title,'Join College Football Playoff Pick’em on LINKS');assert.equal(shared.text,'Join our College Football Playoff Pick’em on LINKS!');assert.equal(shared.url,invite+'&game=cfp');
  await page.evaluate(()=>Object.defineProperty(navigator,'share',{configurable:true,value:undefined}));
  await page.getByRole('button',{name:'Share Invite',exact:true}).click();await page.getByText('Invitation copied. Paste it into your messaging app.').waitFor();assert.equal(await page.evaluate(()=>window.copied),copied);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  fs.mkdirSync('output/cfp-sharing',{recursive:true});await page.locator('dialog').screenshot({path:'output/cfp-sharing/invite-'+width+'.png'});
  await page.goto(shared.url);await page.addScriptTag({url:origin+'/new-build/join-pool.js'});await page.locator('#joinForm').waitFor({state:'visible'});
  assert.equal(await page.locator('#heading').innerText(),'Join College Football Playoff Pick’em');assert.match(await page.locator('#info').innerText(),/LINK-TEST/);
  assert.doesNotMatch(await page.locator('main').innerText(),/NFL|\$10/);assert.equal(await page.locator('#login').getAttribute('href'),'./pool-login.html?code=LINK-TEST');
  assert.deepEqual(errors,[]);await page.close();console.log('PASS '+width+'px playoff share/copy/fallback and join heading preserve the pool invite without the NFL title');
 }}finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
