/**
 * Shared, serialisable contracts used by the web client, server and game-core.
 * Keep this package free of runtime dependencies.
 */

export const FOCUSES = ['VOCAL', 'DANCE', 'HIPHOP', 'IDOL', 'INDIE'] as const;
export type Focus = (typeof FOCUSES)[number];

export const GENRES = ['POP', 'HIPHOP', 'RNB', 'ROCK', 'EDM', 'BALLAD'] as const;
export type Genre = (typeof GENRES)[number];

export const ARCHETYPES = ['COED', 'BOY', 'GIRL', 'MIXED', 'SOLO_THEN_GROUP'] as const;
export type Archetype = (typeof ARCHETYPES)[number];

export const DIFFICULTIES = ['EASY', 'NORMAL', 'HARD'] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

export const CONCEPTS = ['BRIGHT', 'DARK', 'RETRO', 'FUTURISTIC', 'EMOTIONAL', 'REBEL'] as const;
export type Concept = (typeof CONCEPTS)[number];

export const PROGRAMS = ['VOCAL', 'DANCE', 'RAP', 'VISUAL', 'CHARISMA'] as const;
export type Program = (typeof PROGRAMS)[number];

export const OUTFIT_IDS = [
  'BASIC',
  'PREPPY',
  'CYBER',
  'ROYAL',
  'CAMPUS',
  'NOIR',
  'PASTEL',
  'DENIM',
  'PUNK',
  'ICE',
] as const;
export type OutfitId = (typeof OUTFIT_IDS)[number];

export const RELEASE_TYPES = ['SINGLE', 'ALBUM'] as const;
export type ReleaseType = (typeof RELEASE_TYPES)[number];

export const RELEASE_STATUSES = ['SCHEDULED', 'RELEASED'] as const;
export type ReleaseStatus = (typeof RELEASE_STATUSES)[number];

export const BRAND_DEAL_STATUSES = ['ACTIVE', 'COMPLETED'] as const;
export type BrandDealStatus = (typeof BRAND_DEAL_STATUSES)[number];

export const PERFORMANCE_VENUES = ['INTIMATE', 'THEATER', 'ARENA'] as const;
export type PerformanceVenue = (typeof PERFORMANCE_VENUES)[number];

export const SCHEDULE_EVENT_TYPES = [
  'FESTIVAL',
  'CHARITY',
  'FANMEETING',
  'BRAND_PROMO',
  'REHEARSAL',
  'AWARDS',
] as const;
export type ScheduleEventType = (typeof SCHEDULE_EVENT_TYPES)[number];

export const SCHEDULE_EVENT_STATUSES = ['BOOKED', 'COMPLETED', 'MISSED'] as const;
export type ScheduleEventStatus = (typeof SCHEDULE_EVENT_STATUSES)[number];

export const AWARD_STATUSES = ['NOMINATED', 'COMPLETED'] as const;
export type AwardShowStatus = (typeof AWARD_STATUSES)[number];

export const AWARD_CATEGORY_KEYS = [
  'GROUP_OF_YEAR',
  'BEST_SINGLE',
  'BEST_ALBUM',
  'FAN_FAVORITE',
] as const;
export type AwardCategoryKey = (typeof AWARD_CATEGORY_KEYS)[number];

export type StatKey = 'vocal' | 'dance' | 'rap' | 'visual' | 'charisma';

export interface Stats {
  vocal: number;
  dance: number;
  rap: number;
  visual: number;
  charisma: number;
}

export interface MemberView {
  id: string;
  companyId: string;
  name: string;
  stats: Stats;
  stamina: number;
  morale: number;
  loyalty: number;
  traits: string[];
  salary: number;
  groupId: string | null;
  lastTrainedWeek: number;
  outfitId: OutfitId;
}

export interface GroupView {
  id: string;
  companyId: string;
  name: string;
  memberIds: string[];
  chemistry: number;
  hype: number;
  fandom: number;
  image: number;
  subUnits: SubUnit[];
}

export interface SubUnit {
  name: string;
  memberIds: string[];
}

export interface ReleaseView {
  id: string;
  companyId: string;
  groupId: string;
  title: string;
  type: ReleaseType;
  genre: Genre;
  concept: Concept;
  quality: number;
  budget: number;
  releaseWeek: number;
  streams: number;
  revenue: number;
  status: ReleaseStatus;
}

