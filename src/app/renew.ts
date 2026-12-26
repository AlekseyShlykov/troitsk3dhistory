import {Outdated} from '../environment/ground-loader';

/** The browser may keep the page of the last version for some minutes after a new one is out: ask
 * the site for the new one, once. */
export function renewed(error:unknown){
  if(!(error instanceof Outdated))return false;
  try{
    const last=Number(sessionStorage.getItem('troitsk-renewed'));if(Date.now()-last<120000)return false;
    sessionStorage.setItem('troitsk-renewed',String(Date.now()));
  }catch{return false;}
  location.reload();return true;
}
