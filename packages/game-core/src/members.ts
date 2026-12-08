import type {
  Archetype,
  Difficulty,
  Focus,
  Genre,
  MemberView,
  Program,
  StatKey,
  Stats,
  TalentCandidate,
} from '@label/shared-types';
import { BALANCE, type TraitKey } from './balance.config';
import { clamp, createRng, round, type Rng } from './rng';

const FIRST_NAMES = [
  'Ari', 'Mina', 'Jae', 'Sora', 'Luca', 'Nari', 'Kai', 'Yuna', 'Theo', 'Rin',
  'Milo', 'Aya', 'Noah', 'Hana', 'Ezra', 'Iris', 'Dante', 'Sena', 'Owen', 'Mira',
  'Leo', 'Nova', 'Eli', 'Zoe', 'Jun', 'Cleo', 'Ash', 'Lena', 'Ravi', 'Mae',
  'Felix', 'Suki', 'Rowan', 'Dia', 'Cruz', 'Aeri', 'Nico', 'Vera', 'Sol', 'June',
];

const LAST_NAMES = [
  'Park', 'Vale', 'Kim', 'Rowe', 'Sato', 'Moon', 'Bennett', 'Lee', 'Okafor', 'Hayes',
  'Ito', 'Mercer', 'Chen', 'Reyes', 'Kang', 'Foster', 'Singh', 'Nakamura', 'Diaz', 'West',
  'Han', 'Avery', 'Cho', 'Quinn', 'Ibarra', 'Yoon', 'Kade', 'Lund', 'Mori', 'Bell',
];

const STAT_KEYS: StatKey[] = ['vocal', 'dance', 'rap', 'visual', 'charisma'];
const TRAIT_KEYS = Object.keys(BALANCE.traits) as TraitKey[];

export function overallRating(stats: Stats): number {
  const weights = BALANCE.member.overallWeights;
  return round(
    stats.vocal * weights.vocal +
      stats.dance * weights.dance +
      stats.rap * weights.rap +
      stats.visual * weights.visual +
      stats.charisma * weights.charisma,
  );
}

export function traitLabel(trait: string): string {
  return BALANCE.traits[trait as TraitKey]?.label ?? trait;
}

function traitModifier(traits: string[], key: 'trainingModifier' | 'staminaModifier' | 'salaryModifier' | 'chemistryBonus'): number {
  return traits.reduce((total, trait) => {
    const definition = BALANCE.traits[trait as TraitKey];
    return total + (definition?.[key] ?? 0);
  }, 0);
}

export function calculateSalary(stats: Stats, traits: string[], difficulty: Difficulty): number {
  const config = BALANCE.member.salary;
  const base = config.base + overallRating(stats) * config.perOverall + stats.charisma * config.charismaWeight;
  const traitMultiplier = Math.max(0.7, 1 + traitModifier(traits, 'salaryModifier') - 1);
  const modified = base * traitMultiplier * BALANCE.difficulty[difficulty].salaryMultiplier;
  return round(clamp(modified, config.floor, config.ceiling));
}

export function calculateSigningBonus(stats: Stats, difficulty: Difficulty, rng: Rng): number {
  const config = BALANCE.member.signingBonus;
  const base = config.base + overallRating(stats) * config.perOverall + stats.charisma * config.charismaWeight;
  const noise = rng.range(0, config.randomSpread);
  return round(clamp(base + noise, config.floor, config.ceiling) * BALANCE.difficulty[difficulty].salaryMultiplier);
}

export interface CandidatePoolInput {
  seed: string;
  focus: Focus;
  genre: Genre;
  difficulty: Difficulty;
  week: number;
  count?: number;
}

export function generateCandidatePool(input: CandidatePoolInput): TalentCandidate[] {
  const count = input.count ?? BALANCE.member.candidatePoolSize;
  const rng = createRng(`${input.seed}:talent:${input.week}:${input.focus}:${input.genre}`);
  const usedNames = new Set<string>();
  const focusStat = BALANCE.focus[input.focus].trainingStat as StatKey;
  const genreStat = BALANCE.genre[input.genre].poolStat as StatKey;
  const difficultyModifier = BALANCE.difficulty[input.difficulty].candidateStatModifier;

  return Array.from({ length: count }, (_, index) => {
    let name = '';
    for (let attempt = 0; attempt < 20; attempt += 1) {
      name = `${rng.pick(FIRST_NAMES)} ${rng.pick(LAST_NAMES)}`;
      if (!usedNames.has(name)) break;
    }
    usedNames.add(name);

    const stats = {} as Stats;
    for (const stat of STAT_KEYS) {
      let value = BALANCE.member.candidateBaseMin + rng.range(0, BALANCE.member.candidateBaseSpread);
      if (stat === focusStat) value += BALANCE.focus[input.focus].poolBonus;
      if (stat === genreStat) value += BALANCE.genre[input.genre].poolBonus ?? 8;
      value += difficultyModifier;
      stats[stat] = round(clamp(value, BALANCE.member.statMin, BALANCE.member.statMax));
    }

    const traits: string[] = [];
    const traitCount = rng.chance(0.25) ? 0 : rng.chance(0.72) ? 1 : 2;
    while (traits.length < traitCount) {
      const trait = rng.pick(TRAIT_KEYS);
      if (!traits.includes(trait)) traits.push(trait);
    }

    return {
      id: `cand:${input.week}:${index}`,
      name,
      stats,
      traits,
      signingBonus: calculateSigningBonus(stats, input.difficulty, createRng(`${input.seed}:signing:${input.week}:${index}`)),
      salary: calculateSalary(stats, traits, input.difficulty),
      overall: overallRating(stats),
    };
  });
}

