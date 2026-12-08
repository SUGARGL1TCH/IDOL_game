import { create } from 'zustand';
import type {
  BrandOfferView,
  CompanyCreateInput,
  GameStateView,
  GroupCreateInput,
  PerformanceVenue,
  Program,
  ReleaseInput,
  ScheduleBookingInput,
} from '@label/shared-types';
import { apiRequest, ApiError } from './api';

interface GameStore {
  state: GameStateView | null;
  loading: boolean;
  busy: string | null;
  error: string | null;
  load: () => Promise<void>;
  createCompany: (input: CompanyCreateInput) => Promise<void>;
  hire: () => Promise<void>;
  train: (memberId: string, program: Program) => Promise<void>;
  createGroup: (input: GroupCreateInput) => Promise<void>;
  produceRelease: (input: ReleaseInput) => Promise<void>;
  promote: (groupId: string, spend: number) => Promise<void>;
  fetchBrandOffers: (groupId: string) => Promise<BrandOfferView[]>;
  acceptBrandDeal: (groupId: string, offerId: string) => Promise<void>;
  bookPerformance: (groupId: string, venue: PerformanceVenue) => Promise<void>;
  bookScheduleEvent: (input: ScheduleBookingInput) => Promise<void>;
  cancelScheduleEvent: (eventId: string) => Promise<void>;
  autoSchedule: (groupId: string, weeks: number) => Promise<void>;
  advance: () => Promise<void>;
  reset: () => Promise<void>;
  clearError: () => void;
}

async function run(
  set: (partial: Partial<GameStore>) => void,
  task: () => Promise<GameStateView>,
  busy: string,
) {
  set({ busy, error: null });
  try {
    const state = await task();
    set({ state, busy: null });
  } catch (error) {
    set({
      busy: null,
      error: error instanceof ApiError ? error.message : 'Unexpected error.',
    });
  }
}

export const useGameStore = create<GameStore>((set) => ({
  state: null,
  loading: true,
  busy: null,
  error: null,
  load: async () => {
    set({ loading: true });
    try {
      const state = await apiRequest<GameStateView>('/api/state');
      set({ state, loading: false });
    } catch (error) {
      set({
        loading: false,
        error: error instanceof ApiError ? error.message : 'Could not load the game.',
      });
    }
  },
  createCompany: (input) =>
    run(
      set,
      () =>
        apiRequest<GameStateView>('/api/company', {
          method: 'POST',
          body: JSON.stringify(input),
        }),
      'create',
    ),
  hire: () => run(set, () => apiRequest<GameStateView>('/api/hire', { method: 'POST' }), 'hire'),
  train: (memberId, program) =>
    run(
      set,
      () =>
        apiRequest<GameStateView>('/api/train', {
          method: 'POST',
          body: JSON.stringify({ memberId, program }),
        }),
      `train:${memberId}`,
    ),
  createGroup: (input) =>
    run(
      set,
      () =>
        apiRequest<GameStateView>('/api/groups', {
          method: 'POST',
          body: JSON.stringify(input),
        }),
      'group',
    ),
  produceRelease: (input) =>
    run(
      set,
      () =>
        apiRequest<GameStateView>('/api/releases', {
          method: 'POST',
          body: JSON.stringify(input),
        }),
      'release',
    ),
  promote: (groupId, spend) =>
    run(
      set,
      () =>
        apiRequest<GameStateView>('/api/promote', {
          method: 'POST',
          body: JSON.stringify({ groupId, spend }),
        }),
      'promote',
    ),
  fetchBrandOffers: async (groupId) => {
    try {
      const result = await apiRequest<{ offers: BrandOfferView[] }>(
        `/api/brand-offers?groupId=${encodeURIComponent(groupId)}`,
      );
      return result.offers;
    } catch (error) {
      set({
        error: error instanceof ApiError ? error.message : 'Could not load brand offers.',
      });
      return [];
    }
  },
  acceptBrandDeal: (groupId, offerId) =>
    run(
      set,
      () =>
        apiRequest<GameStateView>('/api/brand-deals', {
          method: 'POST',
          body: JSON.stringify({ groupId, offerId }),
        }),
      'brandDeal',
    ),
  bookPerformance: (groupId, venue) =>
    run(
      set,
      () =>
        apiRequest<GameStateView>('/api/performances', {
          method: 'POST',
          body: JSON.stringify({ groupId, venue }),
        }),
      'performance',
    ),
  bookScheduleEvent: (input) =>
    run(
      set,
      () =>
        apiRequest<GameStateView>('/api/schedule', {
          method: 'POST',
          body: JSON.stringify(input),
        }),
      'schedule',
    ),
  cancelScheduleEvent: (eventId) =>
    run(
      set,
      () =>
        apiRequest<GameStateView>(`/api/schedule/${encodeURIComponent(eventId)}`, {
          method: 'DELETE',
        }),
      'cancelEvent',
    ),
  autoSchedule: (groupId, weeks) =>
    run(
      set,
      () =>
        apiRequest<GameStateView>('/api/schedule/auto', {
          method: 'POST',
          body: JSON.stringify({ groupId, weeks }),
        }),
      'autoSchedule',
    ),
  advance: () => run(set, () => apiRequest<GameStateView>('/api/advance', { method: 'POST' }), 'advance'),
  reset: () => run(set, () => apiRequest<GameStateView>('/api/reset', { method: 'POST' }), 'reset'),
  clearError: () => set({ error: null }),
}));