export interface BrandDealView {
  id: string;
  companyId: string;
  groupId: string;
  brandName: string;
  value: number;
  durationWeeks: number;
  imageFit: number;
  status: BrandDealStatus;
  startWeek: number;
}

export interface BrandOfferView {
  id: string;
  brandName: string;
  value: number;
  durationWeeks: number;
  imageFit: number;
}

export interface ScheduleEventView {
  id: string;
  companyId: string;
  groupId: string;
  type: ScheduleEventType;
  title: string;
  startWeek: number;
  durationWeeks: number;
  cost: number;
  expectedReward: number;
  status: ScheduleEventStatus;
  staminaCost: number;
}

export interface CompanyView {
  id: string;
  name: string;
  emblem: string;
  focus: Focus;
  genre: Genre;
  archetype: Archetype;
  difficulty: Difficulty;
  cash: number;
  reputation: number;
  week: number;
  bankruptWeeks: number;
  groups: GroupView[];
  members: MemberView[];
  releases: ReleaseView[];
  brandDeals: BrandDealView[];
  scheduleEvents: ScheduleEventView[];
  ownedOutfitIds: OutfitId[];
}

export interface GroupCreateInput {
  name: string;
  memberIds: string[];
}

export interface ReleaseInput {
  groupId: string;
  title: string;
  type: ReleaseType;
  genre: Genre;
  concept: Concept;
  budget: number;
  producerLevel: number;
}

export interface SocialPromotionInput {
  groupId: string;
  spend: number;
}

export interface BrandDealInput {
  groupId: string;
  offerId: string;
}

export interface PerformanceInput {
  groupId: string;
  venue: PerformanceVenue;
}

export interface ScheduleBookingInput {
  groupId: string;
  type: ScheduleEventType;
  startWeek: number;
}

export interface AutoScheduleInput {
  groupId: string;
  weeks: number;
}

export interface EventLogEntry {
  id: string;
  week: number;
  kind: string;
  message: string;
  createdAt: string;
}

export interface TalentCandidate {
  id: string;
  name: string;
  stats: Stats;
  traits: string[];
  signingBonus: number;
  salary: number;
  overall: number;
}

export interface AwardNomineeView {
  id: string;
  companyId: string;
  companyName: string;
  groupId: string;
  groupName: string;
  releaseId?: string;
  label: string;
  quality: number;
  score: number;
}

export interface AwardCategoryView {
  key: AwardCategoryKey;
  label: string;
  nominees: AwardNomineeView[];
  winnerId: string | null;
}

export interface AwardShowView {
  id: string;
  season: number;
  week: number;
  status: AwardShowStatus;
  categories: AwardCategoryView[];
}

export interface AuthUser {
  id: string;
  email: string | null;
  displayName: string;
  isGuest: boolean;
}

export interface AuthResponse {
  token: string;
  user: AuthUser;
}

export interface WorldSummaryView {
  id: string;
  name: string;
  inviteCode: string;
  currentWeek: number;
  isPublic: boolean;
  maxCompanies: number;
  fogOfWar: boolean;
  companyCount: number;
  humanCount: number;
  isOwner: boolean;
}

export interface PublicWorldView {
  id: string;
  name: string;
  currentWeek: number;
  maxCompanies: number;
  companyCount: number;
  humanCount: number;
  isFull: boolean;
}

export interface WorldCreateInput {
  name: string;
  isPublic: boolean;
  maxCompanies: number;
  fogOfWar: boolean;
}

export interface WorldSettingsInput {
  fogOfWar: boolean;
}

export interface RivalCompanyView {
  id: string;
  name: string;
  emblem: string;
  reputation: number;
  cash: number;
  groupCount: number;
  topGroupName: string | null;
  topGroupHype: number;
  topGroupFandom: number;
  isAI: boolean;
}

export interface MarketTrendView {
  week: number;
  dominantGenre: Genre;
  dominantConcept: Concept;
  modifier: number;
}

export interface MarketStateView {
  current: MarketTrendView;
  history: MarketTrendView[];
}

export interface GameStateView {
  company: CompanyView | null;
  world: WorldSummaryView | null;
  rivals: RivalCompanyView[];
  eventLog: EventLogEntry[];
  awards: AwardShowView[];
  market: MarketStateView | null;
  upkeep: number;
  gameOver: boolean;
  serverVersion: string;
}

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export interface CompanyCreateInput {
  name: string;
  emblem: string;
  focus: Focus;
  genre: Genre;
  archetype: Archetype;
  difficulty: Difficulty;
}
