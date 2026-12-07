import {afterEach,describe,it,expect,vi} from 'vitest';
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
 afterEach(()=>{vi.useRealTimers();vi.restoreAllMocks();});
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
  const ready=firstViewReady(s.scene,()=>{},1000),failure=expect(ready).rejects.toThrow('подготовку изображения');
  s.frame();await vi.advanceTimersByTimeAsync(1000);await failure;s.dispose();vi.useRealTimers();
 });
 it('stops cleanly if the page disposes or loses its graphics context',async()=>{
  const s=setup(),ready=firstViewReady(s.scene),failure=expect(ready).rejects.toThrow('видеокартой');
  s.engine.onContextLostObservable.notifyObservers(s.engine);await failure;s.dispose();
  const other=setup(),disposed=firstViewReady(other.scene),disposal=expect(disposed).rejects.toThrow('прервана');other.dispose();await disposal;
 });
 it('waits without an error if startup begins in an unfocused window',async()=>{
  vi.useFakeTimers();const s=setup(),host=new EventTarget(),doc=Object.assign(new EventTarget(),{hidden:false,hasFocus:()=>false});
  Object.assign(host,{document:doc});vi.spyOn(s.engine,'getHostWindow').mockReturnValue(host as unknown as Window);
  const progress=vi.fn(),ready=firstViewReady(s.scene,progress,1000);let finished=false;void ready.then(()=>{finished=true;});
  await vi.advanceTimersByTimeAsync(5000);s.frame();s.frame();await Promise.resolve();expect(finished).toBe(false);expect(progress).toHaveBeenLastCalledWith(0,0,true);
  host.dispatchEvent(new Event('focus'));s.frame();s.frame();await ready;expect(finished).toBe(true);
  const calls=progress.mock.calls.length;host.dispatchEvent(new Event('blur'));expect(progress.mock.calls).toHaveLength(calls);s.dispose();
 });
 it('excludes a window blur from the deadline and resumes on focus',async()=>{
  vi.useFakeTimers();const s=setup(),host=new EventTarget(),doc=Object.assign(new EventTarget(),{hidden:false,hasFocus:()=>true});
  Object.assign(host,{document:doc});vi.spyOn(s.engine,'getHostWindow').mockReturnValue(host as unknown as Window);
  const ready=firstViewReady(s.scene,()=>{},1000);
  await vi.advanceTimersByTimeAsync(500);host.dispatchEvent(new Event('blur'));await vi.advanceTimersByTimeAsync(5000);
  host.dispatchEvent(new Event('focus'));s.frame();s.frame();await ready;s.dispose();
 });
 it('pauses the deadline while the document is hidden, then still times out an active failure',async()=>{
  vi.useFakeTimers();const s=setup(),host=new EventTarget(),doc=Object.assign(new EventTarget(),{hidden:false,hasFocus:()=>true});
  Object.assign(host,{document:doc});vi.spyOn(s.engine,'getHostWindow').mockReturnValue(host as unknown as Window);s.visible.isReady=()=>false;
  const ready=firstViewReady(s.scene,()=>{},1000),failure=expect(ready).rejects.toThrow('изображения');
  doc.hidden=true;doc.dispatchEvent(new Event('visibilitychange'));await vi.advanceTimersByTimeAsync(5000);
  doc.hidden=false;doc.dispatchEvent(new Event('visibilitychange'));s.frame();await vi.advanceTimersByTimeAsync(1000);await failure;s.dispose();
 });
});
