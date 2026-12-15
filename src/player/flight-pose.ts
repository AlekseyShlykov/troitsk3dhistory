import {TransformNode} from '@babylonjs/core/Meshes/transformNode';
import {Matrix,Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector';
/** Original pose for the supplied character: aim both arms along the body's
 * up axis, then tilt the whole figure around its waist into the flight vector. */
export class FlightPose {
 private ankles=new Map<string,Vector3>();
 private nodes=new Map<string,TransformNode>();
 private rest:{node:TransformNode;p:Vector3;q:Quaternion}[]=[];
 constructor(private pivot:TransformNode,nodes:TransformNode[]){
  for(const node of nodes){this.nodes.set(node.name,node);this.rest.push({node,p:node.position.clone(),q:node.rotationQuaternion?.clone()??Quaternion.FromEulerVector(node.rotation)});}
  for(const side of ['L','R']){
   const foot=this.nodes.get('Foot.'+side),shin=this.nodes.get('LowerLeg.'+side);
   if(!foot||!shin||foot.parent===shin)continue;
   foot.computeWorldMatrix(true);
   this.ankles.set(side,Vector3.TransformCoordinates(foot.absolutePosition,shin.computeWorldMatrix(true).clone().invert()));
  }
 }
 restore(){for(const {node,p,q} of this.rest){node.position.copyFrom(p);node.rotationQuaternion??=new Quaternion();node.rotationQuaternion.copyFrom(q);}this.pivot.rotationQuaternion=null;this.pivot.rotation.setAll(0);this.pivot.position.y=.9;}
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
 update(blend:number,pitch:number,crouch:number,bank:number,time=0){
  this.restore();
  const t=blend*blend*(3-2*blend),breath=Math.sin(time*2.7)*t;
  this.pivot.position.y=.9-crouch*.54+.013*breath;
  // Roll around the extended body's long axis, even in a steep climb.
  this.pivot.rotationQuaternion=Quaternion.RotationAxis(Vector3.Right(),t*(Math.PI/2+pitch))
    .multiply(Quaternion.RotationAxis(Vector3.Up(),-bank*t*.38));
  const transform=this.pivot.computeWorldMatrix(true);
  const local=(x:number,y:number,z:number)=>Vector3.TransformNormal(new Vector3(x,y,z),transform).normalize();
  const right=local(1,0,0);
  this.rotate('Torso',right,.92*crouch-.14*t-.014*breath);
  this.rotate('Neck',right,-.97*t-.75*crouch);
  this.rotate('Head',right,-.31*t);
  for(const side of ['L','R']){
    const s=side==='L'?-1:1,lag=s*(.038*breath+.055*t);
    // Bring the arms through a forward reach rather than the bind T-pose.
    this.aim('UpperArm.'+side,'LowerArm.'+side,local(s*(.19-.11*t),-1+2*t,.16+Math.sin(t*Math.PI)*.67-.12*t+.03*bank),1);
    this.aim('LowerArm.'+side,'Palm.'+side,local(-s*.135,-1+2*t,.45+Math.sin(t*Math.PI)*.59-.45*t),1);
    this.aim('Palm.'+side,'MiddleHand.'+side,local(-s*.075,-1+2*t,.35*(1-t)),1);
    this.aim('MiddleHand.'+side,'Fingers.'+side,local(-s*.14,.83,.47),t);
    // Fold the knees on takeoff, taper the feet behind the hips in flight.
    this.rotate('UpperLeg.'+side,right,-3.35*crouch-.085*t+lag);
    this.rotate('LowerLeg.'+side,right,5.65*crouch+.19*t-lag*.55);
    const foot=this.nodes.get('Foot.'+side),shin=this.nodes.get('LowerLeg.'+side),offset=this.ankles.get(side);
    if(foot?.parent&&shin&&offset){
      const world=Vector3.TransformCoordinates(offset,shin.computeWorldMatrix(true));
      foot.position.copyFrom(Vector3.TransformCoordinates(world,foot.parent.computeWorldMatrix(true).clone().invert()));
      this.rotate('Foot.'+side,right,t*1.22+lag);
    }
  }
 }
}
