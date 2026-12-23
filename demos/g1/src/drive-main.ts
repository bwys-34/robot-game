import {readStudentWork,WORK_STORAGE} from './student-motion';
import {DriveBindings} from './drive-bindings';
import {DriveScene} from './drive-scene';
import {DriveState,type DriveExperience} from './drive-state';
import {DriveInput,DriveActivationInput} from './drive-input';
import {DrivePanel,element,type DriveSource} from './drive-panel';
import {EMPTY_DRIVE_COMMAND,type DriveCommand} from './drive-config';
import {normalizeDrivePad,type DrivePadProfile} from './drive-pad-layout';
import {DriveAudio,type DriveAudioStatus,type DriveAudioSettings} from './drive-audio';
import {DriveFallHaptics,hapticCapability} from './drive-haptics';
import {COURSE_LEVELS,type CourseLevel} from './drive-course';
import {DRIVE_CHALLENGES,type DriveChallengeId} from './drive-challenge-config';

let layout:DrivePadProfile='standard';try{if(localStorage.getItem('g1-drive-layout-v1')==='exhibition-android')layout='exhibition-android';}catch{}
let bindingStorage:Storage|undefined;try{bindingStorage=localStorage;}catch{}
const bindings=new DriveBindings(bindingStorage);
const params=new URLSearchParams(location.search);
const requestedChallenge=params.get('challenge');
const initialChallenge=requestedChallenge&&Object.prototype.hasOwnProperty.call(DRIVE_CHALLENGES,requestedChallenge)?requestedChallenge as DriveChallengeId:null;
const initialExperience=params.get('experience')==='reception'?'reception':'free';
const state=new DriveState({experience:initialChallenge?'free':initialExperience}),input=new DriveInput(undefined,layout,b=>bindings.actionAt(b)),activation=new DriveActivationInput(layout),panel=new DrivePanel(bindings);
document.querySelector('.stage')!.append(document.querySelector('.map-card')!);
if(initialChallenge)state.setChallenge(initialChallenge);
const audio=new DriveAudio(updateAudioButton);
document.addEventListener('g1-audio-settings',event=>audio.configure((event as CustomEvent<Partial<DriveAudioSettings>>).detail));
document.addEventListener('g1-audio-preview',event=>{const cue=(event as CustomEvent<string>).detail;if(['ready','warning','mode','footstep'].includes(cue))void audio.preview(cue as 'ready'|'warning'|'mode'|'footstep');});
const haptics=new DriveFallHaptics();
try{haptics.setEnabled(localStorage.getItem('g1-drive-haptics-v1')!=='off');}catch{}
function updateHapticButton(pad?:Gamepad){
  const button=element<HTMLButtonElement>('haptic-toggle'),capability=hapticCapability(pad);
  const label=capability==='no-device'?'震动待接':capability==='unsupported'?'震动不可用':haptics.enabled?'震动已开':'震动已关';
  if(button.textContent!==label)button.textContent=label;
  const pressed=String(haptics.enabled);if(button.getAttribute('aria-pressed')!==pressed)button.setAttribute('aria-pressed',pressed);
  const disabled=capability!=='ready',title=capability==='ready'?'模式轻震 0.1 秒 · 摔机震动 0.8 秒 · 点击开关':'当前设备未提供震动接口，画面提示仍可用';
  if(button.disabled!==disabled)button.disabled=disabled;if(button.title!==title)button.title=title;
}
element('haptic-toggle').addEventListener('click',()=>{
  haptics.setEnabled(!haptics.enabled);
  try{localStorage.setItem('g1-drive-haptics-v1',haptics.enabled?'on':'off');}catch{}
  updateHapticButton(pads().find(p=>String(p.index)===selected));
});
function updateAudioButton(status:DriveAudioStatus){
  const button=element<HTMLButtonElement>('sound-toggle');
  const labels={off:'开启音效',on:'音效已开',pending:'音效开启中…',resume:'恢复音效',unavailable:'音效不可用'};
  button.textContent=labels[status];button.dataset.sound=status;button.setAttribute('aria-pressed',String(status==='on'));
  button.disabled=status==='pending'||status==='unavailable';
  button.title=status==='on'?'点击静音 · 简约轻提示，无连续鼓点':'点击开启简约音效 · 不影响手柄连接';
}
element('sound-toggle').addEventListener('click',()=>{void audio.toggle();});
let scene:DriveScene|undefined,source:DriveSource='pad',loaded=false,waiting=false;
const activationKey=()=>layout==='standard'?'START（右侧 ≡）或 A':'A';
let inputStatus='paused',copy=`按 ${activationKey()} 开始体验 · 松开按键与摇杆后接管；也可点击开始。`;
let signature:string|undefined,selected='',last=0,uiElapsed=0,fullscreenEntered=false;
const pads=()=>{try{return [...navigator.getGamepads()].filter((p):p is Gamepad=>Boolean(p?.connected));}catch{return [];}};
let studentWork=readStudentWork();
const render=()=>{
  panel.render(state,{source,input:inputStatus,copy,loaded,waiting,armed:input.active,layout});
  element('student-drive-work').hidden=!studentWork.length||state.experience!=='free';
  const button=element<HTMLButtonElement>('student-drive-play');
  button.disabled=!loaded||!state.running||state.paused||state.mode!=='stand'||state.body!=='upright'||Boolean(state.gesture);
  button.textContent=state.studentPose?'停止摆姿作品':'播放摆姿作品';
  const studentCopy=element('student-drive-copy');
  if(state.studentPose)studentCopy.textContent=state.paused?'作品已暂停。':'正在播放关键帧作品。';
  else if(studentCopy.textContent?.startsWith('正在播放')||studentCopy.textContent?.startsWith('作品已暂停'))studentCopy.textContent='播放结束。';
};
window.addEventListener('pageshow',()=>{studentWork=readStudentWork();});
window.addEventListener('storage',event=>{if(event.key===WORK_STORAGE)studentWork=readStudentWork();});
element('student-drive-play').addEventListener('click',()=>{
  const message=element('student-drive-copy');
  if(state.studentPose){state.stopStudentWork();message.textContent='';}
  else message.textContent=state.startStudentWork(studentWork)?'正在播放关键帧作品。':'请在自由练习中远离吊架，停稳并锁定站立。';
  render();
});
function suspend(message='窗口已暂停 · 回到此页后按 A 或点击继续',status='paused'){
  haptics.interrupt();
  waiting=false;activation.block();input.suspend();panel.clear();state.suspend(message);inputStatus=status;copy=message;render();
}
function start(){
  if(!loaded||document.body.dataset.kbDialog==='true')return;
  panel.clear();
  element('drive-viewer').focus({preventScroll:true});
  if(source==='manual'){waiting=false;inputStatus='ready';copy='WASD 移动 · Q/E 转身 · M 模式 · [ / ] 选动作 · 1 执行 · P 暂停';state.start();render();return;}
  input.suspend();waiting=true;inputStatus='waiting';copy=`正在等待手柄 · 按 ${activationKey()} 唤醒，然后松开全部按键与摇杆。`;render();
}
function chooseSource(next:DriveSource){
  suspend('切换完成 · 点击开始体验');source=next;
  element('source-pad').setAttribute('aria-pressed',String(next==='pad'));element('source-manual').setAttribute('aria-pressed',String(next==='manual'));
  element('device-controls').hidden=next!=='pad';
  element('left-stick-label').textContent=next==='pad'?'左摇杆 · 移动':'WASD · 移动';
  element('right-stick-label').textContent=next==='pad'?'右摇杆 · 转向':'Q / E · 转身';
  element('right-stick-copy').textContent=next==='pad'?'左右转身 / 上下调视角':'方向键也可转身 / 调视角';
  for(const [id,pad,manual] of [['wave-key','A','1'],['invite-key','X','2'],['stop-key','B','Esc'],['pause-key','≡','P']])element(id).textContent=next==='pad'?pad:manual;
  element('pause-key').setAttribute('aria-label',next==='pad'?'菜单键，三横线图标':'P 键');
  element('pause-key-copy').textContent=next==='pad'?'站立 / 行走':'暂停 / 继续';
  element('touch-controls').hidden=next!=='manual';element('show-touch').setAttribute('aria-expanded',String(next==='manual'));document.body.dataset.touch=String(next==='manual');
  copy=next==='pad'?`按 ${activationKey()} 开始 / 继续 · 松开全部按键与摇杆后接管。`:'WASD 移动 · Q/E 转身 · 1 挥手 · 2 邀请，或按住下方屏幕方向键。';render();
}
function pause(){
  if(waiting){suspend('已取消等待 · 点击开始可重新连接');return;}
  if(state.paused){start();return;}
  state.suspend();panel.clear();inputStatus='paused';copy=source==='pad'?'已暂停 · 按 A 继续，松开按键与摇杆后接管':'已暂停 · 按 P 或点击继续接待';render();
}
element('drive-start').addEventListener('click',start);element('drive-pause').addEventListener('click',pause);
for(const button of document.querySelectorAll<HTMLButtonElement>('button[data-experience]'))button.addEventListener('click',()=>{
  const next=button.dataset.experience as DriveExperience;if(next===state.experience)return;
  suspend();state.setExperience(next);scene?.reset();updateCameraLabel();
  if(next==='reception'&&source==='pad'&&!pads().length)chooseSource('manual');
  copy=state.message;render();
});
document.addEventListener('g1-challenge-select',event=>{
  const id=(event as CustomEvent<DriveChallengeId>).detail;if(!Object.prototype.hasOwnProperty.call(DRIVE_CHALLENGES,id))return;
  suspend('挑战已切换 · 点击开始');state.setChallenge(id);scene?.reset();updateCameraLabel();copy=state.message;render();
});
document.addEventListener('g1-challenge-retry',()=>{suspend('挑战重新开始 · 点击开始');state.reset();scene?.reset();updateCameraLabel();copy=state.message;render();});
document.addEventListener('g1-challenge-menu',()=>{element('kb-courses').click();});
element('drive-reset').addEventListener('click',()=>{
  suspend('任务已重置 · 按 A 或点击开始接待');state.reset();scene?.reset();render();
});
element('course-level').addEventListener('change',event=>{
  const level=(event.target as HTMLSelectElement).value as CourseLevel;
  if(state.experience!=='course'||!COURSE_LEVELS.includes(level)||state.course.level===level)return;
  suspend('已切换考场档位 · 点击开始');state.course.level=level;state.reset();scene?.reset();render();
});
element('source-pad').addEventListener('click',()=>chooseSource('pad'));
element('source-manual').addEventListener('click',()=>chooseSource('manual'));
element('device-select').addEventListener('change',event=>{selected=(event.target as HTMLSelectElement).value;suspend('已选择设备 · 点击开始接待');});
element<HTMLSelectElement>('pad-layout').value=layout;
element('pad-layout').addEventListener('change',event=>{
  suspend('布局已切换 · 松开双摇杆和按键，按 A 或点击继续接待');
  layout=(event.target as HTMLSelectElement).value==='exhibition-android'?'exhibition-android':'standard';input.setProfile(layout);activation.setProfile(layout);
  try{localStorage.setItem('g1-drive-layout-v1',layout);}catch{}render();
});
element('camera-toggle').addEventListener('click',()=>{scene?.toggleCamera();updateCameraLabel();});
element('retry').addEventListener('click',()=>location.reload());
function updateCameraLabel(){const button=element('camera-toggle'),value=String(Boolean(scene?.overview)),debug=String(state.mode==='debug');if(button.dataset.overview===value&&button.dataset.lab===debug)return;document.body.dataset.overview=value;button.dataset.overview=value;button.dataset.lab=debug;button.innerHTML=(scene?.overview?'返回跟随':'切换全景')+(state.mode==='debug'?'':' <kbd>Y</kbd>');}
async function fullscreen(){
  try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}
  catch{copy='浏览器未允许全屏，可使用浏览器菜单进入全屏。';render();}
}
element('fullscreen').addEventListener('click',fullscreen);element('fullscreen-reenter').addEventListener('click',fullscreen);
document.addEventListener('fullscreenchange',()=>{
  const on=Boolean(document.fullscreenElement);if(on)fullscreenEntered=true;
  element('fullscreen').textContent=on?'退出全屏 ↙':'全屏 ↗';element('fullscreen').setAttribute('aria-pressed',String(on));
  element('fullscreen-reenter').hidden=on||!fullscreenEntered;scene?.resize();
});
window.addEventListener('blur',()=>{audio.interrupt();suspend();});document.addEventListener('visibilitychange',()=>{if(document.hidden){audio.interrupt();suspend('页面已切到后台 · 回到此页后按 A 或点击继续接待');}});
window.addEventListener('pagehide',()=>{audio.interrupt();suspend();});

