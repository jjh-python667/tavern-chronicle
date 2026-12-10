import { z } from 'zod';
import { CampaignModeSchema, InvestigatorStateSchema, LoreEntryInputSchema } from '../schemas.js';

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
  gmNotes: z.string().default('')
});

export const ModuleClueSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  summary: z.string(),
  triggerCondition: z.string().default('')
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
  loreEntries: z.array(LoreEntryInputSchema).default([])
});

export type ModulePack = z.infer<typeof ModulePackSchema>;
