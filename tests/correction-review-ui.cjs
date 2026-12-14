const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright');
const legacy=fs.readFileSync('public/index.html','utf8');for(const id of ['openPickCorrectionTool','pickCorrectionToolPane','applyCorrection','openScoreCorrectionTool'])assert(!legacy.includes('id="'+id+'"'));assert(!legacy.includes('/api/admin/correction'));for(const match of legacy.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/gi))if(!/src=|type=["'](?:module|application\/)/i.test(match[1]))new (require('node:vm').Script)(match[2]);
(async()=>{const browser=await chromium.launch({headless:true,channel:'msedge'});try{for(const width of [390,1280]){
 const page=await browser.newPage({viewport:{width,height:900}}),errors=[],requests=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>sessionStorage.setItem('links-owner-admin-token','fixture-owner'));
 await page.route('**/*',async route=>{const u=new URL(route.request().url());requests.push(u.pathname);
  if(u.pathname.endsWith('/api/links-admin'))return route.fulfill({json:{pools:[],accounts:[],grants:[],activity:[],accountActivity:[]}});
  if(u.pathname.includes('/api/'))return route.fulfill({json:{}});
  const file=path.resolve('public','.'+u.pathname);if(file.startsWith(path.resolve('public')+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile())return route.fulfill({path:file,contentType:/\.m?js$/.test(file)?'text/javascript':file.endsWith('.css')?'text/css':'text/html'});return route.fulfill({status:404,body:''});
 });
 for(const suffix of ['', '?view=corrections']){
  await page.goto('https://test/new-build/links-admin.html'+suffix);await page.locator('#dashboard').waitFor({state:'visible'});
  assert.equal(await page.locator('a[href="?view=corrections"],#correctionReviews,[data-screen=corrections]').count(),0);
  assert.equal(await page.getByRole('button',{name:'Approve correction'}).count(),0);
  assert.equal(await page.locator('#adminTitle').textContent(),'LINKS Admin');
 }
 assert.equal(requests.some(p=>/correction-review/.test(p)),false);assert.deepEqual(errors,[]);
 await page.close();console.log('PASS '+width+'px LINKS Admin has no correction tools; retired view opens the dashboard without a review request');
}}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
