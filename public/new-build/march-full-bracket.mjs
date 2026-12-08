// Visual placement follows the published semifinal sources; scoring and game IDs stay unchanged.
export function fullBracketMarkup(t,renderMatch,roundNames,points){
 const semifinals=t.games.filter(g=>g.round===5).sort((a,b)=>a.id.localeCompare(b.id));
 const lanes=[];
 for(let side=0;side<2;side++){
  const semi=semifinals[side];
  for(let half=0;half<2;half++){
   const region=semi.sources[half].replace(/-4-0$/,'');
   for(let round=1;round<=4;round++){
    const column=side===0?round:12-round;
    lanes.push('<section class="round-column full-regional-lane" data-round="'+round+'" data-region-lane="'+region+'" style="--full-column:'+column+';--full-row:'+(half+1)+'"><h3 class="round-title"><strong>'+region+'</strong><span>'+roundNames[round-1]+' · '+points[round-1]+' pts</span></h3><div class="round-matches">'+t.games.filter(g=>g.region===region&&g.round===round).map(renderMatch).join('')+'</div></section>');
   }
  }
  lanes.push('<section class="round-column full-national-lane" data-round="5" style="--full-column:'+(side===0?5:7)+'"><h3 class="round-title">Final Four<span>'+points[4]+' pts</span></h3><div class="round-matches">'+renderMatch(semi)+'</div></section>');
 }
 lanes.push('<section class="round-column full-national-lane full-championship" data-round="6" style="--full-column:6"><h3 class="round-title">Championship<span>'+points[5]+' pts</span></h3><div class="round-matches">'+renderMatch(t.games.find(g=>g.round===6))+'</div></section>');
 return '<section class="bracket-board full-tournament" aria-label="Complete tournament bracket: all four regions and all 63 games"><svg class="march-connections" aria-hidden="true"></svg>'+lanes.join('')+'</section>';
}
