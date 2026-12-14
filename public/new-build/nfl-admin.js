(async()=>{
 const $=id=>document.getElementById(id),esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const q=new URLSearchParams(location.search),manager=$('manager'),token=localStorage.getItem('links-legacy-token')||localStorage.getItem('links-token')||'';
 let pool,week=Number(q.get('week'))||1,members=[],settingsLoaded=false;
 async function api(path,body){const r=await fetch(path,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+token,...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{}),cache:'no-store',signal:AbortSignal.timeout(30000)});let j;try{j=await r.json()}catch{throw Error('Admin service did not return a valid response. Your request is not confirmed; reload the page before retrying.')}if(!r.ok)throw Error(j.error||j.delivery?.error||'Request failed');return j}
 const legacy=(path,body)=>api('/api/'+path+(path.includes('?')?'&':'?')+'sport=nfl&week='+week,body);
 const button=(id,label)=>'<button type="button" class="action primary" id="'+id+'">'+label+'</button>';
 const card=(id,title,body)=>'<section id="'+id+'" class="admin-card" data-admin-hint="'+esc({settings:'Commissioner email and pool rules',pickLocks:'Review kickoff locks or set a shared deadline',players:'Invite your crew or add a player',access:'Mark players Active or Pending for this week',weeklyReview:'Review automatic weekly results'}[id]||'Open tool')+'"><h3>'+title+'</h3>'+body+'</section>';
 function action(id,msg,fn){$(id).onclick=async()=>{const b=$(id),notice=$(msg);b.disabled=true;notice.textContent='Working…';try{await fn()}catch(e){notice.textContent=e.message}finally{b.disabled=false}}}

 function render(){
 const inviteNav=document.querySelector('[data-jump="players"]');if(inviteNav)inviteNav.textContent='EMAILS & INVITATIONS';$('adminMeta').textContent=pool.name+' · '+pool.code+' · COMMISSIONER';$('backPool').href='./nfl.html?pool='+encodeURIComponent(pool.id);
 manager.innerHTML=card('settings','Pool settings','<label>Commissioner email<input id="commEmail" type="email" autocomplete="email"></label><label>Pool rules<textarea id="rules" maxlength="4000"></textarea></label>'+button('saveSettings','SAVE SETTINGS')+'<p id="settingsMsg" class="proof" role="status"></p>')+
 card('pickLocks','Pick deadlines','<p>Set each week separately. Started games always stay locked.</p><label>Week<select id="lockWeek">'+Array.from({length:22},(_,i)=>'<option value="'+(i+1)+'">Week '+(i+1)+'</option>').join('')+'</select></label><label>Lock picks<select id="lockMode"><option value="kickoff">Each game at kickoff</option><option value="shared">All games at a date and time</option></select></label><label id="lockDateLabel" hidden>Shared deadline<input id="lockDate" type="datetime-local"></label><p id="lockZone"></p>'+button('savePickLocks','SAVE PICK DEADLINE')+'<p id="pickLockMsg" class="proof" role="status"></p><button type="button" class="action" id="retryPickLocks" hidden>RETRY DEADLINE SETTINGS</button>')+
 card('players','Emails & Invitations',button('showInviteQR','TEXT, SHARE & QR INVITE')+'<p id="qrInviteStatus" role="status"></p><label>Email addresses<textarea id="emails" placeholder="player@example.com" aria-describedby="inviteHelp"></textarea></label><p id="inviteHelp">Separate addresses with commas or new lines. Up to 25 per send.</p>'+button('sendInv','SEND INVITATIONS')+'<div id="invMsg" class="proof" role="status"></div><div id="inviteResults"></div><h4>Pending invitations</h4><div id="pendingInvites"></div><h4>Add a player directly</h4><label>Player name<input id="addName" maxlength="80"></label><label>Email (optional)<input id="addEmail" type="email"></label><label>Temporary password<input id="addPass" type="password" autocomplete="new-password" minlength="4"></label>'+button('addPlayer','ADD PLAYER')+'<p id="addMsg" class="proof" role="status"></p>')+
 card('access','Player access','<p>Choose who can play in the selected week. Pending players can sign in, but their picks do not count.</p><label>Access week<select id="accessWeek"><option value="1">Week 1</option><option value="2">Week 2</option><option value="3">Week 3</option><option value="4">Week 4</option><option value="5">Week 5</option><option value="6">Week 6</option><option value="7">Week 7</option><option value="8">Week 8</option><option value="9">Week 9</option><option value="10">Week 10</option><option value="11">Week 11</option><option value="12">Week 12</option><option value="13">Week 13</option><option value="14">Week 14</option><option value="15">Week 15</option><option value="16">Week 16</option><option value="17">Week 17</option><option value="18">Week 18</option><option value="19">Week 19</option><option value="20">Week 20</option><option value="21">Week 21</option><option value="22">Week 22</option></select></label><div id="accessCounts" role="status"></div><label><input type="checkbox" id="selectAllAccess" style="width:auto"> Select all players</label><div class="access-bulk"><button type="button" class="action" id="bulkActive">MARK SELECTED ACTIVE</button> <button type="button" class="action" id="bulkPending">MARK SELECTED PENDING</button></div><div id="members"></div><hr><label>New weeks start<select id="accessDefault"><option value="false">Pending</option><option value="true">Active</option></select></label><button type="button" class="action" id="saveAccessDefault">SAVE NEW-WEEK DEFAULT</button><p id="accessDefaultMsg" role="status">Applies starting next week. Existing weekly decisions stay unchanged.</p><p id="memberMsg" class="proof" role="status"></p>')+
 card('weeklyReview','Weekly results','<label>Week<select id="adminWeek">'+Array.from({length:22},(_,i)=>'<option value="'+(i+1)+'">'+(i<18?'Week '+(i+1):['Wild Card','Divisional','Conference Championships','Super Bowl'][i-18])+'</option>').join('')+'</select></label><p id="weekStatus" class="proof"></p><p>Each NFL pick locks at that game’s kickoff. Players can change only their own picks before the deadline. Locked picks cannot be changed by an admin.</p><h4>Automatic weekly results</h4><p>LINKS determines the winner after all scheduled games have confirmed final results. Postponed or unfinished games keep the week open.</p><p id="finalMsg" class="proof" role="status"></p>');
 $('adminWeek').value=$('accessWeek').value=week;
 $('lockWeek').value=week;
 for(const id of ['lockWeek','accessWeek'])for(const option of $(id).options){const n=Number(option.value);if(n>18)option.textContent=['Wild Card','Divisional','Conference Championships','Super Bowl'][n-19]||option.textContent;}
 const deadlineHelp=document.createElement('p');deadlineHelp.textContent='Keep “Each game at kickoff” for the usual weekly pool. Choose a shared deadline only when you want all remaining games to close together.';$('lockMode').closest('label').after(deadlineHelp);
 $('lockZone').textContent='Timezone: '+Intl.DateTimeFormat().resolvedOptions().timeZone+'. A shared deadline closes all remaining picks and the tiebreaker. Games always lock by kickoff.';
 const lockMode=()=>{$('lockDateLabel').hidden=$('lockMode').value!=='shared'};
 $('lockMode').onchange=lockMode;
 let lockRead=0,lockReady=false,lockSaving=false;
 function lockControls(){
  for(const id of ['lockMode','lockDate','savePickLocks'])$(id).disabled=!lockReady||lockSaving;
 }
 async function readLocks(){
  const revision=++lockRead,requested=$('lockWeek').value;
  lockReady=false;lockControls();$('retryPickLocks').hidden=true;
  $('pickLockMsg').textContent='Loading Week '+requested+' deadline…';
  try{
   const j=await api('./api/game-settings?pool='+encodeURIComponent(pool.id)+'&game='+encodeURIComponent('NFL Pick’em')+'&period='+requested);
   if(revision!==lockRead||requested!==$('lockWeek').value)return;
   const date=j.settings?.lockAt?new Date(j.settings.lockAt):null;
   if(date&&!Number.isFinite(date.getTime()))throw Error('The saved deadline could not be read. Retry before editing.');
   $('lockMode').value=date?'shared':'kickoff';
   $('lockDate').value=date?new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0,16):'';
   lockMode();lockReady=true;
   $('pickLockMsg').textContent=date?'Saved deadline: '+date.toLocaleString():'Each game locks at its kickoff.';
  }catch(e){
   if(revision!==lockRead||requested!==$('lockWeek').value)return;
   $('pickLockMsg').textContent=e.message;
   $('retryPickLocks').hidden=false;
  }finally{
   if(revision===lockRead)lockControls();
  }
 }
 $('lockWeek').onchange=readLocks;
 $('retryPickLocks').onclick=readLocks;
 $('savePickLocks').onclick=async()=>{
  if(!lockReady||lockSaving)return;
  const requested=$('lockWeek').value,shared=$('lockMode').value==='shared',date=new Date($('lockDate').value);
  if(shared&&!Number.isFinite(date.getTime())){$('pickLockMsg').textContent='Choose a date and time.';return;}
  lockSaving=true;lockControls();$('pickLockMsg').textContent='Saving Week '+requested+' deadline…';
  try{
   await api('./api/game-settings',{pool:pool.id,game:'NFL Pick’em',period:requested,lockAt:shared?date.toISOString():''});
   if(requested===$('lockWeek').value)await readLocks();
  }catch(e){
   if(requested===$('lockWeek').value)$('pickLockMsg').textContent=e.message;
  }finally{
   lockSaving=false;lockControls();
  }
 };
 void readLocks();

 $('selectAllAccess').onchange=e=>{$('members').querySelectorAll('[data-access-select]').forEach(c=>c.checked=e.target.checked)};
 for(const [id,active]of [['bulkActive',true],['bulkPending',false]])action(id,'memberMsg',async()=>{const selected=[...$('members').querySelectorAll('[data-access-select]:checked')].map(c=>members[Number(c.dataset.accessSelect)].playerId);if(!selected.length)throw Error('Select at least one player.');const targetWeek=week;const updates=selected.map(player=>({player,paid:active}));await legacy('admin/payment-batch',{updates});await loadMembers();$('memberMsg').textContent=selected.length+' players marked '+(active?'Active':'Pending')+' for Week '+targetWeek+'.'});
 action('saveAccessDefault','accessDefaultMsg',async()=>{const j=await api('./api/access-default',{active:$('accessDefault').value==='true'});$('accessDefaultMsg').textContent='New weeks start '+(j.policy.active?'Active':'Pending')+' beginning Week '+j.policy.startWeek+' ('+j.policy.season+'). Existing decisions stay unchanged.'});
 api('./api/access-default').then(j=>{if(j.policy){$('accessDefault').value=String(j.policy.active);$('accessDefaultMsg').textContent='New-week default: '+(j.policy.active?'Active':'Pending')+' from Week '+j.policy.startWeek+' ('+j.policy.season+').'}}).catch(e=>$('accessDefaultMsg').textContent=e.message);

 action('saveSettings','settingsMsg',async()=>{const email=$('commEmail').value.trim();if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))throw Error('Enter a valid commissioner email.');await legacy('admin/settings',{commissionerEmail:email,rules:$('rules').value});$('settingsMsg').textContent='Settings saved.';});
 $('showInviteQR').onclick=()=>import('./invite-qr.mjs').then(m=>m.openInviteQR(pool.id)).catch(()=>{$('qrInviteStatus').textContent='Could not open the QR code. Please retry.'});
 action('sendInv','invMsg',async()=>{const emails=[...new Set($('emails').value.split(/[\s,;]+/).filter(Boolean))];if(!emails.length||emails.length>25||emails.some(e=>!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)))throw Error('Enter 1–25 valid email addresses.');const j=await legacy('admin/invite',{emails});$('invMsg').textContent=j.sent+' of '+emails.length+' emails accepted by the provider.';$('inviteResults').innerHTML=(j.invites||[]).map(x=>'<div class="proof"><b>'+esc(x.email)+'</b> · '+(x.sent?'Accepted for sending':'NOT SENT: '+esc(x.error))+'<br><a style="color:#edc466;word-break:break-all" href="'+esc(x.url)+'">Pool invitation link</a></div>').join('');await loadMembers()});
 action('addPlayer','addMsg',async()=>{const added=await api('./api/members',{action:'addPlayer',pool:pool.id,name:$('addName').value,email:$('addEmail').value,password:$('addPass').value});$('addMsg').textContent='Player added. Share the temporary password privately. '+(added.emailDelivery?(added.emailDelivery.sent?'Welcome email accepted by the provider.':'Welcome email not sent: '+added.emailDelivery.error):'');$('addPass').value='';await loadMembers()});
 $('accessWeek').onchange=$('adminWeek').onchange=async e=>{week=Number(e.target.value);$('adminWeek').value=$('accessWeek').value=week;$('memberMsg').textContent='';const u=new URL(location.href);u.searchParams.set('week',week);history.replaceState(null,'',u);try{await Promise.all([loadWeek(),loadMembers()])}catch(e){$('weekStatus').textContent=e.message}};
 }
 async function loadMembers(){const requested=week,[j,a]=await Promise.all([api('./api/members?pool='+encodeURIComponent(pool.id)),api('./api/nfl-player-access?week='+week)]);if(requested!==week)return;members=j.members||[];const activeCount=members.filter(m=>a.access.some(x=>x.player_name===m.playerId&&Number(x.paid)===1)).length;$('accessCounts').textContent=activeCount+' Active · '+(members.length-activeCount)+' Pending';$('selectAllAccess').checked=false;
 $('members').innerHTML=members.map((m,i)=>{const active=a.access.some(x=>x.player_name===m.playerId&&Number(x.paid)===1);return '<div class="member-row"><div><label><input type="checkbox" style="width:auto" data-access-select="'+i+'" aria-label="Select '+esc(m.displayName)+'"> <b>'+esc(m.displayName)+'</b> · Week '+week+'</label></div><div><button class="action" aria-pressed="'+active+'" style="background:'+(active?'#166534':'#991b1b')+';color:#ffffff" data-status="'+i+'" data-active="'+active+'">'+(active?'ACTIVE — SET PENDING':'PENDING — SET ACTIVE')+'</button><button class="action" data-reset="'+i+'">RESET PASSWORD</button>'+ (m.role==='commissioner'?'':'<button class="action" style="color:#ffaaaa" data-delete-player="'+i+'">DELETE PLAYER</button>')+'</div></div>'}).join('');
 $('pendingInvites').innerHTML=a.invites.map((v,i)=>'<div class="member-row"><span>'+esc(v.email)+'</span><button class="action" data-resend="'+i+'">RESEND INVITATION</button></div>').join('')||'<p>No pending invitations.</p>';
 $('pendingInvites').onclick=async e=>{const b=e.target.closest('[data-resend]');if(!b)return;b.disabled=true;try{const j=await legacy('admin/invite',{emails:[a.invites[Number(b.dataset.resend)].email],resend:true});$('invMsg').textContent=j.sent?'Invitation sent.':'Invitation not sent: '+(j.invites?.[0]?.error||'Try again.')}catch(e){$('invMsg').textContent=e.message}finally{b.disabled=false}};
 $('members').onclick=async e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.deletePlayer!==undefined){const m=members[Number(b.dataset.deletePlayer)];await import('./delete-player.mjs').then(x=>x.openDeletePlayer(pool.id,m.playerId,async()=>{$('memberMsg').textContent='Player deleted.';await loadMembers()})).catch(e=>{$('memberMsg').textContent=e.message});return}const reset=b.dataset.reset!==undefined,m=members[Number(reset?b.dataset.reset:b.dataset.status)];let password;if(reset){password=prompt('New temporary password for '+m.displayName);if(!password)return}b.disabled=true;try{if(reset)await api('./api/members',{pool:pool.id,player:m.playerId,action:'resetPassword',password});else await legacy('admin/payment',{player:m.playerId,paid:b.dataset.active!=='true'});$('memberMsg').textContent=reset?'Password updated.':'Week '+week+' access updated.';await loadMembers()}catch(e){$('memberMsg').textContent=e.message;b.disabled=false}};
 }
 async function loadWeek(){const requested=week;$('weekStatus').textContent='Loading week '+week+'…';const j=await api('./api/nfl-admin-week?week='+requested);if(week!==requested)return;if(!settingsLoaded){$('commEmail').value=j.commissionerEmail||'';$('rules').value=j.rules||'';settingsLoaded=true}$('weekStatus').textContent='Week '+week+' · '+(j.games||[]).length+' games';const d=await api('./api/standings-v649?pool='+encodeURIComponent(pool.id)+'&week='+requested);if(week!==requested)return;$('finalMsg').textContent=d.allFinal?'Final · Winner: '+(d.finalizedWinners||[]).join(', '):'Waiting for all games to finish. LINKS will finalize automatically.';}
 try{const session=await api('/api/session');if(session.role!=='admin')throw Error('Commissioner access is required.');const j=await api('./api/pools?id='+encodeURIComponent(q.get('pool')||session.poolCode)+'&code='+encodeURIComponent(q.get('pool')||session.poolCode));pool=j.pool;if(!pool||String(pool.code).toUpperCase()!==String(session.poolCode).toUpperCase())throw Error('Sign in to the commissioner account for this pool.');if(!q.get('week')){await window.LINKS_NFL_WEEK_READY;week=window.LINKS_NFL_CURRENT_WEEK||1}render();await Promise.all([loadMembers().catch(e=>$('memberMsg').textContent=e.message),loadWeek().catch(e=>$('weekStatus').textContent=e.message)]);document.querySelectorAll('[data-jump]').forEach(b=>b.onclick=()=>$(b.dataset.jump)?.scrollIntoView({behavior:'smooth'}))}catch(e){manager.innerHTML='<section class="admin-card"><h3>Admin unavailable</h3><p>'+esc(e.message)+'</p><a class="action" href="./pool-login.html?code='+encodeURIComponent(q.get('pool')||'')+'">SIGN IN TO YOUR POOL</a></section>'}
})();
