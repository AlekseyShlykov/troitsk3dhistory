import { AnimationGroup } from '@babylonjs/core/Animations/animationGroup';
import { clamp, damp } from '../world/math';

export function locomotionWeights(speed: number) {
  const moving=clamp(speed/.65,0,1),run=clamp((speed-1.65)/1.7,0,1);
  return {idle:1-moving,walk:moving*(1-run),run:moving*run};
}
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
  }
  update(speed:number,dt:number) {
    const target=locomotionWeights(speed);
    for(const k of ['idle','walk','run'] as const) this.weights[k]=damp(this.weights[k],target[k],16,dt);
    this.idle.setWeightForAllAnimatables(this.weights.idle);
    this.walk.setWeightForAllAnimatables(this.weights.walk);
    this.run.setWeightForAllAnimatables(this.weights.run);
    this.walk.speedRatio=clamp(speed/1.5,.18,2.8);
    this.run.speedRatio=clamp(speed/3.8,.25,1.5);
    this.state=speed<.12?'idle':speed>2.4?'run':'walk';
  }
  get debug(){return {state:this.state,weights:{...this.weights},walkFrame:this.walk.animatables[0]?.masterFrame??0};}
}
