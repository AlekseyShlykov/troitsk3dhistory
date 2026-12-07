import {describe,it,expect,vi} from 'vitest';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine';
import {Scene} from '@babylonjs/core/scene';
import {MeshBuilder} from '@babylonjs/core/Meshes/meshBuilder';
import {firstViewReady} from '../src/ui/first-view';

const setup=()=>{
 const engine=new NullEngine(),scene=new Scene(engine),visible=MeshBuilder.CreateBox('visible',{},scene);
 visible.isReady=()=>true;
 scene.getActiveMeshes().push(visible);
 return {engine,scene,visible,frame:()=>scene.onAfterRenderObservable.notifyObservers(scene),dispose:()=>{scene.dispose();engine.dispose();}};
};
describe('startup waits for the rendered view',()=>{
 it('does not wait forever for a disabled offscreen mesh',async()=>{
  const s=setup(),hidden=MeshBuilder.CreateBox('unavailable-distant-model',{},s.scene);
  hidden.setEnabled(false);hidden.isReady=()=>false;
  expect(s.scene.isReady(false)).toBe(false);
  const ready=firstViewReady(s.scene);s.frame();s.frame();await ready;s.dispose();
 });
 it('requires consecutive ready frames and waits for visible materials',async()=>{
  const s=setup();let materialReady=false,finished=false;s.visible.isReady=()=>materialReady;
  const ready=firstViewReady(s.scene).then(()=>{finished=true;});
  s.frame();s.frame();await Promise.resolve();expect(finished).toBe(false);
  materialReady=true;s.frame();await Promise.resolve();expect(finished).toBe(false);
  materialReady=false;s.frame();materialReady=true;s.frame();await Promise.resolve();expect(finished).toBe(false);
  s.frame();await ready;expect(finished).toBe(true);s.dispose();
 });
 it('reports a persistent visible-material failure instead of hanging',async()=>{
  vi.useFakeTimers();const s=setup();s.visible.isReady=()=>false;
  const ready=firstViewReady(s.scene,()=>{},1000),failure=expect(ready).rejects.toThrow('изображение');
  s.frame();await vi.advanceTimersByTimeAsync(1000);await failure;s.dispose();vi.useRealTimers();
 });
 it('stops cleanly if the page disposes or loses its graphics context',async()=>{
  const s=setup(),ready=firstViewReady(s.scene),failure=expect(ready).rejects.toThrow('видеокартой');
  s.engine.onContextLostObservable.notifyObservers(s.engine);await failure;s.dispose();
  const other=setup(),disposed=firstViewReady(other.scene),disposal=expect(disposed).rejects.toThrow('прервана');other.dispose();await disposal;
 });
});
