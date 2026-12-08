import test from 'node:test';
import assert from 'node:assert/strict';
import {invitePreview} from '../functions/lib/invite-preview.js';
const html=()=>new Response('<html><head><title>Original</title></head><body>Join</body></html>',{headers:{'Content-Type':'text/html'}});
test('March/NFL previews use game artwork and public links without admin credentials',async()=>{
 for(const game of ['march','playoff']){const r=await invitePreview(new Request('https://test/new-build/join.html?qr=abcdefghij&game='+game+'&admin=1&token=secret'),html()),text=await r.text();assert.match(text,new RegExp(game==='march'?'March Madness':'NFL Playoff'));assert.match(text,/game=/);assert.doesNotMatch(text,/token=secret|admin=1/)}
 const r=await invitePreview(new Request('https://test/new-build/march-madness.html?event=links&season=2027&admin=1'),html()),text=await r.text();assert.match(text,/LINKS March Madness Challenge/);assert.match(text,/march-bracket-card-v2/);assert.doesNotMatch(text,/admin=1/);
});
