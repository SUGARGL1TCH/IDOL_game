import { OUTFIT_IDS, type OutfitId } from '@label/shared-types';
import { BALANCE } from './balance.config';

export interface OutfitDefinition {
  id: OutfitId;
  name: string;
  description: string;
  accent: string;
  secondary: string;
  price: number;
}

export const OUTFIT_CATALOG: OutfitDefinition[] = OUTFIT_IDS.map((id) => {
  const definition = BALANCE.style.outfits[id];
  return {
    id,
    name: definition.name,
    description: definition.description,
    accent: definition.accent,
    secondary: definition.secondary,
    price: id === 'BASIC' ? 0 : BALANCE.style.outfitPrice,
  };
});

export const NAMED_OUTFIT_IDS = OUTFIT_IDS;
export const STARTER_OUTFIT_ID: OutfitId = 'BASIC';

export function isOutfitId(value: string): value is OutfitId {
  return (OUTFIT_IDS as readonly string[]).includes(value);
}

export function getOutfitDefinition(id: OutfitId): OutfitDefinition {
  const outfit = OUTFIT_CATALOG.find((item) => item.id === id);
  if (!outfit) throw new Error(`Unknown outfit: ${id}`);
  return outfit;
}

export function outfitPrice(id: OutfitId): number {
  return getOutfitDefinition(id).price;
}

export function ownedOutfitsWithStarter(owned: string[]): OutfitId[] {
  const result = new Set<OutfitId>([STARTER_OUTFIT_ID]);
  for (const id of owned) {
    if (isOutfitId(id)) result.add(id);
  }
  return [...result];
}
