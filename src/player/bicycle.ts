import {Scene} from '@babylonjs/core/scene';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode';
import {Mesh} from '@babylonjs/core/Meshes/mesh';
import {MeshBuilder} from '@babylonjs/core/Meshes/meshBuilder';
import {Matrix,Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector';
import {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial';
import {movementConfig} from './config';
import {Color3} from '@babylonjs/core/Maths/math.color';

/** Original metric bicycle. Wheels and crank follow travelled distance. */
export class Bicycle {
  readonly root:TransformNode;readonly wheels:Mesh[]=[];readonly crank:TransformNode;
  phase=0;private nodes=new Map<string,TransformNode>();
  private rest:{node:TransformNode;p:Vector3;q:Quaternion}[]=[];
  private sides=new Map<string,number>();
  private legEnds=new Map<string,string>();
  constructor(scene:Scene,private riderRoot:TransformNode,nodes:TransformNode[]) {
    this.root=new TransformNode('bicycle',scene);this.root.parent=riderRoot;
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
    const material=(name:string,hex:string)=>{const m=new StandardMaterial(name,scene);m.diffuseColor=Color3.FromHexString(hex);return m;};
    const red=material('bike-enamel','#943e32'),rubber=material('bike-rubber','#272c29'),silver=material('bike-alloy','#a7b0aa');
    const parts:Mesh[]=[];
    const tube=(a:number[],b:number[],diameter:number,mat:StandardMaterial,list=parts)=>{
      const p=Vector3.FromArray(a),q=Vector3.FromArray(b),v=q.subtract(p);
      const mesh=MeshBuilder.CreateCylinder('bike-tube',{height:v.length(),diameter,tessellation:8},scene);
      mesh.position=p.add(q).scale(.5);mesh.rotationQuaternion=Quaternion.FromUnitVectorsToRef(Vector3.Up(),v.normalize(),new Quaternion());mesh.material=mat;list.push(mesh);return mesh;
    };
    const rear=[0,.34,-.57],front=[0,.34,.57],bottom=[0,.39,-.03],seat=[0,.86,-.19],head=[0,.88,.43];
    for(const [a,b] of [[rear,seat],[rear,bottom],[seat,bottom],[seat,head],[bottom,head],[head,front]])tube(a,b,.035,red);
    tube([0,.75,-.17],[0,.91,-.21],.026,silver);tube(head,[0,1.05,.45],.028,silver);
    tube([-.29,1.08,.48],[.29,1.08,.48],.025,silver);
    for(const x of [-.25,.25])tube([x-.065,1.08,.48],[x+.065,1.08,.48],.036,rubber);
    const saddle=MeshBuilder.CreateBox('bike-saddle',{width:.23,height:.065,depth:.29},scene);saddle.position.set(0,.91,-.19);saddle.material=rubber;parts.push(saddle);
    const frame=Mesh.MergeMeshes(parts,true,true,undefined,false,true)!;frame.name='bicycle-frame';frame.parent=this.root;
    for(const z of [-.57,.57]) {
      const wheelParts:Mesh[]=[];
      const tyre=MeshBuilder.CreateTorus('bike-tyre',{diameter:.64,thickness:.043,tessellation:24},scene);tyre.rotation.z=Math.PI/2;tyre.material=rubber;wheelParts.push(tyre);
      const rim=MeshBuilder.CreateTorus('bike-rim',{diameter:.59,thickness:.018,tessellation:24},scene);rim.rotation.z=Math.PI/2;rim.material=silver;wheelParts.push(rim);
      for(let i=0;i<12;i++){const a=i*Math.PI/6;tube([0,0,0],[0,Math.sin(a)*.29,Math.cos(a)*.29],.005,silver,wheelParts);}
      const wheel=Mesh.MergeMeshes(wheelParts,true,true,undefined,false,true)!;wheel.name='bicycle-wheel';wheel.parent=this.root;wheel.position.set(0,.34,z);this.wheels.push(wheel);
    }
    this.crank=new TransformNode('bicycle-crank',scene);this.crank.parent=this.root;this.crank.position.set(0,.39,-.03);
    const crankParts:Mesh[]=[];tube([-.15,0,-.16],[.15,0,.16],.022,silver,crankParts);
    for(const side of [-1,1]) {const pedal=MeshBuilder.CreateBox('bike-pedal',{width:.11,height:.025,depth:.08},scene);pedal.position.set(side*.17,0,side*.16);pedal.material=rubber;crankParts.push(pedal);}
    const pedals=Mesh.MergeMeshes(crankParts,true,true,undefined,false,true)!;pedals.parent=this.crank;
    for(const mesh of this.root.getChildMeshes()){mesh.isPickable=false;mesh.receiveShadows=true;}
    this.root.setEnabled(false);
  }
  private restore(){for(const {node,p,q} of this.rest){node.position.copyFrom(p);node.rotationQuaternion=q.clone();}}
  set enabled(on:boolean){this.root.setEnabled(on);if(!on)this.restore();}
  get meshes(){return this.root.getChildMeshes();}
  advance(distance:number){for(const wheel of this.wheels)wheel.rotation.x+=distance/.34;this.phase=(this.phase+distance/.34/2.6)%(Math.PI*2);this.crank.rotation.x=-this.phase;}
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
    this.position(this.nodes.has('Body')?'Body':'Hips',this.point(new Vector3(0,this.nodes.has('Body')?.95:.99,-.19)));
    const torso=this.nodes.get('Torso'),neck=this.nodes.get('Neck');if(torso&&neck)this.aim(torso,neck,this.point(new Vector3(0,1.58,.08)));
    const forward=Vector3.TransformNormal(new Vector3(0,0,1),this.riderRoot.getWorldMatrix()).normalize();
    const back=forward.scale(-1);
    for(const side of ['L','R']){
      const sign=this.sides.get('UpperLeg.'+side)!;
      const angle=this.phase+(sign<0?Math.PI:0);
      const footTarget=this.point(new Vector3(sign*.17,.39+Math.sin(angle)*.16,-.03+Math.cos(angle)*.16));
      const end=this.legEnds.get(side)!;
      this.limb('UpperLeg.'+side,'LowerLeg.'+side,end,footTarget,forward);
      if(end!=='Foot.'+side){const ankle=this.nodes.get(end)!;ankle.computeWorldMatrix(true);this.position('Foot.'+side,ankle.absolutePosition);}
      const foot=this.nodes.get('Foot.'+side),toe=this.nodes.get('Foot.'+side+'_end');if(foot&&toe)this.aim(foot,toe,footTarget.add(forward.scale(.22)));
      const handSign=this.sides.get('UpperArm.'+side)!;
      this.limb('UpperArm.'+side,'LowerArm.'+side,'Palm.'+side,this.point(new Vector3(handSign*.25,1.08,.48)),back);
    }
  }
  get debug(){
    const inverse=this.riderRoot.computeWorldMatrix(true).clone().invert();
    const joints=Object.fromEntries(['L','R'].map(side=>[side,Object.fromEntries(['UpperLeg','LowerLeg','Foot','Palm'].map(name=>{
      const n=this.nodes.get(name+'.'+side);n?.computeWorldMatrix(true);
      return [name,n?Vector3.TransformCoordinates(n.absolutePosition,inverse).asArray():null];
    }))]));
    return {visible:this.root.isEnabled(),speedKmh:movementConfig.bikeSpeed*3.6,phase:this.phase,wheelAngle:this.wheels[0].rotation.x,joints};
  }
}
