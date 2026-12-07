import type {Scene} from '@babylonjs/core/scene';

/** Prepare the view the player can actually see. Scene.executeWhenReady also
 * compiles distant/disabled meshes and their shadow variants across the city. */
export function firstViewReady(scene:Scene,onProgress:(ready:number,total:number)=>void=()=>{},timeoutMs=45000){
 return new Promise<void>((resolve,reject)=>{
  let stable=0;
  const finish=(error?:Error)=>{
   clearTimeout(timer);scene.onAfterRenderObservable.remove(observer);scene.onDisposeObservable.remove(dispose);scene.getEngine().onContextLostObservable.remove(lost);
   if(error)reject(error);else resolve();
  };
  const timer=setTimeout(()=>finish(new Error('Не удалось подготовить изображение. Проверьте аппаратное ускорение браузера и обновите страницу.')),timeoutMs);
  const dispose=scene.onDisposeObservable.add(()=>finish(new Error('Загрузка прервана. Обновите страницу.')));
  const lost=scene.getEngine().onContextLostObservable.add(()=>finish(new Error('Соединение с видеокартой прервано. Обновите страницу.')));
  const observer=scene.onAfterRenderObservable.add(()=>{
   const active=scene.getActiveMeshes();let total=0,ready=0;
   for(let i=0;i<active.length;i++){
    const mesh=active.data[i];if(!mesh.isEnabled()||!mesh.isVisible||mesh.visibility<=0)continue;
    total++;if(mesh.isReady(true))ready++;
   }
   onProgress(ready,total);
   stable=total>0&&ready===total?stable+1:0;
   // A second rendered frame confirms that newly compiled materials were used.
   if(stable>=2)finish();
  });
 });
}
