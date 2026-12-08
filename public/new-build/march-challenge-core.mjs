export const CHALLENGE_NAME='LINKS March Madness Challenge';
export const TO_BE_ANNOUNCED='To be announced';
export function challengeSeason(now=new Date()){return now.getFullYear()+(now.getMonth()>=6?1:0)}
export function validChallengeSeason(value,now=new Date()){return Number.isInteger(value)&&value>=2025&&value<=now.getFullYear()+1}
export function defaultChallengeConfig(){return {hostedBy:{name:TO_BE_ANNOUNCED,logo:'',website:''},presenting:{name:TO_BE_ANNOUNCED,logo:'',website:''},supporting:[],prizes:[1,2,3].map(place=>({place,title:TO_BE_ANNOUNCED,description:''}))}}
const invalid=message=>{throw Object.assign(new Error(message),{status:400})};
function text(value,label,max,fallback='',multiline=false){if(value===undefined||value===null||value==='')return fallback;if(typeof value!=='string'||value.length>max||(multiline?/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/:/[\x00-\x1f\x7f]/).test(value))invalid('Enter valid '+label+'.');return value.trim()||fallback}
export function challengeURL(value,label='website URL'){const raw=text(value,label,2048);if(!raw)return '';try{const u=new URL(raw);if(u.protocol!=='https:'||u.username||u.password)invalid('Use an HTTPS '+label+'.');return u.href}catch{invalid('Use an HTTPS '+label+'.')}}
function sponsor(value,label){if(!value||typeof value!=='object'||Array.isArray(value))invalid('Enter a valid '+label+'.');return {name:text(value.name,label+' name',100,TO_BE_ANNOUNCED),logo:challengeURL(value.logo,'logo URL'),website:challengeURL(value.website)}}
export function validateChallengeConfig(value){
 if(!value||typeof value!=='object'||Array.isArray(value))invalid('Enter valid challenge settings.');
 const base=defaultChallengeConfig(),hostedBy=sponsor(value.hostedBy??base.hostedBy,'challenge host'),presenting=sponsor(value.presenting??base.presenting,'presenting sponsor');
 const supporting=value.supporting??[];if(!Array.isArray(supporting)||supporting.length>12)invalid('Use no more than 12 supporting sponsors.');
 const prizes=value.prizes??base.prizes;if(!Array.isArray(prizes)||prizes.length!==3)invalid('Enter exactly three prize slots.');
 const slots=prizes.map(p=>{if(!p||typeof p!=='object'||![1,2,3].includes(p.place))invalid('Use prize places 1, 2 and 3.');return {place:p.place,title:text(p.title,'prize title',160,TO_BE_ANNOUNCED),description:text(p.description,'prize description',1000,'',true)}});
 if(new Set(slots.map(p=>p.place)).size!==3)invalid('Use prize places 1, 2 and 3.');
 return {hostedBy,presenting,supporting:supporting.map(p=>sponsor(p,'supporting sponsor')),prizes:slots.sort((a,b)=>a.place-b.place)};
}
