import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {TRAINING_GATES,TRAINING_OBSTACLES} from './drive-training-layout';

/** All pillars share the authored geometry; collisions use the same base footprints. */
export class DriveTrainingVisual {
 readonly group=new THREE.Group();revision=0;
 private fallback=new THREE.Group();
 private detailed=new THREE.Group();
 private distant=false;
 private gateMarkers:THREE.Mesh[]=[];
 private previous='';
 constructor(){
  this.group.name='training-yard';
  const pillars=TRAINING_OBSTACLES.filter(o=>o.id!=='转角护墙');
  const body=new THREE.CylinderGeometry(.175,.175,1.4,10),foot=new THREE.BoxGeometry(.42,.06,.42);
  const green=new THREE.MeshStandardMaterial({color:0x466b5b,roughness:.55}),cream=new THREE.MeshStandardMaterial({color:0xe7e1c8,roughness:.65});
  for(const [geometry,material,y]of [[body,green,.75],[foot,green,.03],[new THREE.CylinderGeometry(.185,.185,.10,10),cream,1.10],[new THREE.CylinderGeometry(.185,.185,.10,10),cream,.40]] as const){
   const mesh=new THREE.InstancedMesh(geometry,material,pillars.length);
   pillars.forEach((o,i)=>mesh.setMatrixAt(i,new THREE.Matrix4().compose(new THREE.Vector3(o.x+o.width/2,y,o.z+o.depth/2),new THREE.Quaternion(),new THREE.Vector3(o.width/.42,1,o.depth/.42))));this.fallback.add(mesh);
  }
  this.group.add(this.fallback,this.detailed);
  new GLTFLoader().load('../assets/training/pillar.glb',gltf=>{
   gltf.scene.updateMatrixWorld(true);
   gltf.scene.traverse(node=>{if(!(node instanceof THREE.Mesh))return;
    const mesh=new THREE.InstancedMesh(node.geometry.clone().applyMatrix4(node.matrixWorld),node.material,pillars.length);
    pillars.forEach((o,i)=>mesh.setMatrixAt(i,new THREE.Matrix4().compose(new THREE.Vector3(o.x+o.width/2,0,o.z+o.depth/2),new THREE.Quaternion(),new THREE.Vector3(o.width/.42,1,o.depth/.42))));
    mesh.name='ND-pillar-instances';this.detailed.add(mesh);
   });this.fallback.visible=this.distant;this.detailed.visible=!this.distant;this.group.userData.asset='loaded';this.revision++;
  },undefined,()=>{this.group.userData.asset='fallback';this.revision++;});
  TRAINING_GATES.forEach((g,i)=>{
   const marker=new THREE.Mesh(new THREE.PlaneGeometry(g.width,.09),new THREE.MeshBasicMaterial({color:0xffb45c,transparent:true}));
   marker.rotation.x=-Math.PI/2;marker.position.set(g.x,.018,g.z);this.group.add(marker);this.gateMarkers.push(marker);
  });
 }
 update(level:string,distant:boolean):void{
  if(this.distant!==distant){
   this.distant=distant;
   this.fallback.visible=distant||this.group.userData.asset!=='loaded';
   this.detailed.visible=!distant;
   this.revision++;
  }
  if(level===this.previous)return;this.previous=level;this.gateMarkers.forEach((m,i)=>{(m.material as THREE.MeshBasicMaterial).opacity=TRAINING_GATES[i].level===level?1:.45;});this.revision++;}
}
