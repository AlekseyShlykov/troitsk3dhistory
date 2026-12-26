import type {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector';
import type {Room,Vec} from './room';

/** Something the visitor points with: a controller, a hand, a glance or the mouse. */
export interface Pointer {
  key:string;hand:'left'|'right'|'none';from:Vec;along:Vec;
  /** The trigger, or fingers held together. */
  pressed:boolean;
  /** Points straight, as a glance does; a controller throws in an arc. */
  straight:boolean;
  /** Has no buttons to open the menu with. */
  bare:boolean;
  /** To the right and forward. */
  stick:[number,number];fast:boolean;menu:boolean;
  /** Where the controller itself is held. */
  grip?:{at:Vector3;turned:Quaternion};
  buzz?():void;
}
export interface Eyes {at:Vec;yaw:number;turned:Quaternion}
/** The way the visitor sees and acts: through a headset, or on the screen of the page. */
export interface View {
  /** The head in the city, once it is known. */
  eyes():Eyes|undefined;
  pointers():Pointer[];
  /** The room has moved in the city. */
  place(room:Room):void;
  /** How far the camera must see. */
  reach(metres:number):void;
  /** Frames a second that the display asks for, or nothing where that does not matter. */
  rate():number|undefined;
  readonly inside:boolean;
}
