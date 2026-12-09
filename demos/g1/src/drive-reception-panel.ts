import {DriveFeedback} from './drive-feedback';
import {RECEPTION_CONFIG,type ReceptionDepth} from './drive-reception';
import type {DriveState} from './drive-state';
import type {DriveStatus} from './drive-panel';
import type {DriveCommand} from './drive-config';
import {actionInfo} from './drive-actions';

const actions=['wave','bow','invite','handshake'] as const;
export class DriveReceptionPanel {
  private readonly f=new DriveFeedback();
  private current?:DriveState;
  private primary:Partial<DriveCommand>={mode:'stand'};
  private nodes=new Map<string,HTMLElement>();
  private node<T extends HTMLElement=HTMLElement>(id:string):T{
    let node=this.nodes.get(id);
    if(!node){node=document.getElementById(id)!;this.nodes.set(id,node);}
    return node as T;
  }
  constructor(send:(c:Partial<DriveCommand>)=>void){
    this.node('reception-primary').addEventListener('click',()=>send(this.primary));
    this.node('reception-next').addEventListener('click',()=>{const state=this.current;if(state?.running&&!state.paused)state.reception.next(state);});
    this.node<HTMLSelectElement>('reception-depth').addEventListener('change',event=>{
      if(this.current)this.current.reception.depth=(event.target as HTMLSelectElement).value as ReceptionDepth;
    });
    for(const action of actions)this.node('reception-'+action).addEventListener('click',()=>send({actionSelect:action,actionTrigger:action}));
    this.node('reception-speed').addEventListener('click',()=>send({speedMode:this.current?.speedMode==='slow'?'fast':'slow'}));
  }
  render(s:DriveState,status:DriveStatus):void{
    this.current=s;
    const r=s.reception,f=this.f,n=this.node.bind(this),active=s.experience==='reception';
    f.property(n('reception-panel'),'hidden',!active);
    f.attribute(document.body,'data-reception-step',active?r.step:'');
    if(!active){f.property(n('reception-directions'),'hidden',true);return;}
    const text=(id:string,copy:string)=>f.property(n(id),'textContent',copy);
    const enabled=s.running&&!s.paused,ready=enabled&&s.body==='upright'&&!s.gesture;
    const report=r.step==='report'||r.step==='complete',guide=r.step==='guide';
    const needStand=r.step==='respond'&&s.mode!=='stand';
    const needWalk=['approach','guide'].includes(r.step)&&s.mode!=='locomotion';
    const recover=s.body==='fallen';
    const titles={approach:'选择路线，靠近并停稳',respond:'锁定站立，选择回应',guide:'带游客到工业实验室门口',report:'本位游客接待记录',complete:'本轮接待完成'};
    text('reception-step',`第 ${r.index+1} / 3 位 · ${r.request.title}`);
    text('reception-title',titles[r.step]);
    text('reception-speech',r.request.speech);
    text('reception-distance',`${r.range.toFixed(2)} m · ${r.tolerance.min}–${r.tolerance.max} m`);
    text('reception-angle',`${Math.round(Math.abs(r.headingError)*180/Math.PI)}° · ≤ ${r.tolerance.degrees}°`);
    text('reception-velocity',`${r.speed.toFixed(3)} m/s · < 0.045`);
    text('reception-turn',`${r.angular.toFixed(2)} rad/s · < 0.12`);
    for(const [id,pass] of [['distance',r.inRange],['angle',r.facing],['velocity',r.speed<RECEPTION_CONFIG.settledSpeed],['turn',r.angular<RECEPTION_CONFIG.settledAngular]] as const)
      f.attribute(n('reception-'+id).parentElement!,'data-pass',String(pass));
    f.property(n('reception-depth'),'disabled',s.running||r.index>0);
    f.property(n('reception-depth'),'value',r.depth);
    f.property(n('reception-readings'),'hidden',report||guide);
    f.property(n('reception-follow'),'hidden',!guide);
    text('reception-follow',`速度 ${r.speed.toFixed(2)} / 0.50 m/s · 间距 ${r.guideGap.toFixed(2)} / 2.00 m`);
    text('reception-live',!enabled?'点击开始，或用已连接的手柄接过任务。':recover?'起身后可以继续接待。':s.gesture?`正在${actionInfo(s.gesture).title}`:r.notice||'小地图标出游客位置。进入绿色距离带，转向游客并松开方向键。');
    this.primary=recover?{recover:true}:needStand?{mode:'stand'}:{mode:'locomotion'};
    f.property(n('reception-primary'),'hidden',report||!recover&&!needStand&&!needWalk);
    f.property(n('reception-primary'),'disabled',!enabled||Boolean(s.gesture)||!recover&&s.body!=='upright');
    text('reception-primary',recover?'起身继续':needStand?'锁定站立':'恢复行走');
    f.property(n('reception-actions'),'hidden',r.step!=='respond');
    for(const action of actions)f.property(n('reception-'+action),'disabled',!ready||s.mode!=='stand');
    const pad=status.source==='pad'&&status.armed&&status.input==='ready';
    f.property(n('reception-directions'),'hidden',report||pad);
    f.property(n('reception-speed'),'hidden',report);
    f.property(n('reception-speed'),'disabled',!ready||s.mode!=='locomotion');
    text('reception-speed',s.speedMode==='slow'?'低速 · 切换高速':'高速 · 切换低速');
    for(const button of n('reception-directions').querySelectorAll('button'))f.property(button,'disabled',!ready||s.mode!=='locomotion');
    f.property(n('reception-scorecard'),'hidden',!report);
    f.property(n('reception-next'),'hidden',r.step!=='report');
    f.property(n('reception-next'),'disabled',!enabled);
    text('reception-next',r.index<2?'接待下一位游客':'查看本轮成绩');
    const result=r.reports[r.reports.length-1];
    if(report&&result){
      text('reception-score',String(r.step==='complete'?r.score:result.score));
      const rows=[
        ['停靠',`${result.range.toFixed(2)} m · ${r.tolerance.min}–${r.tolerance.max} m`,result.points.parking,20],
        ['朝向',`${result.heading.toFixed(1)}° · ≤ ${r.tolerance.degrees}°`,result.points.heading,20],
        ['回应',`选错 ${result.wrong} 次`,result.points.response,20],
        [r.request.id==='directions'?'带路':'安全接近',r.request.id==='directions'?`均速 ${result.speed.toFixed(2)} m/s · 掉队 ${result.dropouts} 次`:`碰撞 ${result.contacts} 次`,result.points.practical,20],
        ['碰撞',`${result.contacts} 次`,result.points.collision,10],
        ['用时',`${result.seconds.toFixed(1)} s · 参考 30 s`,result.points.time,10],
      ];
      text('reception-report',r.step==='complete'?r.reports.map(item=>`${item.title} ${item.score} 分`).join(' · '):'');
      text('reception-metrics',rows.map(([name,value,points,max])=>`${name}　${value}　${points} / ${max}`).join('\n'));
    }
  }
}
