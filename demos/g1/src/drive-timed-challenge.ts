import type {DriveChallengeDefinition,DriveChallengeId,DriveChallengeStep} from './drive-challenge-config';
import {DRIVE_CONFIG} from './drive-config';
import {DRIVE_CHALLENGES} from './drive-challenge-config';

export type DriveTimedChallengePhase='ready'|'countdown'|'running'|'paused'|'complete';
export type DriveTimedChallengeResult=Readonly<{
  cause:'complete'|'timeout';
  score:number;
  completedSteps:number;
  impacts:number;
  falls:number;
  elapsed:number;
  remaining:number;
}>;
export interface DriveChallengeObservation {
  running:boolean;paused:boolean;mode:string;body:string;needsNeutral:boolean;gesture:string|null;
  x:number;z:number;yaw:number;speed:number;angular:number;distance:number;falls:number;impactCount:number;
}
const capDelta=(delta:number)=>Math.max(0,Math.min(.1,delta));
const distance=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z);
const angleDifference=(a:number,b:number)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));

export class DriveTimedChallenge {
  readonly definition:DriveChallengeDefinition;
  phase:DriveTimedChallengePhase='ready';
  countdownRemaining=3;
  elapsed=0;
  remaining:number;
  index=0;
  progress=0;
  hold=0;
  result:DriveTimedChallengeResult|null=null;
  private earned=0;
  private impacts=0;
  private falls=0;
  private lastX:number;
  private lastZ:number;
  private lastDistance=0;
  private travelled=0;
  private enteredFromWest=false;
  private readonly radius=DRIVE_CONFIG.radius;
  private pausedPhase:'running'|'countdown'='running';

  constructor(id:DriveChallengeId){
    this.definition=DRIVE_CHALLENGES[id];
    this.lastX=this.definition.spawn.x;
    this.lastZ=this.definition.spawn.z;
    this.remaining=this.definition.timeLimitSeconds;
  }

  get id():DriveChallengeId{return this.definition.id;}
  get spawn(){return this.definition.spawn;}
  get title():string{return this.definition.title;}
  get copy():string{return this.definition.copy;}
  get steps():readonly DriveChallengeStep[]{return this.definition.steps;}
  get step():DriveChallengeStep|undefined{return this.steps[this.index];}
  get target(){return this.step?.target??{...this.definition.spawn,radius:.28};}
  get score():number{return this.result?.score??this.computeScore();}

  reset():void{
    this.phase='ready';this.countdownRemaining=3;this.elapsed=0;this.remaining=this.definition.timeLimitSeconds;
    this.index=this.progress=this.hold=this.earned=this.impacts=this.falls=this.lastDistance=this.travelled=0;
    this.lastX=this.definition.spawn.x;this.lastZ=this.definition.spawn.z;
    this.enteredFromWest=false;this.result=null;
  }

  start():void{
    if(this.phase==='ready')this.phase='countdown';
    else if(this.phase==='paused')this.phase=this.pausedPhase;
  }

  pause():void{
    if(this.phase==='running'||this.phase==='countdown'){this.pausedPhase=this.phase;this.phase='paused';}
  }

  resume():void{this.start();}

  update(delta:number,s:DriveChallengeObservation):void{
    if(!Number.isFinite(delta)||delta<=0)return;
    const dt=capDelta(delta);
    if(!dt||this.phase==='ready'||this.phase==='complete'||this.phase==='paused')return;
    if(this.phase==='countdown'){
      this.countdownRemaining=Math.max(0,this.countdownRemaining-delta);
      if(this.countdownRemaining<1e-8)this.phase='running';
      return;
    }
    if(!s.running||s.paused)return;
    this.elapsed=Math.min(this.definition.timeLimitSeconds,this.elapsed+delta);
    this.remaining=Math.max(0,this.definition.timeLimitSeconds-this.elapsed);
    this.impacts=Math.max(this.impacts,s.impactCount);
    this.falls=Math.max(this.falls,s.falls);
    const previous={x:this.lastX,z:this.lastZ};
    const dx=s.x-this.lastX,dz=s.z-this.lastZ,moved=Math.hypot(dx,dz);
    const travelled=s.distance-this.lastDistance;
    this.lastX=s.x;this.lastZ=s.z;this.lastDistance=s.distance;
    const relocated=travelled<-.001||moved>Math.max(0,travelled)+.015||travelled>DRIVE_CONFIG.fastSpeed*dt+.015;
    if(!relocated&&this.step&&s.mode==='locomotion'&&s.body==='upright'&&!s.needsNeutral&&!s.gesture){
      this.trackProgress(dt,s,previous,dx,dz,Math.max(0,travelled));
    }else{
      this.hold=0;
      if(relocated){this.travelled=0;this.enteredFromWest=false;}
    }
    if(this.index>=this.steps.length)this.finish('complete');
    else if(this.remaining<=0)this.finish('timeout');
  }

