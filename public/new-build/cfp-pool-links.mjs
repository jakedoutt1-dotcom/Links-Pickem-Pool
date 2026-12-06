// Normalize only a Venmo profile; each pool supplies its own configured handle.
export function venmoLink(value){
 let handle=String(value||'').trim();
 if(/^https?:/i.test(handle)){
  try{const url=new URL(handle);if(url.protocol!=='https:'||!['venmo.com','www.venmo.com'].includes(url.hostname)||url.username||url.password)return null;handle=url.pathname.replace(/^\/(?:u\/)?/,'').replace(/\/$/,'');}catch{return null;}
 }
 handle=handle.replace(/^@/,'');
 return /^[a-z0-9_-]{1,64}$/i.test(handle)?{handle,href:'https://venmo.com/u/'+encodeURIComponent(handle)}:null;
}
