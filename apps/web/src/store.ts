import { create } from 'zustand';
import type {
  AuthResponse,
  AuthUser,
  BrandOfferView,
  CompanyCreateInput,
  GameStateView,
  GroupCreateInput,
  OutfitId,
  PerformanceVenue,
  Program,
  PublicWorldView,
  ReleaseInput,
  ScheduleBookingInput,
  WorldCreateInput,
} from '@label/shared-types';
import { apiRequest, ApiError, getToken, setToken } from './api';

interface GameStore {
  state: GameStateView | null;
  user: AuthUser | null;
  loading: boolean;
  authBusy: boolean;
  busy: string | null;
  error: string | null;
  notice: string | null;
  publicWorlds: PublicWorldView[];
  worldsLoading: boolean;
  init: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, displayName: string) => Promise<void>;
  continueAsGuest: (displayName?: string) => Promise<void>;
  logout: () => Promise<void>;
  load: () => Promise<void>;
  refresh: () => Promise<void>;
  notify: (message: string) => void;
  clearNotice: () => void;
  loadPublicWorlds: () => Promise<void>;
  createWorld: (input: WorldCreateInput) => Promise<void>;
  joinWorld: (inviteCode: string) => Promise<void>;
  updateWorldFog: (fogOfWar: boolean) => Promise<void>;
  createCompany: (input: CompanyCreateInput) => Promise<void>;
  hire: () => Promise<void>;
  train: (memberId: string, program: Program) => Promise<void>;
  styleMember: (memberId: string, outfitId: OutfitId) => Promise<void>;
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
    set({ state, busy: null, loading: false });
  } catch (error) {
    set({
      busy: null,
      error: error instanceof ApiError ? error.message : 'Unexpected error.',
    });
  }
}

function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : 'Unexpected error.';
}

export const useGameStore = create<GameStore>((set) => ({
  state: null,
  user: null,
  loading: true,
  authBusy: false,
  busy: null,
  error: null,
  notice: null,
  publicWorlds: [],
  worldsLoading: false,

  init: async () => {
    set({ loading: true });
    const token = getToken();
    if (!token) {
      set({ loading: false, user: null, state: null });
      return;
    }
    try {
      const me = await apiRequest<{ user: AuthUser }>('/api/auth/me');
      const state = await apiRequest<GameStateView>('/api/state');
      set({ user: me.user, state, loading: false });
    } catch (error) {
      setToken(null);
      set({
        user: null,
        state: null,
        loading: false,
        error: error instanceof ApiError && error.status === 401 ? null : errorMessage(error),
      });
    }
  },

  login: async (email, password) => {
    set({ authBusy: true, error: null });
    try {
      const auth = await apiRequest<AuthResponse>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setToken(auth.token);
      const state = await apiRequest<GameStateView>('/api/state');
      set({ user: auth.user, state, loading: false, authBusy: false });
    } catch (error) {
      set({ authBusy: false, error: errorMessage(error) });
    }
  },

  register: async (email, password, displayName) => {
    set({ authBusy: true, error: null });
    try {
      const auth = await apiRequest<AuthResponse>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({ email, password, displayName }),
      });
      setToken(auth.token);
      const state = await apiRequest<GameStateView>('/api/state');
      set({ user: auth.user, state, loading: false, authBusy: false });
    } catch (error) {
      set({ authBusy: false, error: errorMessage(error) });
    }
  },

  continueAsGuest: async (displayName) => {
    set({ authBusy: true, error: null });
    try {
      const auth = await apiRequest<AuthResponse>('/api/auth/guest', {
        method: 'POST',
        body: JSON.stringify({ displayName }),
      });
      setToken(auth.token);
      const state = await apiRequest<GameStateView>('/api/state');
      set({ user: auth.user, state, loading: false, authBusy: false });
    } catch (error) {
      set({ authBusy: false, error: errorMessage(error) });
    }
  },

  logout: async () => {
    void apiRequest('/api/auth/logout', { method: 'POST' }).catch(() => undefined);
    setToken(null);
    set({ user: null, state: null, busy: null, error: null, loading: false });
  },

  load: async () => {
    set({ loading: true });
    try {
      const state = await apiRequest<GameStateView>('/api/state');
      set({ state, loading: false });
    } catch (error) {
      set({ loading: false, error: errorMessage(error) });
    }
  },

  refresh: async () => {
    try {
      const state = await apiRequest<GameStateView>('/api/state');
      set({ state });
    } catch (error) {
      set({ error: errorMessage(error) });
    }
  },

  notify: (message) => set({ notice: message }),
  clearNotice: () => set({ notice: null }),

  loadPublicWorlds: async () => {
    set({ worldsLoading: true });
    try {
      const result = await apiRequest<{ worlds: PublicWorldView[] }>('/api/worlds/public');
      set({ publicWorlds: result.worlds, worldsLoading: false });
    } catch (error) {
      set({ worldsLoading: false, error: errorMessage(error) });
    }
  },

  createWorld: (input) =>
    run(
      set,
      () =>
        apiRequest<GameStateView>('/api/worlds/create', {
          method: 'POST',
          body: JSON.stringify(input),
        }),
      'world',
    ),

  joinWorld: (identifier) =>
    run(
      set,
      () =>
        apiRequest<GameStateView>('/api/worlds/join', {
          method: 'POST',
          body: JSON.stringify(
            /^[A-Z0-9]{4,12}$/.test(identifier)
              ? { inviteCode: identifier }
              : { worldId: identifier },
          ),
        }),
      'world',
    ),

  updateWorldFog: (fogOfWar) =>
    run(
      set,
      () =>
        apiRequest<GameStateView>('/api/worlds/settings', {
          method: 'PATCH',
          body: JSON.stringify({ fogOfWar }),
        }),
      'settings',
    ),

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

  styleMember: (memberId, outfitId) =>
    run(
      set,
      () =>
        apiRequest<GameStateView>('/api/style', {
          method: 'POST',
          body: JSON.stringify({ memberId, outfitId }),
        }),
      `style:${memberId}`,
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
      set({ error: errorMessage(error) });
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

// Helpful for components that need to know whether a user is currently authenticated.
export function isAuthenticated(): boolean {
  return Boolean(useGameStore.getState().user);
}
