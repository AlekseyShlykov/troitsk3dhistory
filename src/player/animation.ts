import { AnimationGroup } from '@babylonjs/core/Animations/animationGroup';
import { clamp, damp } from '../world/math';
import { movementConfig } from './config';

export function locomotionWeights(speed: number) {
  const moving=clamp(speed/.65,0,1),run=clamp((speed-1.65)/1.7,0,1);
  return {idle:1-moving,walk:moving*(1-run),run:moving*run};
}
export const gaitSpeed=(speed:number,running:boolean)=>running?speed*3.8/movementConfig.runSpeed:Math.min(1.5,speed*1.5/movementConfig.walkSpeed);
/** All locomotion loops stay alive: direction changes never restart the stride. */
export class Locomotion {
  private weights={idle:1,walk:0,run:0};
  state='idle';
  constructor(private idle:AnimationGroup,private walk:AnimationGroup,private run:AnimationGroup) {
    for(const group of [idle,walk,run]) {
      group.enableBlending=true;group.blendingSpeed=.08;
      group.start(true,1);group.setWeightForAllAnimatables(group===idle?1:0);
    }
    // Equal normalized gait phase prevents crossed feet during walk/run blends.
    run.syncAllAnimationsWith(walk.animatables[0]);
    idle.goToFrame(idle.from);
  }
  setRiding(on:boolean){for(const group of [this.idle,this.walk,this.run]){if(on)group.pause();else group.play(true);}if(on)this.state='cycle';}
  update(speed:number,dt:number,backwards=false,running=false) {
    const normalized=gaitSpeed(speed,running),target=locomotionWeights(normalized);
    for(const k of ['idle','walk','run'] as const) this.weights[k]=damp(this.weights[k],target[k],16,dt);
    this.idle.setWeightForAllAnimatables(this.weights.idle);
    this.walk.setWeightForAllAnimatables(this.weights.walk);
    this.run.setWeightForAllAnimatables(this.weights.run);
    // The run follows the walk's NORMALIZED phase. Drive the master at run
    // cadence too; using speed/1.5 at sprint speed made the feet cycle too fast.
    const cadence=clamp((1-target.run)*speed/1.5+target.run*speed/3.8,.18,running?2:3.2);
    this.walk.speedRatio=cadence*(backwards?-1:1);
    this.run.speedRatio=cadence*(backwards?-1:1);
    this.state=speed<.12?'idle':normalized>2.4?'run':'walk';
  }
  get debug(){return {state:this.state,weights:{...this.weights},idleFrame:this.idle.animatables[0]?.masterFrame??0,walkFrame:this.walk.animatables[0]?.masterFrame??0,runFrame:this.run.animatables[0]?.masterFrame??0};}
}
