import type { CharacterLook } from '@contracts';
import { expect, it } from 'vitest';
import { billOf } from './bill.ts';

const look: CharacterLook = {
  sex: 'male', age: 'adult', height: 1.78, build: 0.4, skin: '#d9a27e', hair: { style: 'short', color: '#17120f' },
  top: { style: 'tshirt', color: '#1f2a3a' }, bottom: { style: 'jeans', color: '#3e6ea0' }, shoes: { color: '#1c1a19' },
};

it('asks nothing for what one came in with', () => {
  expect(billOf(look, structuredClone(look)).total).toBe(0);
  expect(billOf(look, { ...look, hair: { style: 'long', color: '#17120f' } }).total).toBe(0);
});

it('counts every new piece once', () => {
  const { total, text } = billOf(look, { ...look, top: { style: 'coat', color: '#1f2a3a' }, hat: { style: 'fez', color: '#8a2f2b' } });
  expect(total).toBe(1650);
  expect(text.tr).toBe('üst, şapka');
});

it('takes a hat off for free', () => {
  const hat = { ...look, hat: { style: 'cap', color: '#ffffff' } } as const;
  expect(billOf(hat, { ...hat, hat: { style: 'none', color: '#ffffff' } }).total).toBe(0);
});
