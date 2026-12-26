// A headset made of plain JavaScript, put into a page before it starts. It has two eyes, a floor and
// two controllers, and does what the WebXR of a browser does as far as the VR page uses it.
// `layers: true`: both eyes in one pass, through a texture with a layer for each eye.
window.makeHeadset=({layers=false,floor=true,hands=false,width=640,height=720}={})=>{
  // Rigid motions as column-major matrices, right-handed as in WebXR.
  const compose=({x=0,y=0,z=0}={},{x:a=0,y:b=0,z:c=0,w=1}={})=>new Float64Array([1-2*(b*b+c*c),2*(a*b+c*w),2*(a*c-b*w),0,2*(a*b-c*w),1-2*(a*a+c*c),2*(b*c+a*w),0,2*(a*c+b*w),2*(b*c-a*w),1-2*(a*a+b*b),0,x,y,z,1]);
  const multiply=(p,q)=>{const r=new Float64Array(16);for(let i=0;i<4;i++)for(let j=0;j<4;j++)for(let k=0;k<4;k++)r[i*4+j]+=p[k*4+j]*q[i*4+k];return r;};
  const invert=m=>{const r=new Float64Array(16);for(let i=0;i<3;i++)for(let j=0;j<3;j++)r[i*4+j]=m[j*4+i];for(let j=0;j<3;j++)r[12+j]=-(r[j]*m[12]+r[4+j]*m[13]+r[8+j]*m[14]);r[15]=1;return r;};
  const turnOf=m=>{
    const t=m[0]+m[5]+m[10];let q;
    if(t>0){const s=Math.sqrt(t+1)*2;q=[(m[6]-m[9])/s,(m[8]-m[2])/s,(m[1]-m[4])/s,s/4];}
    else if(m[0]>m[5]&&m[0]>m[10]){const s=Math.sqrt(1+m[0]-m[5]-m[10])*2;q=[s/4,(m[4]+m[1])/s,(m[8]+m[2])/s,(m[6]-m[9])/s];}
    else if(m[5]>m[10]){const s=Math.sqrt(1+m[5]-m[0]-m[10])*2;q=[(m[4]+m[1])/s,s/4,(m[9]+m[6])/s,(m[8]-m[2])/s];}
    else{const s=Math.sqrt(1+m[10]-m[0]-m[5])*2;q=[(m[8]+m[2])/s,(m[9]+m[6])/s,s/4,(m[1]-m[4])/s];}
    return {x:q[0],y:q[1],z:q[2],w:q[3]};
  };
  class Transform{
    constructor(position,orientation){this.matrix=position instanceof Float64Array?position:compose(position,orientation);const m=this.matrix;this.position={x:m[12],y:m[13],z:m[14],w:1};this.orientation=turnOf(m);}
    get inverse(){return new Transform(invert(this.matrix));}
  }
  class Space{constructor(where){this.where=where;}getOffsetReferenceSpace(t){return new Space(()=>multiply(this.where(),t.matrix));}}
  /** Where things are in the real room. */
  const real={head:{at:[0,1.66,0],yaw:0,pitch:0},left:{at:[-.25,1.15,-.35],yaw:0,pitch:-.5},right:{at:[.25,1.15,-.35],yaw:0,pitch:-.5}};
  const place=({at,yaw,pitch})=>{const a=yaw/2,b=pitch/2;return compose({x:at[0],y:at[1],z:at[2]},{x:Math.cos(a)*Math.sin(b),y:Math.sin(a)*Math.cos(b),z:-Math.sin(a)*Math.sin(b),w:Math.cos(a)*Math.cos(b)});};
  const button=()=>({pressed:false,touched:false,value:0});
  const source=hand=>({handedness:hand,targetRayMode:'tracked-pointer',profiles:hands?['generic-hand-select']:['generic-trigger-squeeze-thumbstick'],targetRaySpace:new Space(()=>place(real[hand])),gripSpace:new Space(()=>place(real[hand])),
    ...hands?{hand:new Map()}:{gamepad:{mapping:'xr-standard',axes:[0,0,0,0],buttons:Array.from({length:6},button)}}});
  const kit={real,left:source('left'),right:source('right'),session:undefined,frames:0,asked:undefined,rate:undefined,foveation:undefined,moves:0};
  class Session extends EventTarget{
    constructor(init){super();this.asked=init;this.ended=false;this.visibilityState='visible';this.inputSources=[kit.left,kit.right];this.renderState={};this.waiting=[];this.supportedFrameRates=new Float32Array([90,72,120]);this.enabledFeatures=['viewer','local',...floor?['local-floor']:[],...layers?['layers']:[]];this.beat();}
    async requestReferenceSpace(kind){
      if(kind==='local-floor'&&!floor)throw new DOMException('No floor','NotSupportedError');
      if(kind==='viewer')return new Space(()=>place(real.head));
      // Without a floor the zero is where the eyes were at the beginning.
      const zero=kind==='local'?compose({y:1.66}):compose();return new Space(()=>zero);
    }
    updateRenderState(state){this.renderState={...this.renderState,...state};}
    async updateTargetFrameRate(rate){kit.rate=rate;}
    requestAnimationFrame(call){this.waiting.push(call);return this.waiting.length;}
    cancelAnimationFrame(){}
    beat(){
      window.requestAnimationFrame(time=>{
        if(this.ended)return;
        const calls=this.waiting;this.waiting=[];
        if(calls.length){
          const frame=new Frame(this),gl=kit.gl;
          // The browser hands over an empty picture each time.
          if(gl&&kit.layer){gl.bindFramebuffer(gl.FRAMEBUFFER,kit.layer.framebuffer??null);}
          for(const call of calls)call(time,frame);kit.frames++;kit.shown?.();
        }
        this.beat();
      });
    }
    async end(){if(this.ended)return;this.ended=true;kit.session=undefined;this.dispatchEvent(new Event('end'));}
    say(name,inputSource){this.dispatchEvent(Object.assign(new Event(name),{inputSource,frame:new Frame(this)}));}
  }
  const HALF=.032,near=.08,far=1000;
  /** Lenses look a little outwards, each to its own side. */
  const lens=eye=>{const [l,r]=eye==='left'?[-1.05,.9]:[-.9,1.05],t=1.05,b=-1.1,m=new Float32Array(16);m[0]=2/(r-l);m[5]=2/(t-b);m[8]=(r+l)/(r-l);m[9]=(t+b)/(t-b);m[10]=-(far+near)/(far-near);m[11]=-1;m[14]=-2*far*near/(far-near);return m;};
  class Frame{
    constructor(session){this.session=session;}
    getPose(space,base){return {transform:new Transform(multiply(invert(base.where()),space.where())),emulatedPosition:false};}
    getViewerPose(base){
      const head=multiply(invert(base.where()),place(real.head));
      return {transform:new Transform(head),emulatedPosition:false,views:['left','right'].map(eye=>({eye,projectionMatrix:lens(eye),transform:new Transform(multiply(head,compose({x:eye==='left'?-HALF:HALF})))}))};
    }
  }
  class Layer{
    constructor(session,gl,init){kit.gl=gl;kit.layer=this;this.init=init;this.framebufferWidth=gl.canvas.width;this.framebufferHeight=gl.canvas.height;this.framebuffer=null;}
    getViewport({eye}){const w=this.framebufferWidth/2;return {x:eye==='left'?0:w,y:0,width:w,height:this.framebufferHeight};}
    set fixedFoveation(v){kit.foveation=v;}get fixedFoveation(){return kit.foveation??0;}
  }
  class Binding{
    constructor(session,gl){this.gl=kit.gl=gl;}
    createProjectionLayer(init){
      const {gl}=this,make=(format,w=width,h=height)=>{const t=gl.createTexture(),was=gl.getParameter(gl.TEXTURE_BINDING_2D_ARRAY);gl.bindTexture(gl.TEXTURE_2D_ARRAY,t);gl.texStorage3D(gl.TEXTURE_2D_ARRAY,1,format,w,h,2);gl.bindTexture(gl.TEXTURE_2D_ARRAY,was);return t;};
      const color=make(gl.RGBA8),depth=make(gl.DEPTH24_STENCIL8);kit.layerInit=init;
      // Show both layers on the page, side by side, when a frame is done.
      const reader=gl.createFramebuffer();
      kit.shown=()=>{
        const draw=gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING),read=gl.getParameter(gl.READ_FRAMEBUFFER_BINDING);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,null);gl.bindFramebuffer(gl.READ_FRAMEBUFFER,reader);
        const w=gl.canvas.width/2,h=gl.canvas.height;gl.disable(gl.SCISSOR_TEST);
        for(const k of [0,1]){gl.framebufferTextureLayer(gl.READ_FRAMEBUFFER,gl.COLOR_ATTACHMENT0,color,0,k);gl.blitFramebuffer(0,0,width,height,k*w,0,(k+1)*w,h,gl.COLOR_BUFFER_BIT,gl.LINEAR);}
        gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,draw);gl.bindFramebuffer(gl.READ_FRAMEBUFFER,read);
      };
      return {textureWidth:width,textureHeight:height,textureArrayLength:2,set fixedFoveation(v){kit.foveation=v;},get fixedFoveation(){return kit.foveation??0;},color,depth};
    }
    getViewSubImage(layer,{eye}){return {colorTexture:layer.color,depthStencilTexture:layer.depth,imageIndex:eye==='left'?0:1,textureWidth:width,textureHeight:height,colorTextureWidth:width,colorTextureHeight:height,viewport:{x:0,y:0,width,height}};}
  }
  WebGL2RenderingContext.prototype.makeXRCompatible=async function(){};
  // A picture with a layer for each eye can only be copied to a page that does not smooth its own.
  if(layers){const make=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(kind,options){return make.call(this,kind,kind.startsWith('webgl')?{...options,antialias:false}:options);};}
  const xr=Object.assign(new EventTarget(),{isSessionSupported:async mode=>mode==='immersive-vr',requestSession:async(mode,init)=>{kit.asked={mode,...init};return kit.session=new Session(init);}});
  Object.defineProperty(navigator,'xr',{value:xr,configurable:true});
  Object.assign(window,{XRRigidTransform:Transform,XRWebGLLayer:Layer},layers?{XRWebGLBinding:Binding}:{XRWebGLBinding:undefined});
  return window.__HEADSET__=kit;
};
