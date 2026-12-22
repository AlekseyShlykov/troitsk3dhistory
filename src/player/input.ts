export class Input {
  readonly keys=new Set<string>();
  runToggled=false;flightControls=false;bikeControls=false;
  lookX=0; lookY=0; wheel=0; dragging=false; locked=false;
  private lastX=0; private lastY=0;
  constructor(readonly canvas: HTMLCanvasElement,private shortcut:(key: string)=>void) {
    window.addEventListener('keydown',e=>{
      if((e.target as HTMLElement)?.matches('input,select,textarea')||document.querySelector('dialog[open]')) return;
      if(['KeyW','KeyA','KeyS','KeyD','ShiftLeft','ShiftRight','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyE','KeyX','KeyZ'].includes(e.code)) e.preventDefault();
      this.keys.add(e.code);
      if(!e.repeat) this.shortcut(e.code);
    });
    window.addEventListener('keyup',e=>this.keys.delete(e.code));
    window.addEventListener('blur',()=>this.clear());
    document.addEventListener('visibilitychange',()=>{if(document.hidden)this.clear();});
    document.addEventListener('pointerlockchange',()=>{this.locked=document.pointerLockElement===canvas;});
    canvas.addEventListener('pointerdown',e=>{
      if(e.button!==0&&e.button!==2) return;
      this.dragging=true; this.lastX=e.clientX;this.lastY=e.clientY;
      canvas.focus();canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('dblclick',()=>{canvas.requestPointerLock?.();});
    window.addEventListener('pointerup',()=>{this.dragging=false;});
    window.addEventListener('pointermove',e=>{
      if(this.locked) {this.lookX+=e.movementX;this.lookY+=e.movementY;}
      else if(e.pointerType==='mouse'&&e.target===canvas) {this.lookX+=e.movementX;this.lookY+=e.movementY;}
      else if(this.dragging) {this.lookX+=e.clientX-this.lastX;this.lookY+=e.clientY-this.lastY;}
      this.lastX=e.clientX;this.lastY=e.clientY;
    });
    canvas.addEventListener('contextmenu',e=>e.preventDefault());
    canvas.addEventListener('wheel',e=>{e.preventDefault();this.wheel+=e.deltaY;},{passive:false});
  }
  clear(){this.keys.clear();this.dragging=false;this.lookX=this.lookY=this.wheel=0;}
  release(){document.exitPointerLock?.();this.clear();}
  consumeLook(){const look=[this.lookX,this.lookY,this.wheel];this.lookX=this.lookY=this.wheel=0;return look;}
  get movement(){
    const side=Number(this.keys.has('KeyD'))-Number(this.keys.has('KeyA'));
    const arrows=Number(this.keys.has('ArrowRight'))-Number(this.keys.has('ArrowLeft'));
    const strafe=this.flightControls||!this.bikeControls;
    const x=strafe?Math.sign(side+(this.flightControls?arrows:0)):0;
    const turn=this.flightControls?0:Math.sign(arrows+(strafe?0:side));
    const z=Number(this.keys.has('KeyW')||this.keys.has('ArrowUp'))-Number(this.keys.has('KeyS')||this.keys.has('ArrowDown'));
    return {x,z,turn,running:this.runToggled||this.keys.has('ShiftLeft')||this.keys.has('ShiftRight')};
  }
}
