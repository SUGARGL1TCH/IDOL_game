/**
 * Label Tycoon — single source of truth for tunable numbers.
 * Both the web client and the authoritative server import this file.
 * Never duplicate economy numbers in UI code.
 */

export const BALANCE = {
  version: '1.2.0',
  currency: 'Cr',

  worlds: {
    minCompanies: 2,
    maxCompanies: 8,
    defaultMaxCompanies: 6,
    defaultAiRivals: 3,
  },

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

  style: {
    outfitPrice: 7_000,
    outfits: {
      BASIC: {
        name: 'Studio Basics',
        description: 'Plain white tee, soft grey joggers and everyday sneakers. Everyone starts here.',
        accent: '#d9d7d2',
        secondary: '#8b8798',
      },
      PREPPY: {
        name: 'Academy Plaid',
        description: 'Pleated forest plaid, crisp blouse, loose tie and chunky black boots.',
        accent: '#2f6b4b',
        secondary: '#f5f1e7',
      },
      CYBER: {
        name: 'Neon Circuit',
        description: 'Iridescent purple crop top, utility straps and holographic platform boots.',
        accent: '#8b7cff',
        secondary: '#dcd7ff',
      },
      ROYAL: {
        name: 'Blue Valentine',
        description: 'Powder-blue cami dress with silver hardware and chrome boots.',
        accent: '#8fb8e8',
        secondary: '#f4f7ff',
      },
      CAMPUS: {
        name: 'Campus Crush',
        description: 'Navy blazer, pleated skirt, headphones and crisp sneakers.',
        accent: '#28364f',
        secondary: '#e9edf5',
      },
      NOIR: {
        name: 'Noir Riot',
        description: 'Black leather, fishnets, chokers and blood-red accent hardware.',
        accent: '#211b25',
        secondary: '#c22d4a',
      },
      PASTEL: {
        name: 'Pastel Signal',
        description: 'Pink cropped jacket, ruffled skirt and soft-white platform boots.',
        accent: '#f4a7c3',
        secondary: '#fff3f8',
      },
      DENIM: {
        name: 'Denim Daze',
        description: 'Ice-wash denim corset, low-rise skirt and chunky boots.',
        accent: '#7ea6c9',
        secondary: '#e8f1f8',
      },
      PUNK: {
        name: 'Tomboy Rebel',
        description: 'Black crop top, cargos, wallet chain and buckle-heavy boots.',
        accent: '#3b3940',
        secondary: '#9b9aa2',
      },
      ICE: {
        name: 'Ice Bloom',
        description: 'Layered silver-white ruffles with crystalline boots and chrome details.',
        accent: '#c7d6e8',
        secondary: '#ffffff',
      },
    },
  },

  group: {
    minMembers: 2,
    maxMembers: 24,
    nameMaxLength: 30,
    hypeStart: 8,
    fandomStart: 3,
    imageWeights: { visual: 0.6, charisma: 0.4 },
    chemistry: {
      base: 30,
      charismaWeight: 0.28,
      balanceWeight: 0.18,
      perMemberOver: 7,
      overPenalty: 2,
      min: 10,
      max: 98,
    },
  },

  production: {
    producerTiers: [
      { level: 1, label: 'Bedroom producer', skill: 3, fee: 0 },
      { level: 2, label: 'Rising producer', skill: 4, fee: 1_000 },
      { level: 3, label: 'Studio pro', skill: 5, fee: 2_500 },
      { level: 4, label: 'Hitmaker', skill: 6, fee: 4_500 },
      { level: 5, label: 'Legend', skill: 8, fee: 7_000 },
    ],
    types: {
      SINGLE: {
        label: 'Single',
        minBudget: 5_000,
        maxBudget: 15_000,
        defaultBudget: 9_000,
        productionWeeks: 1,
        streamMultiplier: 1,
        revenuePerStream: 0.08,
        qualityBonus: 0,
      },
      ALBUM: {
        label: 'Album',
        minBudget: 20_000,
        maxBudget: 60_000,
        defaultBudget: 32_000,
        productionWeeks: 2,
        streamMultiplier: 2.8,
        revenuePerStream: 0.065,
        qualityBonus: 4,
      },
    },
    quality: {
      base: 18,
      skillWeight: 4.2,
      budgetWeight: 22,
      vocalFitWeight: 0.3,
      chemistryWeight: 0.12,
      rngSwing: 6,
      min: 15,
      max: 100,
    },
    streamFormula: {
      base: 1_000,
      fandomWeight: 80,
      hypeWeight: 150,
      fandomCap: 150,
      hypeCap: 100,
      rngSwing: 0.1,
    },
    release: {
      fandomGainPerQuality: 0.22,
      hypeGainPerQuality: 0.12,
      reputationGainPerQuality: 0.035,
      moraleGain: 2,
    },
    genreWeights: {
      POP: { vocal: 0.25, dance: 0.25, rap: 0.05, visual: 0.25, charisma: 0.2 },
      HIPHOP: { vocal: 0.1, dance: 0.2, rap: 0.45, visual: 0.1, charisma: 0.15 },
      RNB: { vocal: 0.4, dance: 0.1, rap: 0.15, visual: 0.1, charisma: 0.25 },
      ROCK: { vocal: 0.45, dance: 0.1, rap: 0.05, visual: 0.1, charisma: 0.3 },
      EDM: { vocal: 0.15, dance: 0.4, rap: 0.05, visual: 0.2, charisma: 0.2 },
      BALLAD: { vocal: 0.5, dance: 0.05, rap: 0.05, visual: 0.1, charisma: 0.3 },
    },
    titleMaxLength: 36,
  },

  concept: {
    BRIGHT: { label: 'Bright' },
    DARK: { label: 'Dark' },
    RETRO: { label: 'Retro' },
    FUTURISTIC: { label: 'Futuristic' },
    EMOTIONAL: { label: 'Emotional' },
    REBEL: { label: 'Rebel' },
  },

  promotion: {
    social: {
      minSpend: 200,
      maxSpend: 2_000,
      maxPerGroupPerWeek: 2,
      hypePerCr: 0.012,
      fandomPerCr: 0.004,
      baseScandalChance: 0.02,
      spendScandalChance: 0.07,
      chemistryScandalReduction: 0.0015,
      scandalReputationPenalty: 3,
      scandalMoralePenalty: 4,
      scandalHypeMultiplier: 0.4,
      scandalFandomMultiplier: 0.5,
      hypeCap: 100,
    },
    brand: {
      offerCount: 3,
      maxActivePerGroup: 1,
      minValue: 5_000,
      maxValue: 50_000,
      minImageFit: 35,
      minDurationWeeks: 2,
      maxDurationWeeks: 6,
      hypeDivisor: 3_000,
      fandomDivisor: 6_000,
      reputationDivisor: 20_000,
      imageWeight: 90,
      fandomWeight: 75,
      hypeWeight: 120,
      randomWeight: 7_000,
    },
    performance: {
      venues: {
        INTIMATE: {
          label: 'Intimate club',
          cost: 3_000,
          staminaCost: 10,
          baseRevenue: 4_500,
          baseFandom: 3,
          baseHype: 4,
          reputation: 1,
        },
        THEATER: {
          label: 'Theater show',
          cost: 6_000,
          staminaCost: 16,
          baseRevenue: 10_000,
          baseFandom: 5,
          baseHype: 7,
          reputation: 2,
        },
        ARENA: {
          label: 'Arena concert',
          cost: 10_000,
          staminaCost: 24,
          baseRevenue: 18_000,
          baseFandom: 9,
          baseHype: 12,
          reputation: 4,
        },
      },
      liveSkillWeights: { dance: 0.5, vocal: 0.3, charisma: 0.2 },
      revenueRngSwing: 0.1,
      maxPerGroupPerWeek: 1,
    },
    weeklyHypeDecay: 0.08,
  },

  schedule: {
    horizonWeeks: 8,
    autoScheduleDefaultWeeks: 4,
    majorPerWeek: 1,
    rehearsalPerWeek: 1,
    types: {
      FESTIVAL: {
        label: 'Festival',
        cost: 5_000,
        baseReward: 12_000,
        staminaCost: 18,
        chemistryMin: 35,
        fandom: 8,
        hype: 5,
        reputation: 2,
        morale: 1,
        chemistryDelta: 0,
        major: true,
      },
      CHARITY: {
        label: 'Charity event',
        cost: 2_000,
        baseReward: 0,
        staminaCost: 10,
        chemistryMin: 0,
        fandom: 1,
        hype: 1,
        reputation: 4,
        morale: 3,
        chemistryDelta: 0,
        major: true,
      },
      FANMEETING: {
        label: 'Fan meeting',
        cost: 800,
        baseReward: 2_500,
        staminaCost: 8,
        chemistryMin: 0,
        fandom: 3,
        hype: 1,
        reputation: 0.5,
        morale: 2,
        chemistryDelta: 0,
        major: true,
      },
      BRAND_PROMO: {
        label: 'Brand promo',
        cost: 3_000,
        baseReward: 10_000,
        staminaCost: 12,
        chemistryMin: 30,
        fandom: 4,
        hype: 4,
        reputation: 1,
        morale: 1,
        chemistryDelta: 0,
        major: true,
      },
      REHEARSAL: {
        label: 'Rehearsal',
        cost: 1_000,
        baseReward: 0,
        staminaCost: 6,
        chemistryMin: 0,
        fandom: 0,
        hype: 1,
        reputation: 0,
        morale: 1,
        chemistryDelta: 2,
        major: false,
      },
      AWARDS: {
        label: 'Award attendance',
        cost: 2_000,
        baseReward: 0,
        staminaCost: 10,
        chemistryMin: 40,
        fandom: 0,
        hype: 5,
        reputation: 2,
        morale: 1,
        chemistryDelta: 0,
        major: true,
      },
    },
    rewardFactor: {
      hypeDivisor: 200,
      fandomDivisor: 300,
      chemistryDivisor: 400,
      rehearsalBonus: 0.1,
      rngSwing: 0.12,
      rewardRngSwing: 0.15,
      missedMoralePenalty: 5,
    },
  },

  market: {
    historyWeeks: 8,
    modifierMin: 0.88,
    modifierMax: 1.22,
    alignment: {
      genreRevenueBonus: 0.18,
      conceptRevenueBonus: 0.1,
      genreQualityBonus: 4,
      conceptQualityBonus: 2,
      genreAwardBonus: 6,
      conceptAwardBonus: 3,
    },
  },

  ai: {
    baseIncome: 2_500,
    incomePerReputation: 70,
    incomePerHype: 14,
    operatingCost: 3_500,
    baseReputationGain: 0.25,
    releaseEveryWeeks: 3,
    promotionHypeMin: 1,
    promotionHypeMax: 4,
    releaseBudget: 9_000,
  },

  awards: {
    intervalWeeks: 12,
    announceWeeksBefore: 1,
    maxNominees: 5,
    rngSwing: 0.1,
    weights: {
      quality: 0.4,
      fandom: 0.25,
      hype: 0.2,
      reputation: 0.15,
    },
    trendBonus: 8,
    noReleaseQuality: 30,
    rewards: {
      winner: { cash: 30_000, hype: 15, fandom: 12, reputation: 5, morale: 8 },
      nominee: { cash: 5_000, hype: 3, fandom: 2, reputation: 1, morale: 2 },
    },
    attendanceRewardMultiplier: 1.25,
    categories: {
      GROUP_OF_YEAR: 'Group of the Year',
      BEST_SINGLE: 'Best Single',
      BEST_ALBUM: 'Best Album',
      FAN_FAVORITE: 'Fan Favorite',
    },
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

export const CONCEPT_LABELS = Object.fromEntries(
  Object.entries(BALANCE.concept).map(([key, value]) => [key, value.label]),
) as Record<keyof typeof BALANCE.concept, string>;

export const RELEASE_TYPE_LABELS = Object.fromEntries(
  Object.entries(BALANCE.production.types).map(([key, value]) => [key, value.label]),
) as Record<keyof typeof BALANCE.production.types, string>;

export const PRODUCER_TIERS = BALANCE.production.producerTiers;

export const VENUE_LABELS = Object.fromEntries(
  Object.entries(BALANCE.promotion.performance.venues).map(([key, value]) => [key, value.label]),
) as Record<keyof typeof BALANCE.promotion.performance.venues, string>;

export const SCHEDULE_TYPE_LABELS = Object.fromEntries(
  Object.entries(BALANCE.schedule.types).map(([key, value]) => [key, value.label]),
) as Record<keyof typeof BALANCE.schedule.types, string>;

export const AWARD_CATEGORY_LABELS = BALANCE.awards.categories;
export const AWARD_INTERVAL_WEEKS = BALANCE.awards.intervalWeeks;
