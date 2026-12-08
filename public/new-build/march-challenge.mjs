import {challengeSeason} from './march-challenge-core.mjs';
const q=new URLSearchParams(location.search),next=new URL('./march-madness.html',location.href);next.searchParams.set('event','links');next.searchParams.set('season',q.get('season')||challengeSeason());if(q.get('admin')==='1')next.searchParams.set('admin','1');location.replace(next.href);
