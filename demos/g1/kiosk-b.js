/* Layout B A/B. Reuse the real controls and their registered handlers. */
(function(){
 'use strict';
 const $=id=>document.getElementById(id),body=document.body,viewer=$('viewer');body.classList.add('kb','kb-model');
 const viewport=window.visualViewport;
 function fitToViewport(){
  // Older Android browsers can keep 100vh taller than the visible page.
  if(viewport&&Math.abs(viewport.scale-1)>.01)return;
  const height=Math.floor(viewport?.height||window.innerHeight);
  if(height>0)body.style.setProperty('--g1-visible-height',height+'px');
 }
 viewport?.addEventListener('resize',fitToViewport);
 window.addEventListener('resize',fitToViewport);
 window.addEventListener('pageshow',fitToViewport);
 document.addEventListener('fullscreenchange',fitToViewport);
 fitToViewport();
 const make=(tag,cls,html)=>{const n=document.createElement(tag);n.className=cls;if(html)n.innerHTML=html;return n;};
 const bar=document.querySelector('.topbar');bar.className='topbar kb-bar';
 const brand=bar.querySelector('.brand');brand.className='kb-back';brand.href='../../index.html#robot/143';brand.innerHTML='<span aria-hidden="true">‹</span>档案';
 const title=make('div','kb-title','<b>G1 · 三维观察</b><small>UNITREE G1 / 3D</small>');bar.insertBefore(title,brand.nextSibling);bar.append(make('span','kb-space'));
 const framesEntry=$('student-frames-entry');framesEntry.classList.add('kb-pill','kb-lime');bar.append(framesEntry);
 const info=make('button','kb-icon kb-info','ⓘ');info.type='button';info.setAttribute('aria-label','关节探究说明');bar.append(info);
 const sheet=make('div','kb-sheet');sheet.hidden=true;sheet.setAttribute('role','dialog');sheet.setAttribute('aria-modal','true');sheet.setAttribute('aria-labelledby','kb-model-sheet-title');
 sheet.innerHTML='<section class="kb-sheet-card"><div class="kb-sheet-head"><h2 id="kb-model-sheet-title">选择关节</h2><button type="button" class="kb-sheet-close">完成 ✕</button></div><p class="kb-sheet-copy">选择左右侧和具体自由度，每个关节都可以独立观察。</p><div class="kb-joint-list"></div></section>';document.querySelector('.observation-panel').append(sheet);
 let returnFocus=null;const close=()=>{sheet.hidden=true;returnFocus?.focus({preventScroll:true});};
 const open=()=>{returnFocus=document.activeElement;sheet.hidden=false;sheet.querySelector('.kb-sheet-close').focus({preventScroll:true});};
 sheet.querySelector('.kb-sheet-close').onclick=close;sheet.addEventListener('click',e=>{if(e.target===sheet)close();});
 document.addEventListener('keydown',e=>{if(sheet.hidden)return;if(e.key==='Escape'){e.preventDefault();close();}if(e.key==='Tab'){const a=[...sheet.querySelectorAll('button:not(:disabled),select')].filter(n=>n.getClientRects().length);const first=a[0],last=a[a.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}});
 info.onclick=()=>{sheet.dataset.content='info';$('kb-model-sheet-title').textContent='关节探究';sheet.querySelector('.kb-sheet-copy').textContent='在三维模型上点选髋、膝、踝，比较独立动作与运动链配合。可以随时演示运动链。在摆姿工坊练习工程挑战，或打开原有动作练习库。模型限位不等于实物安全运动范围。';open();};
 const overlay=make('div','kb-overlay'),top=make('div','kb-overlay-top');
 const notes=document.querySelector('.model-notes');top.append(notes.querySelector('.model-readouts'),document.querySelector('.view-presets'));overlay.append(top,notes);viewer.append(overlay);
 viewer.querySelector('.viewer-toolbar').append($('replay-joint'));
 const heading=document.querySelector('.joint-panel-heading'),controls=$('joint-controls');
 const head=make('div','kb-joint-head','<div class="kb-joint-copy"><small>正在控制 · 拖模型或拖滑块</small></div>');
 head.firstChild.append($('active-part-label'));head.append(document.querySelector('.angle-value'));heading.before(head);heading.hidden=true;
 const picker=make('div','kb-joint-picker');
 const chips=make('div','kb-joints');
 const settings=make('div','kb-joint-settings');
 const sides=make('div','kb-joint-sides');
 const axes=make('div','kb-joint-axes');
 for(const [group,label] of [[chips,'身体部位'],[sides,'左右侧'],[axes,'动作方向']]){
  group.setAttribute('role','group');
  group.setAttribute('aria-label',label);
 }
 settings.append(sides,axes);
 picker.append(chips,settings);
 head.before(picker);
 const families={
  hip:['髋',{pitch:'前后摆',roll:'侧摆',yaw:'转动'}],
  knee:['膝',{flex:'屈伸'}],
  ankle:['踝',{pitch:'俯仰',roll:'侧倾'}],
  waist:['腰',{yaw:'左右转动',roll:'左右侧倾',pitch:'前后俯仰'}],
  shoulder:['肩',{pitch:'前后摆',roll:'侧摆',yaw:'转动'}],
  elbow:['肘',{flex:'屈伸'}],
  wrist:['腕',{roll:'滚转',pitch:'俯仰',yaw:'左右转动'}],
 };
 const select=$('joint-select');
 function availableJoints(){
  return Array.from(select.options).flatMap(option=>{
   const match=/^(?:(left|right)_)?(hip|knee|ankle|waist|shoulder|elbow|wrist)(?:_(pitch|roll|yaw))?_joint$/.exec(option.value);
   if(!match)return [];
   const [,side,family,axis='flex']=match;
   return [{value:option.value,side,family,axis}];
  });
 }
 let preferredSide='left';
 const preferredAxes=new Map();
 let partsKey='';
 function chooseJoint(family,side,axis){
  if(select.disabled)return;
  const options=availableJoints().filter(joint=>joint.family===family);
  const matchingSide=options.filter(joint=>joint.side===side);
  const candidates=matchingSide.length?matchingSide:options;
  const joint=candidates.find(joint=>joint.axis===axis)||candidates[0];
  if(!joint)return;
  select.value=joint.value;
  select.dispatchEvent(new Event('change',{bubbles:true}));
  syncJointPicker();
 }
 function makeChoice(label,handler){
  const button=make('button','');
  button.type='button';
  button.textContent=label;
  button.disabled=true;
  button.setAttribute('aria-pressed','false');
  button.onclick=handler;
  return button;
 }
 const familyButtons=Object.entries(families).map(([family,[name]])=>{
  const button=makeChoice(name,()=>chooseJoint(family,preferredSide,preferredAxes.get(family)));
  button.dataset.family=name;
  chips.append(button);
  return [family,button];
 });
 const sideButtons=[['left','左侧'],['right','右侧']].map(([side,name])=>{
  const button=makeChoice(name,()=>{
   const current=availableJoints().find(joint=>joint.value===select.value);
   if(current)chooseJoint(current.family,side,current.axis);
  });
  button.dataset.jointSide=side;
  sides.append(button);
  return [side,button];
 });
 let axisKey='';
 function syncJointPicker(){
  const key=[select.value,select.disabled,select.options.length].join('|');
  if(key===partsKey)return;
  partsKey=key;
  const options=availableJoints();
  const current=options.find(joint=>joint.value===select.value);
  for(const [family,button] of familyButtons){
   button.disabled=select.disabled||!options.some(joint=>joint.family===family);
   button.setAttribute('aria-pressed',String(family===current?.family));
  }
  if(current?.side)preferredSide=current.side;
  if(current)preferredAxes.set(current.family,current.axis);
  const siblings=options.filter(joint=>joint.family===current?.family);
  sides.hidden=!current?.side;
  for(const [side,button] of sideButtons){
   button.disabled=select.disabled||!siblings.some(joint=>joint.side===side);
   button.setAttribute('aria-pressed',String(side===current?.side));
  }
  const directions=siblings.filter(joint=>joint.side===current?.side).map(joint=>joint.axis);
  axes.hidden=directions.length<2;
  const nextAxisKey=[current?.family,...directions].join('|');
  if(nextAxisKey!==axisKey){
   axisKey=nextAxisKey;
   axes.replaceChildren();
   if(!axes.hidden)for(const axis of directions){
    const {family}=current;
    const button=makeChoice(families[family][1][axis],()=>{
     const selected=availableJoints().find(joint=>joint.value===select.value);
     if(selected?.family===family)chooseJoint(family,selected.side,axis);
    });
    button.dataset.jointAxis=axis;
    axes.append(button);
   }
  }
  for(const button of axes.children){
   button.disabled=select.disabled;
   button.setAttribute('aria-pressed',String(button.dataset.jointAxis===current?.axis));
  }
  settings.hidden=sides.hidden&&axes.hidden;
 }
 const more=make('button','kb-more-joints','正在控制');
 more.type='button';
 more.setAttribute('aria-label','全部关节与姿态分析');
 more.onclick=()=>{sheet.dataset.content='joints';$('kb-model-sheet-title').textContent='选择关节';sheet.querySelector('.kb-sheet-copy').textContent='选择左右侧和具体自由度，每个关节都可以独立观察。';open();};
 head.firstChild.querySelector('small').replaceWith(more);
 const list=sheet.querySelector('.kb-joint-list');list.append(select);
 const extra=make('details','kb-observe-extra','<summary>运动链与姿态分析</summary>');
 const extraActions=make('div','kb-extra-actions');extraActions.append($('chain-preset'),$('play-knee'),$('select-knee'));extra.append(extraActions,$('safety-panel'));list.append(extra);
 const originalActionRow=document.querySelector('.joint-actions');originalActionRow.hidden=true;
 const footer=viewer.querySelector('.kb-stage-footer');
 const status=$('joint-status');status.classList.add('kb-status');footer.insertBefore(status,footer.querySelector('.viewer-toolbar'));
 const credit=make('a','kb-credit','模型来源 · Unitree 官方开源 · 模型限位 ≠ 实物安全运动范围');credit.href=document.querySelector('footer a').href;credit.target='_blank';credit.rel='noopener noreferrer';footer.append(credit);
 const dock=make('nav','kb-dock');dock.setAttribute('aria-label','体验步骤');
 dock.innerHTML='<a href="../../index.html#robot/143"><span class="n">01</span>档案<small>了解背景</small></a><button type="button" data-kb-mode="observe"><span class="n">02</span>模型<small>观察结构</small></button><button type="button" data-kb-mode="challenge"><span class="n">03</span>摆姿<small>关节原理</small></button><a href="drive/"><span class="n">04</span>驾驶<small>操控实践</small></a>';body.append(dock);
 dock.addEventListener('click',e=>{const b=e.target.closest('[data-kb-mode]');if(b)$('mode-'+b.dataset.kbMode).click();});
 const query=new URLSearchParams(location.search);
 const initialMode=query.get('mode')==='challenge'&&query.get('gamepad')!=='1'?'challenge':'observe';
 let lastMode='';
 function sync(){
  const active=body.dataset.training==='true'?'training':body.dataset.experience||initialMode;
  if(active!==lastMode){lastMode=active;body.dataset.kbPanel=active;title.querySelector('b').textContent=active==='observe'?'G1 · 三维观察':active==='challenge'?'G1 · 摆姿工坊':'G1 · 动作练习库';title.querySelector('small').textContent=active==='observe'?'UNITREE G1 / 3D':'OBSERVE · TEST · RECORD';requestAnimationFrame(()=>window.dispatchEvent(new Event('resize')));}
  dock.querySelectorAll('button').forEach(b=>{const on=b.dataset.kbMode===(active==='observe'?'observe':'challenge');if(on)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current');b.disabled=$('mode-'+b.dataset.kbMode).disabled;});
  syncJointPicker();
  const value=(Number($('knee-angle').value)-Number($('knee-angle').min))/(Number($('knee-angle').max)-Number($('knee-angle').min))*100;$('knee-angle').style.setProperty('--fill',value+'%');
 }
 let timer=null;const resume=()=>{if(timer===null)timer=setInterval(sync,150);sync();};window.addEventListener('pagehide',()=>{clearInterval(timer);timer=null;});window.addEventListener('pageshow',resume);resume();
 body.dataset.g1Layout='ready';
})();
