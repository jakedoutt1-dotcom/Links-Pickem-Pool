// Venue returns are fixed local routes; query values can never choose a destination host.
export function venueLoginDestination(params){
 const next=params.get('next');if(!['venue','venue-hub','venue-admin','venues'].includes(next))return null;
 if(next==='venues')return './venues.html';
 const venue=String(params.get('venue')||'').trim();
 if(venue&&!/^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/.test(venue))return './venues.html';
 if(next==='venue-admin')return './venue-admin.html'+(venue?'?'+new URLSearchParams({venue}):'');
 return venue?'./venue-hub.html?'+new URLSearchParams({venue}):'./venues.html';
}
