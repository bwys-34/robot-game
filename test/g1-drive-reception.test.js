const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const load=require('node:module').createRequire(path.resolve('demos/g1/package.json'));
require.extensions['.ts']=(module,file)=>module._compile(load('esbuild').transformSync(fs.readFileSync(file,'utf8'),{loader:'ts',format:'cjs'}).code,file);
const {DriveState}=require('../demos/g1/src/drive-state.ts');
const {DriveReception,RECEPTION_CONFIG}=require('../demos/g1/src/drive-reception.ts');
const {EMPTY_DRIVE_COMMAND:N}=require('../demos/g1/src/drive-config.ts');

const clamp=value=>Math.max(-1,Math.min(1,value));
const radians=(target,yaw)=>Math.atan2(Math.sin(target-yaw),Math.cos(target-yaw));
function tick(s,seconds,c=N,hz=60){for(let i=0;i<Math.ceil(seconds*hz);i++)s.update(1/hz,c);}
function drive(s,x,z,yaw=s.yaw,hz=60){
  for(let i=0;i<20*hz;i++){
    const dx=x-s.x,dz=z-s.z,dyaw=radians(yaw,s.yaw);
    if(Math.hypot(dx,dz)<.04&&Math.abs(dyaw)<.035&&s.speed<.04&&Math.abs(s.angular)<.11)return;
    const sin=Math.sin(s.yaw),cos=Math.cos(s.yaw);
    s.update(1/hz,{...N,forward:clamp((dx*sin+dz*cos)*5),strafe:clamp((dz*sin-dx*cos)*5),turn:clamp(dyaw*1.8)});
    assert.equal(s.body,'upright',`${s.contact} · (${s.x.toFixed(2)}, ${s.z.toFixed(2)}) → (${x}, ${z})`);
  }
  assert.fail(`未驶到 (${x}, ${z}) at (${s.x}, ${s.z})`);
}
function respond(s,action,hz){
  s.setMode('stand');tick(s,.2,N,hz);
  s.update(1/hz,{...N,actionTrigger:action});
  assert.equal(s.gesture,action,s.message);
  tick(s,.8,N,hz);
  s.finishGesture(action);
}

test('真实驾驶状态在 30/60 Hz 跑完问路、团体和握手，逐位记录真实用时与得分',()=>{
 for(const hz of [30,60]){
  const s=new DriveState({experience:'reception',receptionRandom:()=>.999});
  s.start();
  drive(s,.89,-.42,Math.PI,hz);
  drive(s,.89,-1.78,Math.PI,hz);
  drive(s,.1,-1.75,Math.PI,hz);
  assert.equal(s.reception.step,'respond');
  respond(s,'wave',hz);
  assert.equal(s.reception.step,'respond');
  respond(s,'invite',hz);
  assert.equal(s.reception.step,'guide');
  s.setMode('locomotion');tick(s,.2,N,hz);
  for(const [x,z] of [[.89,-1.78],[.89,.15],[2.55,1.35],[3.65,1.35]])drive(s,x,z,Math.PI,hz);
  tick(s,3,N,hz);
  assert.equal(s.reception.step,'report');
  assert.equal(s.reception.reports[0].wrong,1);
  assert(s.reception.reports[0].speed>0);
  s.reception.next(s);
  for(const [x,z] of [[2.55,1.35],[1.35,.05],[1.47,-1.65]])drive(s,x,z,Math.PI,hz);
  assert.equal(s.reception.step,'respond');
  respond(s,'bow',hz);assert.equal(s.reception.step,'report');
  s.reception.next(s);s.setMode('locomotion');tick(s,.2,N,hz);
  assert(s.reception.crossing);
  for(const [x,z] of [[1.25,.1],[-1.25,.1],[-1.25,-1.45]])drive(s,x,z,Math.PI,hz);
  assert.equal(s.reception.step,'respond');
  respond(s,'handshake',hz);assert.equal(s.reception.step,'report');
  s.reception.next(s);tick(s,.1,N,hz);
  assert.equal(s.reception.step,'complete');
  assert.equal(s.score,s.reception.score);
  assert.equal(s.reception.reports.length,3);
  assert(s.reception.reports.every(row=>row.seconds>0&&row.contacts===0));
  const snapshot=JSON.stringify(s.reception.reports);
  s.setMode('damp');tick(s,2,N,hz);
  assert.equal(JSON.stringify(s.reception.reports),snapshot);
 }
});
test('暂停、超速或错误朝向无法通过停靠，离开距离带会撤销已通过的停靠',()=>{
 const r=new DriveReception(()=>.999),v=r.visitor;
 const s={x:v.x,z:v.z+1,yaw:Math.PI,running:true,paused:false,experience:'reception',mode:'locomotion',body:'upright',speed:0,angular:0,needsNeutral:false,gesture:null,seconds:3,touches:0,falls:0};
 for(const change of [{paused:true},{speed:.047},{angular:.13},{yaw:0},{z:v.z+.5}]){
  r.update(.016,{...s,...change});assert.equal(r.step,'approach');
 }
 r.update(.016,s);assert.equal(r.step,'respond');
 r.update(.016,{...s,z:v.z+1.4});assert.equal(r.step,'approach');
 r.finishAction('invite',{...s,mode:'stand',gesture:'invite'});assert.equal(r.step,'approach');
});
test('接待展台仍参与碰撞，正常自由驾驶可以通过同一位置',()=>{
 const s=new DriveState({experience:'reception'});s.start();s.speedMode='fast';
 tick(s,4,{...N,forward:1});
 assert.equal(s.fallCause,'collision');assert.equal(s.body,'fallen');assert.match(s.contact,/接待展台/);
 const free=new DriveState({experience:'free',obstacles:[]});free.start();
 tick(free,4,{...N,forward:1});assert.equal(free.body,'upright');
 assert.equal(RECEPTION_CONFIG.followGap,2);
});
