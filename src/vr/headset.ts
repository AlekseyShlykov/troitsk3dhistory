import type {Engine} from '@babylonjs/core/Engines/engine';
import '@babylonjs/core/Engines/Extensions/engine.multiview';
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector';
import type {Camera} from '@babylonjs/core/Cameras/camera';
import type {Scene} from '@babylonjs/core/scene';
import {WebXRCamera} from '@babylonjs/core/XR/webXRCamera';
import {WebXRManagedOutputCanvas} from '@babylonjs/core/XR/webXRManagedOutputCanvas';
import {WebXRSessionManager} from '@babylonjs/core/XR/webXRSessionManager';
import {WebXRProjectionLayerWrapper} from '@babylonjs/core/XR/features/Layers/WebXRProjectionLayer';
import type {Room,Vec} from './room';
import type {Eyes,Pointer,View} from './view';

/** Frames a second to ask for: all headsets have it, and the city is heavy. */
const RATE=72;
const EYE_HEIGHT=1.6;
export const headsetPresent=async()=>{try{return !!await navigator.xr?.isSessionSupported?.('immersive-vr');}catch{return false;}};

/** One stay in the headset. Both eyes are drawn in one pass where the browser can do that with smooth edges. */
export class Headset implements View{
  readonly inside=true;
  private manager:WebXRSessionManager;private camera:WebXRCamera;private pressed=new Set<XRInputSource>();
  private placed='';private seen:Eyes|undefined;private before:Camera|null;
  /** How the picture reaches the headset, for the checks. */
  drawing:'one pass'|'two passes'='two passes';
  private constructor(private scene:Scene){
    this.before=scene.activeCamera;this.manager=new WebXRSessionManager(scene);
    this.camera=new WebXRCamera('headset',scene,this.manager);this.camera.compensateOnFirstFrame=false;this.camera.minZ=.08;
  }
  /** Must be called from a press of a button: browsers ask for that. `left` is called when the visitor takes the headset off. `onePass`: for the checks, instead of our own choice. */
  static async enter(scene:Scene,left:()=>void,onePass?:boolean){
    const headset=new Headset(scene);
    try{await headset.begin(left,onePass);return headset;}
    catch(error){const {manager}=headset;if(manager.session)await manager.exitXRAsync();else headset.dispose();throw error;}
  }
  private async begin(left:()=>void,onePass?:boolean){
    const {manager,scene,camera}=this,engine=scene.getEngine() as Engine,gl=engine._gl as WebGL2RenderingContext;
    await manager.initializeAsync();
    const session=await manager.initializeSessionAsync('immersive-vr',{optionalFeatures:['local-floor','layers']});
    session.addEventListener('end',()=>{this.dispose();left();},{once:true});
    session.addEventListener('selectstart',e=>{this.pressed.add(e.inputSource);});
    session.addEventListener('selectend',e=>{this.pressed.delete(e.inputSource);});
    await gl.makeXRCompatible();
    // Where the browser does not know the floor, the eyes are put at the height of a standing person.
    const space=await session.requestReferenceSpace('local-floor').catch(async()=>
      (await session.requestReferenceSpace('local')).getOffsetReferenceSpace(new XRRigidTransform({x:0,y:-EYE_HEIGHT,z:0})));
    manager.baseReferenceSpace=manager.referenceSpace=space;
    const depth={depthNear:camera.minZ,depthFar:1000},layer=(onePass??!!engine.getCaps().oculusMultiview)?this.bothEyes(session,engine):undefined;
    if(layer){manager.updateRenderState({...depth,layers:[layer.layer]});manager._setBaseLayerWrapper(layer);this.drawing='one pass';}
    else manager.updateRenderState({...depth,baseLayer:await new WebXRManagedOutputCanvas(manager,{canvasElement:engine.getRenderingCanvas()!,canvasOptions:{antialias:true,depth:true,stencil:false,alpha:false,framebufferScaleFactor:1}}).initializeXRLayerAsync(session)});
    // The edges of the picture may be coarser: nobody looks at them through the lens.
    if(layer)layer.layer.fixedFoveation=1;else manager.fixedFoveation=1;
    const rates=[...(session as XRSession&{supportedFrameRates?:Float32Array}).supportedFrameRates??[]].filter(r=>r>=RATE).sort((a,b)=>a-b);
    if(rates.length)void manager.updateTargetFrameRate(rates[0]).catch(()=>{/* The headset keeps its own. */});
    scene.activeCamera=camera;manager.runXRRenderLoop();
  }
  /** One picture with a layer for each eye: the city is sent to the graphics card once a frame instead of twice.
   * Only the extension of the Quest smooths the edges of such a picture; without it wires and window frames would
   * flicker with every movement of the head, so other headsets draw the eyes one after the other. */
  private bothEyes(session:XRSession,engine:Engine){
    // Babylon hands over the matrix of the right eye only in a uniform buffer, and it does without those in some browsers.
    if(!engine.getCaps().multiview||!engine.supportsUniformBuffers||typeof XRWebGLBinding==='undefined'||!session.enabledFeatures?.includes('layers'))return;
    try{
      const gl=engine._gl as WebGL2RenderingContext,binding=new XRWebGLBinding(session,gl);
      const layer=binding.createProjectionLayer({textureType:'texture-array',colorFormat:gl.RGBA,depthFormat:gl.DEPTH24_STENCIL8,scaleFactor:1,clearOnAccess:false});
      return new WebXRProjectionLayerWrapper(layer,true,binding);
    }catch(error){console.warn('Both eyes in one pass are not available',error);}
  }
  eyes(){
    const {camera}=this;
    // Before the first pose the camera is nowhere; without tracking it stays where it was.
    if(!camera.rigCameras.length||!camera._lastXRViewerPose)return this.seen;
    const {x,y,z,w}=camera.rotationQuaternion,ahead:Vec=[2*(x*z+w*y),2*(y*z-w*x),1-2*(x*x+y*y)],flat=Math.hypot(ahead[0],ahead[2]);
    // Looking straight up or down, the way the head was turned before still holds.
    const yaw=flat>.15?Math.atan2(ahead[0],ahead[2]):this.seen?.yaw??0;
    return this.seen={at:camera.position.asArray() as Vec,yaw,turned:camera.rotationQuaternion};
  }
  pointers(){
    const {manager}=this,frame=manager.currentFrame,found:Pointer[]=[];if(!frame||!manager.inXRSession)return found;
    for(const source of manager.session.inputSources){
      const pose=frame.getPose(source.targetRaySpace,manager.referenceSpace);if(!pose)continue;
      const {position:p,orientation:q}=pose.transform,pad=source.gamepad?.mapping==='xr-standard'?source.gamepad:undefined,held=(i:number)=>!!pad?.buttons[i]?.pressed;
      const glance=source.targetRayMode==='gaze'||source.targetRayMode==='transient-pointer',bare=glance||!!source.hand||(pad?.axes.length??0)<4;
      const grip=!bare&&source.gripSpace?frame.getPose(source.gripSpace,manager.referenceSpace)?.transform:undefined;
      found.push({key:source.handedness+'/'+source.targetRayMode,hand:source.handedness,from:[p.x,p.y,-p.z],
        along:[-2*(q.x*q.z+q.w*q.y),2*(q.w*q.x-q.y*q.z),1-2*(q.x*q.x+q.y*q.y)],
        pressed:this.pressed.has(source),straight:glance,bare,stick:bare?[0,0]:[pad!.axes[2],-pad!.axes[3]],
        fast:!bare&&(held(1)||held(3)),menu:!bare&&(held(4)||held(5)),
        grip:grip&&{at:new Vector3(grip.position.x,grip.position.y,-grip.position.z),turned:new Quaternion(grip.orientation.x,grip.orientation.y,-grip.orientation.z,-grip.orientation.w)},
        buzz:()=>{void (pad as {hapticActuators?:{pulse?(strength:number,ms:number):Promise<unknown>}[]}|undefined)?.hapticActuators?.[0]?.pulse?.(.35,25)?.catch?.(()=>{});}});
    }
    return found;
  }
  place(room:Room){
    const {manager}=this;if(!manager.inXRSession)return;
    const {position,orientation}=room.offset(),key=[position.x,position.y,position.z,orientation.y,orientation.w].join();if(key===this.placed)return;this.placed=key;
    // Always from the floor of the real room: errors of thousands of small steps must not add up to a tilt.
    manager.referenceSpace=manager.baseReferenceSpace.getOffsetReferenceSpace(new XRRigidTransform(position,orientation));
  }
  reach(metres:number){this.camera.maxZ=metres;}
  /** Under the menu of the headset itself the page is drawn less often. */
  rate(){const {manager}=this;return manager.inXRSession&&manager.session.visibilityState==='visible'?(manager.currentFrameRate??RATE):undefined;}
  leave(){return this.manager.exitXRAsync();}
  private dispose(){
    const {scene,camera,manager}=this;
    for(const eye of camera.rigCameras)eye.outputRenderTarget=null;
    camera.outputRenderTarget=null;scene.activeCamera=this.before;
    // The page is drawn for one eye again, and its shaders expect the plain set of matrices.
    scene._multiviewSceneUbo?.dispose();scene._multiviewSceneUbo=null;
    // Others are still being told that the session has ended.
    setTimeout(()=>{camera.dispose();manager.dispose();});
  }
}
