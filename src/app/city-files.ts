import {digest,groundStamp,type CityFiles} from '../environment/ground-loader';
import {applyMapEdits,loadMapEdits,pristineOf} from '../editor/map-edits';
import {installElevation} from '../world/elevation';
import type {Elevation,WorldData} from '../world/types';

export interface City extends CityFiles {pristine:ReturnType<typeof pristineOf>;datasetHash:string}
type Track=<T>(task:Promise<T>)=>Promise<T>;

/** The map of the city, its relief and the owner's edits. Every page that shows the city takes
 * them from here, so that a change of the map reaches all of them with the same build.
 * `track` hears of each file that has come. */
export function loadCity(track:Track=task=>task){
  // The build publishes the city without its notes, with the checksum of the whole.
  const lean=import.meta.env.VITE_CITY_PREFIX as string;
  const fetched=async(path:string,message:string)=>{
    // What has no version in its name is checked against the site: an old copy would not fit the finished files.
    const response=await fetch(import.meta.env.BASE_URL+path+'.json',{cache:lean&&path.startsWith(lean)?'default':'no-cache'}).catch(()=>undefined);
    if(!response?.ok)throw Error(message);
    return response;
  };
  const read=async(name:string,message:string)=>{
    // Counting the checksum of forty megabytes goes on beside the parsing.
    const bytes=await (await fetched('data/'+name,message)).arrayBuffer(),hash=digest(bytes);
    return {value:JSON.parse(new TextDecoder().decode(bytes)),hash:await hash};
  };
  const noCity='Не удалось загрузить карту города. Обновите страницу.';
  let notesApart=Boolean(lean);
  const readCity=async():Promise<{value:WorldData;hash:string}>=>{
    if(lean)try{const {digest:hash,world:value}=await (await fetched(lean+'city',noCity)).json();return {value,hash};}
    catch(error){console.warn('Loading the whole city data',error);notesApart=false;}
    return read('world',noCity);
  };
  const city:Promise<City>=Promise.all([
    track(readCity()),
    track(read('elevation','Не удалось загрузить рельеф города. Обновите страницу.')),
    track(loadMapEdits(import.meta.env.BASE_URL))
  ]).then(([world,elevation,{edits:mapEdits,built:builtEdits}])=>{
    const data:WorldData=world.value,dem:Elevation=elevation.value,pristine=pristineOf(data);
    const stamp=groundStamp(world.hash,elevation.hash,JSON.stringify(builtEdits));
    applyMapEdits(data,pristine,mapEdits);installElevation(dem);
    return {data,dem,pristine,mapEdits,builtEdits,stamp,datasetHash:world.hash};
  });
  /** Notes and sources of the houses, when the city came without them. */
  const notes=()=>notesApart?async()=>(await fetched(lean+'about','No sources')).json():undefined;
  return {city,notes};
}
