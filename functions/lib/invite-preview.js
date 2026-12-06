const games={'trivia-rally':'Trivia Rally','friend-challenge':'Challenge a Friend Trivia','million-point':'Million Point Challenge','dead-air':'Dead Air','say-what':'Say What?!','last-alibi':'Last Alibi','captain-clash':'Captain Clash','sketchy-business':'Sketchy Business','trivia-night':'Trivia Night'};
const gameCards={'trivia-rally':'trivia-rally-cover-v1.png','friend-challenge':'challenge-friend-v3.png','million-point':'million-point-studio-v1.png','dead-air':'dead-air-cover-v2.png','last-alibi':'last-alibi-cover-v1.png','captain-clash':'captain-clash-v1.png','trivia-night':'trivia-night-card-v1.png'};
const escape=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export async function invitePreview(request,response){
 if(request.method!=='GET'||!response.ok||!response.headers.get('Content-Type')?.includes('text/html'))return response;
 const url=new URL(request.url),page=url.pathname.split('/').pop().replace(/\.html$/,''),join=['join','join-pool'].includes(page),game=games[page],playoff=join&&url.searchParams.get('game')==='cfp';
 if(!join&&!game)return response;
 const clean=new URL(url.pathname,url.origin);
 if(join){for(const key of ['qr','invite']){const value=url.searchParams.get(key);if(value&&/^[a-zA-Z0-9-]{10,100}$/.test(value))clean.searchParams.set(key,value)}if(!clean.searchParams.size)return response;if(playoff)clean.searchParams.set('game','cfp')}
 else {const room=url.searchParams.get('room');if(room&&/^[a-fA-F0-9]{10}$/.test(room))clean.searchParams.set('room',room)}
 const artwork=playoff?'cfp-official-field-2026-v1.png':gameCards[page],label=playoff?'College Football Playoff Pick’em':game;
 const title=playoff?'Join '+label+' on LINKS':join?'Join a LINKS pool':'Join '+game+' on LINKS',description=playoff?'Pick winners from the first round through the championship. Join your pool and create your full college playoff bracket.':join?'You are invited! Open your invitation to join the pool and play with your crew.':'Your friends. Your phones. One game. Open the invitation to join '+game+'.',image=url.origin+(artwork?'/new-build/assets/'+artwork:'/links-small-logo.png'),imageAlt=artwork?label+' — LINKS game artwork':'LINKS — Picks. Pools. People.';
 let html=await response.text();html=html.replace(/<meta\b[^>]*(?:property|name)=["'](?:og:|twitter:)[^"']*["'][^>]*>/gi,'');
 const tags={'og:type':'website','og:site_name':'LINKS','og:title':title,'og:description':description,'og:url':clean.href,'og:image':image,'og:image:alt':imageAlt,'twitter:card':artwork?'summary_large_image':'summary','twitter:title':title,'twitter:description':description,'twitter:image':image,'twitter:image:alt':imageAlt};
 if(playoff)html=html.replace(/<title>[^<]*<\/title>/i,'<title>'+escape(title)+'</title>');
 html=html.replace(/<\/head>/i,Object.entries(tags).map(([key,value])=>'<meta '+(key.startsWith('og:')?'property':'name')+'="'+key+'" content="'+escape(value)+'">').join('')+'</head>');
 const headers=new Headers(response.headers);headers.delete('Content-Length');headers.delete('ETag');headers.set('Cache-Control','private, no-store');headers.set('Referrer-Policy','same-origin');
 return new Response(html,{status:response.status,headers});
}
