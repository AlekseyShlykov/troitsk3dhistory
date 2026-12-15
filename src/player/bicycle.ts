import {Scene} from '@babylonjs/core/scene';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode';
import {Mesh} from '@babylonjs/core/Meshes/mesh';
import {buildBicycle,gripHeight,gripForward,pedalPosition,wheelRadius} from './bike-model';
import {Matrix,Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector';

import {movementConfig} from './config';


/** Original metric bicycle. Wheels and crank follow travelled distance. */
export class Bicycle {
  readonly root:TransformNode;readonly wheels:Mesh[];private platforms:Mesh[];readonly crank:TransformNode;
  phase=0;private nodes=new Map<string,TransformNode>();
  private rest:{node:TransformNode;p:Vector3;q:Quaternion}[]=[];
  private sides=new Map<string,number>();
  private legEnds=new Map<string,string>();
  constructor(scene:Scene,private riderRoot:TransformNode,nodes:TransformNode[]) {
    const model=buildBicycle(scene,riderRoot);
    this.root=model.root;this.wheels=model.wheels;this.crank=model.crank;this.platforms=model.platforms;
    for(const node of nodes){this.nodes.set(node.name,node);this.rest.push({node,p:node.position.clone(),q:node.rotationQuaternion?.clone()??Quaternion.FromEulerVector(node.rotation)});}
    // glTF conversion may reflect the source skeleton. Resolve anatomical sides
    // in the bicycle's coordinates instead of assuming that L means positive X.
    const inverse=riderRoot.computeWorldMatrix(true).clone().invert();
    for(const side of ['L','R'])for(const limb of ['UpperLeg','UpperArm']){
      const node=this.nodes.get(limb+'.'+side);node?.computeWorldMatrix(true);
      const x=node?Vector3.TransformCoordinates(node.absolutePosition,inverse).x:0;
      this.sides.set(limb+'.'+side,Math.sign(x)||(side==='L'?-1:1));
    }
    for(const side of ['L','R']){
      const foot=this.nodes.get('Foot.'+side),lower=this.nodes.get('LowerLeg.'+side);
      if(foot&&lower&&foot.parent!==lower){
        // This exported control rig has independent feet. Preserve a virtual
        // ankle on the shin for IK, then place the independent foot at it.
        lower.computeWorldMatrix(true);foot.computeWorldMatrix(true);
        const ankle=new TransformNode('bicycle-ankle.'+side,scene);ankle.parent=lower;
        ankle.position.copyFrom(Vector3.TransformCoordinates(foot.absolutePosition,lower.getWorldMatrix().clone().invert()));
        this.nodes.set(ankle.name,ankle);this.legEnds.set(side,ankle.name);
      }else this.legEnds.set(side,'Foot.'+side);
    }
  }
  private restore(){for(const {node,p,q} of this.rest){node.position.copyFrom(p);node.rotationQuaternion??=new Quaternion();node.rotationQuaternion.copyFrom(q);}}
  set enabled(on:boolean){this.root.setEnabled(on);if(!on)this.restore();}
  get meshes(){return this.root.getChildMeshes();}
  advance(distance:number,dt?:number){
    for(const wheel of this.wheels)wheel.rotation.x=(wheel.rotation.x+distance/wheelRadius)%(Math.PI*2);
    // Higher virtual gears keep sprint cadence below 105 rpm.
    const delta=distance/(wheelRadius*2.6),cap=dt===undefined?Infinity:dt*Math.PI*3.5;
    this.phase=(this.phase-Math.sign(delta)*Math.min(cap,Math.abs(delta)))%(Math.PI*2);
    this.crank.rotation.x=-this.phase;
    this.platforms.forEach((platform,i)=>platform.position.copyFrom(pedalPosition(this.phase,i*2-1)));
  }
  private point(p:Vector3){this.riderRoot.computeWorldMatrix(true);return Vector3.TransformCoordinates(p,this.riderRoot.getWorldMatrix());}
  private position(name:string,target:Vector3){const node=this.nodes.get(name);if(!node)return;node.parent?.computeWorldMatrix(true);const inverse=node.parent?node.parent.getWorldMatrix().clone().invert():Matrix.Identity();node.position.copyFrom(Vector3.TransformCoordinates(target,inverse));node.computeWorldMatrix(true);}
  private aim(node:TransformNode,child:TransformNode,target:Vector3){
    node.computeWorldMatrix(true);child.computeWorldMatrix(true);
    const inverse=node.parent?node.parent.getWorldMatrix().clone().invert():Matrix.Identity();
    const origin=Vector3.TransformCoordinates(node.absolutePosition,inverse);
    const from=Vector3.TransformCoordinates(child.absolutePosition,inverse).subtract(origin).normalize();
    const to=Vector3.TransformCoordinates(target,inverse).subtract(origin).normalize();
    const delta=Quaternion.FromUnitVectorsToRef(from,to,new Quaternion());node.rotationQuaternion=delta.multiply(node.rotationQuaternion??Quaternion.FromEulerVector(node.rotation));node.computeWorldMatrix(true);
  }
  private limb(upperName:string,lowerName:string,endName:string,target:Vector3,pole:Vector3){
    const upper=this.nodes.get(upperName),lower=this.nodes.get(lowerName),end=this.nodes.get(endName);if(!upper||!lower||!end)return;
    upper.computeWorldMatrix(true);lower.computeWorldMatrix(true);end.computeWorldMatrix(true);
    const start=upper.absolutePosition.clone(),a=Vector3.Distance(start,lower.absolutePosition),b=Vector3.Distance(lower.absolutePosition,end.absolutePosition);
    const vector=target.subtract(start),d=Math.min(a+b-.001,Math.max(Math.abs(a-b)+.001,vector.length())),direction=vector.normalize();
    const along=(a*a-b*b+d*d)/(2*d),bend=pole.subtract(direction.scale(Vector3.Dot(pole,direction))).normalize();
    const joint=start.add(direction.scale(along)).add(bend.scale(Math.sqrt(Math.max(0,a*a-along*along))));
    this.aim(upper,lower,joint);this.aim(lower,end,target);
  }
  pose(){
    this.restore();
    this.position(this.nodes.has('Body')?'Body':'Hips',this.point(new Vector3(0,this.nodes.has('Body')?.971:.99,-.135)));
    const torso=this.nodes.get('Torso'),neck=this.nodes.get('Neck'),head=this.nodes.get('Head');
    const forward=Vector3.TransformNormal(Vector3.Forward(),this.riderRoot.computeWorldMatrix(true)).normalize();
    const up=Vector3.TransformNormal(Vector3.Up(),this.riderRoot.getWorldMatrix()).normalize();
    const sideAxis=Vector3.TransformNormal(Vector3.Right(),this.riderRoot.getWorldMatrix()).normalize();
    if(torso&&neck)this.aim(torso,neck,this.point(new Vector3(0,1.64,.077)));
    if(neck&&head){
      neck.computeWorldMatrix(true);
      this.aim(neck,head,neck.absolutePosition.add(up).addInPlace(forward.scale(.09)));
    }
    for(const side of ['L','R']){
      const sign=this.sides.get('UpperLeg.'+side)!;
      const pedal=pedalPosition(this.phase,sign),end=this.legEnds.get(side)!;
      // This rig's Foot pivot sits near the heel. Its exported end points
      // backwards. Keep the ball of the foot on the level pedal platform.
      const independent=end!=='Foot.'+side;
      const target=independent?pedal.add(new Vector3(0,.034,-.113)):pedal;
      const footTarget=this.point(target);
      this.limb('UpperLeg.'+side,'LowerLeg.'+side,end,footTarget,forward.add(sideAxis.scale(.09*sign)));
      if(independent){
        const ankle=this.nodes.get(end)!;ankle.computeWorldMatrix(true);this.position('Foot.'+side,ankle.absolutePosition);
        const foot=this.nodes.get('Foot.'+side),heel=this.nodes.get('Foot.'+side+'_end');
        if(foot&&heel)this.aim(foot,heel,footTarget.subtract(forward).addInPlace(up.scale(.064)));
      }
      const handSign=this.sides.get('UpperArm.'+side)!;
      const wrist=this.point(new Vector3(handSign*.246,gripHeight+.039,gripForward-.078));
      this.limb('UpperArm.'+side,'LowerArm.'+side,'Palm.'+side,wrist,forward.scale(-1).add(sideAxis.scale(.44*handSign)));
      const palm=this.nodes.get('Palm.'+side),mid=this.nodes.get('MiddleHand.'+side),tip=this.nodes.get('Fingers.'+side);
      if(palm&&mid&&tip){
        this.aim(palm,mid,this.point(new Vector3(handSign*.246,gripHeight+.027,gripForward)));
        this.aim(mid,tip,this.point(new Vector3(handSign*.246,gripHeight-.031,gripForward+.04)));
        const endFinger=this.nodes.get('Fingers.'+side+'_end');
        if(endFinger)this.aim(tip,endFinger,tip.absolutePosition.add(forward));
      }
    }
  }
  get debug(){
    const inverse=this.riderRoot.computeWorldMatrix(true).clone().invert();
    const joints=Object.fromEntries(['L','R'].map(side=>[side,Object.fromEntries(['UpperLeg','LowerLeg','Foot','HeelAxis','Palm','MiddleHand','Fingers'].map(name=>{
      const n=this.nodes.get(name==='HeelAxis'?'Foot.'+side+'_end':name+'.'+side);n?.computeWorldMatrix(true);
      return [name,n?Vector3.TransformCoordinates(n.absolutePosition,inverse).asArray():null];
    }))]));
    return {visible:this.root.isEnabled(),speedKmh:movementConfig.bikeSpeed*3.6,phase:this.phase,wheelAngle:this.wheels[0].rotation.x,joints};
  }
}
