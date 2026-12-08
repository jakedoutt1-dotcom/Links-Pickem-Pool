import test from 'node:test';
import assert from 'node:assert/strict';
import {fullBracketMarkup} from '../public/new-build/march-full-bracket.mjs';
import {demoTournament,makeGames,PAIRINGS,ROUNDS,POINTS} from '../public/new-build/march-core.mjs';
for(const pairing of PAIRINGS)test('Complete bracket preserves all games and semifinal paths: '+pairing.join('/'),()=>{
 const t=demoTournament();t.games=makeGames(t.field,pairing);
 const html=fullBracketMarkup(t,g=>'<article data-match="'+g.id+'"></article>',ROUNDS,POINTS);
 const ids=[...html.matchAll(/data-match="([^"]+)"/g)].map(m=>m[1]);
 assert.equal(ids.length,63);assert.equal(new Set(ids).size,63);
 for(const [round,count] of [[1,32],[2,16],[3,8],[4,4],[5,2],[6,1]])assert.equal(ids.filter(id=>id.split('-').at(-2)===String(round)).length,count);
 for(const region of pairing)assert.equal([...html.matchAll(new RegExp('data-region-lane="'+region+'"','g'))].length,4);
 for(const region of pairing.slice(0,2))assert.match(html,new RegExp('data-round="1" data-region-lane="'+region+'" style="--full-column:1;'));
 for(const region of pairing.slice(2))assert.match(html,new RegExp('data-round="1" data-region-lane="'+region+'" style="--full-column:11;'));
 assert.match(html,/full-championship[^>]*--full-column:6/);
});
