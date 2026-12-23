import * as THREE from 'three';
import {yardPosts, TRAINING_OBSTACLES} from './drive-training-layout';

// Bake the fixed perimeter into one vertex-coloured mesh. No per-tree objects at runtime.
export function garden(){
  const perimeter=new THREE.Group(), entrance=new THREE.Group(), backdrop=new THREE.Group();
  const material=new THREE.MeshBasicMaterial({vertexColors:true,toneMapped:false});
  function bake(parent:THREE.Group){
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    parent.add(new THREE.Mesh(geometry,material));
    positions.length=colors.length=0;
  }
  const positions:number[]=[],colors:number[]=[];
  const cube=new THREE.BoxGeometry();
  const colour=new THREE.Color(),point=new THREE.Vector3();
  let seed=61;
  const random=()=>((seed=seed*16807%2147483647)/2147483647);
  function shape(g:THREE.BufferGeometry,x:number,y:number,z:number,w:number,h:number,d:number,tint:number){
    const p=g.attributes.position,n=g.attributes.normal;
    colour.setHex(tint);
    for(let i=0;i<(g.index?.count??p.count);i++){
      const j=g.index?g.index.getX(i):i;
      point.fromBufferAttribute(p,j);
      positions.push(x+point.x*w,y+point.y*h,z+point.z*d);
      const light=.68+.29*n.getY(j)+.12*n.getX(j);
      colors.push(colour.r*light,colour.g*light,colour.b*light);
    }
  }
  const box=(x:number,y:number,z:number,w:number,h:number,d:number,tint:number)=>shape(cube,x,y,z,w,h,d,tint);
  const dark=0x173932,brass=0xcb9658;
  // Keep the upper edge of the yard open in chase view when the camera crosses it.
  for(const x of [-5.9,10.7]){
    const width=x<0?4.2:3;
    box(x,.74,2.72,width,.09,.1,dark);
    for(let j=0;j<width;j+=.17)box(x-width/2+j,.51,2.72,.06,1.02,.055,dark);
  }
  for(const x of [-3.76,-1.19,1.19,3.2,5.56,8.04,9.18]){
    box(x,1.48,2.77,.08,2.96,.12,dark);
    box(x+.04,1.48,2.84,.025,2.96,.03,brass);
  }
  box(2.7,2.74,2.77,13.12,.75,.4,0x123f39);
  box(2.7,3.14,2.72,13.22,.08,.67,0xebe5d5);
  box(2.7,2.36,2.82,13.26,.08,.58,brass);
  box(2.7,2.26,2.83,13.13,.08,.56,dark);
  for(const x of [-3.68,2.65,9.07])for(const d of [-.1,0,.1])box(x+d,2.75,2.98,.035,.61,.025,brass);
  box(2.7,3.1,-.39,13.14,.08,6.5,0xb2b9b2);
  for(let i=1;i<17;i++)box(-3.87+i*.77,3.15,-.39,.019,.025,6.5,0x848e88);
  for(const x of [-2.46,2.72,7.81]){
    box(x,3.19,-.35,1.27,.1,.82,0x506761);
    box(x,3.25,-.35,1.18,.04,.75,0x93abad);
  }
  for(const [x,w] of [[-2.48,2.65],[3.37,4.45],[8.6,1.2]]){
    for(const y of [.16,.97,2.18])box(x,y,2.91,w,.065,.075,dark);
    box(x,1.59,2.84,.043,1.18,.05,dark);
  }
  bake(entrance);
  for(const x of [4.15,8.45]){
    box(x,1.05,9.91,.085,2.1,.085,dark);
    box(x,1.95,9.78,.44,.18,.24,brass);
  }
  box(6.3,2.1,9.91,4.4,.09,.1,dark);
  for(const x of [4.69,7.91])for(let i=-4;i<=4;i++)
    box(x+i*.07,1,10.38,.026,.15+Math.abs(Math.cos(i*2.2))*.42,.025,0xf0e6c9);
  bake(backdrop);
  box(2,-.11,8,74,.16,68,0x6b785e);
  box(2.2,-.046,21.64,30,.08,5.65,0xc5c9c0);
  for(let j=0;j<5;j++)box(2.2,-.005,19.8+j,30,.005,.015,0x979e91);
  for(let j=-12;j<17;j++)box(j+.2,-.005,21.64,.015,.005,5.65,0x979e91);
  for(const x of [-8.25,12.65]){
    box(x,.16,10.8,.9,.32,16,0x324943);
    box(x,.33,10.8,.94,.05,16,0xe7dcc7);
    box(x,.38,10.8,.8,.06,16,0x344d25);
    for(let i=0;i<7;i++)box(x+(x<0?-1.5:1.5),1.55,1+i*2.9,.24,3.1,.24,0x62492e);
    for(const z of [6,12,17]){
      const bx=x+(x<0?-1.95:1.95);
      for(let i=0;i<4;i++)box(bx+i*.13,.46,z,.115,.09,1.8,0xb17639);
      for(const dz of [-.64,.64])box(bx+.2,.22,z+dz,.42,.45,.08,dark);
    }
    const corner=x+(x<0?1.45:-1.45);
    box(corner,.12,19.2,3.8,.26,.82,0xc4c7b8);
    box(corner,.27,19.2,3.69,.05,.73,dark);
  }
  for(const o of TRAINING_OBSTACLES.filter(o=>o.id==='转角护墙')){
    const x=o.x+o.width/2,z=o.z+o.depth/2;
    box(x,.39,z,o.width,.78,o.depth,0x97aaa2);
    box(x,.79,z,o.width,.04,o.depth,dark);
    for(let i=-2;i<=2;i++)box(x+i*o.width*.2,.816,z+i*o.depth*.2,.13,.02,.13,0xffcc6d);
  }
  for(const p of yardPosts){
    const x=p.x+p.width/2,z=p.z+p.depth/2;
    box(x,.63,z,p.width,1.26,p.depth,0x106555);
    box(x,.68,z+.166,.11,.77,.02,0xff812e);
    box(x,.68,z-.166,.11,.77,.02,0xff812e);
    box(x,.055,z,.35,.11,.35,dark);
  }
  box(3.05,.74,5.52,.1,.84,.1,dark);
  bake(perimeter);
  cube.dispose();
  return {perimeter,entrance,backdrop,foliage:planting(random)};
}

