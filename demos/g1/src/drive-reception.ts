import type {DriveMode} from './drive-config';
import type {DriveActionId} from './drive-actions';

const positions=[{x:.1,z:-2.75},{x:1.47,z:-2.65},{x:-1.25,z:-2.45}];
const requests=[
  {id:'directions',title:'问路',speech:'工业实验室怎么走？',action:'invite',reply:'请用邀请指引，再带我到实验室门口。'},
  {id:'group',title:'团体参观',speech:'我们是来参观的。',action:'bow',reply:'请面向我们三位，鞠躬致意。'},
  {id:'teacher',title:'想握手的老师',speech:'你好，我想和 G1 握个手。',action:'handshake',reply:'请先让横穿的游客通过，再锁定站立、伸手握手。'},
] as const;
export const RECEPTION_DEPTHS={
  basic:{label:'基础',min:.7,max:1.4,degrees:20},
  intermediate:{label:'进阶',min:.8,max:1.2,degrees:15},
  engineering:{label:'工程',min:.9,max:1.1,degrees:10},
} as const;
export type ReceptionDepth=keyof typeof RECEPTION_DEPTHS;
export const RECEPTION_CONFIG={
  destination:{x:3.7,z:1.35,radius:.75},
  obstacle:{id:'接待展台',x:-.34,z:-1.4,width:.68,depth:.6},
  settledSpeed:.045,settledAngular:.12,tooClose:.6,followSpeed:.5,followGap:2,
} as const;
export type ReceptionStep='approach'|'respond'|'guide'|'report'|'complete';
type Point={x:number;z:number};
interface Observation extends Point {
  running:boolean;paused:boolean;experience:string;mode:DriveMode;body:string;
  yaw:number;speed:number;angular:number;needsNeutral:boolean;gesture:DriveActionId|null;
  seconds:number;touches:number;falls:number;
}
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);
const deg=Math.PI/180;

