import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=name=>readFileSync(new URL('../public/new-build/'+name,import.meta.url),'utf8');
test('Separate pool pages do not mount host/sponsor displays or setup controls',()=>{
 for(const name of ['march-madness.html','playoff.html'])assert.doesNotMatch(read(name),/event-branding\.(?:mjs|css)|id="eventBranding(?:Top|Prizes)"/);
 assert.doesNotMatch(read('links-admin.html'),/Restaurant-hosted Events|event-branding\.html/);
 assert.match(read('march-madness.html'),/id="hostedMarchBrand"[^>]*hidden/);
 assert.match(read('march-app.mjs'),/if\(hostedMarchMode\)/);
 assert.match(read('march-challenge-admin.html'),/challengeAdmin/);
});

test('Hosted challenge promotion stays out of ordinary pool Locker Rooms',()=>{
 assert.doesNotMatch(read('control-center.html'),/lockerMarchChallenge|march-promo\.mjs/);
 assert.match(read('index.html'),/march-madness\.html\?event=links/);
});
