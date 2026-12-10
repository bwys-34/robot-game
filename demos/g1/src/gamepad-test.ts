import {GamepadTestInput,supportsTestPad,type TestPad} from './gamepad-test-input';

export interface GamepadDemoBridge {
  begin():boolean;move(degrees:number):void;reset():void;stop():void;
  read():{angle:number;target:number};
}
interface TestOptions {
  demo:GamepadDemoBridge;
  orbit:(radians:number)=>void;
  front:()=>void;
}

/** Opt-in local proof. The regular visitor page creates no gamepad listeners. */
export function createGamepadTest(options:TestOptions):{update(delta:number,time:number):boolean;dispose():void} {
  const input=new GamepadTestInput();
  const style=document.createElement('link');style.rel='stylesheet';style.href='gamepad-test.css';document.head.append(style);
  document.body.dataset.gamepadTest='true';
  const panel=document.createElement('section');panel.className='gamepad-test';panel.setAttribute('aria-label','手柄实体交互测试');
  panel.innerHTML=`<p class="eyebrow">G1 / CONTROLLER TEST · 本地试玩</p>
    <h2>用手柄，让 G1 动起来</h2>
    <p class="gamepad-status" id="gamepad-status" role="status">点击“启用手柄”，再松开摇杆和按键。</p>
    <label class="gamepad-device-label">当前设备<select id="gamepad-device" aria-label="选择测试手柄"></select></label>
    <p id="gamepad-device-info" class="gamepad-device-info"></p>
    <div class="gamepad-actions"><button id="gamepad-enable" type="button">启用手柄</button><button id="gamepad-pause" type="button" disabled>暂停输入</button><button id="gamepad-reset" type="button">复位模型</button></div>
    <dl class="gamepad-bindings"><div><dt>左摇杆 ↑ ↓</dt><dd>抬起 / 放下右小臂</dd></div><div><dt>左摇杆 ← →</dt><dd>围绕机器人转视角</dd></div><div><dt>A / B</dt><dd>全身复位 / 正面视角</dd></div></dl>
    <div class="gamepad-angle"><span>右肘实际角度</span><output id="gamepad-angle">0.0°</output></div>
    <p id="gamepad-readout" class="gamepad-readout">左摇杆 X +0.00 / Y +0.00 · 目标 0.0°</p>
    <ul class="gamepad-checks" aria-label="交互验证结果"><li id="gamepad-check-joint">○ 模型关节已响应</li><li id="gamepad-check-view">○ 视角已响应</li><li id="gamepad-check-reset">○ A 键复位已响应</li></ul>
    <p class="gamepad-note">飞智沙漠狐 Dune Fox · 先验证左摇杆与 A/B。右摇杆、扳机稍后校准。切换窗口、切后台或断开会暂停，需重新启用。仅控制网页模型。</p>
    <a id="gamepad-leave">返回原体验 ↗</a>`;
  document.querySelector('.observation-panel')!.prepend(panel);
  const $=<T extends HTMLElement>(id:string)=>panel.querySelector<T>(`#${id}`)!;
  const select=$<HTMLSelectElement>('gamepad-device'),enable=$<HTMLButtonElement>('gamepad-enable'),pause=$<HTMLButtonElement>('gamepad-pause');
  const normal=new URL(location.href);normal.searchParams.delete('gamepad');$<HTMLAnchorElement>('gamepad-leave').href=normal.href;
  const setText=(id:string,text:string)=>{const node=$(id);if(node.textContent!==text)node.textContent=text;};
  let padList:TestPad[]=[],deviceKey='uninitialized',lastUi=-Infinity,lastX=0,lastY=0;
  let waitingForPad=false,startError='';
  let jointCommanded=false,viewMoved=false,resetPending=false,jointConfirmed=false,resetConfirmed=false;
  let jointBaseline=0,resetBaseline=0;
  const pads=():TestPad[]=>{try{return [...(navigator.getGamepads?.()??[])].filter((pad):pad is Gamepad=>Boolean(pad?.connected));}catch{return [];}};
  const halt=()=>{waitingForPad=false;startError='';input.suspend();options.demo.stop();lastUi=-Infinity;setText('gamepad-status','输入已暂停 · 回到此页面后点击“启用手柄”。');enable.disabled=false;pause.disabled=true;select.disabled=false;};
  const visibility=()=>{if(document.hidden)halt();};
  function devices(all:TestPad[]):void {
    const key=all.map(p=>`${p.index}:${p.id}:${p.mapping}:${p.axes.length}:${p.buttons.length}`).join('|');
    if(key===deviceKey)return;deviceKey=key;const previous=select.value;select.replaceChildren();
    for(const pad of all){const option=document.createElement('option');option.value=String(pad.index);option.textContent=`${pad.index+1} · ${pad.id}`;option.disabled=!supportsTestPad(pad);select.append(option);}
    if(!all.length){const option=document.createElement('option');option.textContent='尚未检测到 · 点此页面并按手柄 A 键';option.value='';select.append(option);}
    const prior=all.find(p=>String(p.index)===previous&&supportsTestPad(p));
    const preferred=prior??all.find(p=>p.id==='Xbox Bluetooth Gamepad (Vendor: 045e Product: 02e0)'&&supportsTestPad(p))??all.find(p=>supportsTestPad(p));
    select.value=preferred?String(preferred.index):'';
  }
  function tryStart(all:TestPad[]):void {
    if(!all.length)return;
    // Rebuild the picker before reading it: the device may first appear between
    // the last UI refresh and this click or while the visitor presses A.
    devices(all);
    const pad=all.find(p=>String(p.index)===select.value);
    if(!pad||!input.arm(pad)){
      waitingForPad=false;startError='已检测到手柄，但当前布局尚未校准 · 请核对所选设备或连接模式。';return;
    }
    waitingForPad=false;
    if(!options.demo.begin()){input.suspend();startError='右肘关节不可用，请重新加载模型。';return;}
    jointBaseline=options.demo.read().angle;jointCommanded=false;
    options.front();lastUi=-Infinity;
  }
  enable.addEventListener('click',()=>{
    startError='';waitingForPad=true;lastUi=-Infinity;padList=pads();tryStart(padList);
  });
  pause.addEventListener('click',halt);
  select.addEventListener('change',()=>{halt();lastUi=-Infinity;});
  $('gamepad-reset').addEventListener('click',()=>{options.demo.reset();lastUi=-Infinity;});
  window.addEventListener('blur',halt);document.addEventListener('visibilitychange',visibility);
  const onDisconnected=()=>{if(input.active&&!pads().some(p=>String(p.index)===select.value))halt();};
  window.addEventListener('gamepaddisconnected',onDisconnected);
  return {
    update(delta,time):boolean {
      padList=pads();const focused=document.hasFocus()&&!document.hidden;
      if(waitingForPad){if(focused)tryStart(padList);else halt();}
      const wasActive=input.active;
      const command=input.update(padList,delta,focused);
      if(wasActive&&!input.active)options.demo.stop();
      lastX=command.x;lastY=command.y;
      let cameraMoved=false;
      if(command.reset){resetBaseline=options.demo.read().angle;resetPending=resetBaseline>3;options.demo.reset();}
      else if(command.jointDegrees){if(!jointCommanded){jointBaseline=options.demo.read().angle;jointCommanded=true;}options.demo.move(command.jointDegrees);}
      if(command.front){options.front();cameraMoved=true;}
      else if(command.orbitRadians){options.orbit(command.orbitRadians);viewMoved=true;cameraMoved=true;}
      const actual=options.demo.read();
      if(jointCommanded&&Math.abs(actual.angle-jointBaseline)>3)jointConfirmed=true;
      if(resetPending&&actual.angle<1&&resetBaseline>3){resetConfirmed=true;resetPending=false;}
      if(time-lastUi>=100){
        lastUi=time;devices(padList);
        const pad=padList.find(p=>String(p.index)===select.value);
        setText('gamepad-device-info',pad?`${pad.mapping==='standard'?'标准布局':'实测蓝牙布局'} · ${pad.axes.length} 轴通道 / ${pad.buttons.length} 按键通道`:'浏览器需要页面聚焦和一次实体按键操作才能读取手柄。');
        const status=waitingForPad?'waiting':startError?'error':command.status;
        const states={paused:'输入已暂停 · 点击“启用手柄”继续。',disconnected:'手柄已断开 · 重连后重新启用。',neutral:'先松开左摇杆和 A/B 键，再开始。',ready:'已接通 · 现在可以用左摇杆操控 G1。',invalid:'输入布局变化或数据无效 · 暂停并重新校准。',waiting:'正在等待手柄 · 保持此页面打开，按一下手柄 A 键唤醒；识别后自动接通，无需重复点击。',error:startError};
        setText('gamepad-status',states[status]);panel.dataset.status=status;
        setText('gamepad-enable',waitingForPad?'等待手柄…':'启用手柄');
        enable.disabled=input.active||waitingForPad;pause.disabled=!input.active&&!waitingForPad;select.disabled=input.active;
        setText('gamepad-angle',`${actual.angle.toFixed(1)}°`);
        setText('gamepad-readout',`左摇杆 X ${lastX.toFixed(2)} / Y ${lastY.toFixed(2)} · 目标 ${actual.target.toFixed(1)}°`);
        const checks=[['joint',jointConfirmed,'模型关节已响应'],['view',viewMoved,'视角已响应'],['reset',resetConfirmed,'A 键复位已响应']] as const;
        for(const [id,done,label] of checks){const node=$(`gamepad-check-${id}`);node.dataset.done=String(done);setText(node.id,`${done?'✓':'○'} ${label}`);}
      }
      return cameraMoved;
    },
    dispose():void {halt();window.removeEventListener('blur',halt);document.removeEventListener('visibilitychange',visibility);window.removeEventListener('gamepaddisconnected',onDisconnected);panel.remove();style.remove();delete document.body.dataset.gamepadTest;},
  };
}
