import {describe,expect,it} from 'vitest';
import fs from 'node:fs';
import {linkTo,placeOf,within} from '../src/app/link';
import {CollisionWorld} from '../src/player/collision';
import {aim} from '../src/vr/arc';
import {Ease} from '../src/vr/ease';
import {buttonsOf,MAP,PANEL,wishAt,type PanelState} from '../src/vr/panel';
import {Room,type Vec} from '../src/vr/room';
import {PACE,Walker} from '../src/vr/walker';
import type {Point} from '../src/world/types';

const near=(a:number[],b:number[],digits=6)=>a.forEach((v,i)=>expect(v).toBeCloseTo(b[i],digits));
/** A wall across the way, 10 m to the north, from x −5 to 5 and 3 m high. */
const walled=()=>{const w=new CollisionWorld();w.colliders=[{id:'wall',polygon:[[-5,10],[5,10],[5,10.4],[-5,10.4]],bottom:-1,top:3}];w.bounds=[-200,-200,200,200];return w;};
const flat=()=>0;

describe('the room of the visitor',()=>{
  it('goes out into the city and back',()=>{
    const room=new Room();Object.assign(room,{x:12,y:3,z:-7,yaw:1.1});const p:Vec=[.4,1.6,-.9];
    near(room.into(room.out(p)),p);
  });
  it('turns around the head and carries it to another place',()=>{
    const room=new Room();Object.assign(room,{x:5,z:9,yaw:.3});const head:Vec=[.7,1.6,-.4],was=room.out(head);
    room.turn(Math.PI/6,[was[0],was[2]]);near(room.out(head),was);expect(room.yaw).toBeCloseTo(.3+Math.PI/6);
    room.carry([was[0],was[2]],[100,-40]);const now=room.out(head);near([now[0],now[2]],[100,-40]);
  });
  it('tells WebXR the same as Babylon, which is left-handed',()=>{
    const room=new Room();Object.assign(room,{x:31,y:2.5,z:-14,yaw:-2.2});
    const {position:t,orientation:q}=room.offset();
    // A space with this offset sees a point p of the real room at R⁻¹(p−t), right-handed: z points back.
    const p:Vec=[.5,1.7,.8],d=[p[0]-t.x,p[1]-t.y,-p[2]-t.z],a=-2*Math.atan2(q.y,q.w),c=Math.cos(a),s=Math.sin(a);
    near([d[0]*c+d[2]*s,d[1],-(d[2]*c-d[0]*s)],room.out(p));
  });
});

describe('walking in a headset',()=>{
  it('goes where the head looks and stops at a wall',()=>{
    const walker=new Walker(walled(),flat),head:Vec=[.2,1.6,.1],at=()=>walker.room.out(head);
    for(let i=0;i<72;i++)walker.walk(1/72,at(),0,[0,1],false);
    expect(walker.speed).toBeCloseTo(PACE.walk,2);expect(at()[2]).toBeGreaterThan(2);expect(at()[0]).toBeCloseTo(.2,6);
    for(let i=0;i<72*8;i++)walker.walk(1/72,at(),0,[0,1],true);
    expect(at()[2]).toBeLessThan(10);
    for(let i=0;i<72;i++)walker.walk(1/72,at(),0,[0,0],false);
    expect(walker.speed).toBe(0);
  });
  it('steps to the right of the glance, not of the city',()=>{
    const walker=new Walker(walled(),flat),head:Vec=[0,1.6,0];for(let i=0;i<72;i++)walker.walk(1/72,walker.room.out(head),Math.PI/2,[1,0],false);
    const [x,,z]=walker.room.out(head);expect(z).toBeLessThan(-2);expect(Math.abs(x)).toBeLessThan(1e-6);
  });
  it('does not climb what is higher than a step, and stands on the ground after a jump',()=>{
    const hill=(_x:number,z:number)=>z>4?1.5:0,walker=new Walker(walled(),hill),head:Vec=[0,1.6,0];
    for(let i=0;i<72*4;i++){walker.walk(1/72,walker.room.out(head),0,[0,1],false);walker.settle(walker.room.out(head),1/72);}
    expect(walker.room.out(head)[2]).toBeLessThan(4.1);expect(walker.room.y).toBeLessThan(.01);
    expect(walker.jump(walker.room.out(head),[0,6])).toBe(true);expect(walker.room.y).toBe(1.5);
  });
});

describe('aiming a jump',()=>{
  const from:Vec=[0,1.4,0],up:Vec=[0,Math.sin(.1),Math.cos(.1)];
  it('ends on the ground in front',()=>{
    const {end,free,path}=aim(from,up,false,new CollisionWorld(),flat);expect(free).toBe(true);expect(end[1]).toBe(0);expect(end[2]).toBeGreaterThan(4);expect(path.length).toBeGreaterThan(5);
  });
  it('does not go through a wall',()=>{
    const {end,free}=aim([0,1.4,6],up,false,walled(),flat);expect(free).toBe(false);expect(end[2]).toBeLessThan(10);
  });
  it('follows a glance straight, and only as far as one can judge the place',()=>{
    const down:Vec=[0,-Math.SQRT1_2,Math.SQRT1_2];near(aim(from,down,true,new CollisionWorld(),flat).end,[0,0,1.4],2);
    expect(aim(from,[0,0,1],true,new CollisionWorld(),flat).free).toBe(false);
  });
});

