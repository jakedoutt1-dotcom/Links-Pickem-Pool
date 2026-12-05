// Verify the future paid allowance without changing deployed free testing access.
const {registerHooks}=require('node:module');
const hook=registerHooks({load(url,context,nextLoad){const result=nextLoad(url,context);return url.endsWith('/functions/lib/testing-access.js')?{...result,source:String(result.source).replace('FREE_GAME_TESTING=true','FREE_GAME_TESTING=false')}:result}});
import('./coadmin-hub.mjs').finally(()=>hook.deregister()).catch(error=>{console.error(error);process.exitCode=1});
