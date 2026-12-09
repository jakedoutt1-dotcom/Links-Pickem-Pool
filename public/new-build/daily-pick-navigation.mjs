// Keep daily pick pages on the day the player selected when reloading or sharing.
export function slateDate(value,fallback){
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return fallback;
 const parsed=new Date(value+'T12:00:00Z');
 return Number.isFinite(parsed.getTime())&&parsed.toISOString().slice(0,10)===value?value:fallback;
}
export function rememberSlateDate(date){
 const url=new URL(location.href);url.searchParams.set('date',date);
 history.replaceState(history.state,'',url);
}