export class DriveReception {
  depth:ReceptionDepth='intermediate';
  step:ReceptionStep='approach';
  index=0;
  visitor:Point={...positions[0]};
  headingError=0;
  range=0;
  speed=0;
  angular=0;
  notice='';
  wrongResponses=0;
  elapsed=0;
  guideGap=0;
  private sequence=[...requests];
  private sites=[...positions];
  private startSeconds=0;
  private startContacts=0;
  private startFalls=0;
  private candidate:DriveActionId|null=null;
  private parkedRange=0;
  private parkedHeading=0;
  private guideSpeedSum=0;
  private guideTime=0;
  private dropouts=0;
  private dropped=false;
  private crossingTime=0;
  private trail:Point[]=[];
  private trailHead=0;
  readonly reports:Array<{title:string;range:number;heading:number;wrong:number;speed:number;dropouts:number;contacts:number;seconds:number;score:number;points:Record<string,number>}>=[];
  constructor(private readonly random=Math.random){this.reset();}
  get request(){return this.sequence[this.index];}
  get tolerance(){return RECEPTION_DEPTHS[this.depth];}
  get target(){return this.step==='guide'?RECEPTION_CONFIG.destination:{...this.visitor,radius:this.tolerance.max};}
  get score(){return this.reports.length?Math.round(this.reports.reduce((sum,r)=>sum+r.score,0)/this.reports.length):0;}
  get settled(){return this.speed<RECEPTION_CONFIG.settledSpeed&&this.angular<RECEPTION_CONFIG.settledAngular;}
  get facing(){return Math.abs(this.headingError)<=this.tolerance.degrees*deg;}
  get inRange(){return this.range>=this.tolerance.min&&this.range<=this.tolerance.max;}
  get crossing(){
    if(this.request.id!=='teacher'||this.step!=='approach'||this.crossingTime>=3)return null;
    const t=Math.min(this.crossingTime/3,1);
    return {x:this.visitor.x-1.05+t*2.1,z:this.visitor.z+1.28};
  }
  get people():Point[]{
    return this.request.id==='group'?[this.visitor,{x:this.visitor.x-.46,z:this.visitor.z},{x:this.visitor.x+.46,z:this.visitor.z}]:[this.visitor];
  }
  reset():void{
    this.sequence=this.shuffle(requests);
    this.sites=this.shuffle(positions);
    this.index=0;
    this.reports.length=0;
    this.beginVisitor(0,0,0);
  }
  private shuffle<T>(items:readonly T[]):T[]{
    const copy=[...items];
    for(let i=copy.length-1;i>0;i--){
      const j=Math.floor(this.random()*(i+1));
      [copy[i],copy[j]]=[copy[j],copy[i]];
    }
    return copy;
  }
  private beginVisitor(seconds:number,contacts:number,falls:number):void{
    this.step='approach';
    this.visitor={...this.sites[this.index]};
    this.startSeconds=seconds;
    this.startContacts=contacts;
    this.startFalls=falls;
    this.elapsed=this.wrongResponses=this.guideTime=this.guideSpeedSum=this.dropouts=this.crossingTime=this.guideGap=0;
    this.dropped=false;
    this.candidate=null;
    this.notice='';
    this.trail=[];
    this.trailHead=0;
  }
  next(s:Observation):void{
    if(this.step!=='report')return;
    if(this.index===this.sequence.length-1){this.step='complete';return;}
    this.index++;
    this.beginVisitor(s.seconds,s.touches,s.falls);
  }
  private ready(s:Observation):boolean{
    return s.experience==='reception'&&s.running&&!s.paused&&s.body==='upright'&&!s.needsNeutral;
  }
  private read(s:Observation):void{
    this.range=distance(s,this.visitor);
    const error=Math.atan2(this.visitor.x-s.x,this.visitor.z-s.z)-s.yaw;
    this.headingError=Math.atan2(Math.sin(error),Math.cos(error));
    this.speed=s.speed;
    this.angular=Math.abs(s.angular);
  }
  update(dt:number,s:Observation):void{
    if(s.experience!=='reception')return;
    dt=Math.max(0,Math.min(.1,dt));
    this.read(s);
    if(this.step==='report'||this.step==='complete'||!s.running||s.paused)return;
    this.elapsed=s.seconds-this.startSeconds;
    if(this.request.id==='teacher'&&this.step==='approach')this.crossingTime+=dt;
    if(!this.ready(s)){this.cancelAction();return;}
    if(this.step==='guide'){this.follow(dt,s);return;}
    const aligned=this.inRange&&this.facing&&this.settled;
    if(this.step==='respond'&&!aligned){
      this.step='approach';
      this.cancelAction();
      this.notice='停靠条件变化，请回到距离带并面向游客。';
    }
    const groupVisible=this.request.id!=='group'||this.people.every(person=>{
      const error=Math.atan2(person.x-s.x,person.z-s.z)-s.yaw;
      return Math.abs(Math.atan2(Math.sin(error),Math.cos(error)))<=42*deg;
    });
    if(this.step==='approach'&&aligned&&groupVisible&&['locomotion','stand'].includes(s.mode)&&!s.gesture){
      if(this.request.id==='teacher'&&this.crossingTime<3){this.notice='请停稳，等横穿的游客通过。';return;}
      this.step='respond';
      this.parkedRange=this.range;
      this.parkedHeading=Math.abs(this.headingError/deg);
      this.notice='停靠通过。锁定站立后，选择符合需求的回应。';
    }
  }
  cancelAction():void{this.candidate=null;}
  startAction(action:DriveActionId,s:Observation):void{
    this.read(s);
    if(this.step!=='respond'||!this.ready(s)||s.mode!=='stand'||!this.inRange||!this.facing||!this.settled)return;
    if(action!==this.request.action){this.wrongResponses++;this.notice=this.request.reply;return;}
    this.candidate=action;
  }
  finishAction(action:DriveActionId,s:Observation):void{
    this.read(s);
    if(this.candidate!==action||this.step!=='respond'||!this.ready(s)||s.mode!=='stand'||s.gesture!==action||!this.inRange||!this.facing||!this.settled)return;
    this.candidate=null;
    if(action==='invite'){
      this.step='guide';
      this.trail=[{x:s.x,z:s.z}];
      this.notice='谢谢！请带我到工业实验室门口。';
    }else this.finish(s);
  }
  private follow(dt:number,s:Observation):void{
    if(distance(s,this.trail[this.trail.length-1])>=.12)this.trail.push({x:s.x,z:s.z});
    this.guideGap=distance(s,this.visitor);
    if(this.guideGap>.85){
      let budget=Math.min(this.guideGap-.85,dt*RECEPTION_CONFIG.followSpeed);
      while(budget>0&&this.trailHead<this.trail.length){
        const next=this.trail[this.trailHead],gap=distance(next,this.visitor);
        const step=Math.min(gap,budget),ratio=gap?step/gap:0;
        this.visitor={x:this.visitor.x+(next.x-this.visitor.x)*ratio,z:this.visitor.z+(next.z-this.visitor.z)*ratio};
        budget-=step;
        if(step>=gap)this.trailHead++;
      }
      if(this.trailHead>32){this.trail.splice(0,this.trailHead-1);this.trailHead=1;}
    }
    this.guideGap=distance(s,this.visitor);
    const dropped=this.guideGap>RECEPTION_CONFIG.followGap||s.speed>RECEPTION_CONFIG.followSpeed+.01;
    if(dropped&&!this.dropped)this.dropouts++;
    this.dropped=dropped;
    this.notice=dropped?'游客：慢一点，我快跟不上了。':'游客正在跟随，请在实验室门口停稳。';
    if(s.speed>.02){this.guideSpeedSum+=s.speed*dt;this.guideTime+=dt;}
    if(this.settled&&distance(s,RECEPTION_CONFIG.destination)<=RECEPTION_CONFIG.destination.radius&&this.guideGap<=1.1)this.finish(s);
  }
  private finish(s:Observation):void{
    const contacts=s.touches-this.startContacts,falls=s.falls-this.startFalls;
    const points={
      parking:Math.max(0,Math.round(20-Math.abs(this.parkedRange-1)*18)),
      heading:Math.round(20-6*this.parkedHeading/this.tolerance.degrees),
      response:Math.max(0,20-this.wrongResponses*5),
      practical:this.request.id==='directions'?Math.max(0,20-6*this.dropouts):Math.max(0,20-5*falls-4*contacts),
      collision:Math.max(0,10-4*contacts),
      time:Math.max(0,10-Math.floor(Math.max(0,this.elapsed-30)/3)),
    };
    this.reports.push({title:this.request.title,range:this.parkedRange,heading:this.parkedHeading,wrong:this.wrongResponses,speed:this.guideTime?this.guideSpeedSum/this.guideTime:0,dropouts:this.dropouts,contacts,seconds:this.elapsed,score:Object.values(points).reduce((a,b)=>a+b,0),points});
    this.step='report';
  }
}