export function trainingCost(program: Program, focus: Focus, archetype: Archetype, difficulty: Difficulty): number {
  const definition = BALANCE.training[program];
  if (!definition || typeof definition !== 'object' || !('cost' in definition)) {
    throw new Error(`Unknown training program: ${program}`);
  }
  const focusStat = BALANCE.focus[focus].trainingStat;
  const focusDiscount = focusStat.toLowerCase() === program.toLowerCase() ? BALANCE.training.focusDiscount : 0;
  return round(
    definition.cost *
      (1 - focusDiscount) *
      BALANCE.archetype[archetype].trainingCostMultiplier *
      BALANCE.difficulty[difficulty].trainingCostMultiplier,
  );
}

export interface TrainingQuote {
  program: Program;
  stat: StatKey;
  cost: number;
  staminaCost: number;
  label: string;
}

export function getTrainingQuote(
  program: Program,
  focus: Focus,
  archetype: Archetype,
  difficulty: Difficulty,
): TrainingQuote {
  const definition = BALANCE.training[program];
  if (!definition || typeof definition !== 'object' || !('cost' in definition)) {
    throw new Error(`Unknown training program: ${program}`);
  }
  return {
    program,
    stat: program.toLowerCase() as StatKey,
    cost: trainingCost(program, focus, archetype, difficulty),
    staminaCost: definition.staminaCost,
    label: definition.label,
  };
}

export interface TrainingResult {
  stat: StatKey;
  gain: number;
  newValue: number;
  cost: number;
  staminaCost: number;
  moraleDelta: number;
}

export function applyTraining(
  member: Pick<MemberView, 'stats' | 'traits' | 'stamina' | 'morale'>,
  program: Program,
  focus: Focus,
  archetype: Archetype,
  difficulty: Difficulty,
  rng: Rng,
): TrainingResult {
  const definition = BALANCE.training[program];
  if (!definition || typeof definition !== 'object' || !('cost' in definition)) {
    throw new Error(`Unknown training program: ${program}`);
  }
  const stat = program.toLowerCase() as StatKey;
  const current = member.stats[stat];
  const quote = getTrainingQuote(program, focus, archetype, difficulty);
  const focusMatches = BALANCE.focus[focus].trainingStat.toLowerCase() === program.toLowerCase();
  const traitTraining = traitModifier(member.traits, 'trainingModifier');
  const traitStamina = Math.max(0.6, 1 + traitModifier(member.traits, 'staminaModifier') - 1);

  // Diminishing returns near the stat cap, with focus and trait bonuses.
  const headroom = Math.max(0.15, (BALANCE.member.statMax - current) / BALANCE.member.statMax);
  const rawGain = rng.range(definition.minGain, definition.maxGain);
  const focusMultiplier = focusMatches ? 1 + BALANCE.training.focusDiscount : 1;
  const traitMultiplier = 1 + clamp(traitTraining, -BALANCE.training.traitCap, BALANCE.training.traitCap);
  const gain = Math.max(1, round(rawGain * focusMultiplier * traitMultiplier * headroom));
  const staminaCost = round(quote.staminaCost * traitStamina);
  const exhausted = member.stamina - staminaCost < BALANCE.member.lowStaminaThreshold;

  return {
    stat,
    gain,
    newValue: clamp(current + gain, 0, BALANCE.member.statMax),
    cost: quote.cost,
    staminaCost,
    moraleDelta: BALANCE.training.moraleOnTrain + (exhausted ? BALANCE.training.moraleOnExhaustion : 0),
  };
}

export function chemistryFromMembers(
  members: Pick<MemberView, 'stats' | 'traits'>[],
  archetype: Archetype,
): number {
  if (members.length === 0) return 0;
  const avgCharisma = members.reduce((total, member) => total + member.stats.charisma, 0) / members.length;
  const avgOverall =
    members.reduce((total, member) => total + overallRating(member.stats), 0) / members.length;
  const spread =
    members.reduce((total, member) => total + Math.abs(overallRating(member.stats) - avgOverall), 0) /
    members.length;
  const traitBonus = members.reduce(
    (total, member) => total + traitModifier(member.traits, 'chemistryBonus'),
    0,
  );
  const c = BALANCE.group.chemistry;
  const base =
    c.base +
    avgCharisma * c.charismaWeight +
    (100 - spread) * c.balanceWeight +
    traitBonus +
    BALANCE.archetype[archetype].chemistryBonus -
    Math.max(0, members.length - c.perMemberOver) * c.overPenalty;
  return round(clamp(base, c.min, c.max));
}

/** Validate a user-entered company name. Returns a human-readable error or null. */
export function validateCompanyName(name: string): string | null {
  const trimmed = name.trim();
  if (trimmed.length < 3) return 'Company name must be at least 3 characters.';
  if (trimmed.length > BALANCE.company.maxNameLength) {
    return `Company name must be ${BALANCE.company.maxNameLength} characters or fewer.`;
  }
  if (!/^[\p{L}\p{N} .,'&!-]+$/u.test(trimmed)) {
    return 'Company name contains unsupported characters.';
  }
  return null;
}
