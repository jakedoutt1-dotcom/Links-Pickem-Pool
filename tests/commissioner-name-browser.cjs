const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{const browser=await chromium.launch({channel:'msedge',headless:true});try{for(const width of [390,1280]){
 const page=await browser.newPage({viewport:{width,height:850}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('https://fixture/**',r=>r.request().url().endsWith('.mjs')?r.fulfill({contentType:'text/javascript',body:fs.readFileSync('public/new-build/coadmin-dialog.mjs','utf8')}):r.fulfill({contentType:'text/html',body:'<button id="open">Manage pool</button><script type="module">import {openCoadmin} from "/coadmin-dialog.mjs";document.getElementById("open").onclick=()=>openCoadmin(26,window.api)</script>'}));
 await page.addInitScript(()=>{window.calls=[];window.primaryName='Nike D';window.api=async body=>{window.calls.push(body);if(body.action==='coadmin-preview')return {pool:{name:'2026 NFL $10 Weekly Pick\'em'},primary:'Nike D',primaryDisplayName:window.primaryName,members:[{account_id:'cowboy-id',username:'nodoutt',player_name:'Cowboy',coadmin:true}]};if(body.action==='commissioner-display-name'){window.primaryName=body.displayName;return {ok:true,primary:'Nike D',primaryDisplayName:window.primaryName}}throw Error('Unexpected role-changing action')}});
 await page.goto('https://fixture/');await page.locator('#open').click();await page.locator('dialog').waitFor();
 await page.getByText('Correct commissioner name',{exact:true}).click();await page.locator('[name=commissionerDisplayName]').fill('Mike D');await page.getByRole('button',{name:'Save name',exact:true}).click();
 await page.getByText('Name updated to Mike D. Admin access and saved picks are unchanged.',{exact:true}).waitFor();
 assert.equal(await page.locator('dialog strong').innerText(),'Mike D');
 const calls=await page.evaluate(()=>window.calls);assert.deepEqual(calls[1],{action:'commissioner-display-name',pool:26,player:'Nike D',displayName:'Mike D',confirm:true});assert.equal(calls.length,2);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);assert.deepEqual(errors,[]);
 await page.getByRole('button',{name:'Cancel',exact:true}).click();await page.locator('#open').click();await page.locator('dialog strong').getByText('Mike D',{exact:true}).waitFor();
 await page.close();console.log('PASS commissioner name correction '+width+'px: saved display name, reload preview, no role change');
 }}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
