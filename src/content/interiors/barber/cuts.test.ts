import type { CharacterLook } from '@contracts';
import { expect, it } from 'vitest';
import { cut, offers } from './cuts.ts';

const look: CharacterLook = {
  sex: 'male', age: 'adult', height: 1.78, build: 0.4, skin: '#d9a27e', hair: { style: 'short', color: '#17120f' }, beard: 'full',
  top: { style: 'tshirt', color: '#1f2a3a' }, bottom: { style: 'jeans', color: '#3e6ea0' }, shoes: { color: '#1c1a19' },
};

it('never offers what somebody already has', () => {
  expect(offers(look, 'hair').map((c) => c.hair)).not.toContain('short');
  expect(offers(look, 'beard').map((c) => c.beard)).toEqual(['none', 'moustache', 'stubble']);
  expect(offers({ ...look, sex: 'female' }, 'beard')).toEqual([]);
});

it('changes hair or beard and nothing else', () => {
  const shaved = cut(look, offers(look, 'beard')[0]!);
  expect(shaved.beard).toBe('none');
  expect(shaved.hair).toEqual(look.hair);
  expect(cut(look, offers(look, 'hair')[0]!)).toEqual({ ...look, hair: { style: 'buzz', color: '#17120f' } });
  expect(look.beard).toBe('full');
});

it('fits on the screen of the dialog', () => {
  for (const sex of ['male', 'female'] as const) for (const what of ['hair', 'beard'] as const) expect(offers({ ...look, sex }, what).length).toBeLessThan(6);
});
