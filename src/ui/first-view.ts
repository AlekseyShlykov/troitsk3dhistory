import type {Scene} from '@babylonjs/core/scene';

/** Prepare the view the player can actually see. Scene.executeWhenReady also
 * compiles distant/disabled meshes and their shadow variants across the city. */
export function firstViewReady(scene:Scene,onProgress:(ready:number,total:number,paused:boolean)=>void=()=>{},timeoutMs=45000){
 return new Promise<void>((resolve,reject)=>{
  const engine=scene.getEngine(),host=engine.getHostWindow(),doc=host?.document;
  let stable=0,focused=doc?.hasFocus()??true,hidden=doc?.hidden??false;
  let elapsed=0,previous=Date.now(),timer:ReturnType<typeof setTimeout>,settled=false,lastReady=0,lastTotal=0;
  const paused=()=>!focused||hidden;
  const account=()=>{const now=Date.now();if(!paused())elapsed+=Math.max(0,now-previous);previous=now;};
  const finish=(error?:Error)=>{
   if(settled)return;settled=true;
   clearTimeout(timer);scene.onAfterRenderObservable.remove(observer);scene.onDisposeObservable.remove(dispose);engine.onContextLostObservable.remove(lost);
   host?.removeEventListener('focus',focus);host?.removeEventListener('blur',blur);doc?.removeEventListener('visibilitychange',visibility);
   if(error)reject(error);else resolve();
  };
  // Babylon deliberately stops rendering after window blur. Background time
  // must not exhaust the first-view deadline while no frame can be produced.
  const changed=()=>{stable=0;onProgress(lastReady,lastTotal,paused());};
  const focus=()=>{account();focused=true;changed();};
  const blur=()=>{account();focused=false;changed();};
  const visibility=()=>{account();hidden=doc?.hidden??false;changed();};
  host?.addEventListener('focus',focus);host?.addEventListener('blur',blur);doc?.addEventListener('visibilitychange',visibility);
  const tick=()=>{
   account();
   if(elapsed>=timeoutMs){finish(new Error('Не удалось завершить подготовку изображения. Обновите страницу.'));return;}
   timer=setTimeout(tick,Math.min(1000,timeoutMs));
  };
  const dispose=scene.onDisposeObservable.add(()=>finish(new Error('Загрузка прервана. Обновите страницу.')));
  const lost=engine.onContextLostObservable.add(()=>finish(new Error('Соединение с видеокартой прервано. Обновите страницу.')));
  const observer=scene.onAfterRenderObservable.add(()=>{
   if(paused())return;
   const active=scene.getActiveMeshes();let total=0,ready=0;
   for(let i=0;i<active.length;i++){
    const mesh=active.data[i];if(!mesh.isEnabled()||!mesh.isVisible||mesh.visibility<=0)continue;
    total++;if(mesh.isReady(true))ready++;
   }
   lastReady=ready;lastTotal=total;onProgress(ready,total,false);
   stable=total>0&&ready===total?stable+1:0;
   // A second rendered frame confirms that newly compiled materials were used.
   if(stable>=2)finish();
  });
  onProgress(0,0,paused());timer=setTimeout(tick,Math.min(1000,timeoutMs));
 });
}
