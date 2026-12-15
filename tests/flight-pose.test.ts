import {describe,it,expect} from 'vitest';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine';
import {Scene} from '@babylonjs/core/scene';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode';
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector';
import {readFileSync} from 'node:fs';
import {FlightPose} from '../src/player/flight-pose';
describe('flight pose on the supplied civilian rig',()=>{
 it('extends both arms forward after the jump, without altering the restored walking skeleton',()=>{
  const glb=readFileSync(new URL('../public/assets/characters/civilian.glb',import.meta.url)),source=JSON.parse(glb.subarray(20,20+glb.readUInt32LE(12)).toString());
  const engine=new NullEngine(),scene=new Scene(engine),pivot=new TransformNode('pivot',scene),metric=new TransformNode('metric',scene);metric.parent=pivot;metric.position.y=-.9;metric.scaling.set(-.365,.365,.365);
  const nodes:TransformNode[]=source.nodes.map((n:{name:string;translation?:number[];rotation?:number[];scale?:number[]})=>{const t=new TransformNode(n.name,scene);if(n.translation)t.position.copyFromFloats(...n.translation as [number,number,number]);if(n.rotation)t.rotationQuaternion=Quaternion.FromArray(n.rotation);if(n.scale)t.scaling.copyFromFloats(...n.scale as [number,number,number]);return t;});
  source.nodes.forEach((n:{children?:number[]},i:number)=>n.children?.forEach(c=>nodes[c].parent=nodes[i]));for(const n of nodes)if(!n.parent)n.parent=metric;
  const pose=new FlightPose(pivot,nodes),positions=nodes.map(n=>n.position.asArray());pose.restore();
  const neck=nodes.find(n=>n.name==='Neck')!;neck.computeWorldMatrix(true);const face=Vector3.TransformNormal(Vector3.Forward(),neck.getWorldMatrix().clone().invert()).normalize();
  pose.update(1,0,0,0);neck.computeWorldMatrix(true);expect(Vector3.TransformNormal(face,neck.getWorldMatrix()).normalize().z).toBeGreaterThan(.8);
  for(const side of ['L','R'])for(const [a,b] of [['UpperArm','LowerArm'],['LowerArm','Palm']]){
   const first=nodes.find(n=>n.name===a+'.'+side)!,last=nodes.find(n=>n.name===b+'.'+side)!;first.computeWorldMatrix(true);last.computeWorldMatrix(true);
   expect(last.absolutePosition.subtract(first.absolutePosition).normalize().z).toBeGreaterThan(.98);
  }
  for(const side of ['L','R']){
   const heel=nodes.find(n=>n.name==='Foot.'+side+'_end')!,foot=nodes.find(n=>n.name==='Foot.'+side)!;
   heel.computeWorldMatrix(true);foot.computeWorldMatrix(true);
   // The end control points back from the toes and now follows the airflow.
   expect(heel.absolutePosition.subtract(foot.absolutePosition).normalize().z).toBeGreaterThan(.85);
  }
  pose.update(1,-.28,0,.8,2);
  const across=Vector3.TransformNormal(Vector3.Right(),pivot.getWorldMatrix());
  expect(Math.abs(across.y)).toBeGreaterThan(.2);
  pose.restore();expect(pivot.rotation.x).toBe(0);expect(nodes.map(n=>n.position.asArray())).toEqual(positions);scene.dispose();engine.dispose();
 });
});
