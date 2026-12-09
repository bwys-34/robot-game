import * as THREE from 'three';
import {RECEPTION_CONFIG} from './drive-reception';
import type {DriveState} from './drive-state';

function person(color:number){
  const group=new THREE.Group();
  const coat=new THREE.MeshStandardMaterial({color,roughness:.85});
  const torso=new THREE.Mesh(new THREE.CapsuleGeometry(.16,.42,6,12),coat);torso.position.y=.68;
  const head=new THREE.Mesh(new THREE.SphereGeometry(.112,12,8),new THREE.MeshStandardMaterial({color:0xe4bb8c}));
  head.position.y=1.15;group.add(torso,head);
  for(const x of [-.075,.075]){
    const leg=new THREE.Mesh(new THREE.CylinderGeometry(.048,.05,.42,8),coat);
    leg.position.set(x,.24,0);group.add(leg);
  }
  return group;
}
export class DriveReceptionVisual {
  readonly group=new THREE.Group();
  revision=0;
  private last='';
  private readonly visitors=[person(0x789044),person(0x768f89),person(0xbc9864)];
  private readonly passer=person(0xae6846);
  private readonly offeredHand=new THREE.Mesh(new THREE.CapsuleGeometry(.041,.24,5,8),new THREE.MeshStandardMaterial({color:0xe4bb8c}));
  private readonly ring=new THREE.Mesh(new THREE.RingGeometry(.8,1.2,64),new THREE.MeshBasicMaterial({color:0x679450,side:THREE.DoubleSide,transparent:true,opacity:.56,depthWrite:false}));
  private readonly danger=new THREE.Mesh(new THREE.CircleGeometry(RECEPTION_CONFIG.tooClose,48),new THREE.MeshBasicMaterial({color:0xd1684e,side:THREE.DoubleSide,transparent:true,opacity:.37,depthWrite:false}));
  private readonly door=new THREE.Mesh(new THREE.RingGeometry(.65,.75,40),new THREE.MeshBasicMaterial({color:0xd3ae52,side:THREE.DoubleSide}));
  private depth='';
  private speech='';
  private readonly bubbleCanvas=document.createElement('canvas');
  private readonly texture=new THREE.CanvasTexture(this.bubbleCanvas);
  private readonly bubble=new THREE.Sprite(new THREE.SpriteMaterial({map:this.texture,depthTest:false,depthWrite:false}));
  constructor(){
    this.bubbleCanvas.width=768;this.bubbleCanvas.height=96;
    this.bubble.scale.set(2.2,.275,1);this.bubble.renderOrder=5;
    const o=RECEPTION_CONFIG.obstacle;
    const plinth=new THREE.Mesh(new THREE.BoxGeometry(o.width,.45,o.depth),new THREE.MeshStandardMaterial({color:0x9eab81}));
    plinth.position.set(o.x+o.width/2,.225,o.z+o.depth/2);
    const d=RECEPTION_CONFIG.destination;
    this.door.position.set(d.x,.014,d.z);
    this.offeredHand.position.set(-.18,.77,.16);
    this.offeredHand.rotation.x=Math.PI/2;
    this.visitors[0].add(this.offeredHand);
    for(const marker of [this.ring,this.danger,this.door])marker.rotation.x=-Math.PI/2;
    this.group.add(plinth,this.ring,this.danger,this.door,this.bubble,this.passer,...this.visitors);
    this.group.visible=false;
  }
  update(_dt:number,s:DriveState,_reduced:boolean):void{
    const r=s.reception,active=s.experience==='reception',key=[active,r.step,r.index,r.depth,r.request.id,r.visitor.x,r.visitor.z,r.crossing?.x,r.notice,r.request.id==='teacher'?Math.round(s.x*30):'',r.request.id==='teacher'?Math.round(s.z*30):''].join('|');
    if(key===this.last)return;
    this.last=key;this.revision++;
    this.group.visible=active;
    if(!active)return;
    if(this.depth!==r.depth){
      this.depth=r.depth;this.ring.geometry.dispose();this.ring.geometry=new THREE.RingGeometry(r.tolerance.min,r.tolerance.max,64);
    }
    const people=r.people;
    this.offeredHand.visible=r.request.id==='teacher'&&(r.step==='approach'||r.step==='respond');
    this.visitors[0].rotation.y=Math.atan2(s.x-r.visitor.x,s.z-r.visitor.z);
    this.visitors.forEach((visitor,index)=>{const p=people[index];visitor.visible=Boolean(p);if(p)visitor.position.set(p.x,0,p.z);});
    const crossing=r.crossing;this.passer.visible=Boolean(crossing);
    if(crossing)this.passer.position.set(crossing.x,0,crossing.z);
    this.ring.visible=this.danger.visible=r.step==='approach'||r.step==='respond';
    this.ring.position.set(r.visitor.x,.016,r.visitor.z);this.danger.position.copy(this.ring.position);
    this.door.visible=r.step==='guide';
    this.bubble.visible=r.step!=='report'&&r.step!=='complete';
    this.bubble.position.set(r.visitor.x,1.5,r.visitor.z);
    const speech=r.step==='guide'&&r.notice.includes('慢一点')?'慢一点，我快跟不上了。':r.step==='guide'?'请带我去工业实验室。':r.request.speech;
    if(speech!==this.speech){
      this.speech=speech;
      const ctx=this.bubbleCanvas.getContext('2d')!;
      ctx.clearRect(0,0,768,96);ctx.fillStyle='#f3f2ea';ctx.fillRect(0,0,768,96);
      ctx.fillStyle='#17231b';ctx.font='bold 40px Microsoft YaHei, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(speech,384,48);
      this.texture.needsUpdate=true;
    }
  }
}
