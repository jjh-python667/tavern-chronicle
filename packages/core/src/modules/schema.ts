import type { CharacterCard } from '../types.js';
import { z } from 'zod';
import { CheckDifficultySchema, CampaignModeSchema, InvestigatorStateSchema, LoreEntryInputSchema, NpcAttitudeSchema } from '../schemas.js';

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
  tensionHint: z.string().optional(),
  gmNotes: z.string().default('')
});

export const ModuleClueSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  summary: z.string(),
  triggerCondition: z.string().default(''),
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
  onCompleteNote: z.string().optional()
});

export const ModuleNpcTrackSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  attitude: NpcAttitudeSchema.default('neutral'),
  locationId: z.string().optional(),
  publicSummary: z.string().default(''),
  gmAgenda: z.string().default('')
});

export const ModuleAiNpcSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  roleHint: z.string().default('')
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
  loreEntries: z.array(LoreEntryInputSchema).default([])
});

export function moduleDetails(card: CharacterCard | null) {
  return {
    locations: ModuleLocationSchema.array().safeParse(card?.rawExtensions.locations).data ?? [],
    clues: ModuleClueSchema.array().safeParse(card?.rawExtensions.clues).data ?? [],
    clocks: ModuleClockSchema.array().safeParse(card?.rawExtensions.clocks).data ?? [],
    npcTracks: ModuleNpcTrackSchema.array().safeParse(card?.rawExtensions.npcTracks).data ?? []
  };
}

export type ModulePack = z.infer<typeof ModulePackSchema>;
