import type {Scene} from '@babylonjs/core/scene';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode';
import {Mesh} from '@babylonjs/core/Meshes/mesh';
import {MeshBuilder} from '@babylonjs/core/Meshes/meshBuilder';
import {Color3} from '@babylonjs/core/Maths/math.color';
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector';
import {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial';

export const wheelRadius=.34,crankLength=.16,axleHeight=.39,axleForward=-.03;
export const gripHeight=1.08,gripForward=.45;
export function pedalPosition(phase:number,side:number){
  return new Vector3(side*.17,axleHeight+side*crankLength*Math.sin(phase),axleForward+side*crankLength*Math.cos(phase));
}

/** Original city bicycle. Bake paint into the vertices and keep just the
 * frame, two wheels, crank and level pedal platforms as moving groups. */
export function buildBicycle(scene:Scene,parent:TransformNode){
  const root=new TransformNode('bicycle',scene);root.parent=parent;
  const enamel='#973e29',trim='#e7c68b',alloy='#969f9e',rubber='#161b20',saddle='#3e2922';
  const finish=new StandardMaterial('bicycle-finish',scene);
  finish.specularColor.set(.12,.12,.12);finish.specularPower=42;
  const parts:Mesh[]=[];
  function paint(mesh:Mesh,hex:string){
    const c=Color3.FromHexString(hex),colours=new Float32Array(mesh.getTotalVertices()*4);
    for(let i=0;i<colours.length;i+=4){colours[i]=c.r;colours[i+1]=c.g;colours[i+2]=c.b;colours[i+3]=1;}
    mesh.setVerticesData('color',colours);
    mesh.material=finish;parts.push(mesh);
  }
  function assemble(name:string){
    const m=Mesh.MergeMeshes(parts,true,true)!;parts.length=0;
    m.name=name;m.parent=root;m.isPickable=false;m.receiveShadows=true;
    return m;
  }
  function tube(a:number[],b:number[],d:number,col:string){
    const p=Vector3.FromArray(a),q=Vector3.FromArray(b),v=q.subtract(p);
    const m=MeshBuilder.CreateCylinder('tube',{height:v.length(),diameter:d,tessellation:d<.01?4:8},scene);
    m.position=p.add(q).scale(.5);m.rotationQuaternion=Quaternion.FromUnitVectorsToRef(Vector3.Up(),v.normalize(),new Quaternion());
    paint(m,col);
  }
  function path(points:number[][],d:number,col:string){
    const m=MeshBuilder.CreateTube('pipe',{path:points.map(p=>Vector3.FromArray(p)),radius:d*.5,tessellation:6},scene);
    paint(m,col);
  }
  function box(x:number,y:number,z:number,width:number,height:number,depth:number,colour:string){
    const m=MeshBuilder.CreateBox('reflector',{width,height,depth},scene);
    m.position.set(x,y,z);paint(m,colour);
  }
  function rim(diameter:number,thickness:number,col:string,x=0,z=0){
    const m=MeshBuilder.CreateTorus('rim',{diameter,thickness,tessellation:diameter>.3?28:16},scene);
    m.rotation.z=Math.PI/2;m.position.set(x,0,z);paint(m,col);
  }
  const bottom=[0,axleHeight,axleForward],seat=[0,.838,-.17],head=[0,.86,.405];
  tube(seat,bottom,.04,enamel);tube(seat,head,.036,enamel);
  tube(bottom,[0,.729,.44],.044,enamel);tube([0,.72,.44],[0,.91,.39],.051,enamel);
  tube([0,.804,-.159],[0,.932,-.194],.028,alloy);
  tube([0,.9,.392],[0,1.036,.365],.026,alloy);
  tube([0,1.036,.365],[0,1.072,.484],.031,alloy);
  tube([0,.757,-.144],[0,.811,-.161],.043,trim);
  tube([0,.832,.412],[0,.871,.4],.054,trim);
  for(const s of [-1,1]){
    path([[s*.022,.82,-.176],[s*.071,.52,-.432],[s*.075,.34,-.57]],.019,enamel);
    tube([s*.075,.34,-.57],[s*.056,.39,-.03],.021,enamel);
    path([[0,.74,.43],[s*.059,.666,.455],[s*.065,.432,.51],[s*.065,.34,.57]],.023,enamel);
    tube([0,1.072,.484],[s*.195,gripHeight,gripForward],.025,alloy);
    tube([s*.182,gripHeight,gripForward],[s*.317,gripHeight,gripForward],.037,rubber);
    tube([s*.17,1.075,.455],[s*.28,1.05,.51],.012,alloy);
    path([[s*.17,1.067,.46],[s*.138,.992,.536],[s*.067,.892,.539],[0,.745,.454]],.005,rubber);
    tube([s*.05,.894,-.266],[0,.895,-.108],.009,alloy);
    // Mudguards cover the upper arcs, leaving clearance above both tyres.
    const z=s*.57;
    path(Array.from({length:15},(_,j)=>{
      const a=-1.24+j*.181;
      return [0,.34+.379*Math.cos(a),z-s*.379*Math.sin(a)];
    }),.039,'#626c70');
    tube([.066,.34,z],[.02,.52,z-s*.334],.006,alloy);
    tube([.085,.34+s*.039,-.57],[.085,.39+s*.1,-.03],.01,rubber);
  }
  for(const [z,w,d] of [[-.245,.219,.189],[-.139,.114,.196]]){
    const m=MeshBuilder.CreateSphere('saddle',{diameterX:w,diameterY:.068,diameterZ:d,segments:4},scene);
    m.position.set(0,.914,z);paint(m,saddle);
  }
  tube([0,.798,-.16],[0,.786,-.278],.021,rubber);
  box(0,.788,-.29,.069,.046,.023,'#da3524');
  box(0,.918,.441,.067,.067,.071,rubber);box(0,.918,.48,.06,.053,.01,'#f6dfb0');
  tube([-.104,0.39,-.03],[.104,.39,-.03],.057,alloy);
  const frame=assemble('bicycle-frame');
  const wheels:Mesh[]=[];
  for(const z of [-.57,.57]){
    rim(.638,.042,rubber);rim(.592,.018,alloy);
    tube([-.082,0,0],[.082,0,0],.052,alloy);
    for(let j=0;j<20;j++){
      const a=j*Math.PI/10;
      tube([j%2?.036:-.036,.021*Math.sin(a+.5),.021*Math.cos(a+.5)],[0,.295*Math.sin(a),.295*Math.cos(a)],.0037,alloy);
    }
    box(0,.222,0,.013,.024,.058,'#e18d29');
    const wheel=assemble('bicycle-wheel');wheel.position.set(0,wheelRadius,z);wheels.push(wheel);
  }
  const crank=new TransformNode('bicycle-crank',scene);crank.parent=root;crank.position.set(...bottom as [number,number,number]);
  rim(.196,.017,rubber,.085);
  for(const s of [-1,1]){
    tube([.085,s*.096,0],[.085,0,0],.011,alloy);
    tube([.085,0,s*.096],[.085,0,0],.011,alloy);
    tube([.11*s,0,0],[.11*s,0,s*crankLength],.026,alloy);
    tube([.11*s,0,s*crankLength],[.19*s,0,s*crankLength],.015,alloy);
  }
  const arms=assemble('bicycle-cranks');arms.parent=crank;
  const platforms=[-1,1].map(s=>{
    box(0,0,0,.114,.022,.092,rubber);
    for(const z of [-.047,.047])box(0,0,z,.075,.014,.006,'#e28d31');
    const m=assemble('bicycle-pedal');m.position.copyFrom(pedalPosition(0,s));return m;
  });
  root.setEnabled(false);
  return {root,frame,wheels,crank,platforms};
}