  private trackProgress(dt:number,s:DriveChallengeObservation,previous:{x:number;z:number},dx:number,dz:number,travelled:number):void{
    const step=this.step!;
    const remaining=distance(s,step.target);
    this.travelled+=travelled;
    if(step.kind==='waypoint'){
      const reached=remaining<=step.target.radius&&this.travelled>=(step.minimumTravel??.25);
      this.progress=reached?1:Math.min(1,this.travelled/Math.max(.25,step.minimumTravel??.25));
      if(reached)this.advance(step);
      return;
    }
    if(step.kind==='gate'){
      const validDirection=dz>0&&previous.z<step.lineZ&&s.z>=step.lineZ;
      const ratio=validDirection?(step.lineZ-previous.z)/dz:0;
      const crossingX=previous.x+dx*ratio;
      const aligned=Math.abs(angleDifference(s.yaw,step.heading))<=Math.PI/3;
      if(validDirection&&crossingX>=step.minX&&crossingX<=step.maxX&&aligned&&this.travelled>=.25){
        this.progress=1;this.advance(step);return;
      }
      this.progress=remaining<=step.target.radius?.65:Math.min(.64,this.travelled/.25*.64);
      return;
    }
    this.trackParking(dt,s,step,previous,dx,dz);
  }

  private trackParking(dt:number,s:DriveChallengeObservation,step:Extract<DriveChallengeStep,{kind:'parking'}>,previous:{x:number;z:number},dx:number,dz:number):void{
    if(previous.x<step.entryX&&s.x>=step.entryX){
      const z=previous.z+dz*(step.entryX-previous.x)/dx;
      const headingError=Math.abs(angleDifference(s.yaw,step.heading));
      this.enteredFromWest=z>=step.bounds.minZ+this.radius&&z<=step.bounds.maxZ-this.radius&&headingError<=step.headingTolerance&&dx>0;
      this.travelled=0;
    }
    const inside=s.x-this.radius>=step.bounds.minX&&s.x+this.radius<=step.bounds.maxX&&s.z-this.radius>=step.bounds.minZ&&s.z+this.radius<=step.bounds.maxZ;
    const headingValid=Math.abs(angleDifference(s.yaw,step.heading))<=step.headingTolerance;
    const settled=s.speed<.045&&Math.abs(s.angular)<.12;
    const outsideBeyondBay=s.x+this.radius<step.bounds.minX||s.x-this.radius>step.bounds.maxX||s.z+this.radius<step.bounds.minZ||s.z-this.radius>step.bounds.maxZ;
    if(s.x<step.entryX||(this.enteredFromWest&&outsideBeyondBay)){this.enteredFromWest=false;this.hold=0;}
    if(this.enteredFromWest&&inside&&headingValid&&settled)this.hold+=dt;
    else this.hold=0;
    this.progress=Math.min(1,this.hold/step.holdSeconds);
    if(this.hold>=step.holdSeconds)this.advance(step);
  }

  private advance(step:DriveChallengeStep):void{
    this.earned+=step.points;this.index++;this.progress=0;this.hold=0;this.travelled=0;this.enteredFromWest=false;
  }

  private computeScore():number{
    const remainingBonus=this.elapsed<this.definition.timeLimitSeconds?Math.min(10,Math.floor((this.definition.timeLimitSeconds-this.elapsed)/10)):0;
    const total=this.steps.reduce((sum,step)=>sum+step.points,0);
    return Math.max(0,Math.min(100,Math.round(this.earned/Math.max(1,total)*90)-this.impacts*5-this.falls*10+(this.index===this.steps.length?remainingBonus:0)));
  }

  private finish(cause:'complete'|'timeout'):void{
    if(this.phase==='complete')return;
    this.phase='complete';this.remaining=cause==='timeout'?0:this.remaining;
    this.result=Object.freeze({cause,score:this.computeScore(),completedSteps:this.index,impacts:this.impacts,falls:this.falls,elapsed:this.elapsed,remaining:this.remaining});
  }
}
