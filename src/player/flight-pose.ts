import {TransformNode} from '@babylonjs/core/Meshes/transformNode';
import {Matrix,Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector';
/** Original pose for the supplied character: aim both arms along the body's
 * up axis, then tilt the whole figure around its waist into the flight vector. */
export class FlightPose {
 private nodes=new Map<string,TransformNode>();
 private rest:{node:TransformNode;p:Vector3;q:Quaternion}[]=[];
 constructor(private pivot:TransformNode,nodes:TransformNode[]){
  for(const node of nodes){this.nodes.set(node.name,node);this.rest.push({node,p:node.position.clone(),q:node.rotationQuaternion?.clone()??Quaternion.FromEulerVector(node.rotation)});}
 }
 restore(){for(const {node,p,q} of this.rest){node.position.copyFrom(p);node.rotationQuaternion??=new Quaternion();node.rotationQuaternion.copyFrom(q);}this.pivot.rotation.setAll(0);this.pivot.position.y=.9;}
 private aim(name:string,childName:string,direction:Vector3,blend:number){
  const node=this.nodes.get(name),child=this.nodes.get(childName);if(!node||!child)return;
  node.computeWorldMatrix(true);child.computeWorldMatrix(true);
  const inverse=node.parent?node.parent.getWorldMatrix().clone().invert():Matrix.Identity();
  const from=Vector3.TransformNormal(child.absolutePosition.subtract(node.absolutePosition),inverse).normalize(),to=Vector3.TransformNormal(direction,inverse).normalize();
  const current=node.rotationQuaternion!,delta=Quaternion.FromUnitVectorsToRef(from,to,new Quaternion());node.rotationQuaternion=Quaternion.Slerp(current,delta.multiply(current),blend);node.computeWorldMatrix(true);
 }
 private rotate(name:string,axis:Vector3,angle:number){
  const node=this.nodes.get(name);if(!node)return;node.parent?.computeWorldMatrix(true);
  const inverse=node.parent?node.parent.getWorldMatrix().clone().invert():Matrix.Identity();
  const handedness=Math.sign(node.parent?.getWorldMatrix().determinant()??1)||1;
  node.rotationQuaternion=Quaternion.RotationAxis(Vector3.TransformNormal(axis,inverse).normalize(),angle*handedness).multiply(node.rotationQuaternion!);
 }
 update(blend:number,pitch:number,crouch:number,bank:number){
  this.restore();this.pivot.position.y=.9;
  this.pivot.rotation.x=blend*(Math.PI/2+pitch);this.pivot.rotation.z=bank*blend*.12;
  this.pivot.computeWorldMatrix(true);const up=Vector3.TransformNormal(Vector3.Up(),this.pivot.getWorldMatrix()).normalize();
  const right=Vector3.TransformNormal(Vector3.Right(),this.pivot.getWorldMatrix()).normalize();this.rotate('Torso',right,-crouch);this.rotate('Neck',right,-blend*Math.PI*.4);
  for(const side of ['L','R']){this.aim('UpperArm.'+side,'LowerArm.'+side,up,blend);this.aim('LowerArm.'+side,'Palm.'+side,up,blend);}
 }
}
