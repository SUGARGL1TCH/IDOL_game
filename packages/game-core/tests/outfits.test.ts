import { describe, expect, it } from 'vitest';
import {
  OUTFIT_CATALOG,
  STARTER_OUTFIT_ID,
  getOutfitDefinition,
  isOutfitId,
  outfitPrice,
  ownedOutfitsWithStarter,
} from '../src';

describe('outfit catalog', () => {
  it('offers ten looks including a free starter outfit', () => {
    expect(OUTFIT_CATALOG).toHaveLength(10);
    expect(STARTER_OUTFIT_ID).toBe('BASIC');
    expect(outfitPrice('BASIC')).toBe(0);
    expect(outfitPrice('CYBER')).toBe(7_000);
    expect(getOutfitDefinition('PREPPY').name).toBe('Academy Plaid');
  });

  it('validates outfit ids', () => {
    expect(isOutfitId('NOIR')).toBe(true);
    expect(isOutfitId('NOT_AN_OUTFIT')).toBe(false);
  });

  it('always includes the starter outfit in owned lists', () => {
    expect(ownedOutfitsWithStarter([])).toEqual(['BASIC']);
    expect(ownedOutfitsWithStarter(['CYBER', 'CYBER'])).toEqual(['BASIC', 'CYBER']);
    expect(ownedOutfitsWithStarter(['UNKNOWN'])).toEqual(['BASIC']);
  });
});
