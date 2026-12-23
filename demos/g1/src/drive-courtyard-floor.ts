import * as THREE from 'three';
import {DRIVE_SPACES} from './drive-config';
import {TWO_MINUTE_DRIVE_CHALLENGE as route} from './drive-challenge-config';
import {TRAINING_PILLARS,TRAINING_GATES,yardBay,yardGate,trainingLayout} from './drive-training-layout';

export function courtyardFloor(){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=1024;
  const c=canvas.getContext('2d')!,bounds=DRIVE_SPACES.courtyard;
  c.scale(1024/(bounds.maxX-bounds.minX),1024/(bounds.maxZ-bounds.minZ));
  c.translate(-bounds.minX,-bounds.minZ);
  c.fillStyle='#919f99';c.fillRect(-8,2,21,18);
  for(let i=0;i<20;i++)for(let j=0;j<16;j++){
    const value=187+(i*13+j*7)%12;
    c.fillStyle='rgb('+value+','+(value+4)+','+(value+2)+')';
    c.fillRect(i-7.79,j+2.81,.98,.98);
  }
  const white='#fff7df',orange='#ff762f',blue='#247dc7',ink='#143938';
  function zone(x:number,z:number,w:number,d:number,fill:string){
    const r=.34;
    c.beginPath();c.moveTo(x+r,z);c.arcTo(x+w,z,x+w,z+d,r);c.arcTo(x+w,z+d,x,z+d,r);c.arcTo(x,z+d,x,z,r);c.arcTo(x,z,x+w,z,r);
    c.closePath();c.fillStyle=fill;c.fill();c.strokeStyle='#456966';c.lineWidth=.095;c.stroke();c.strokeStyle=white;c.lineWidth=.042;c.stroke();
  }
  function text(label:string,x:number,z:number,size:number,color=white){
    c.save();c.translate(x,z);c.scale(size/100,size/100);c.fillStyle=color;c.font='900 100px Arial';c.textAlign='center';c.textBaseline='middle';c.fillText(label,0,0);c.restore();
  }
  function dot(label:string,x:number,z:number,color=orange){
    c.beginPath();c.arc(x,z,.38,0,Math.PI*2);c.fillStyle=color;c.fill();c.lineWidth=.045;c.strokeStyle=white;c.stroke();text(label,x,z,.43);
  }
  function arrow(x:number,z:number,a:number,color=orange){
    c.save();c.translate(x,z);c.rotate(a);c.beginPath();c.moveTo(-.12,-.23);c.lineTo(.09,0);c.lineTo(-.12,.23);c.strokeStyle=color;c.lineWidth=.11;c.stroke();c.restore();
  }
  type Point={x:number;z:number};
  function path(p:readonly Point[],color:string,width:number){
    c.beginPath();p.forEach(({x,z},i)=>i?c.lineTo(x,z):c.moveTo(x,z));c.strokeStyle=color;c.lineCap='round';c.lineJoin='round';c.lineWidth=width;c.stroke();
  }
  zone(-6.98,3.57,4.33,10.85,'#466f70');
  zone(yardGate.x-1.53,7.68,3.06,3.67,'#729791');
  zone(-.2,11.56,7.4,2.08,'#708f88');
  zone(3.68,5.99,5.26,4.87,'#365d61');
  const full=trainingLayout('practice');
  const track=[route.spawn,...route.steps.map(step=>step.target)];
  path(full.slalom,'#ecebd4',.14);path(full.slalom,orange,.085);
  path(track,white,.205);path(track,blue,.13);
  track.slice(1).forEach((point,i)=>{
    const a=track[i],dx=point.x-a.x,dz=point.z-a.z;
    if(Math.hypot(dx,dz)>.75)arrow(a.x+dx*.55,a.z+dz*.55,Math.atan2(dz,dx),white);
  });
  for(const p of TRAINING_PILLARS){
    c.beginPath();c.arc(p.x+.21,p.z+.21,.39,0,Math.PI*2);c.fillStyle=ink;c.fill();c.lineWidth=.06;c.strokeStyle=orange;c.stroke();
  }
  for(const x of [-1.4,0])path([{x,z:8.65},{x,z:11.15}],white,.045);
  for(const z of [8.76,10.63,11.03])arrow(yardGate.x,z,Math.PI/2);
  for(const z of [11.81,13.4]){c.setLineDash([.3,.22]);path([{x:.65,z},{x:4.78,z}],white,.035);c.setLineDash([]);}
  for(let x=.9;x<4.85;x+=.68)arrow(x,12.6,0);
  const bay=(b:typeof yardBay)=>{
    const w=b.maxX-b.minX,h=b.maxZ-b.minZ;
    c.fillStyle='#39ae83';c.fillRect(b.minX,b.minZ,w,h);c.strokeStyle=white;c.lineWidth=.055;c.strokeRect(b.minX,b.minZ,w,h);
    text('P',b.minX+w/2,b.minZ+h/2,1.05);
    for(let j=0;j<6;j++){c.fillStyle=j%2?ink:orange;c.fillRect(b.maxX+.08,b.minZ+j*h/6,.13,h/6);}
  };
  bay(yardBay);bay(full.docking);
  dot('A',-4.95,4.22);dot('B',yardGate.x,8.18);dot('C',.25,12.06);
  TRAINING_GATES.forEach((g,i)=>{dot('0'+(i+1),g.x,14.36,blue);text(g.width.toFixed(2)+' m',g.x,15.52,.24,ink);});
  const turn=[full.gate[1],...full.corner,full.side,full.dockEntry];
  path(turn,white,.19);path(turn,blue,.11);
  for(const x of [-1,1,3,5.5,7.3])arrow(x,x<4?15.85:17.3,0,blue);
  text('G1',-6.15,16.78,1.08,ink);text('DRIVING',-4.01,16.5,.47,ink);text('ACADEMY',-4,17,.44,ink);
  path([{x:-6.9,z:17.51},{x:-2.7,z:17.51}],orange,.065);
  path([{x:6.8,z:2.85},{x:6.8,z:4.3},{x:6.3,z:5.3}],'#906bbc',.105);
  for(const x of [-7.8,12.2]){
    const fade=c.createLinearGradient(x,0,x+(x<0?1.65:-1.65),0);fade.addColorStop(0,'#152f3077');fade.addColorStop(1,'#152f3000');
    c.fillStyle=fade;c.fillRect(-7.8,2.8,20,16);
  }
  // Soft contact and foliage shadows share the floor texture.
  function shade(x:number,z:number,w:number,d:number,alpha:number){
    c.save();c.translate(x,z);c.scale(w,d);
    const gradient=c.createRadialGradient(0,0,.05,0,0,1);
    gradient.addColorStop(0,'rgba(12,35,36,'+alpha+')');gradient.addColorStop(1,'rgba(18,38,36,0)');
    c.fillStyle=gradient;c.fillRect(-1,-1,2,2);c.restore();
  }
  for(const x of [-7.8,12.2])for(let i=0;i<48;i++){
    const cx=x+Math.sin(i*7)*.7,z=3+i*.33;
    shade(cx,z,1.95+Math.cos(i)*.8,1.15,.23);
    for(let j=0;j<6;j++)shade(cx+Math.sin(i*j)*1.55,z+Math.cos(j)*.55,.45,.28,.16);
  }
  for(const p of [...TRAINING_PILLARS,...TRAINING_GATES.flatMap(g=>[-1,1].map(k=>({x:g.x+k*(g.width/2+.21)-.21,z:g.z-.21})))]) {
    shade(p.x+.21,p.z+.21,.52,.47,.57);shade(p.x-.11,p.z+.29,.79,.25,.39);
  }
  for(const side of [-1,1])shade(yardGate.x+side*(yardGate.width/2+.16)-.21,yardGate.z+.03,.85,.4,.58);
  shade(6.05,8.8,3.85,2.95,.67);
  shade(2.86,7.72,.98,3.45,.57);
  shade(2.7,2.8,9,1.45,.58);
  const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=2;return map;
}
