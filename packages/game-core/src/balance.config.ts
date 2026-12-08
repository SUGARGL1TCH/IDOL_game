/**
 * Label Tycoon — single source of truth for tunable numbers.
 * Both the web client and the authoritative server import this file.
 * Never duplicate economy numbers in UI code.
 */

export const BALANCE = {
  version: '0.1.0',
  currency: 'Cr',

  company: {
    startingCash: {
      EASY: 150_000,
      NORMAL: 100_000,
      HARD: 75_000,
    },
    startingReputation: 10,
    maxNameLength: 28,
    rosterCap: 40,
    facilityCostPerWeek: 3_500,
    bankruptcyWeeks: 2,
  },

  member: {
    staminaMax: 100,
    staminaStart: 100,
    moraleStart: 72,
    loyaltyStart: 50,
    staminaRecoveryPerWeek: 18,
    lowStaminaThreshold: 25,
    statMin: 20,
    statMax: 96,
    candidatePoolSize: 6,
    candidateBaseMin: 24,
    candidateBaseSpread: 48,
    salary: {
      floor: 200,
      ceiling: 2_000,
      base: 200,
      perOverall: 12,
      charismaWeight: 4,
    },
    signingBonus: {
      floor: 2_000,
      ceiling: 20_000,
      base: 2_000,
      perOverall: 155,
      charismaWeight: 28,
      randomSpread: 900,
    },
    overallWeights: {
      vocal: 0.24,
      dance: 0.22,
      rap: 0.16,
      visual: 0.15,
      charisma: 0.23,
    },
  },

  focus: {
    VOCAL: { label: 'Vocal', trainingStat: 'vocal', poolBonus: 13, reputationBonus: 2 },
    DANCE: { label: 'Dance', trainingStat: 'dance', poolBonus: 13, reputationBonus: 1 },
    HIPHOP: { label: 'Hip-Hop', trainingStat: 'rap', poolBonus: 13, reputationBonus: 1 },
    IDOL: { label: 'Idol / Pop', trainingStat: 'charisma', poolBonus: 12, reputationBonus: 3 },
    INDIE: { label: 'Indie / Alternative', trainingStat: 'vocal', poolBonus: 11, reputationBonus: 2 },
  },

  genre: {
    POP: { label: 'Pop', poolStat: 'visual', poolBonus: 8 },
    HIPHOP: { label: 'Hip-Hop', poolStat: 'rap', poolBonus: 9 },
    RNB: { label: 'R&B', poolStat: 'vocal', poolBonus: 8 },
    ROCK: { label: 'Rock', poolStat: 'vocal', poolBonus: 7 },
    EDM: { label: 'EDM', poolStat: 'dance', poolBonus: 8 },
    BALLAD: { label: 'Ballad', poolStat: 'vocal', poolBonus: 9 },
  },

  archetype: {
    COED: { label: 'Co-ed', trainingCostMultiplier: 1, chemistryBonus: 0 },
    BOY: { label: 'Boy group', trainingCostMultiplier: 0.97, chemistryBonus: 1 },
    GIRL: { label: 'Girl group', trainingCostMultiplier: 0.97, chemistryBonus: 1 },
    MIXED: { label: 'Mixed-format', trainingCostMultiplier: 0.94, chemistryBonus: -2 },
    SOLO_THEN_GROUP: { label: 'Solo-then-group', trainingCostMultiplier: 1.08, chemistryBonus: 2 },
  },

  difficulty: {
    EASY: {
      label: 'Easy',
      salaryMultiplier: 0.9,
      trainingCostMultiplier: 0.9,
      candidateStatModifier: 6,
      rivalAggression: 0.65,
    },
    NORMAL: {
      label: 'Normal',
      salaryMultiplier: 1,
      trainingCostMultiplier: 1,
      candidateStatModifier: 0,
      rivalAggression: 1,
    },
    HARD: {
      label: 'Hard',
      salaryMultiplier: 1.12,
      trainingCostMultiplier: 1.12,
      candidateStatModifier: -5,
      rivalAggression: 1.35,
    },
  },

  traits: {
    LEADER: { label: 'Leader', chemistryBonus: 5, trainingModifier: 0, staminaModifier: 0, salaryModifier: 1.06 },
    HARDWORKING: { label: 'Hardworking', chemistryBonus: 1, trainingModifier: 0.15, staminaModifier: 0, salaryModifier: 1 },
    PERFECTIONIST: { label: 'Perfectionist', chemistryBonus: -1, trainingModifier: 0.2, staminaModifier: 1.1, salaryModifier: 1.04 },
    FRAGILE: { label: 'Fragile', chemistryBonus: 0, trainingModifier: 0, staminaModifier: 1.3, salaryModifier: 0.92 },
    CHARISMATIC: { label: 'Charismatic', chemistryBonus: 3, trainingModifier: 0, staminaModifier: 0, salaryModifier: 1.08 },
    DIVA: { label: 'Diva', chemistryBonus: -4, trainingModifier: 0.05, staminaModifier: 0, salaryModifier: 1.1 },
    SOCIAL: { label: 'Social butterfly', chemistryBonus: 2, trainingModifier: 0, staminaModifier: 0, salaryModifier: 1 },
    IRON_LUNGS: { label: 'Iron lungs', chemistryBonus: 1, trainingModifier: 0, staminaModifier: 0.75, salaryModifier: 1.03 },
  },

  training: {
    VOCAL: { label: 'Vocal coaching', cost: 1_200, staminaCost: 18, minGain: 2, maxGain: 6 },
    DANCE: { label: 'Dance intensive', cost: 1_400, staminaCost: 22, minGain: 3, maxGain: 7 },
    RAP: { label: 'Rap workshop', cost: 1_100, staminaCost: 18, minGain: 2, maxGain: 6 },
    VISUAL: { label: 'Visual styling', cost: 900, staminaCost: 12, minGain: 2, maxGain: 5 },
    CHARISMA: { label: 'Media coaching', cost: 1_500, staminaCost: 20, minGain: 2, maxGain: 5 },
    focusDiscount: 0.2,
    traitCap: 0.35,
    moraleOnTrain: 1,
    moraleOnExhaustion: -3,
  },

  week: {
    moraleRecovery: 1,
    moralePenaltyWhenBroke: -4,
    reputationDecay: 0.2,
  },
} as const;

export type Balance = typeof BALANCE;
export type TrainingProgramKey = keyof typeof BALANCE.training;
export type TraitKey = keyof typeof BALANCE.traits;

export const FOCUS_LABELS = Object.fromEntries(
  Object.entries(BALANCE.focus).map(([key, value]) => [key, value.label]),
) as Record<keyof typeof BALANCE.focus, string>;

export const GENRE_LABELS = Object.fromEntries(
  Object.entries(BALANCE.genre).map(([key, value]) => [key, value.label]),
) as Record<keyof typeof BALANCE.genre, string>;

export const ARCHETYPE_LABELS = Object.fromEntries(
  Object.entries(BALANCE.archetype).map(([key, value]) => [key, value.label]),
) as Record<keyof typeof BALANCE.archetype, string>;

export const DIFFICULTY_LABELS = Object.fromEntries(
  Object.entries(BALANCE.difficulty).map(([key, value]) => [key, value.label]),
) as Record<keyof typeof BALANCE.difficulty, string>;

export const TRAINING_LABELS = Object.fromEntries(
  Object.entries(BALANCE.training)
    .filter(([, value]) => typeof value === 'object' && 'label' in value)
    .map(([key, value]) => [key, (value as { label: string }).label]),
) as Record<string, string>;