describe('the menu of the headset',()=>{
  const state:PanelState={year:2005,city:'Троицк',street:'улица Солнечная',climate:{hour:12,weather:'rain',cycle:false} as PanelState['climate'],sound:false,rich:false,calm:true,near:false,fps:72,seen:250,hint:[],leave:'Выйти из VR'};
  const buttons=buttonsOf(state);
  it('has room for every button, and none lies on another or on the map',()=>{
    const all=[...buttons,{...MAP,text:'map'}];
    for(const b of all){expect(b.x).toBeGreaterThanOrEqual(0);expect(b.y).toBeGreaterThanOrEqual(0);expect(b.x+b.w).toBeLessThanOrEqual(PANEL.width);expect(b.y+b.h).toBeLessThanOrEqual(PANEL.height);}
    for(const [i,a] of all.entries())for(const b of all.slice(i+1))expect(a.x+a.w<=b.x||b.x+b.w<=a.x||a.y+a.h<=b.y||b.y+b.h<=a.y,a.text+' / '+b.text).toBe(true);
  });
  it('marks what is chosen and says what a press asks for',()=>{
    expect(buttons.filter(b=>b.on).map(b=>b.text)).toEqual(['2005','День','Дождь','Тёмные края на ходу']);
    for(const b of buttons)expect(wishAt(buttons,b.x+b.w/2,b.y+b.h/2)?.wish).toEqual(b.wish);
    expect(wishAt(buttons,MAP.x+10,MAP.y+20)?.wish).toEqual({do:'map',x:10,y:20});expect(wishAt(buttons,5,5)).toBeUndefined();
  });
});

describe('how far a headset shows the city',()=>{
  const run=(ease:Ease,seconds:number,fps:number,rate?:number)=>{for(let i=0;i<seconds*fps;i++)ease.frame(1/fps,rate??72);return Math.round(ease.range);};
  it('stays where the frames keep up',()=>{const ease=new Ease(250);expect(run(ease,60,72)).toBe(250);expect(run(ease,60,90,90)).toBe(250);expect(run(ease,60,72,120)).toBe(250);});
  it('comes nearer step by step while frames are missing, and never hides the street',()=>{const ease=new Ease(250);expect(run(ease,5,50)).toBe(200);expect(run(ease,60,30)).toBe(160);});
  it('ignores one slow moment and pictures nobody looks at',()=>{const ease=new Ease(250);run(ease,1.6,30);expect(run(ease,10,72)).toBe(250);for(let i=0;i<600;i++)ease.frame(1/20,undefined);expect(ease.range).toBe(250);});
  it('goes back when all is well, but not to what has just been too much',()=>{
    const ease=new Ease(250);run(ease,4,50);expect(run(ease,26,72)).toBe(250);
    run(ease,4,50);expect(run(ease,100,72)).toBe(200);expect(run(ease,60,72)).toBe(250);
  });
});

describe('one city for both pages',()=>{
  const read=(file:string)=>fs.readFileSync(new URL('../'+file,import.meta.url),'utf8');
  it('takes the map, its edits, the light and the ground from the same modules',()=>{
    for(const page of ['src/main.ts','src/vr/main.ts']){
      const code=read(page);
      for(const shared of ['app/city-files','app/stage','environment/ground-loader'])expect(code,page).toContain(shared);
      // Nothing of the city may be fetched past them.
      expect(code,page).not.toMatch(/fetch\([^)]*data\//);
    }
    expect(read('src/vr/walk.ts')).toContain('grounds.complete');
  });
  it('is built and published as a page beside the ordinary one',()=>{
    expect(read('vite.config.ts')).toContain('vr/index.html');
    // The city files lie one folder up.
    const page=read('vr/index.html');expect(page).toContain("href:'../'");
    // What the browser asks for after that would leave the site: two folders up.
    expect(page).not.toMatch(/(href|src)="\.\.\//);
  });
  it('hands over the place in both directions',()=>{
    const place={year:1985 as const,at:[-120.4,310.2] as Point,heading:-1.25};expect(placeOf(linkTo(place))).toEqual(place);
    for(const wrong of ['','#','#1999/0/0/0','#2005/a/b/c','#2005/1/2'])expect(placeOf(wrong)).toBeUndefined();
    const data={meta:{bounds:[-100,-100,100,100],playableAreas:[[[-50,-50],[50,-50],[50,50],[-50,50]]]}} as unknown as Parameters<typeof within>[1];
    expect(within([10,10],data)).toBe(true);expect(within([80,0],data)).toBe(false);expect(within([500,0],data)).toBe(false);
  });
});
