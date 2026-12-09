import {Vector3} from 'three';
import {TargetPoseView} from './target-pose-view';
import type {MotionChallenge} from './motion-challenges';
import type {PoseChain} from './pose-chain';
import type {SafetyAnalyzer,SafetySnapshot} from './safety-analysis';
import {inspectKeyframes,keyframeDuration,mirrorJoint,sampleKeyframes,WORK_STORAGE,type JointAngles,type Keyframe} from './student-motion';

export const SQUAT:JointAngles={
  left_hip_pitch_joint:-22,left_knee_joint:45,left_ankle_pitch_joint:-23,
  right_hip_pitch_joint:-22,right_knee_joint:45,right_ankle_pitch_joint:-23,
};
const BOW={waist_pitch_joint:23,left_elbow_joint:18,right_elbow_joint:18};
const REACH={right_shoulder_pitch_joint:-42,right_elbow_joint:62,right_wrist_pitch_joint:12};
const SUPPORT={left_hip_pitch_joint:-27,left_knee_joint:55,left_ankle_pitch_joint:-15,right_hip_pitch_joint:-6,right_ankle_pitch_joint:6,right_hip_roll_joint:12,right_ankle_roll_joint:-12};
const UNSTABLE_TRANSITION:readonly JointAngles[]=[
  {left_hip_pitch_joint:-23,left_knee_joint:57,left_ankle_pitch_joint:-15,right_hip_pitch_joint:-18,
    right_ankle_pitch_joint:16,right_hip_roll_joint:6,right_ankle_roll_joint:-10,waist_roll_joint:12,
    waist_pitch_joint:-4,left_shoulder_pitch_joint:-8,right_shoulder_pitch_joint:-18},
  {left_hip_pitch_joint:-25,left_knee_joint:51,left_ankle_pitch_joint:-15,right_hip_pitch_joint:-8,
    right_ankle_pitch_joint:6,right_hip_roll_joint:14,right_ankle_roll_joint:-12,waist_pitch_joint:-20,
    left_shoulder_pitch_joint:-14,right_shoulder_pitch_joint:-38},
];
const BLOCKS=[
  ['抬小臂',{right_elbow_joint:55}],
  ['侧抬右臂',{right_shoulder_pitch_joint:-16,right_shoulder_roll_joint:-37,right_elbow_joint:48}],
  ['双手递物',{left_shoulder_pitch_joint:-35,right_shoulder_pitch_joint:-35,left_elbow_joint:55,right_elbow_joint:55}],
  ['伸手指路',REACH],['鞠躬',BOW],
  ['转身',{waist_yaw_joint:28,left_shoulder_pitch_joint:-24}],
  ['协同下蹲',SQUAT],['抬腿',SUPPORT],
] as const;
export const ENGINEERING_TASKS=[
  {id:'limit',title:'机械限位',brief:'把左膝调到机械上限，比较机械范围与当前调节范围。',angles:{left_knee_joint:165}},
  {id:'reach',title:'末端到点',brief:'让右手到达虚线末端。肩、肘、腕可以用不同组合。',angles:REACH},
  {id:'bow',title:'鞠躬不倒',brief:'向前俯腰致意，同时让质心留在支撑范围内。',angles:BOW},
  {id:'squat',title:'协同下蹲',brief:'双膝屈伸，调整髋与踝，让两只脚保持接地。',angles:SQUAT},
  {id:'support',title:'单脚支撑',brief:'抬离左脚，将质心投影移到右脚的支撑区域内。',angles:SUPPORT},
  {id:'transition',title:'关键帧过渡',brief:'至少录制三帧不同姿势，检查过渡全过程的支撑与碰撞。',angles:{}},
] as const;
const DEPTHS={
  basic:{angle:12,reach:.05,margin:.01},
  intermediate:{angle:8,reach:.03,margin:.02},
  engineering:{angle:5,reach:.02,margin:.03},
};

