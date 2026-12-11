export const MAX_MODEL_BYTES=25*1024**2;
export const modelsEndpoint=import.meta.env.VITE_MODEL_SUGGESTIONS_API_URL||(import.meta.env.VITE_COMMENTS_API_URL?import.meta.env.VITE_COMMENTS_API_URL.replace(/\/comments\/?$/,'/model-suggestions'):`${import.meta.env.BASE_URL}api/model-suggestions`);

/** No uploaded file is executed or loaded into Babylon before owner review. */
export async function readModel(file:File):Promise<string>{
 if(!/\.glb$/i.test(file.name)||file.size<28||file.size>MAX_MODEL_BYTES)throw new Error('Выберите GLB размером до 25 МБ, с текстурами внутри файла.');
 const header=new DataView(await file.slice(0,12).arrayBuffer());
 if(header.getUint32(0,true)!==0x46546c67||header.getUint32(4,true)!==2||header.getUint32(8,true)!==file.size)throw new Error('Это не GLB 2.0 или файл повреждён. Экспортируйте модель заново.');
 return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]);reader.onerror=()=>reject(new Error('Не удалось прочитать модель. Выберите файл ещё раз.'));reader.readAsDataURL(file);});
}

export async function submitModel(value:unknown){
 const res=await fetch(modelsEndpoint,{method:'POST',credentials:'omit',headers:{'Content-Type':'application/json'},signal:AbortSignal.timeout(60000),body:JSON.stringify(value)});
 if(!res.headers.get('content-type')?.includes('application/json'))throw new Error('Сервер предложений моделей пока не подключён. Файл остаётся в форме.');
 const body=await res.json();if(!res.ok)throw new Error(body.error??'Не удалось сохранить модель.');
 return body.suggestion as {id:string;status:'pending'};
}
