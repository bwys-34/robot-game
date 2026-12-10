const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const load=require('node:module').createRequire(path.resolve('demos/g1/package.json'));
require.extensions['.ts']=(m,f)=>m._compile(load('esbuild').transformSync(fs.readFileSync(f,'utf8'),{loader:'ts',format:'cjs'}).code,f);
const {DriveReception,RECEPTION_CONFIG}=require('../demos/g1/src/drive-reception.ts');


test('接待在礼貌距离、停稳、朝向同时满足时立即判定，回应必须符合需求',()=>{
  const reception=new DriveReception(()=>.999);
  const visitor=reception.visitor;
  const state={running:true,paused:false,experience:'reception',mode:'locomotion',body:'upright',x:visitor.x,z:visitor.z-1,yaw:0,speed:.06,angular:0,needsNeutral:false,gesture:null,seconds:3,touches:0,falls:0};
  reception.update(.016,state);
  assert.equal(reception.step,'approach');
  reception.update(.016,{...state,speed:0});
  assert.equal(reception.step,'respond');
  const stand={...state,mode:'stand',speed:0};
  reception.startAction('wave',stand);
  reception.finishAction('wave',{...stand,gesture:'wave'});
  assert.equal(reception.step,'respond');
  assert.equal(reception.wrongResponses,1);
  reception.startAction('invite',stand);
  reception.finishAction('invite',{...stand,gesture:'invite'});
  assert.equal(reception.step,'guide');
  assert.equal(reception.target.x,RECEPTION_CONFIG.destination.x);
});

test('镜像规则按旋转轴反射，关键帧检查包含帧间样本',()=>{
  const {mirrorJoint,sampleKeyframes,inspectKeyframes}=require('../demos/g1/src/student-motion.ts');
  assert.deepEqual(mirrorJoint('right_shoulder_roll_joint',-18),['left_shoulder_roll_joint',18]);
  assert.deepEqual(mirrorJoint('left_knee_joint',25),['right_knee_joint',25]);
  const frames=[{angles:{a:0},seconds:1,curve:'linear'},{angles:{a:10},seconds:1,curve:'linear'}];
  assert.equal(sampleKeyframes(frames,.25).a,2.5);
  const report=inspectKeyframes(frames,angles=>angles.a>4&&angles.a<6?'质心越界':'');
  assert.equal(report.length,1);
  assert(report[0].start>.39&&report[0].end<=.61);
});
