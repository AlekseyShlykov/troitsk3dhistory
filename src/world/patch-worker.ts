import {patchCity,type PatchJob} from './patch-city';

const page=self as unknown as {onmessage:((e:MessageEvent<PatchJob>)=>void)|null;postMessage(data:unknown,give?:Transferable[]):void};
page.onmessage=({data})=>{
  try{
    const patch=patchCity(data);
    page.postMessage({patch},[...new Set(patch.sectors.flatMap(([,s])=>s.columns.map(c=>c.buffer as ArrayBuffer)))]);
  }catch(error){page.postMessage({error:error instanceof Error?error.message:String(error)});}
};
