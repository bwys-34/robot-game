export type JointAngles=Record<string,number>;
export type Keyframe={angles:JointAngles;seconds:number;curve:'linear'|'smooth'};
export const WORK_STORAGE='g1-student-motion-v1';

export function mirrorJoint(name:string,angle:number):[string,number]|undefined{
  const side=/^(left|right)_/.exec(name)?.[1];
  if(!side)return;
  const counterpart=(side==='left'?'right':'left')+name.slice(side.length);
  return [counterpart,/_(roll|yaw)_joint$/.test(name)?-angle:angle];
}

export const keyframeDuration=(frames:readonly Keyframe[])=>frames.slice(1).reduce((sum,frame)=>sum+frame.seconds,0);

export function sampleKeyframes(frames:readonly Keyframe[],time:number):JointAngles{
  let from=frames[0].angles;
  for(const frame of frames.slice(1)){
    if(time>frame.seconds){time-=frame.seconds;from=frame.angles;continue;}
    const t=Math.max(0,time/frame.seconds);
    const blend=frame.curve==='smooth'?t*t*(3-2*t):t;
    return Object.fromEntries([...new Set([...Object.keys(from),...Object.keys(frame.angles)])].map(name=>{
      const start=from[name]??0,end=frame.angles[name]??0;
      return [name,start+(end-start)*blend];
    }));
  }
  return {...from};
}

export function inspectKeyframes(frames:readonly Keyframe[],read:(angles:JointAngles)=>string){
  const total=keyframeDuration(frames),intervals:Array<{start:number;end:number;reason:string}>=[];
  const samples=new Set<number>([0,total]);
  let boundary=0;
  for(const frame of frames.slice(1)){boundary+=frame.seconds;samples.add(boundary);}
  for(let i=1;i*.05<total;i++)samples.add(i*.05);
  let issue:typeof intervals[number]|undefined;
  for(const time of [...samples].sort((a,b)=>a-b)){
    const reason=read(sampleKeyframes(frames,time));
    if(reason===issue?.reason){issue.end=time;continue;}
    issue=reason?{start:time,end:time,reason}:undefined;
    if(issue)intervals.push(issue);
  }
  return intervals;
}

export function readStudentWork():Keyframe[]{
  try{
    const frames=JSON.parse(localStorage.getItem(WORK_STORAGE)??'[]');
    if(!Array.isArray(frames)||frames.length<3||frames.length>6)return [];
    if(!frames.every(frame=>frame&&frame.angles&&typeof frame.angles==='object'&&!Array.isArray(frame.angles)&&
      Object.values(frame.angles).every(Number.isFinite)&&Number.isFinite(frame.seconds)&&frame.seconds>=.2&&frame.seconds<=4&&['linear','smooth'].includes(frame.curve)))return [];
    return frames;
  }catch{return [];}
}
