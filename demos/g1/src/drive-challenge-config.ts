import {DRIVE_CONFIG} from './drive-config';
import {trainingLayout,yardGate as gate,yardBay} from './drive-training-layout';

/** A single timed route added beneath the existing challenge menu. */
export type DriveChallengeId='two-minute-driving';
export interface DriveChallengePoint {x:number;z:number;radius:number;}
export interface DriveChallengeWaypoint {id:string;label:string;kind:'waypoint';target:DriveChallengePoint;minimumTravel?:number;points:number;}
export interface DriveChallengeGate {id:string;label:string;kind:'gate';target:DriveChallengePoint;lineZ:number;minX:number;maxX:number;heading:number;points:number;}
export interface DriveChallengeParking {id:string;label:string;kind:'parking';target:DriveChallengePoint;entryX:number;bounds:{minX:number;maxX:number;minZ:number;maxZ:number};heading:number;headingTolerance:number;holdSeconds:number;points:number;}
export type DriveChallengeStep=DriveChallengeWaypoint|DriveChallengeGate|DriveChallengeParking;
export interface DriveChallengeDefinition {
  id:DriveChallengeId;title:string;copy:string;timeLimitSeconds:number;spawn:{x:number;z:number;yaw:number};steps:readonly DriveChallengeStep[];
}

const training=trainingLayout('practice');
const gateStep:DriveChallengeGate={
  id:'gate',label:'穿过窄门',kind:'gate',target:{x:gate.x,z:gate.z,radius:.28},lineZ:gate.z,
  minX:gate.x-gate.width/2+DRIVE_CONFIG.radius,maxX:gate.x+gate.width/2-DRIVE_CONFIG.radius,heading:0,points:10,
};
const parkingStep:DriveChallengeParking={
  id:'parking',label:'正向停靠',kind:'parking',target:{x:(yardBay.minX+yardBay.maxX)/2,z:12.6,radius:.24},entryX:yardBay.minX,
  bounds:yardBay,heading:Math.PI/2,headingTolerance:15*Math.PI/180,holdSeconds:1,points:15,
};
const steps:DriveChallengeStep[]=[
  ...training.slalom.slice(0,6).map((target,index)=>({id:`slalom-${index+1}`,label:`绕柱 ${index+1}`,kind:'waypoint' as const,target:{...target,radius:.23},minimumTravel:.25,points:5})),
  {id:'gate-approach',label:'绕开柱阵，准备穿门',kind:'waypoint',target:{x:gate.x,z:9.25,radius:.28},minimumTravel:.25,points:5},
  gateStep,
  {id:'turn-north',label:'沿通道直行',kind:'waypoint',target:{x:gate.x,z:12.6,radius:.3},minimumTravel:.25,points:5},
  {id:'turn-east',label:'转向停车入口',kind:'waypoint',target:{x:yardBay.minX-.65,z:12.6,radius:.3},minimumTravel:.25,points:5},
  parkingStep,
];

export const TWO_MINUTE_DRIVE_CHALLENGE:DriveChallengeDefinition={
  id:'two-minute-driving',title:'两分钟挑战',
  copy:'依次绕柱、穿门、转弯并正向停靠。两分钟内完成路线。',timeLimitSeconds:120,
  spawn:{x:training.approach.x,z:training.approach.z,yaw:0},steps,
};
export const DRIVE_CHALLENGES:Readonly<Record<DriveChallengeId,DriveChallengeDefinition>>={
  'two-minute-driving':TWO_MINUTE_DRIVE_CHALLENGE,
};