// One shared cutout atlas for the whole garden. Bake colour variation only once.
function planting(random:()=>number){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=512;
  const c=canvas.getContext('2d')!;
  const circle=(x:number,y:number,r:number,fill:string)=>{
    c.fillStyle=fill;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();
  };
  const greens=['#123229','#1e4529','#315525','#497431','#73933b','#94af54','#b3c76e'];
  // Draw shaded clusters from the lower branches to sunlit tips.
  for(let i=0;i<115;i++){
    const a=i*2.4,r=Math.sqrt(random()),x=256+Math.sin(a)*r*199,y=190+Math.cos(a)*r*139;
    const tone=Math.floor((340-y)/125+random()*1.7);
    circle(x,y,30,greens[tone]);
    for(let j=0;j<76;j++){
      const angle=j*2.4,d=Math.sqrt(random()),dy=Math.cos(angle)*d;
      const light=Math.max(0,Math.min(6,tone+Math.floor(random()*3-dy*1.8)));
      circle(x+Math.sin(angle)*d*45,y+dy*37,1.6+random()*5,greens[light]);
    }
  }
  for(let i=0;i<1300;i++){
    const x=6+random()*500,y=413+random()*93;
    circle(x,y,2+random()*4,greens[Math.floor(random()*4+(508-y)/40)]);
  }
  for(let i=0;i<48;i++){
    const x=10+random()*492,y=402+random()*60;
    for(let j=0;j<14;j++)circle(x+random()*15-7,y+random()*18-9,1.5+random()*2.3,
      ['#ffcfe8','#b25a98','#ed96ce','#fff5cb'][i%4]);
  }
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
  const material=new THREE.MeshBasicMaterial({map:texture,alphaTest:.45,side:THREE.DoubleSide,toneMapped:false});
  function strip(){
    const positions:number[]=[],uv:number[]=[];
    function card(x:number,y:number,z:number,w:number,h:number,yaw:number,tilt:number,flowers=false){
      const sine=Math.sin(yaw),cosine=Math.cos(yaw);
      for(const i of [0,1,2,2,1,3]){
        const u=i%2,v=Math.floor(i/2),a=(u-.5)*w,b=(v-.5)*h;
        positions.push(x+a*cosine-b*sine*Math.sin(tilt),y+b*Math.cos(tilt),z+a*sine+b*cosine*Math.sin(tilt));
        uv.push(u,flowers?v*.25:.25+v*.75);
      }
    }
    function tree(x:number,z:number){
      const y=3.82+random()*.56,w=4.8+random()*1.2;
      for(let j=0;j<3;j++)card(x,y,z,w,3.6,j*Math.PI/3+random()*.65,.12+random()*.51);
      card(x,y+.58,z,w,4.8,random()*2,1.53);
    }
    function flowers(x:number,z:number,y:number,length:number,yaw:number){
      for(const lean of [-.86,.86])card(x,y,z,length,.9,yaw,lean,true);
    }
    function mesh(){
      const g=new THREE.BufferGeometry();
      g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
      g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
      return new THREE.Mesh(g,material);
    }
    return {tree,flowers,mesh};
  }
  const center=strip();
  for(let j=0;j<10;j++)center.tree(-11+j*3,-4.3+random()*.45);
  for(const x of [-8.45,-5.8,11.2,14])center.tree(x,-1.25);
  for(let j=0;j<3;j++)center.flowers(3.05,6.12+j*1.58,.65,1.72,Math.PI/2);
  const sides=[-8.25,12.65].map(x=>{
    const side=strip(),sign=x<0?-1:1;
    for(let i=0;i<7;i++)side.tree(x+sign*1.5,1+i*2.9);
    for(let i=0;i<9;i++)side.flowers(x,3.7+i*1.78,.6,1.91,Math.PI/2);
    for(let i=0;i<2;i++)side.flowers(x-sign*(.55+i*1.8),19.2,.54,1.9,0);
    return side.mesh();
  });
  return [center.mesh(),...sides];
}
