import {describe,it,expect} from 'vitest';
import {loadingLine,LOADING_LINES,LOADING_STAGES} from '../src/ui/loading-lines';
describe('owner loading lines',()=>{
 it('replaces every startup stage caption and keeps functional messages',()=>{
  expect(LOADING_STAGES).toHaveLength(16);
  for(const s of LOADING_STAGES)expect(LOADING_LINES).toContain(loadingLine(s+'…'));
  expect(loadingLine('Строим дома… 96 из 228')).toBe(loadingLine('Строим дома…'));
  expect(loadingLine('Ожидаем возвращения в игру…')).toBe('Ожидаем возвращения в игру…');
  expect(loadingLine('Не удалось загрузить карту города.')).toBe('Не удалось загрузить карту города.');
 });
});