function refreshDevices(available:Gamepad[]){
  const compatible=available.filter(p=>normalizeDrivePad(p,layout));
  const connection=compatible.length?'compatible':available.length?'mismatch':'absent';
  if(document.body.dataset.padConnection!==connection)document.body.dataset.padConnection=connection;
  const next=layout+'|'+available.map(p=>`${p.index}:${p.id}:${p.mapping}`).join('|')+'|'+compatible.map(p=>p.index).join(',');
  if(next===signature)return;
  signature=next;
  const select=element<HTMLSelectElement>('device-select');
  select.replaceChildren(...available.map(p=>new Option(`${p.index+1} · ${p.id}`,String(p.index))));
  if(!available.length)select.add(new Option('未读到手柄 · 按 A 唤醒',''));
  if((compatible.length?compatible:available).some(p=>String(p.index)===selected))select.value=selected;
  else {const preferred=compatible.find(p=>/045e.*02e0|Xbox|STANDARD GAMEPAD/i.test(p.id))??compatible[0]??available[0];selected=preferred?String(preferred.index):'';select.value=selected;}
}
function tick(now:number){
  requestAnimationFrame(tick);
  if(last&&now-last<1000/61)return;
  const clockDelta=last?Math.max(0,(now-last)/1000):1/60;
  const dt=Math.min(.1,clockDelta);last=now;
  if(document.hidden)return;
  const available=pads();uiElapsed+=dt;if(uiElapsed>=.1)refreshDevices(available);
  const chosen=available.find(p=>String(p.index)===selected)??available.find(p=>DriveInput.supported(p))??available[0];
  // Layout B sheets pause the live simulator and suppress both keyboard and pad
  // activation until the user closes the sheet and explicitly resumes.
  if(document.body.dataset.kbDialog==='true'){
    if(waiting||input.active||state.running&&!state.paused)suspend('设置已打开 · 完成后点击继续');
    else panel.clear();
    activation.block();
    haptics.interrupt();
    if(scene&&loaded){scene.update(dt,state,0,false);scene.render(dt,false);}
    if(uiElapsed>=.1){render();updateHapticButton(chosen);uiElapsed=0;}
    return;
  }
  if(activation.read(chosen?[chosen]:[],document.hasFocus(),loaded&&source==='pad'&&!waiting&&inputStatus!=='neutral'&&(!state.running||state.paused))){
    selected=String(chosen!.index);start();
  }
  let command:DriveCommand=panel.read(source==='manual');
  if(waiting&&source==='pad'){
    const pad=chosen;
    if(pad){
      if(!input.arm(pad)){waiting=false;inputStatus='unsupported';copy=layout==='exhibition-android'?'设备与展厅实测映射不符 · 需 Xbox Wireless Controller、4 轴 / 16 按钮；可切回标准布局或按键检测。':'当前设备没有标准映射 · 请切换已测布局，或使用键盘 / 触屏。';}
      else {waiting=false;inputStatus='neutral';copy='已找到手柄 · 松开双摇杆与按键，准备接管。';}
    }
  }
  if(source==='pad'&&input.active){
    const frame=input.read(available,document.hasFocus(),state.mode,Boolean(state.gesture||state.debugPreview));
    if(frame.ready){
      if(inputStatus==='neutral')state.start();
      for(const key of ['wave','invite','stop','pause','camera'] as const)frame.command[key] ||= command[key];
      for(const key of ['forward','strafe','turn'] as const)if(command[key])frame.command[key]=command[key];
      for(const key of ['mode','actionStep','actionSelect','actionTrigger','speedMode','recover','toggleStand','stepping','diagnose','labSelect','labStep','labAdjust','labConfirm','labReset','hoistAction','cancelAction','stageAction'] as const)if(command[key]!==undefined)(frame.command as unknown as Record<string,unknown>)[key]=command[key];
      frame.command.cycleMode ||= command.cycleMode;
      frame.command.actionStep=command.actionStep??frame.command.actionStep;
      frame.command.actionSelect=command.actionSelect??frame.command.actionSelect;
      command=frame.command;
      inputStatus=state.paused?'paused':'ready';copy=state.paused?'网页已暂停 · 松开 B，按 A 继续，再松开按键与摇杆':state.mode==='debug'?'关节实验 · 左杆调角度，十字键选关节；A 确认，X 示范，Y 复位。':layout==='standard'?(state.gesture?'双击 START（≡）结束表演 · 收势后恢复站立':'START（≡）站立 / 行走，双击踏步 · SELECT（方框）+ 彩色键接待；LT 组合满 2 秒。'):'展厅安卓 · 左杆移动，右杆转身；LB 切状态，RB + 彩色键跳舞。';
      if(frame.triggers){
        const {left,right,holdProgress}=frame.triggers;
        const hold=left>.5?(holdProgress<1?` · LT 确认 ${(holdProgress*2).toFixed(1)} / 2 秒`:' · LT 组合已就绪'):'';
        copy=`LT ${Math.round(left*100)}% · RT ${Math.round(right*100)}%${hold} · ${copy}`;
      }
    }else if(frame.status==='neutral'){inputStatus='neutral';copy='请松开双摇杆、肩键、扳机和全部按键，回中后自动接管。';command={...EMPTY_DRIVE_COMMAND};}
    else suspend(frame.status==='disconnected'?'手柄已断开 · 重新连接后松开按键，再按 A 继续':frame.status==='unsupported'?'输入与所选映射不符 · 请先检查按键布局或进入按键检测':'输入已暂停 · 按 A 或点击继续接待',frame.status);
  }
  if(command.stop&&waiting){suspend('已取消等待');command={...EMPTY_DRIVE_COMMAND};}
  if(command.camera){scene?.toggleCamera();updateCameraLabel();}
  state.update(dt,command,clockDelta);
  haptics.update(state,chosen,source==='pad'&&input.active);
  if(state.paused&&inputStatus==='ready')inputStatus='paused';
  else if(!state.paused&&state.running&&(source==='manual'||input.active)&&inputStatus==='paused')inputStatus='ready';
  if(scene&&loaded){const driving=state.mode==='locomotion'&&[command.forward,command.strafe,command.turn].some(v=>Math.abs(v)>.05);const completed=scene.update(dt,state,command.look,driving);if(completed)state.finishGesture(completed);scene.render(dt,state.running&&!state.paused);updateCameraLabel();}
  audio.update(state,scene?.rig?.footfalls??[],scene?.rig?.actionSounds);
  if(uiElapsed>=.1){render();updateHapticButton(chosen);uiElapsed=0;}
}
async function init(){
  try{
    scene=new DriveScene(element('drive-viewer'));
    scene.renderer.domElement.addEventListener('webglcontextlost',event=>{event.preventDefault();suspend('画面连接中断 · 请重新加载页面');loaded=false;element('loading-copy').textContent='画面需要重新加载';element('loading').hidden=false;element('retry').hidden=false;render();});
    await scene.load();
    if(params.get('view')==='courtyard'){scene.toggleCamera(true);updateCameraLabel();}
    scene.update(1/60,state,0);scene.render(1/60,false);
    loaded=true;
    if(state.experience==='reception'&&!pads().length)chooseSource('manual');
    element('loading').hidden=true;document.body.dataset.ready='true';render();requestAnimationFrame(tick);
  }catch(error){console.error('G1 driving:',error);element('loading-copy').textContent='模型暂时无法显示，请重试';element('retry').hidden=false;copy='请确认浏览器支持 WebGL，并通过本地预览地址打开。';render();}
}
state.reception.update(0,state);
render();
init();
