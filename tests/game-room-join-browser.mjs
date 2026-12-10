import {createRequire} from 'node:module';
import {readFileSync,existsSync,mkdirSync} from 'node:fs';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright'),origin='https://game-room-review.test',root=resolve('public');
const destinations=['poker-night','million-point','friend-challenge','trivia-night'];
const browser=await chromium.launch({headless:true,...(process.platform==='win32'?{channel:'msedge'}:{})});
try{for(const width of process.env.GAME_ROOM_WIDTH?[Number(process.env.GAME_ROOM_WIDTH)]:[320,390,1280]){
 const page=await browser.newPage({viewport:{width,height:900}}),errors=[],writes=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',route=>{const request=route.request(),u=new URL(request.url());if(request.method()!=='GET')writes.push(request.url());if(u.origin!==origin)return route.abort();
  if(u.pathname.includes('/api/'))return route.fulfill({status:503,json:{error:'Account check is temporarily unavailable'}});
  if(destinations.some(name=>u.pathname==='/new-build/'+name+'.html'))return route.fulfill({contentType:'text/html',body:'<title>Existing guest-join destination</title><p>Choose your name on this game’s existing join screen.</p>'});
  const file=resolve(root,'.'+decodeURIComponent(u.pathname));if(!file.startsWith(root)||!existsSync(file))return route.fulfill({status:404,body:''});return route.fulfill({body:readFileSync(file),contentType:({'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg'}[extname(file)]||'application/octet-stream')});
 });
 await page.goto(origin+'/new-build/game-room.html');await page.locator('#accountMessage').getByText(/Your account could not load/).waitFor();
 const shortcut=page.getByRole('link',{name:'Join with a code',exact:true});await shortcut.click();assert.equal(await page.locator('#joinGameDetails').getAttribute('open'),'');
 assert.equal(await page.locator('#joinGame option').count(),5,'Only the four currently available multiplayer games are listed');assert.equal(await page.locator('#joinGame option[value="last-alibi"]').count(),0);for(const paused of ['mini-golf','trivia-rally'])assert.equal(await page.locator('#joinGame option[value="'+paused+'"]').count(),0,'Paused games are not guest-join choices');
 await page.locator('#joinGame').selectOption('poker-night');
 for(const code of ['short','ABCDEG1234','javascript:alert(1)','../cfp?pool=1']){await page.locator('#joinRoomCode').fill(code);await page.getByRole('button',{name:'Continue to game →',exact:true}).click();await page.getByText('Enter the 10-character room code from your host. It uses letters A–F and numbers 0–9.',{exact:true}).waitFor();assert.equal(new URL(page.url()).pathname,'/new-build/game-room.html','Invalid codes never navigate');assert.equal(await page.locator('#joinRoomCode').evaluate(el=>el===document.activeElement),true)}
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'Expanded join form fits '+width);
 assert.match(await page.locator('.circuit-rush-card').innerText(),/six increasingly difficult boards/);
 await page.getByRole('link',{name:'Choose a game ↓',exact:true}).click();await page.waitForFunction(()=>document.getElementById('gameShelf').getBoundingClientRect().top<120);assert(new URL(page.url()).hash==='#gameShelf');
 mkdirSync('output/game-room-review-dec9',{recursive:true});await shortcut.click();await page.locator('#joinRoomCode').fill('ABCDEF1234');assert.equal(await page.locator('#joinGameStatus').innerText(),'','Editing a code clears its old validation message');await page.screenshot({path:'output/game-room-review-dec9/join-'+width+'.png'});
 for(const game of destinations){await page.goto(origin+'/new-build/game-room.html');await shortcut.click();await page.locator('#joinGame').selectOption(game);await page.locator('#joinRoomCode').fill(' abcd ef1234 ');await page.getByRole('button',{name:'Continue to game →',exact:true}).click();await page.waitForURL(origin+'/new-build/'+game+'.html?room=ABCDEF1234');assert.equal(new URL(page.url()).searchParams.get('room'),'ABCDEF1234')}
 assert.deepEqual(writes,[],'Room-code routing never joins, starts or writes a game');assert.deepEqual(errors,[]);await page.close();console.log('PASS '+width+'px Game Room shortcuts, guest room-code routing for four available games, validation, account-error recovery and no state writes');
}}finally{await browser.close()}