export class StudentWorkbench {
  active=false;
  playing=false;
  mirror=false;
  blockJoints:string[]=[];
  private taskIndex=0;
  private tab='tasks';
  private frames:Keyframe[]=[];
  private issues:ReturnType<typeof inspectKeyframes>=[];
  private elapsed=0;
  private checked=false;
  private result='';
  private lastUpdate=0;
  private rows=new Map<string,HTMLButtonElement>();
  private readonly target:TargetPoseView;
  private readonly node=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id)! as T;
  get task(){return ENGINEERING_TASKS[this.taskIndex];}
  private get tolerance(){return DEPTHS[this.node<HTMLSelectElement>('student-depth').value as keyof typeof DEPTHS];}
  constructor(private readonly pose:PoseChain,private readonly safety:SafetyAnalyzer,scene:ConstructorParameters<typeof TargetPoseView>[0],private readonly labels:Record<string,string>,private readonly choose:(joint:string)=>void,private readonly moved:()=>void){
    this.target=new TargetPoseView(scene,pose);
    const n=this.node;
    for(const [index,task] of ENGINEERING_TASKS.entries())n<HTMLSelectElement>('student-task').add(new Option(`${index+1} · ${task.title}`,String(index)));
    n<HTMLSelectElement>('student-task').onchange=()=>{this.taskIndex=Number(n<HTMLSelectElement>('student-task').value);this.result='';this.showTab(this.task.id==='transition'?'frames':'tasks');this.refreshTask();};
    n('student-depth').onchange=()=>{this.result='';this.refreshTask();};
    n('student-target').onclick=()=>{const toggle=n('student-target');toggle.setAttribute('aria-pressed',String(toggle.getAttribute('aria-pressed')!=='true'));this.refreshTarget();};
    for(const button of n('student-tabs').querySelectorAll('button'))button.onclick=()=>this.showTab(button.dataset.tab!);
    n('student-mirror').onclick=()=>{this.mirror=!this.mirror;n('student-mirror').setAttribute('aria-pressed',String(this.mirror));};
    for(const [name,angles] of BLOCKS){
      const button=document.createElement('button');button.type='button';button.textContent=name;
      button.onclick=()=>{
        this.stop();this.choose(Object.keys(angles)[0]);
        if(!n<HTMLInputElement>('student-overlay').checked)this.pose.reset();
        const goals:JointAngles={...angles};
        if(this.mirror)for(const [joint,angle] of Object.entries(angles)){
          const mirrored=mirrorJoint(joint,angle);
          if(mirrored&&goals[mirrored[0]]===undefined)goals[mirrored[0]]=mirrored[1];
        }
        this.blockJoints=Object.keys(goals);
        for(const [joint,angle] of Object.entries(goals))this.pose.setControlledJoint(joint,angle);
        for(const node of n('student-blocks').querySelectorAll('button'))node.setAttribute('aria-pressed',String(node===button));
        this.moved();
      };
      n('student-blocks').append(button);
    }
    n('student-preview').onclick=()=>{this.stop();this.pose.demonstratePose(this.reference());this.moved();};
    n('student-submit').onclick=()=>{this.result=this.evaluate();n('student-result').textContent=this.result;};
    n('student-record').onclick=()=>{
      if(this.frames.length>=6)return;
      this.stop();
      this.frames.push({angles:this.pose.getPerformancePose(),seconds:.8,curve:'smooth'});
      this.invalidate();this.renderFrames();
    };
    n('student-example').onclick=()=>{
      if(this.frames.length)return;
      this.frames=[UNSTABLE_TRANSITION[0],UNSTABLE_TRANSITION[1],UNSTABLE_TRANSITION[0]]
        .map(angles=>({angles:{...angles},seconds:.8,curve:'linear'}));
      this.invalidate();this.renderFrames();this.check();
    };
    n('student-check').onclick=()=>{
      if(this.playing){this.stop();return;}
      if(!this.check())return;
      this.elapsed=0;this.playing=true;
      n('student-check').textContent='停止播放';
    };
    n('student-save').onclick=()=>{
      if(!this.check()||this.issues.length){n('student-frame-result').textContent='请先修正标出的区间，再保存作品。';return;}
      try{
        localStorage.setItem(WORK_STORAGE,JSON.stringify(this.frames));n('student-frame-result').textContent='作品已保存。打开 04 驾驶的自由练习，锁定站立后即可播放。';
      }catch{n('student-frame-result').textContent='浏览器无法保存作品。';}
    };
    this.refreshTask();this.renderFrames();
  }
  setActive(active:boolean):void{
    if(active===this.active)return;
    this.active=active;
    this.node('student-workbench').hidden=!active;
    if(active){this.refreshTask();return;}
    this.stop();this.blockJoints=[];this.target.hide();this.node('student-slider-target').hidden=true;
  }
  private showTab(tab:string):void{
    this.tab=tab;
    for(const button of this.node('student-tabs').querySelectorAll('button'))button.setAttribute('aria-pressed',String(button.dataset.tab===tab));
    for(const panel of this.node('student-workbench').querySelectorAll<HTMLElement>('[data-workbench]'))panel.hidden=panel.dataset.workbench!==tab;
    this.refreshTarget();
  }
  private reference():JointAngles{
    if(this.task.id==='limit')return {left_knee_joint:this.pose.joints.get('left_knee_joint')!.upper};
    return {...this.task.angles};
  }
  private refreshTask():void{
    this.node('student-brief').textContent=this.task.brief;
    this.node('student-result').textContent=this.result;
    this.rows.clear();
    for(const name of Object.keys(this.reference())){
      const button=document.createElement('button');
      button.type='button';button.dataset.joint=name;
      button.onclick=()=>this.choose(name);
      this.rows.set(name,button);
    }
    this.refreshTarget();
    this.updateReading();
  }
  private refreshTarget():void{
    if(!this.active||this.tab!=='tasks'||this.node('student-target').getAttribute('aria-pressed')!=='true'||this.task.id==='transition'){this.target.hide();return;}
    this.target.show({joints:Object.entries(this.reference()).map(([name,angle])=>({name,angle}))} as MotionChallenge);
  }
  private updateReading():void{
    const values=[...this.rows].map(([name,button])=>({name,button,angle:this.pose.getAngle(name),goal:this.reference()[name]}))
      .sort((a,b)=>Math.abs(b.goal-b.angle)-Math.abs(a.goal-a.angle));
    const list=this.node('student-deviations');
    for(const [index,{name,button,angle,goal}] of values.entries()){
      const change=goal-angle,delta=Math.round(change);
      const copy=`${this.labels[name]??name}　${Math.round(angle)}° → ${Math.round(goal)}°　${delta<0?'减小':'增加'} ${Math.abs(delta)}°`;
      if(button.textContent!==copy)button.textContent=copy;
      const pressed=String(this.node<HTMLSelectElement>('joint-select').value===name);
      if(button.getAttribute('aria-pressed')!==pressed)button.setAttribute('aria-pressed',pressed);
      if(list.children[index]!==button)list.insertBefore(button,list.children[index]??null);
    }
    for(const child of [...list.children])if(!values.some(value=>value.button===child))child.remove();
    const first=values[0];
    const next=this.node('student-next-action');
    const active=this.node<HTMLSelectElement>('joint-select').value,goal=this.reference()[active];
    const target=this.node('student-slider-target');
    target.hidden=this.tab!=='tasks'||goal===undefined;
    if(!target.hidden){
      const difference=Math.round(goal-this.pose.getAngle(active));
      const label='目标 '+Math.round(goal)+'° · '+(difference===0?'已对齐':difference<0?'减小 '+Math.abs(difference)+'°':'增加 '+difference+'°');
      if(target.textContent!==label)target.textContent=label;
    }
    const copy=this.tab==='frames'?'录制 → 检查过渡 → 保存':this.tab==='blocks'?'选积木 → 微调 → 镜像或叠加':first&&Math.abs(first.goal-first.angle)>this.tolerance.angle?`② 先调 ${this.labels[first.name]} · ${Math.round(first.goal-first.angle)}°`:'② 核对姿态与质心';
    if(next.textContent!==copy)next.textContent=copy;
  }
  private issue(snapshot:SafetySnapshot):string{
    if(snapshot.balance.state==='outside')return '质心越界';
    if(snapshot.overlapCollision)return snapshot.overlapCollision.label+'重叠';
    return '';
  }
  private evaluate():string{
    if(this.pose.animating||this.playing)return '等待示范或关节动作结束后再评估。';
    const goal=this.reference(),snapshot=this.safety.evaluate(),tolerance=this.tolerance;
    const matches=(name:string)=>Math.abs(this.pose.getAngle(name)-goal[name])<=tolerance.angle;
    if(this.task.id==='limit')return Math.abs(this.pose.getAngle('left_knee_joint')-goal.left_knee_joint)<.6?'通过 · 已到达左膝机械上限。':'继续调节左膝，核对滑块上限与三维限位弧。';
    if(this.task.id==='reach'){
      const hand=this.pose.model.getObjectByName('right_rubber_hand')!;
      const current=hand.getWorldPosition(new Vector3());
      const target=this.pose.previewPose(goal,()=>hand.getWorldPosition(new Vector3()));
      const error=current.distanceTo(target);
      return `${error<=tolerance.reach&&!snapshot.overlapCollision?'通过':'继续调整'} · 手掌误差 ${(error*100).toFixed(1)} / ${tolerance.reach*100} cm${snapshot.overlapCollision?' · 有碰撞':''}。`;
    }
    if(this.task.id==='transition')return this.check()&&!this.issues.length?'通过 · 采样范围内支撑稳定，未见碰撞。':'请录制不同姿态并修正过渡警告。';
    const stable=snapshot.balance.marginMeters>=tolerance.margin&&!this.issue(snapshot);
    const requirement=this.task.id==='bow'?matches('waist_pitch_joint'):this.task.id==='squat'?
      matches('left_knee_joint')&&matches('right_knee_joint')&&snapshot.supportMode==='double':snapshot.supportMode==='single';
    return `${stable&&requirement?'通过':'继续调整'} · 裕度 ${(snapshot.balance.marginMeters*100).toFixed(1)} / ${tolerance.margin*100} cm · ${snapshot.supportMode==='double'?'双脚支撑':snapshot.supportMode==='single'?'单脚支撑':'没有支撑'}${snapshot.overlapCollision?' · 有碰撞':''}。`;
  }
  advice(snapshot:SafetySnapshot,current:JointAngles):string{
    if(snapshot.balance.state!=='outside'||!this.active)return '';
    const candidates=Object.entries(current).filter(([name,angle])=>this.labels[name]&&Math.abs(angle)>=3)
      .sort((a,b)=>Math.abs(b[1])-Math.abs(a[1])).slice(0,8);
    let best:{name:string;change:number;margin:number}|undefined;
    for(const [name,angle] of candidates){
      const change=-Math.sign(angle)*Math.min(15,Math.abs(angle));
      const margin=this.pose.previewPose({...current,[name]:angle+change},()=>{
        const balance=this.safety.evaluate().balance;
        return balance.state==='outside'?-balance.marginMeters:balance.marginMeters;
      });
      if(margin>-snapshot.balance.marginMeters+.001&&(!best||margin>best.margin))best={name,change,margin};
    }
    this.safety.evaluate();
    return best?`${this.labels[best.name]}向零位收回 ${Math.abs(Math.round(best.change))}°，可以改善支撑。`:'先把脚掌放回地面，再检查髋与踝。';
  }
  private invalidate():void{this.checked=false;this.issues=[];this.node('student-frame-result').textContent='';}
  private check():boolean{
    const output=this.node('student-frame-result');
    if(this.frames.length<3||!this.frames.slice(1).some((frame,i)=>Object.entries(frame.angles).some(([joint,angle])=>Math.abs(angle-(this.frames[i].angles[joint]??0))>=3))){
      output.textContent='至少录制 3 帧，且相邻帧至少有一组关节变化。';return false;
    }
    if(!this.checked){
      this.issues=inspectKeyframes(this.frames,angles=>this.pose.previewPose(angles,()=>this.issue(this.safety.evaluate())));
      this.safety.evaluate();this.checked=true;
    }
    output.textContent=this.issues.length?this.issues.map(issue=>`${issue.start.toFixed(2)}–${issue.end.toFixed(2)} s ${issue.reason}`).join(' · '):'通过 · 每 50 ms 检查质心与碰撞（静态近似）。';
    this.renderFrames();return true;
  }
  private renderFrames():void{
    const list=this.node('student-frames');list.replaceChildren();
    let elapsed=0;
    for(const [index,frame] of this.frames.entries()){
      const row=document.createElement('div'),jump=document.createElement('button'),remove=document.createElement('button');
      jump.textContent=`K${index+1}`;jump.onclick=()=>{this.stop();this.pose.applyPerformancePose(frame.angles);this.moved();};
      remove.textContent='移除';remove.setAttribute('aria-label',`移除第 ${index+1} 帧`);
      remove.onclick=()=>{this.stop();this.frames.splice(index,1);this.invalidate();this.renderFrames();};
      row.append(jump);
      if(index){
        const from=elapsed;elapsed+=frame.seconds;
        if(this.issues.some(issue=>issue.start<=elapsed&&issue.end>=from))row.dataset.unsafe='true';
        const time=document.createElement('input'),curve=document.createElement('select');
        time.type='number';time.min='.2';time.max='4';time.step='.1';time.value=String(frame.seconds);
        time.setAttribute('aria-label',`第 ${index} 段时长（秒）`);
        time.onchange=()=>{this.stop();frame.seconds=Math.max(.2,Math.min(4,time.valueAsNumber||.8));time.value=String(frame.seconds);this.invalidate();this.clearMarks();};
        curve.add(new Option('线性','linear'));curve.add(new Option('平滑','smooth'));curve.value=frame.curve;
        curve.setAttribute('aria-label',`第 ${index} 段插值`);
        curve.onchange=()=>{this.stop();frame.curve=curve.value==='linear'?'linear':'smooth';this.invalidate();this.clearMarks();};
        row.append(time,curve);
      }
      row.append(remove);list.append(row);
    }
    this.node<HTMLButtonElement>('student-record').disabled=this.frames.length>=6;
    this.node<HTMLButtonElement>('student-example').hidden=this.frames.length>0;
    this.node<HTMLButtonElement>('student-save').disabled=this.frames.length<3;
    this.node<HTMLButtonElement>('student-check').disabled=this.frames.length<3;
  }
  private clearMarks():void{for(const row of this.node('student-frames').children)row.removeAttribute('data-unsafe');}
  stop():void{this.playing=false;this.node('student-check').textContent='播放检查';}
  update(delta:number,snapshot:SafetySnapshot):boolean{
    if(!this.active)return false;
    if(performance.now()-this.lastUpdate>125){
      this.lastUpdate=performance.now();this.updateReading();
    }
    if(!this.playing)return false;
    this.elapsed=Math.min(keyframeDuration(this.frames),this.elapsed+delta);
    this.pose.applyPerformancePose(sampleKeyframes(this.frames,this.elapsed));
    this.node('student-time').textContent=`${this.elapsed.toFixed(2)} / ${keyframeDuration(this.frames).toFixed(2)} s${this.issue(snapshot)?' · '+this.issue(snapshot):''}`;
    if(this.elapsed>=keyframeDuration(this.frames))this.stop();
    return true;
  }
  dispose():void{this.target.dispose();}
}
