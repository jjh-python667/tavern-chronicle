import { ATMOSPHERE_PRESET_IDS } from '../atmosphere.js';
import type { CharacterCard } from '../types.js';
import { z } from 'zod';
import { CheckDifficultySchema, CampaignModeSchema, InvestigatorStateSchema, LoreEntryInputSchema, NpcAttitudeSchema } from '../schemas.js';

export const DestinyChoiceSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  skill: z.string().min(1),
  odds: z.string().min(1),
  cost: z.string().min(1),
  payoff: z.string().min(1),
  difficulty: CheckDifficultySchema.optional(),
  successMomentum: z.number().int().optional(),
  failureMomentum: z.number().int().optional(),
  successHp: z.number().int().optional(),
  failureHp: z.number().int().optional(),
  successLuck: z.number().int().optional(),
  failureLuck: z.number().int().optional(),
  successBond: z.number().int().optional(),
  failureBond: z.number().int().optional()
});

export const DestinyCardSchema = z.object({
  id: z.string().min(1),
  ruleset: z.enum(['coc7e-subset', 'dnd5e-subset']),
  kind: z.enum(['boon', 'twist', 'hazard', 'encounter', 'interlude']),
  title: z.string().min(1),
  subtitle: z.string().default(''),
  description: z.string().min(1),
  effectHint: z.string().default(''),
  momentumDelta: z.number().int().optional(),
  luckDelta: z.number().int().optional(),
  hpDelta: z.number().int().optional(),
  bondDelta: z.number().int().optional(),
  triggersDarkness: z.boolean().optional(),
  spawnEnemyTemplateId: z.string().optional(),
  choices: z.array(DestinyChoiceSchema).min(2).max(3).optional()
});

export const ModuleCharacterSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  description: z.string().default(''),
  personality: z.string().default(''),
  scenario: z.string().default(''),
  firstMes: z.string().default(''),
  mesExample: z.string().default(''),
  narrativeGuidance: z.string().default('')
});

export const ModuleLocationSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  publicDescription: z.string(),
  aliases: z.array(z.string().min(1)).optional(),
  connectedTo: z.array(z.string().min(1)).optional(),
  lockedByClueId: z.string().min(1).optional(),
  sensorOffline: z.boolean().optional(),
  tensionHint: z.string().optional(),
  gmNotes: z.string().default('')
});

export const ModuleClueSchema = z.object({
  handoutTemplate: z.enum(['telegram','pawn','punch','chart','lab','will','stars','crt','opera']).optional(),
  id: z.string().min(1),
  title: z.string().min(1),
  summary: z.string(),
  triggerCondition: z.string().default(''),
  critical: z.boolean().optional(),
  failForwardCost: z.object({
    stat: z.enum(['hp', 'san', 'luck']).optional(),
    amount: z.number().int().min(1).max(6).optional(),
    clockId: z.string().min(1).optional(),
    clockDelta: z.number().int().min(1).max(4).optional()
  }).optional(),
  loopSliceId: z.string().min(1).optional(),
  contradictsWith: z.array(z.string().min(1)).optional(),
  check: z.object({
    verbs: z.array(z.string().min(1)).optional(),
    keywords: z.array(z.string().min(1)).min(1),
    skills: z.array(z.string().min(1)).min(1),
    difficulty: CheckDifficultySchema.default('regular'),
    locationId: z.string().optional(),
    requires: z.string().optional(),
    requiresAll: z.array(z.string().min(1)).optional(),
    requiresAny: z.array(z.string().min(1)).optional(),
    revealsLocationId: z.string().optional(),
    clockDelta: z.object({ clockId: z.string().min(1), delta: z.number().int().min(-12).max(12) }).optional(),
    sanFailureLoss: z.enum(['1d3', '1d4', '1d6']).optional()
  }).optional()
});

export const ModuleClockSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  current: z.number().int().min(0).max(24).default(0),
  max: z.number().int().min(1).max(24).default(6),
  visibility: z.enum(['public', 'gm_only']).default('public'),
  nonLethal: z.boolean().optional(),
  onCompleteNote: z.string().optional()
});

export const ModuleNpcTrackSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  attitude: NpcAttitudeSchema.default('neutral'),
  locationId: z.string().optional(),
  publicSummary: z.string().default(''),
  gmAgenda: z.string().default(''),
  personality: z.string().optional(),
  favoredSkills: z.array(z.string()).optional(),
  memories: z.array(z.string()).max(5).optional(),
  secretHint: z.string().optional()
});

export const DeductionSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  requiredClueIds: z.array(z.string().min(1)).min(2).max(3),
  hint: z.string().max(160).optional(),
  summary: z.string().default(''),
  unlockClueId: z.string().optional(),
  unlockClueTitle: z.string().optional(),
  unlockClueSummary: z.string().optional(),
  momentumReward: z.number().int().min(0).max(3).optional(),
  bondReward: z.number().int().min(0).max(3).optional(),
  clockAdvance: z.object({
    clockId: z.string().min(1),
    delta: z.number().int().min(1).max(3)
  }).optional()
});

export const ModuleAiNpcSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  roleHint: z.string().default('')
});

export const DirectorHintSchema = z.object({
  id: z.string().min(1),
  clueId: z.string().min(1).optional(),
  trickId: z.string().min(1).optional(),
  tier: z.enum(['L1', 'L2', 'L3']),
  text: z.string().min(1),
  requiresClueIds: z.array(z.string().min(1)).optional(),
  suppressIfClueIds: z.array(z.string().min(1)).optional()
});

const NarrativeStageSchema = z.enum(['disguised', 'glitching', 'exposed']);

