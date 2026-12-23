const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve('demos/g1');
const requireG1=require('node:module').createRequire(path.join(root,'package.json'));
require.extensions['.ts']=(module,file)=>module._compile(requireG1('esbuild').transformSync(fs.readFileSync(file,'utf8'),{loader:'ts',format:'cjs'}).code,file);
const {DriveTimedChallenge}=require(path.join(root,'src/drive-timed-challenge.ts'));
const {DRIVE_CHALLENGES}=require(path.join(root,'src/drive-challenge-config.ts'));
const {DriveState}=require(path.join(root,'src/drive-state.ts'));

function observation(challenge){return{running:true,paused:false,body:'upright',needsNeutral:false,mode:'locomotion',gesture:null,x:challenge.spawn.x,z:challenge.spawn.z,yaw:challenge.spawn.yaw,speed:0,angular:0,distance:0,falls:0,impactCount:0};}
function tick(challenge,s,seconds,hz=60){for(let i=0;i<Math.ceil(seconds*hz);i++)challenge.update(1/hz,s);}
function move(challenge,s,target,hz=60,speed=.24){
 for(let i=0;i<30000;i++){const dx=target.x-s.x,dz=target.z-s.z,d=Math.hypot(dx,dz);if(d<.001){s.speed=0;return;}const amount=Math.min(speed/hz,d);s.x+=dx/d*amount;s.z+=dz/d*amount;s.distance+=amount;s.yaw=Math.atan2(dx,dz);s.speed=speed;challenge.update(1/hz,s);}
 assert.fail('route did not converge');
}
function step(challenge,kind){const found=challenge.steps.find(item=>item.kind===kind);assert(found,`missing ${kind} step`);return found;}

test('the existing challenge menu contains one two-minute route with four route elements',()=>{
 assert.deepEqual(Object.keys(DRIVE_CHALLENGES),['two-minute-driving']);
 const spec=DRIVE_CHALLENGES['two-minute-driving'];assert.equal(spec.timeLimitSeconds,120);assert.equal(spec.steps.filter(s=>s.kind==='waypoint').length,9);assert.equal(spec.steps.filter(s=>s.kind==='gate').length,1);assert.equal(spec.steps.filter(s=>s.kind==='parking').length,1);
});

test('the three-second ready cue pauses without consuming the two-minute round',()=>{
 const task=new DriveTimedChallenge('two-minute-driving'),s=observation(task);task.start();tick(task,s,1.4);task.pause();tick(task,s,5);assert.equal(task.phase,'paused');assert.equal(task.elapsed,0);task.resume();tick(task,s,1.6);assert.equal(task.phase,'running');assert.equal(task.elapsed,0);tick(task,s,.2);assert(task.elapsed>.19);
});

test('waypoints require ordered physical travel and reject teleporting',()=>{
 const task=new DriveTimedChallenge('two-minute-driving'),s=observation(task);task.start();tick(task,s,3);const first=task.steps[0].target,second=task.steps[1].target;s.x=second.x;s.z=second.z;s.distance+=8;task.update(1/60,s);assert.equal(task.index,0);move(task,s,first);assert.equal(task.index,1);
});

test('the gate only passes when the robot crosses forward between both posts',()=>{
 const task=new DriveTimedChallenge('two-minute-driving'),s=observation(task),gate=step(task,'gate');task.start();tick(task,s,3);
 for(const point of task.steps.slice(0,7).map(item=>item.target))move(task,s,point);
 move(task,s,{x:gate.target.x,z:gate.lineZ-.5});const before=task.index;move(task,s,{x:gate.target.x,z:gate.lineZ+.5});assert.equal(task.index,before+1);
});

test('parking requires forward entry, full containment and a settled hold',()=>{
 const task=new DriveTimedChallenge('two-minute-driving'),s=observation(task),parking=step(task,'parking');task.start();tick(task,s,3);
 for(const point of task.steps.slice(0,-1).map(item=>item.target))move(task,s,point);
 move(task,s,{x:parking.entryX-.3,z:parking.target.z});move(task,s,{x:parking.bounds.minX+.05,z:parking.target.z});move(task,s,{x:parking.bounds.maxX-.3,z:parking.target.z});tick(task,s,1.1);assert.equal(task.phase,'complete');assert.equal(task.result.cause,'complete');
});

test('timeout preserves earned score and freezes the result and movement',()=>{
 const task=new DriveTimedChallenge('two-minute-driving'),s=observation(task);task.start();task.update(3,s);task.update(119.5,s);assert.equal(task.phase,'running');task.update(.6,s);assert.equal(task.phase,'complete');const result=task.result,score=task.score;s.impactCount=4;s.x+=1;tick(task,s,2);assert.equal(task.result,result);assert.equal(task.score,score);
});

