import {REGIONS,entrants,validTie} from './march-core.mjs?v=three-ties1';

export function bracketProgress(games,picks,total,winning,preferredRegion='East'){
 const picked=games.filter(g=>picks[g.id]).length,totalOK=validTie(total);
 const winningOK=validTie(winning)&&totalOK&&winning<=total;
 const order=[...new Set([preferredRegion,...REGIONS,'Final Four'])];
 const missingGame=order.map(region=>games.find(g=>g.region===region&&!picks[g.id]&&entrants(g,picks).every(Boolean))).find(Boolean)||null;
 return {picked,total:games.length,scores:Number(totalOK)+Number(winningOK),complete:picked===games.length&&totalOK&&winningOK,missingGame,target:missingGame?'game':!totalOK?'tie':!winningOK?'winningTie':null};
}