export const ModuleMetaNarrativeSchema = z.object({
  loopSlice: z.object({
    enabled: z.boolean().default(false),
    slices: z.array(z.object({ id: z.string().min(1), label: z.string().min(1), description: z.string().optional() })).default([]),
    defaultSliceId: z.string().min(1),
    anchorVaultName: z.string().optional(),
    initialSeatSlices: z.record(z.string(), z.string()).optional(),
    soloPartner: z.object({
      enabled: z.boolean().default(true),
      partnerName: z.string().min(1),
      partnerRole: z.string().optional(),
      sliceId: z.string().min(1),
      radioChannelLabel: z.string().optional(),
      initialInventory: z.array(z.string().min(1)).default([]),
      relayReplies: z.array(z.string().min(1)).default([])
    }).optional()
  }).optional(),
  narrativeFilter: z.object({
    enabled: z.boolean().default(false),
    personaName: z.string().optional(),
    initialStage: NarrativeStageSchema.default('disguised'),
    stagePrompts: z.object({
      disguised: z.string(),
      glitching: z.string(),
      exposed: z.string()
    }),
    truthBreaches: z.array(z.object({
      id: z.string().min(1),
      title: z.string().min(1),
      message: z.string().min(1),
      triggerOnExtremeSkill: z.string().optional(),
      triggerOnClueId: z.string().optional()
    })).optional()
  }).optional(),
  logMutation: z.object({
    enabled: z.boolean().default(false),
    maxPunchCards: z.number().int().min(1).max(16).optional(),
    clueVersions: z.record(z.string(), z.object({
      alphaSummary: z.string().min(1),
      betaSummary: z.string().min(1),
      betaTitle: z.string().optional(),
      triggerCondition: z.object({
        onClueId: z.string().optional(),
        onClockId: z.string().optional(),
        minClockValue: z.number().int().optional(),
        onStage: NarrativeStageSchema.optional()
      }).optional()
    })).default({})
  }).optional(),
  blindZone: z.object({
    enabled: z.boolean().default(false),
    channelLabel: z.string().optional(),
    sensorOfflineByLocation: z.record(z.string(), z.boolean()).optional(),
    globalSensorOffline: z.boolean().optional()
  }).optional(),
  contradictionBoard: z.object({
    enabled: z.boolean().default(false),
    pairs: z.array(z.object({
      id: z.string().min(1),
      title: z.string().min(1),
      clueAId: z.string().min(1),
      clueBId: z.string().min(1),
      conflictLabel: z.string().optional(),
      resonanceHint: z.string().min(1)
    })).default([]),
    resonanceCost: z.object({
      stat: z.enum(['luck', 'san', 'none']),
      amount: z.number().int().min(0).max(20)
    }).optional()
  }).optional()
});

export const ModulePackSchema = z.object({
  id: z.string().min(1),
  version: z.string().default('1.0.0'),
  title: z.string().min(1),
  subtitle: z.string().default(''),
  recommendedPlayers: z.string().default('1-4人'),
  estimatedDuration: z.string().default('2-3小时'),
  tags: z.array(z.string()).default([]),
  rulesetPackId: z.enum(['coc7e-subset', 'dnd5e-subset', 'freeform-tavern']).default('coc7e-subset'),
  defaultMode: CampaignModeSchema.default('ai_gm'),
  synopsis: z.string().default(''),
  openingNarration: z.string().min(1),
  scene: z.object({
    location: z.string().min(1),
    time: z.string().min(1),
    tension: z.string().default('探索中')
  }),
  characterCard: ModuleCharacterSchema,
  presetInvestigators: z.array(InvestigatorStateSchema).default([]),
  aiNpcs: z.array(ModuleAiNpcSchema).default([]),
  locations: z.array(ModuleLocationSchema).default([]),
  clues: z.array(ModuleClueSchema).default([]),
  clocks: z.array(ModuleClockSchema).default([]),
  npcTracks: z.array(ModuleNpcTrackSchema).default([]),
  loreEntries: z.array(LoreEntryInputSchema).default([]),
  destinyEvents: z.array(DestinyCardSchema).optional(),
  deductions: z.array(DeductionSchema).optional(),
  directorHints: z.array(DirectorHintSchema).optional(),
  metaNarrative: ModuleMetaNarrativeSchema.optional(),
  atmospherePreset: z.enum(ATMOSPHERE_PRESET_IDS).optional()
});

export function moduleDetails(card: CharacterCard | null) {
  return {
    locations: ModuleLocationSchema.array().safeParse(card?.rawExtensions.locations).data ?? [],
    clues: ModuleClueSchema.array().safeParse(card?.rawExtensions.clues).data ?? [],
    clocks: ModuleClockSchema.array().safeParse(card?.rawExtensions.clocks).data ?? [],
    npcTracks: ModuleNpcTrackSchema.array().safeParse(card?.rawExtensions.npcTracks).data ?? [],
    destinyEvents: DestinyCardSchema.array().safeParse(card?.rawExtensions.destinyEvents).data ?? [],
    deductions: DeductionSchema.array().safeParse(card?.rawExtensions.deductions).data ?? [],
    directorHints: DirectorHintSchema.array().safeParse(card?.rawExtensions.directorHints).data ?? [],
    metaNarrative: ModuleMetaNarrativeSchema.safeParse(card?.rawExtensions.metaNarrative).data ?? null,
    atmospherePreset: z.enum(ATMOSPHERE_PRESET_IDS).safeParse(card?.rawExtensions.atmospherePreset).data ?? null
  };
}

export type ModulePack = z.infer<typeof ModulePackSchema>;