test('full route can finish at low speed in less than 120 seconds',()=>{
 const task=new DriveTimedChallenge('two-minute-driving'),s=observation(task);task.start();tick(task,s,3);
 for(const item of task.steps){
  if(item.kind==='waypoint')move(task,s,item.target);
  else if(item.kind==='gate'){move(task,s,{x:item.target.x,z:item.lineZ-.5});move(task,s,{x:item.target.x,z:item.lineZ+.5});}
  else if(item.kind==='parking'){move(task,s,{x:item.entryX-.3,z:item.target.z});move(task,s,{x:item.bounds.minX+.05,z:item.target.z});move(task,s,{x:item.bounds.maxX-.3,z:item.target.z});tick(task,s,item.holdSeconds+.1);}
  assert(task.elapsed<120,item.id);
 }
 assert.equal(task.phase,'complete');assert.equal(task.result.completedSteps,task.steps.length);assert(task.elapsed<120);
});

test('selecting and resetting the two-minute challenge returns to its mapped start',()=>{
 const drive=new DriveState({experience:'free'});drive.setChallenge('two-minute-driving');assert.equal(drive.x,DRIVE_CHALLENGES['two-minute-driving'].spawn.x);assert.equal(drive.z,DRIVE_CHALLENGES['two-minute-driving'].spawn.z);drive.start();drive.reset();assert.equal(drive.timedChallenge.phase,'ready');assert.equal(drive.x,DRIVE_CHALLENGES['two-minute-driving'].spawn.x);
});

test('real driving inputs finish the marked route with solid obstacles at both speeds',()=>{
 const {EMPTY_DRIVE_COMMAND}=require(path.join(root,'src/drive-config.ts'));
 for(const speedMode of ['slow','fast']){
  const d=new DriveState({experience:'free'});d.setChallenge('two-minute-driving');d.start();
  const frame=(input={})=>d.update(1/30,{...EMPTY_DRIVE_COMMAND,speedMode,...input});
  for(let i=0;i<92;i++)frame();
  for(const step of d.timedChallenge.steps){
   const {x,z}=step.target;
   for(let i=0;i<1000&&!d.roundComplete;i++){
    const dx=x-d.x,dz=z-d.z;
    if(Math.hypot(dx,dz)<.055)break;
    const angle=step.kind==='parking'?Math.PI/2:0;
    const turn=Math.atan2(Math.sin(angle-d.yaw),Math.cos(angle-d.yaw));
    const gain=speedMode==='fast'?2.8:10;
    frame(Math.abs(turn)>.06?{turn:Math.max(-1,Math.min(1,turn*2))}:{forward:gain*(dx*Math.sin(d.yaw)+dz*Math.cos(d.yaw)),strafe:gain*(-dx*Math.cos(d.yaw)+dz*Math.sin(d.yaw))});
    assert.equal(d.impactCount,0,step.id+' '+d.contact);
   }
   if(step.kind==='gate')for(let i=0;i<15;i++)frame({forward:1});
   for(let i=0;i<(step.kind==='parking'?60:9);i++)frame();
   assert.notEqual(d.timedChallenge.step?.id,step.id,speedMode+' '+step.id+' '+d.x+' '+d.z);
  }
  assert.equal(d.timedChallenge.result?.cause,'complete');console.log(speedMode,d.seconds,d.distance);
 }
});

test('challenge starts at the same point from all entry paths and returns to the gallery',()=>{
 const {DRIVE_CONFIG}=require(path.join(root,'src/drive-config.ts'));
 const d=new DriveState({experience:'challenge'});
 const pose=()=>({x:d.x,z:d.z,yaw:d.yaw});
 assert.deepEqual(pose(),d.timedChallenge.spawn);
 for(const name of ['free','course','reception','mission','show']){
  d.setExperience(name);assert.deepEqual(pose(),DRIVE_CONFIG.spawn);
  d.setExperience('challenge');assert.deepEqual(pose(),d.timedChallenge.spawn);
  assert.equal(d.timedChallenge.phase,'ready');
 }
});

test('slow frames advance the full challenge clock without extending the route deadline',()=>{
 const task=new DriveTimedChallenge('two-minute-driving'),s=observation(task);task.start();
 task.update(3,s);
 for(let i=0;i<239;i++)task.update(.5,s);
 assert.equal(task.remaining,.5);
 task.pause();task.update(10,s);task.resume();task.update(.5,s);
 assert.equal(task.result.cause,'timeout');assert.equal(task.result.elapsed,120);
});
