import {readFileSync} from 'node:fs';
import {describe,expect,it} from 'vitest';

/** A blurred background makes the browser blur the whole picture of the game again in every frame:
 * on Iris Plus 655 a ride went at 42-45 frames a second instead of 57-58. */
describe('panels over the picture',()=>{
  it('blur the picture only behind an open dialog',()=>{
    const css=readFileSync('src/ui/style.css','utf8');
    const blurred=[...css.matchAll(/([^{}]*)\{[^{}]*backdrop-filter:\s*blur[^{}]*\}/g)].map(m=>m[1].trim());
    expect(blurred).toEqual(['dialog::backdrop']);
  });
});
