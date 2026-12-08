/* DOM Concierge v1 — dependency-free, same-document engine. */
(function(global){
'use strict';
const maxGifBytes=2_000_000;
const gifDataPrefix='data:image/gif;base64,';
const avatarDataRe=/^data:image\/(?:png|jpeg|webp|gif);base64,([A-Za-z0-9+/]*={0,2})$/;
function isGifSource(value){
 if(typeof value!=='string'||!value.trim())return false;
 if(value.startsWith(gifDataPrefix)){
  const data=value.slice(gifDataPrefix.length);
  return data.length<=4*Math.ceil(maxGifBytes/3)&&/^(?:R0lGODdh|R0lGODlh)[A-Za-z0-9+/]*={0,2}$/.test(data)&&data.length%4===0;
 }
 try{
  const url=new URL(value,'https://concierge.invalid/');
  return /^https?:$/.test(url.protocol)&&!url.username&&!url.password;
 }catch{return false;}
}
function isAvatarSource(value){
 if(typeof value!=='string'||!value.trim())return false;
 if(value.startsWith('data:')){
  if(value.startsWith(gifDataPrefix))return isGifSource(value);
  const m=value.match(avatarDataRe);
  return Boolean(m&&m[1].length>0&&m[1].length%4===0&&m[1].length<=4*Math.ceil(maxGifBytes/3));
 }
 try{
  const url=new URL(value,'https://concierge.invalid/');
  return /^https?:$/.test(url.protocol)&&!url.username&&!url.password;
 }catch{return false;}
}
function resolveTarget(step){
 if(!step)return null;
 if(typeof step.elementId==='string'&&step.elementId.trim()){
  const byId=document.getElementById(step.elementId);
  if(byId)return byId;
 }
 if(typeof step.selector==='string'&&step.selector.trim()){
  try{return document.querySelector(step.selector);}catch(_){return null;}
 }
 return null;
}
function validate(config){
 if(!config || config.version!==1 || !Array.isArray(config.trails)) throw Error('Expected version 1 and a trails array.');
 const trailIds=new Set();
 for(const t of config.trails){
  if(!t.id || typeof t.id!=='string' || trailIds.has(t.id)) throw Error('Trail IDs must be unique, nonempty strings.');
  trailIds.add(t.id);
  if(typeof t.name!=='string'||!t.name.trim()||!Array.isArray(t.steps)) throw Error('Each trail needs a name and steps.');
  if(t.gif!==undefined&&!isGifSource(t.gif))throw Error('Trail GIF must be an HTTP(S) URL, a relative path, or an embedded GIF up to 2 MB.');
  if(t.avatar!==undefined&&!isAvatarSource(t.avatar))throw Error('Trail avatar must be an HTTP(S) URL, a relative path, or an embedded image up to 2 MB.');
  const ids=new Set();
  for(const s of t.steps){
   if(!s.id || typeof s.id!=='string' || ids.has(s.id)) throw Error('Step IDs must be unique within a trail.');
   ids.add(s.id);
   const hasEl=typeof s.elementId==='string'&&s.elementId.trim().length>0;
   const hasSel=typeof s.selector==='string'&&s.selector.trim().length>0;
   if((!hasEl&&!hasSel)||(s.elementId!==undefined&&!hasEl)||(s.selector!==undefined&&!hasSel)||typeof s.speech!=='string'||!s.speech.trim()) throw Error('Each step needs an element ID or selector and one sentence.');
   if(!Array.isArray(s.next)||s.next.some(id=>typeof id!=='string')||new Set(s.next).size!==s.next.length) throw Error('Next must be an array of distinct step IDs.');
  }
  if(t.steps.length && !ids.has(t.entry)) throw Error('Trail entry must refer to an existing step.');
  if(!t.steps.length && t.entry!==null) throw Error('An empty trail must have a null entry.');
  for(const s of t.steps)for(const id of s.next)if(!ids.has(id))throw Error('A next edge refers to a missing step: '+id);
 }
 return config;
}
class Concierge extends EventTarget{
 constructor({avatarUrl='butler.jpg',dim=true}={}){
  super();this.config={version:1,trails:[]};this.state='stopped';this.dim=dim;this.avatarUrl=avatarUrl;this.avatarTrail=null;this.history=[];this.destroyed=false;
  this.host=document.createElement('div');this.host.setAttribute('data-concierge-overlay','');this.host.style.cssText='position:fixed;inset:0;z-index:2147483647;pointer-events:none;';
  this.root=this.host.attachShadow({mode:'open'});
  this.root.innerHTML=`<style>:host{font:16px/1.5 system-ui,sans-serif;color:#172e36}*{box-sizing:border-box}.ring{display:none;position:fixed;border:3px solid #f9cb65;border-radius:10px;pointer-events:none;outline:2px solid #162f38;outline-offset:2px}.hud{display:none;position:fixed;max-width:calc(100vw - 24px);width:350px;border:1px solid #b8c8c5;background:#fffef8;border-radius:18px;box-shadow:0 12px 50px #102a3b40;pointer-events:auto;padding:18px}.intro{display:flex;align-items:center;gap:12px;margin-bottom:12px}.avatar{width:58px;height:66px;object-fit:cover;border-radius:12px;background:#e8eee9}.avatar[data-custom="true"]{width:112px;height:72px;object-fit:contain}.label{font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:#52696a}.name{font-weight:700;font-size:16px;margin-top:3px}.speech{font-size:19px;margin:0 0 14px;overflow-wrap:anywhere}.foot{font-size:12px;color:#576c6e;margin:10px 0 0}button{font:inherit;font-size:14px;padding:8px 12px;min-height:38px;background:#193e3e;color:white;border:0;border-radius:8px;cursor:pointer;margin:4px 6px 0 0}button:focus-visible{outline:3px solid #c28b28;outline-offset:3px}.secondary{background:#e8eeeb;color:#243b3d}.actions{display:flex;flex-wrap:wrap}.hud:focus{outline:2px solid #e0ad48;outline-offset:3px}@media(prefers-reduced-motion:no-preference){.hud{animation:arrive .16s ease-out}@keyframes arrive{from{opacity:0;transform:translateY(5px)}to{opacity:1;transform:translateY(0)}}}</style><div class="ring"></div><section class="hud" role="region" aria-label="Concierge hint" tabindex="-1"><div class="intro"><img class="avatar" alt="Your butler"><div><div class="label">Your concierge</div><div class="name"></div></div></div><p class="speech" aria-live="polite"></p><div class="actions"></div><p class="foot">Click anywhere to dismiss · Escape to dismiss</p></section>`;
  this.ring=this.root.querySelector('.ring');this.hud=this.root.querySelector('.hud');this.avatar=this.root.querySelector('.avatar');this.setAvatar(avatarUrl);
  document.body.append(this.host);
  this.onClick=e=>{if(this.state!=='showing')return;if(e.composedPath().some(n=>n?.hasAttribute?.('data-concierge-control')))return;this.dismiss();};
  this.onKey=e=>{if(e.key==='Escape'&&this.state==='showing')this.dismiss();};
  this.onLayout=()=>{if(this.state==='showing')this.position();};
  document.addEventListener('click',this.onClick,true);document.addEventListener('keydown',this.onKey);window.addEventListener('resize',this.onLayout);document.addEventListener('scroll',this.onLayout,true);
 }
 emit(type,detail={}){this.dispatchEvent(new CustomEvent(type,{detail:{state:this.state,trailId:this.trail?.id,stepId:this.step?.id,...detail}}));}
 load(config){const copy=JSON.parse(JSON.stringify(config));validate(copy);this.stop();this.config=copy;return this;}
 start(trailId){this.assertAlive();const t=this.config.trails.find(t=>t.id===trailId);if(!t||!t.steps.length){this.emit('error',{message:'This trail has no starting step.'});return false;}this.stop();this.trail=t;this.step=t.steps.find(s=>s.id===t.entry);this.history=[];this.syncAvatar();return this.show();}
 setAvatar(source,fallback=this.avatarUrl){
  if(this.avatarSource===source)return;
  this.avatarSource=source;
  this.avatar.style.display='';
  this.avatar.setAttribute('data-custom',String(source!==this.avatarUrl));
  this.avatar.onerror=()=>{
   if(source!==fallback)this.setAvatar(fallback,this.avatarUrl);
   else if(source!==this.avatarUrl)this.setAvatar(this.avatarUrl,this.avatarUrl);
   else this.avatar.style.display='none';
  };
  this.avatar.src=source;
 }
 syncAvatar(){
  if(this.avatarTrail===this.trail)return;
  this.avatarTrail=this.trail;
  const reduced=global.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const fallback=this.trail?.avatar??this.avatarUrl;
  const source=reduced?fallback:(this.trail?.gif??fallback);
  this.setAvatar(source,fallback);
 }
 show(){this.assertAlive();if(!this.step)return false;
  this.syncAvatar();
  const target=resolveTarget(this.step);
  if(!target||!target.getClientRects().length||getComputedStyle(target).visibility==='hidden'){
   const ref=this.step.elementId?'#'+this.step.elementId:(this.step.selector||'target');
   this.hide();this.state='blocked';this.emit('error',{message:'Element '+ref+' is missing or hidden. Make it visible, then press Show hint.'});this.emit('change');return false;
  }
  this.target=target;this.hide();this.previousFocus=document.activeElement;target.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
  this.root.querySelector('.name').textContent=this.trail.name;this.root.querySelector('.speech').textContent=this.step.speech;
  const actions=this.root.querySelector('.actions');actions.replaceChildren();
  const button=(text,fn,secondary=false)=>{const b=document.createElement('button');b.textContent=text;b.setAttribute('data-concierge-control','');if(secondary)b.className='secondary';b.onclick=fn;actions.append(b);};
  if(this.history.length)button('Back',()=>this.back(),true);
  if(!this.step.next.length)button('Finish',()=>{this.hide();this.state='complete';this.emit('change');});
  else for(const id of this.step.next){const n=this.trail.steps.find(s=>s.id===id);const nextRef=n.label||(n.elementId?'#'+n.elementId:n.selector);button(this.step.next.length===1?'Next →':'Go to '+nextRef,()=>this.next(id));}
  button('Stop',()=>this.stop(),true);
  this.state='showing';this.ring.style.display='block';this.hud.style.display='block';this.position();this.hud.focus({preventScroll:true});this.emit('change');return true;
 }
 position(){
  if(!this.target?.isConnected||!this.target.getClientRects().length){this.dismiss();return;}
  const r=this.target.getBoundingClientRect(),pad=7;
  Object.assign(this.ring.style,{left:(r.left-pad)+'px',top:(r.top-pad)+'px',width:(r.width+pad*2)+'px',height:(r.height+pad*2)+'px',boxShadow:this.dim?'0 0 0 100vmax rgba(12,29,35,.64)':'0 0 0 5px rgba(249,203,101,.25)'});
  const w=this.hud.offsetWidth,h=this.hud.offsetHeight,gap=18,margin=12;
  let x=r.right+gap,y=r.top;
  if(x+w>innerWidth-margin)x=r.left-w-gap;
  if(x<margin){x=r.left;y=r.bottom+gap;if(y+h>innerHeight-margin)y=r.top-h-gap;}
  this.hud.style.maxHeight=(innerHeight-24)+'px';this.hud.style.overflowY='auto';
  this.hud.style.left=Math.max(margin,Math.min(x,innerWidth-w-margin))+'px';this.hud.style.top=Math.max(margin,Math.min(y,innerHeight-h-margin))+'px';
 }
 hide(){this.ring.style.display='none';this.hud.style.display='none';if(this.root.activeElement&&this.previousFocus?.isConnected)this.previousFocus.focus({preventScroll:true});}
 dismiss(){if(this.state!=='showing')return;this.hide();this.state='dismissed';this.emit('change');}
 next(id){if(!this.step||['stopped','complete'].includes(this.state))return false;if(!this.step.next.length){this.hide();this.state='complete';this.emit('change');return true;}if(!id&&this.step.next.length!==1){this.emit('error',{message:'Choose a branch in the speech bubble.'});return false;}id=id||this.step.next[0];if(!this.step.next.includes(id))throw Error('That edge does not leave the current step.');this.history.push(this.step.id);this.step=this.trail.steps.find(s=>s.id===id);return this.show();}
 back(){if(!this.history.length)return false;const previous=this.history.pop();this.step=this.trail.steps.find(s=>s.id===previous);return this.show();}
 stop(){this.hide();this.state='stopped';this.step=null;this.avatarTrail=null;this.history=[];this.emit('change');}
 setDim(value){this.dim=!!value;if(this.state==='showing')this.position();}
 assertAlive(){if(this.destroyed)throw Error('This concierge has been destroyed.');}
 destroy(){this.stop();document.removeEventListener('click',this.onClick,true);document.removeEventListener('keydown',this.onKey);window.removeEventListener('resize',this.onLayout);document.removeEventListener('scroll',this.onLayout,true);this.host.remove();this.destroyed=true;}
}
Concierge.validate=validate;Concierge.resolveTarget=resolveTarget;Concierge.isGifSource=isGifSource;Concierge.isAvatarSource=isAvatarSource;Concierge.maxGifBytes=maxGifBytes;global.Concierge=Concierge;
})(window);
