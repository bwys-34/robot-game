import * as THREE from 'three';
import {DRIVE_COURT_OBSTACLES,DRIVE_SPACES} from './drive-config';
import type {DriveState} from './drive-state';
import {COURSE_CONFIG} from './drive-course';
import {DriveStageVisual} from './drive-stage-visual';
import {STAGE_CONFIG} from './drive-stage';
import {DriveTrainingVisual} from './drive-training-visual';
import {garden} from './drive-courtyard-garden';
import {courtyardFloor} from './drive-courtyard-floor';

/** Authored courtyard: static geometry and canvas atlases, no additional downloads. */
export class DriveCampusVisual {
  readonly group=new THREE.Group();
  revision=0;
  private readonly target:THREE.Mesh;
  private readonly spectators:THREE.Group[]=[];
  private readonly backdrop=new THREE.Group();
  private readonly cube=new THREE.BoxGeometry(1,1,1);
  private readonly materials=new Map<number,THREE.MeshStandardMaterial>();
  private previous='';
  private readonly stageVisual=new DriveStageVisual();
  private readonly training=new DriveTrainingVisual();
  private readonly facade=new THREE.Group();
  private readonly garden=garden();
  constructor(){
    this.group.name='campus-courtyard';
    const c=DRIVE_SPACES.courtyard;
    const floor=new THREE.Mesh(new THREE.PlaneGeometry(c.maxX-c.minX,c.maxZ-c.minZ),new THREE.MeshBasicMaterial({map:courtyardFloor(),toneMapped:false}));
    floor.rotation.x=-Math.PI/2;floor.position.set((c.minX+c.maxX)/2,-.002,(c.minZ+c.maxZ)/2);this.group.add(floor);
    // Boundaries are low enough to keep the chase camera and both play zones readable.
    for(const x of [c.minX,c.maxX])this.box(x,.14,(c.minZ+c.maxZ)/2,.12,.28,c.maxZ-c.minZ,0x728577);
    this.box((c.minX+c.maxX)/2,.14,c.maxZ,c.maxX-c.minX,.28,.12,0x728577);
    this.box(-5.8,.14,c.minZ,4,.28,.12,0x728577);this.box(10.7,.14,c.minZ,3,.28,.12,0x728577);
    for(const o of DRIVE_COURT_OBSTACLES){
      const x=o.x+o.width/2,z=o.z+o.depth/2;
      if(o.id==='庭院隔墙'){
        this.box(x,.48,z,o.width,.96,o.depth,0xc9d4c5);this.box(x,.99,z,o.width,.06,.23,0xf1eee2);
      }else if(o.id==='训练锥桶'){
        this.box(x,.025,z,.22,.05,.22,0x384c49);
        const cone=new THREE.Mesh(new THREE.ConeGeometry(.105,.42,12),this.material(0xd48743));cone.position.set(x,.25,z);this.group.add(cone);
        const band=new THREE.Mesh(new THREE.CylinderGeometry(.045,.063,.07,12),this.material(0xfff3df));band.position.set(x,.25,z);this.group.add(band);
      }else if(o.id==='舞台背景'){
        this.box(x,.9,z,o.width,1.8,o.depth,0x06261f,this.backdrop);
        this.box(x,1.84,z,o.width+.1,.08,.3,0xb79d68,this.backdrop);
        const title=this.label('G1 · 广场舞台','HANGZHOU ROBOT SCHOOL',3.8,.95);title.position.set(x,1.16,z-.13);title.rotation.y=Math.PI;this.backdrop.add(title);
        for(const sx of [4.25,8.35])this.box(sx,.75,9.96,.10,1.5,.08,0xcab67d,this.backdrop);
      }else if(o.id==='观众座椅'){
        this.box(x,.33,z,o.width,.12,o.depth,0xa28761);this.box(x,.6,z-.22,o.width,.48,.1,0xa28761);
        for(const sx of [x-.25,x+.25])this.box(sx,.15,z,.06,.3,.42,0x53635b);
        const visitor=this.visitor(x,z);this.spectators.push(visitor);this.group.add(visitor);
      }else if(o.id==='庭院花池'){
        this.box(x,.22,z,o.width,.44,o.depth,0xbfc9b7);this.box(x,.46,z,o.width-.12,.05,o.depth-.12,0x596b46);
      }
    }
    this.group.add(this.backdrop);
    this.group.add(this.stageVisual.group);
    this.group.add(this.training.group);
    this.group.add(this.garden.perimeter,...this.garden.foliage,this.facade);
    this.facade.add(this.garden.entrance);
    this.backdrop.add(this.garden.backdrop);
    for(const [x,title,subtitle] of [[-.32,'杭州机器人学校','HANGZHOU ROBOT SCHOOL'],[6.25,'工业实验室','ROBOTICS LAB']] as const){
      const sign=this.label(title,subtitle,5.52,.79);sign.position.set(x,2.74,3.02);this.facade.add(sign);
    }
    // Set the wayfinding boards on existing planting beds, outside driving lines.
    for(const [x,z,y,letter,caption] of [
      [-7.98,5.4,.99,'A','绕柱训练'],[3.05,5.52,1.46,'B','穿越窄门'],[12.4,12.6,.99,'C','正向停车']
    ] as const){
      const board=this.label(letter,caption,1.24,1.23,true);
      board.position.set(x,y,z);board.rotation.y=x<-7?.45:x>12?-.6:0;
      this.group.add(board);
    }
    const stageSign=this.label('G1   /   STAGE','广 场 舞 台',3.05,1.17);stageSign.position.set(6.3,1.02,10.39);this.backdrop.add(stageSign);
    const stageTitle=this.label('杭州机器人学校','面向观众 · 后退就位',3.15,.45);stageTitle.rotation.x=-Math.PI/2;stageTitle.position.set(6.3,STAGE_CONFIG.height+.012,9.6);this.group.add(stageTitle);
    const preparation=this.label('准备点','面向观众 ↓',.9,.38);preparation.rotation.x=-Math.PI/2;preparation.position.set(6.3,STAGE_CONFIG.height+.012,8.25);this.group.add(preparation);
    const performance=this.label('表演位','后退到这里',1,.38);performance.rotation.x=-Math.PI/2;performance.position.set(6.3,STAGE_CONFIG.height+.014,9);this.group.add(performance);
    this.floorLabel('人工搬运位','锁定站立 · A 确认上台',6.3,4.85,1.8,.35);
    this.floorLabel('庭院入口 ↓','驾驶考场 / 广场舞台',0,2.75,1.9,.4);
    this.floorLabel('广场舞台 ↓','准备好节目，再出发',6.8,2.75,1.9,.4);
    this.target=new THREE.Mesh(new THREE.RingGeometry(.94,1,48),new THREE.MeshBasicMaterial({color:0xe4bc5c,side:THREE.DoubleSide,transparent:true,opacity:.9,depthWrite:false}));
    this.target.rotation.x=-Math.PI/2;this.target.position.y=.025;this.target.visible=false;this.group.add(this.target);
  }
  private material(color:number):THREE.MeshStandardMaterial{
    let m=this.materials.get(color);if(!m){m=new THREE.MeshStandardMaterial({color,roughness:.85});this.materials.set(color,m);}return m;
  }
  private box(x:number,y:number,z:number,w:number,h:number,d:number,color:number,parent:THREE.Group=this.group):THREE.Mesh{
    const m=new THREE.Mesh(this.cube,this.material(color));m.position.set(x,y,z);m.scale.set(w,h,d);parent.add(m);return m;
  }
  private label(title:string,caption:string,w:number,h:number,board=false):THREE.Mesh{
    const canvas=document.createElement('canvas');canvas.width=board?192:512;canvas.height=board?192:128;
    const ctx=canvas.getContext('2d')!;ctx.textAlign='center';ctx.textBaseline='middle';
    if(board){
      ctx.fillStyle='#102c2a';ctx.fillRect(0,0,192,192);ctx.fillStyle='#ff8243';ctx.fillRect(13,13,166,8);
      ctx.fillStyle='#fff5e1';ctx.font='900 105px Arial';ctx.fillText(title,96,86);
      ctx.font='bold 29px "Microsoft YaHei", sans-serif';ctx.fillText(caption,96,158);
    }else{
    ctx.scale(.5,.5);ctx.fillStyle='#f7f0d9';
    ctx.font='bold 104px "Microsoft YaHei", sans-serif';ctx.fillText(title,512,95,980);ctx.fillStyle='#d1cfad';ctx.font='42px "Microsoft YaHei", sans-serif';ctx.fillText(caption,512,191,980);
    }
    const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;
    return new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map,transparent:!board,depthWrite:board,toneMapped:false,side:board?THREE.FrontSide:THREE.DoubleSide}));
  }
  private floorLabel(title:string,caption:string,x:number,z:number,w:number,h:number):void{
    const m=this.label(title,caption,w,h);m.rotation.x=-Math.PI/2;m.position.set(x,.022,z);this.group.add(m);
  }
  private visitor(x:number,z:number):THREE.Group{
    const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=0;
    this.box(0,.68,0,.23,.44,.2,0xb39c74,g);
    const head=new THREE.Mesh(new THREE.SphereGeometry(.115,12,8),this.material(0xe4cdb1));head.position.y=1.03;g.add(head);
    for(const side of [-1,1]){this.box(side*.1,.22,.16,.065,.35,.08,0x53685e,g);const arm=this.box(side*.19,.72,.02,.065,.35,.075,0xb39c74,g);arm.name='applause';}
    return g;
  }
  update(state:DriveState,camera:THREE.Vector3):void{
    this.facade.visible=camera.z>3.05&&(state.z>3.2||camera.y>6);
    const [,west,east]=this.garden.foliage;
    west.visible=camera.y>6||camera.x>-7.8;
    east.visible=camera.y>6||camera.x<12.2;
    const active=state.experience==='course'||state.experience==='show'||state.experience==='challenge';
    const taskComplete=state.experience==='course'?state.course.step==='complete':state.experience==='show'?state.show.step==='complete':state.timedChallenge.phase==='complete';
    const layout=state.experience==='course'?state.course.layout:COURSE_CONFIG;
    // The lobby and lab face away from the courtyard on entry. Skip the outdoor
    // assembly for that interior shot; restore it before approaching the exits.
    this.group.visible=!(state.z<1.4&&camera.y<5&&camera.z>state.z+2.6&&Math.abs(camera.x-state.x)<1.6);
    this.training.update(state.course.level,camera.y>6);
    const visible=active&&!taskComplete&&!state.hoistContext;
    this.target.visible=visible;if(visible){this.target.position.set(state.target.x,state.stageTransport.onstage?STAGE_CONFIG.height+.025:.025,state.target.z);this.target.scale.setScalar(state.target.radius);}
    this.stageVisual.update(state);
    // Backboard behind the robot must not block a chase camera standing outside the yard.
    this.backdrop.visible=camera.y>6||(camera.z-10.15)*(state.z-10.15)>0;
    const completed=state.experience==='show'&&state.show.step==='complete';
    const phase=completed?1:state.experience==='show'&&state.show.step==='perform'&&Boolean(state.gesture)?.45:0;
    for(const visitor of this.spectators)for(const arm of visitor.children.filter(c=>c.name==='applause'))arm.rotation.z=(arm.position.x>0?-1:1)*phase;
    const key=`${this.group.visible}:${this.facade.visible}:${west.visible}:${east.visible}:${visible}:${state.target.x}:${state.target.z}:${state.target.radius}:${this.backdrop.visible}:${phase}:${layout.heading}:${this.stageVisual.revision}:${this.training.revision}`;
    if(key!==this.previous){this.previous=key;this.revision++;}
  }
}
