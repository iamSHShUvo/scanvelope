import { describe, expect, it } from 'vitest';
import { moveItem } from '../src/core/order';

describe('moveItem', () => {
  it('moves an item earlier without changing the original list', () => {
    const items = ['cover', 'form', 'letter'];

    expect(moveItem(items, 2, 0)).toEqual(['letter', 'cover', 'form']);
    expect(items).toEqual(['cover', 'form', 'letter']);
  });

  it('moves an item later and preserves the remaining order', () => {
    expect(moveItem(['one', 'two', 'three', 'four'], 0, 2)).toEqual(['two', 'three', 'one', 'four']);
  });

  it('rejects positions outside the list', () => {
    expect(() => moveItem(['one'], -1, 0)).toThrow(RangeError);
    expect(() => moveItem(['one'], 0, 1)).toThrow(RangeError);
  });
});
