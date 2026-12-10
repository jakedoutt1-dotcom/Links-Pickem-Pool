// Preserve existing runs and scores while three games are being improved.
export async function pausedGameGuard(request){
 if(request.method!=='POST')return null;
 const name=new URL(request.url).pathname.replace(/\/+$/,'').split('/').pop();if(!['daily-shot','mini-golf','trivia-rally'].includes(name))return null;
 let body;try{body=await request.clone().json()}catch{return null}
 if((name==='daily-shot'&&body.action==='start')||body.action==='create')return Response.json({error:'This game is Coming Soon while we improve it. Existing results are saved.',code:'GAME_COMING_SOON'},{status:409,headers:{'Cache-Control':'no-store'}});
 return null;
}
