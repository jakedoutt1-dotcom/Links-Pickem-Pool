export function onRequest(){
 return Response.json({error:'Pick corrections have been removed. Locked picks cannot be changed.'},{status:410,headers:{'Cache-Control':'no-store'}});
}
