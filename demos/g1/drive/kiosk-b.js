/* Layout B C–H: DOM presentation only; commands use the existing controls. */
(function(){
 'use strict';
 const $=id=>document.getElementById(id),body=document.body;body.classList.add('kb','kb-drive');
 const make=(tag,cls,html)=>{const n=document.createElement(tag);n.className=cls;if(html)n.innerHTML=html;return n;};
 const main=document.querySelector('main'),header=document.querySelector('.site-header');header.className='site-header kb-bar';
 header.innerHTML='<a class="kb-back" href="../"><span aria-hidden="true">‹</span>模型</a><button type="button" class="kb-pill kb-dark" id="kb-courses">课程 · 自由练习 <small>▾</small></button><span class="kb-space"></span>';
 const pause=$('drive-pause'),reset=$('drive-reset');pause.classList.add('kb-icon');reset.classList.add('kb-icon');pause.setAttribute('aria-label','暂停或继续体验');reset.setAttribute('aria-label','重新开始任务');
 header.append(pause,reset);const settings=make('button','kb-icon','⚙');settings.type='button';settings.id='kb-settings';settings.setAttribute('aria-label','设置');header.append(settings);
 const stage=document.querySelector('.stage'),dashboard=document.querySelector('.dashboard'),modes=document.querySelector('.drive-modes');
 const knowledge=make('div','kb-note kb-drive-knowledge','<span>知识点</span><b></b>');
 main.append(stage,modes,knowledge,dashboard,$('reception-directions'));document.querySelector('.drive-layout').hidden=true;
 const modeSub={locomotion:'WALK',stand:'LOCK',damp:'DAMP',zero:'ZERO',performance:'SHOW',debug:'DEBUG'};
 modes.querySelectorAll('button[data-drive-mode]').forEach(b=>{const number=b.querySelector('span');number.textContent=modeSub[b.dataset.driveMode];b.append(number);});
 const controller=document.querySelector('.controller-card');controller.append($('stage-transport-panel'));
 const connection=document.querySelector('.session-pill');connection.classList.add('kb-connection');stage.append(connection);
 const padStatus=make('span','','屏幕操作');padStatus.id='kb-pad-status';padStatus.setAttribute('role','status');
 $('connection-label').hidden=true;
 connection.append(padStatus);
 stage.append($('drive-start'));$('drive-start').classList.add('kb-start');
 const touch=$('touch-controls');const touchPanel=make('section','kb-touch-panel','<p class="kb-touch-notice">没有检测到手柄，可以直接用屏幕操作；接上手柄会自动切回键位提示。</p><div class="kb-touch-grid"></div>');
 const touchGrid=touchPanel.querySelector('.kb-touch-grid'),middle=make('div','kb-touch-actions');
 const direction=touch.querySelector('.direction-pad'),turn=touch.querySelector('.turn-pad');
 const labels={forward:'前进',back:'后退',left:'左移',right:'右移','turn-left':'左转','turn-right':'右转'};
 touch.querySelectorAll('button[data-hold]').forEach(b=>{if(b.dataset.hold==='turn-left')b.textContent='⟲';if(b.dataset.hold==='turn-right')b.textContent='⟳';const small=make('small','');small.textContent=labels[b.dataset.hold];b.append(small);});
 middle.append($('action-wave'),$('action-invite'),$('step-toggle'),$('recover-body'));turn.append(document.querySelector('.speed-options'));
 touchGrid.append(direction,middle,turn);touchPanel.append(touch);controller.prepend(touchPanel);
 const keyPanel=make('section','kb-key-panel','<h3>现在可以按</h3><div class="kb-context-keys"></div><button type="button" class="kb-all-keys">全部键位对照表 <small>教学用</small></button>');controller.prepend(keyPanel);
 const keyGrid=keyPanel.querySelector('.kb-context-keys');
 // E: support and the current instruction stay beside the robot; the steps replace keys.
 const hoistTask=make('div','kb-hoist-task','<span class="kb-hoist-letter">H</span><div class="kb-hoist-instruction"></div>');
 const hoistInstruction=hoistTask.querySelector('.kb-hoist-instruction');hoistInstruction.append($('hoist-title'),$('hoist-description'),$('hoist-support'));stage.append(hoistTask);
 const hoistMore=make('details','kb-hoist-more','<summary>移动与更多吊架操作</summary>');hoistMore.append(document.querySelector('.hoist-drive'),$('hoist-debug'),$('hoist-walk'),$('hoist-keys'),$('hoist-knowledge'));$('hoist-panel').append(hoistMore);$('hoist-panel').append($('hoist-primary'));
 const sheet=make('div','kb-sheet');sheet.hidden=true;sheet.setAttribute('role','dialog');sheet.setAttribute('aria-modal','true');sheet.setAttribute('aria-labelledby','kb-drive-sheet-title');
 sheet.innerHTML='<section class="kb-sheet-card"><div class="kb-sheet-head"><h2 id="kb-drive-sheet-title">选择课程</h2><button type="button" class="kb-close">收起 ✕</button></div><div class="kb-sheet-content" data-sheet="courses"></div><div class="kb-sheet-content" data-sheet="settings" hidden></div><div class="kb-sheet-content" data-sheet="keys" hidden></div></section>';body.append(sheet);
 const sheets={};sheet.querySelectorAll('[data-sheet]').forEach(n=>sheets[n.dataset.sheet]=n);
 let returnFocus=null;
 const close=()=>{sheet.hidden=true;body.removeAttribute('data-kb-dialog');returnFocus?.focus({preventScroll:true});};
 const open=(name)=>{if(sheet.hidden)returnFocus=document.activeElement;if(!pause.disabled&&pause.textContent==='暂停')pause.click();body.dataset.kbDialog='true';Object.entries(sheets).forEach(([k,n])=>n.hidden=k!==name);$('kb-drive-sheet-title').textContent={courses:'选择课程',settings:'设置',keys:'全部键位对照表'}[name];sheet.dataset.sheet=name;sheet.hidden=false;sheet.querySelector('.kb-close').focus({preventScroll:true});};
 sheet.querySelector('.kb-close').onclick=close;sheet.onclick=e=>{if(e.target===sheet)close();};
 document.addEventListener('keydown',e=>{if(sheet.hidden)return;if(e.key==='Escape'){e.preventDefault();close();}if(e.key==='Tab'){const focusable=[...sheet.querySelectorAll('button:not(:disabled),select,a[href]')].filter(n=>n.getClientRects().length);const first=focusable[0],last=focusable[focusable.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}});
 document.addEventListener('keydown',e=>{if(sheet.hidden||e.key==='Tab'||e.key==='Escape')return;if(e.target.closest('input,select,textarea,[contenteditable=true]'))return;if(['w','s','a','d','q','e','arrowleft','arrowright','arrowup','arrowdown',' ','1','2','c','p','m','[',']','r','h','g'].includes(e.key.toLowerCase())){if(e.key!==' ')e.preventDefault();e.stopImmediatePropagation();}},true);
 $('kb-courses').onclick=()=>open('courses');settings.onclick=()=>open('settings');keyPanel.querySelector('.kb-all-keys').onclick=()=>open('keys');
 const courses=[['入门',[['mission','操作入门','7 步：移动、转向、停车、锁定站立、阻尼、起身、动作表演']]],['练习',[['free','自由练习','自由操作；吊架、搬运上台、调试实验都在这里练习']]],['考核',[['reception','接待实训','三位游客 · 自选路线、停靠与回应'],['course','驾驶考场','6 段：入场、绕柱、窄道、直角弯、侧移、停靠'],['show','舞台演示实训','挂接、编节目、解挂、搬上台、就位、演出']]]];
 const names={};sheets.courses.innerHTML='<p>首次上课建议从“操作入门”开始；讲解时可以直接进入任意一课。</p>';
 courses.forEach(([label,items])=>{const group=make('div','kb-course-group','<h3>'+label+'</h3><div></div>');items.forEach(([id,name,copy])=>{names[id]=name;const b=document.querySelector('button[data-experience="'+id+'"]');b.classList.add('kb-course');b.querySelector('b').textContent=name;b.querySelector('small').textContent=copy;const text=make('span','kb-course-copy');text.append(b.querySelector('b'),b.querySelector('small'));b.append(text);const thumb=make('span','kb-course-thumb');b.prepend(thumb);const tag=make('span','kb-course-tag',id==='mission'?'首次建议':'进入 →');b.append(tag);b.addEventListener('click',close);group.lastChild.append(b);});sheets.courses.append(group);});
 const challenge=make('div','kb-course-group kb-challenge-group','<h3>挑战</h3><div></div>');
 const twoMinute=make('button','kb-course kb-challenge-course');twoMinute.type='button';twoMinute.dataset.challenge='two-minute-driving';
 const challengeThumb=make('span','kb-course-thumb');const challengeCopy=make('span','kb-course-copy');
 const challengeTitle=make('b','','两分钟挑战');const challengeDescription=make('small','','绕柱、穿门、转弯并完成正向停车 · 120 秒');
 const challengeTag=make('span','kb-course-tag','开始 →');challengeCopy.append(challengeTitle,challengeDescription);twoMinute.append(challengeThumb,challengeCopy,challengeTag);
 twoMinute.onclick=()=>{document.dispatchEvent(new CustomEvent('g1-challenge-select',{detail:'two-minute-driving'}));close();};
 challenge.lastChild.append(twoMinute);sheets.courses.append(challenge);
 // Settings contain the actual controls, including their original event handlers.
 const settingRow=(label,node)=>{const row=make('div','kb-sheet-row','<label>'+label+'</label><div></div>');row.lastChild.append(node);sheets.settings.append(row);return row;};
 const source=document.querySelector('.source-switch');settingRow('操作方式',source);
 settingRow('手柄设备',$('device-select'));settingRow('按键布局',$('pad-layout'));settingRow('震动',$('haptic-toggle'));settingRow('开启声音',$('sound-toggle'));
 const audioKey='g1-layout-b-audio-v1';let audioPreferences={volume:.6,ui:true,footsteps:true,modes:true,warnings:true,actions:true,remember:true};
 try{const saved=JSON.parse(localStorage.getItem(audioKey)||'null');if(saved&&saved.remember!==false){if([0,.3,.6,1].includes(saved.volume))audioPreferences.volume=saved.volume;['ui','footsteps','modes','warnings','actions'].forEach(k=>{if(typeof saved[k]==='boolean')audioPreferences[k]=saved[k];});}}catch{}
 const audioControls=[];const applyAudio=()=>{document.dispatchEvent(new CustomEvent('g1-audio-settings',{detail:audioPreferences}));try{if(audioPreferences.remember)localStorage.setItem(audioKey,JSON.stringify(audioPreferences));else localStorage.removeItem(audioKey);}catch{}audioControls.forEach(({button,key,value})=>button.setAttribute('aria-pressed',String(audioPreferences[key]===value)));};
 function audioChoice(label,key,options){const group=make('div','kb-audio-options');options.forEach(([value,text])=>{const b=make('button','',text);b.type='button';b.dataset.audioSetting=key;b.dataset.audioValue=String(value);b.onclick=()=>{audioPreferences[key]=value;applyAudio();};audioControls.push({button:b,key,value});group.append(b);});settingRow(label,group);}
 audioChoice('音量','volume',[[0,'关'],[.3,'低'],[.6,'中'],[1,'高']]);
 const categories=make('div','kb-audio-categories');[['ui','操作提示音'],['footsteps','脚步声'],['modes','模式切换音'],['warnings','碰撞警告'],['actions','动作音效']].forEach(([key,label])=>{const b=make('button','',label);b.type='button';b.dataset.audioSetting=key;b.onclick=()=>{audioPreferences[key]=!audioPreferences[key];applyAudio();};audioControls.push({button:b,key,value:true});categories.append(b);});const music=make('button','','表演配乐 · 未启用');music.disabled=true;music.title='当前无配乐资源';categories.append(music);settingRow('声音内容',categories);
 const samples=make('div','kb-audio-options');[['ready','▶ 提示音'],['warning','▶ 碰撞'],['mode','▶ 模式音']].forEach(([cue,label])=>{const b=make('button','',label);b.type='button';b.dataset.audioPreview=cue;b.onclick=()=>document.dispatchEvent(new CustomEvent('g1-audio-preview',{detail:cue}));samples.append(b);});settingRow('试听',samples);
 audioChoice('开机','remember',[[true,'记住上次设置'],[false,'每次恢复默认']]);
 sheets.settings.append(make('p','kb-note','浏览器需要先点一次“开启声音”或“试听”。分类和音量在这台屏幕保存；声音均为程序合成提示音。'));applyAudio();
 const extraSettings=make('div','kb-sheet-actions');const hoist=$('hoist-toggle');extraSettings.append(hoist);hoist.addEventListener('click',close);const checker=make('a','kb-check-link','手柄按键检测 ↗');checker.href='../input-check/';extraSettings.append(checker);const allActions=make('button','','全部键位与动作 ↗');allActions.type='button';allActions.id='kb-settings-keys';allActions.onclick=()=>open('keys');extraSettings.append(allActions);sheets.settings.append(extraSettings);
 // Full guide follows the selected device layout, rendered by the existing application.
 const guide=document.querySelector('.shortcut-guide');sheets.keys.append(make('p','','电脑与展厅安卓的映射分开显示。电脑 LT 组合需按满 2 秒；安卓用实测 LB 通道。'));
 const layoutShortcut=make('div','kb-sheet-actions');['standard','exhibition-android'].forEach((value,i)=>{const b=make('button','',i?'展厅安卓实测':'电脑标准布局');b.type='button';b.dataset.guideLayout=value;b.onclick=()=>{const select=$('pad-layout');select.value=value;select.dispatchEvent(new Event('change',{bubbles:true}));};layoutShortcut.append(b);});
 const table=make('table','kb-keymap');table.setAttribute('aria-label','按模式显示的完整手柄键位');const liveGuide=make('details','kb-action-chooser','<summary>动作卡与可点击操作</summary>');liveGuide.append(guide);sheets.keys.append(layoutShortcut,table,liveGuide);
 const performancePanel=make('section','kb-performance-panel','<h3>动作表演 · 选择并观察</h3>');performancePanel.append(document.querySelector('.action-picker'),$('action-description'),$('performance-shortcuts'));const performanceKeys=make('button','kb-all-keys','全部键位对照表');performanceKeys.type='button';performanceKeys.onclick=()=>open('keys');performancePanel.append(performanceKeys);controller.prepend(performancePanel);
 // Four readable, mode-specific cards. Commands proxy the real application buttons.
 const copy={locomotion:'行走模式：控制器持续调整双腿落脚位置来维持平衡（双足动态平衡），可以控制移动和转向。',stand:'锁定站立：关节主动维持站姿，停止位移。先停稳，再观察支撑与平衡。',damp:'阻尼模式：关节带阻力放松，不主动支撑身体。挂接吊带后，可比较缓慢下落与零力矩的区别。',zero:'零力矩：电机不出力，不维持站姿。网页用模型放松与倾倒来示意支撑的作用。',performance:'动作表演：多个自由度按顺序协同。先站稳，再选择动作或使用 RB 组合键。',debug:'调试实验：虚拟吊架提供支撑，比较指令角度、实际角度和目标误差。'};
 let lastKeys='',lastCourse='',lastConnected=null,lastSession='',recordSignature='';const records=new Map();
 function card(keys,title,description,proxy){const b=make('button','kb-key');b.type='button';const k=make('span','kb-key-caps');keys.forEach(t=>{const v=make('kbd','');v.textContent=t;k.append(v);});const text=make('span','kb-key-copy');const strong=make('b','');strong.textContent=title;const small=make('small','');small.textContent=description;text.append(strong,small);b.append(k,text);if(proxy)b.onclick=()=>$(proxy)?.click();else b.disabled=true;return b;}
 function sync(){
  const connectionState=body.dataset.padConnection;
  const connected=connectionState==='compatible';
  if(connectionState&&connectionState!==lastConnected){
   lastConnected=connectionState;
   const target=connected?'source-pad':'source-manual';
   if($(target).getAttribute('aria-pressed')!=='true')$(target).click();
  }
  const manual=$('source-manual').getAttribute('aria-pressed')==='true';body.dataset.kbSource=manual?'manual':'pad';
  const input=body.dataset.input;
  const status=manual?'屏幕操作':input==='ready'?'手柄已接管':input==='neutral'?'请松开摇杆和按键':input==='waiting'?'等待手柄接管':connected?'手柄已识别 · 等待开始':connectionState==='mismatch'?'手柄布局不匹配':'等待连接手柄';
  if(padStatus.textContent!==status)padStatus.textContent=status;
  const touchNotice=touchPanel.querySelector('.kb-touch-notice');
  const notice=connectionState==='mismatch'?'手柄与当前布局不匹配。可以继续触屏操作，也可在右上角设置切换手柄布局。':connected?'已识别手柄。可在右上角设置切回手柄操作。':'没有检测到手柄，可以直接用屏幕操作；接上手柄会自动切回键位提示。';
  if(touchNotice.textContent!==notice)touchNotice.textContent=notice;
  const mode=body.dataset.mode||'locomotion',course=body.dataset.experience||'free',android=$('pad-layout').value==='exhibition-android';
  const context=mode==='debug'?'debug':body.dataset.hoist?'hoist':['reception','course','show','mission','challenge'].includes(course)?course:!$('stage-transport-panel').hidden?'stage':'free';body.dataset.kbContext=context;
  const keySig=[mode,android,manual,context].join('|');if(keySig!==lastKeys){lastKeys=keySig;knowledge.querySelector('b').textContent=copy[mode]||copy.locomotion;keyGrid.replaceChildren();
   const rows=[['locomotion','行走',android?'<kbd>LB</kbd> + <kbd>A</kbd> 恢复行走；左杆移动，右杆转向':'<kbd>RT</kbd> + <kbd>A</kbd> 恢复行走；左杆移动，右杆转向'],['stand','锁定站立',android?'点屏幕“锁定站立”；<kbd>LB</kbd> + <kbd>A</kbd> 恢复行走':'<kbd>START ≡</kbd> 单击站立 / 行走；空闲时双击切踏步'],['damp','阻尼',android?'<kbd>LB</kbd> + <kbd>B</kbd> 带阻力放松':'<kbd>LT</kbd> + <kbd>B</kbd> 带阻力放松'],['zero','零力矩',android?'<kbd>LB</kbd> + <kbd>Y</kbd> 电机不出力':'<kbd>LT</kbd> + <kbd>Y</kbd> 电机不出力'],['recover','起身复位',android?'<kbd>LB</kbd> + <kbd>X</kbd>':'<kbd>LT</kbd> + <kbd>X</kbd>'],['debug','调试实验',(android?'<kbd>LB</kbd> + <kbd>RB</kbd> 按住 0.8 秒':'<kbd>LT</kbd> + <kbd>RT</kbd>，LT 满 2 秒')+'；先切阻尼 / 零力矩'],['performance','动作表演','<kbd>RB</kbd> + <kbd>A</kbd><kbd>B</kbd><kbd>X</kbd><kbd>Y</kbd> 四段动作'],['greeting','接待动作',android?'十字键左右选动作，<kbd>A</kbd> 播放':'<kbd>SELECT</kbd> + <kbd>A</kbd> 握手 · <kbd>Y</kbd> 挥手 · <kbd>X</kbd> 转身挥手 · <kbd>B</kbd> 鞠躬'],['speed','速度',android?'低速点屏幕按钮；<kbd>LB</kbd> ×2 高速':'<kbd>LT</kbd> ×2 低速；<kbd>LB</kbd> ×2 高速']];
   table.innerHTML='<tbody>'+rows.map(([id,label,text])=>'<tr'+(id===mode?' class="current"':'')+'><th scope="row">'+label+'</th><td>'+text+'</td></tr>').join('')+'</tbody>';
   const modifier=android?'LB':'LT';
   const cards=mode==='locomotion'?[ [['L'],'移动','前进 / 后退 / 侧移'],[['R'],'转向','左右转身'],[android?['点击']:['LT','×2'],'低速',android?'低速用屏幕按钮':'LB ×2 高速','kb-speed-slow'],[['RB','A'],'动作表演','RB + A / B / X / Y','kb-performance'] ]:
    mode==='stand'?[[[android?'LB + A':'RT + A'],'恢复行走','恢复摇杆移动','kb-walk'],[['A'],'搬运上台','在台前停稳后操作','stage-primary'],[['RB','A'],'动作表演','站稳后选动作','kb-performance'],[[modifier,'B'],'阻尼模式','先建立吊架支撑','kb-damp']]:
    mode==='damp'||mode==='zero'?[[[modifier,'X'],'起身复位','倒地后恢复站立','recover-body'],[[android?'LB + RB':'LT + RT'],'调试实验',android?'按住 0.8 秒':'LT 组合按满 2 秒','kb-debug'],[[modifier,mode==='damp'?'Y':'B'],mode==='damp'?'零力矩':'阻尼模式','比较两种放松模式',mode==='damp'?'kb-zero':'kb-damp'],[[android?'LB + A':'RT + A'],'恢复行走','站稳后接管摇杆','kb-walk']]:
    mode==='debug'?[[['L'],'调节角度','上下调节当前关节'],[['A'],'确认校准','停稳后确认','lab-confirm'],[['X'],'诊断示范','观察实际动作','lab-demo'],[['Y'],'关节复位','回到初始角度','lab-reset']]:[[['RB','A/B'],'四段动作','RB + 彩色键直接表演','kb-performance'],[['←','→'],'选择动作','十字键左右切换'],[['A'],'播放所选动作','先站稳再表演','action-wave'],[[android?'LB + A':'START ×2'],'结束表演',android?'恢复行走':'回到站立','kb-walk']];
   cards.forEach(c=>keyGrid.append(card(...c)));}
  const courseSignature=course+'|'+body.dataset.challengeId;
  if(courseSignature!==lastCourse){lastCourse=courseSignature;const selectedChallenge=sheets.courses.querySelector('[data-challenge="'+body.dataset.challengeId+'"] .kb-course-copy b');const title=course==='challenge'?selectedChallenge?.textContent:names[course];$('kb-courses').innerHTML='课程 · '+(title||'自由练习')+' <small>▾</small>';}
  const running=$('drive-start').disabled&&body.dataset.input==='ready';body.dataset.kbRunning=String(running);$('drive-start').hidden=running;
  const session=pause.textContent+'|'+reset.textContent;if(session!==lastSession){lastSession=session;pause.dataset.symbol=pause.textContent.includes('继续')?'▷':'Ⅱ';reset.dataset.symbol='↻';}
  const performing=mode==='performance'&&context==='free';performancePanel.hidden=!performing;touchPanel.hidden=!manual||context!=='free'||performing;keyPanel.hidden=manual||context!=='free'||performing;hoistTask.hidden=context!=='hoist';
  sheet.querySelectorAll('[data-guide-layout]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.guideLayout===$('pad-layout').value)));
  // Read, rather than change, current assessments. Never fabricate prior scores.
  const outcomes=[['mission','result-score','drive-result'],['reception','reception-score','reception-scorecard'],['course','challenge-score','challenge-result'],['show','challenge-score','challenge-result']];
  const signature=outcomes.map(([id,score,result])=>id===course&&!$(result).hidden?$(score).textContent:'').join('|');
  if(signature!==recordSignature){recordSignature=signature;outcomes.forEach(([id,score,result])=>{if(id===course&&!$(result).hidden){const value=parseInt($(score).textContent,10);if(Number.isFinite(value))records.set(id,Math.max(records.get(id)||0,value));}});}
  sheets.courses.querySelectorAll('.kb-course').forEach(b=>{const id=b.dataset.experience,challengeId=b.dataset.challenge;const score=records.get(id);const text=challengeId?challengeId===body.dataset.challengeId?'当前挑战':'进入 →':id===course?'当前课程':score!==undefined?'本次最佳 '+score+' · '+(score>=85?'优秀':score>=65?'良好':'待提高'):id==='mission'?'首次建议':'进入 →';const tag=b.querySelector('.kb-course-tag');if(tag.textContent!==text)tag.textContent=text;});
 }
 // Proxies are buttons, not new input bindings or state transitions.
 const proxies=make('div','kb-proxies');proxies.hidden=true;[['kb-speed-slow','[data-drive-speed="slow"]'],['kb-walk','[data-drive-mode="locomotion"]'],['kb-damp','[data-drive-mode="damp"]'],['kb-zero','[data-drive-mode="zero"]'],['kb-debug','[data-drive-mode="debug"]'],['kb-performance','[data-performance-slot="0"]']].forEach(([id,selector])=>{const b=make('button','');b.id=id;b.onclick=()=>document.querySelector(selector).click();proxies.append(b);});body.append(proxies);
 const dock=make('nav','kb-dock');dock.setAttribute('aria-label','体验步骤');dock.innerHTML='<a href="../../../index.html#robot/143"><span class="n">01</span>档案<small>了解背景</small></a><a href="../?mode=observe"><span class="n">02</span>模型<small>观察结构</small></a><a href="../?mode=challenge"><span class="n">03</span>摆姿<small>关节原理</small></a><a href="./" aria-current="step"><span class="n">04</span>驾驶<small>操控实践</small></a>';body.append(dock);
 let timer=null;const resume=()=>{if(timer===null)timer=setInterval(sync,150);sync();};window.addEventListener('pagehide',()=>{clearInterval(timer);timer=null;});window.addEventListener('pageshow',resume);resume();body.dataset.g1Layout='ready';requestAnimationFrame(()=>window.dispatchEvent(new Event('resize')));
})();
