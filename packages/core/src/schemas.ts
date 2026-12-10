import { z } from 'zod';

export const CampaignModeSchema = z.enum(['tavern', 'ai_gm', 'human_gm']);
export const CheckDifficultySchema = z.enum(['regular', 'hard', 'extreme']);
export const ActionTypeSchema = z.enum([
  'SPEAK',
  'ATTEMPT_CHECK',
  'SAN_CHECK',
  'ADJUST_STAT',
  'ADD_ITEM',
  'REMOVE_ITEM',
  'REVEAL_CLUE',
  'GM_SECRET_NOTE',
  'ESTABLISH_FACT',
  'ROLL_DICE',
  'WHISPER',
  'ADD_INVESTIGATOR',
  'GM_PUBLISH_NARRATION'
]);

export const SpeakPayloadSchema = z.object({
  actorId: z.string().min(1),
  actorName: z.string().min(1).optional(),
  text: z.string().min(1)
});

export const AttemptCheckPayloadSchema = z.object({
  actorId: z.string().min(1),
  skillName: z.string().min(1),
  difficulty: CheckDifficultySchema.default('regular'),
  bonusDice: z.number().int().min(0).max(2).default(0),
  penaltyDice: z.number().int().min(0).max(2).default(0),
  pushed: z.boolean().default(false),
  stakes: z.string().optional(),
  reason: z.string().optional()
});

export const SanCheckPayloadSchema = z.object({
  actorId: z.string().min(1),
  successLoss: z.string().min(1).default('0'),
  failureLoss: z.string().min(1).default('1d6'),
  reason: z.string().min(1).default('直面未知恐怖')
});

export const AdjustStatPayloadSchema = z.object({
  actorId: z.string().min(1),
  stat: z.enum(['hp', 'san', 'mp', 'luck']),
  delta: z.number().int(),
  reason: z.string().optional()
});

export const ItemPayloadSchema = z.object({
  actorId: z.string().min(1),
  item: z.string().min(1)
});

export const RevealCluePayloadSchema = z.object({
  clueId: z.string().min(1),
  title: z.string().min(1),
  summary: z.string().min(1),
  unlockLoreIds: z.array(z.string()).optional(),
  targetSeatId: z.string().nullable().optional()
});

export const WhisperPayloadSchema = z.object({
  senderSeatId: z.string().min(1),
  senderName: z.string().min(1),
  targetSeatId: z.string().min(1),
  targetName: z.string().min(1).optional(),
  text: z.string().min(1)
});

export const InvestigatorStateSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  occupation: z.string().default('调查员'),
  hp: z.number().int().min(0),
  maxHp: z.number().int().min(1),
  san: z.number().int().min(0),
  maxSan: z.number().int().min(1),
  mp: z.number().int().min(0),
  maxMp: z.number().int().min(1),
  luck: z.number().int().min(0).max(99),
  skills: z.record(z.string(), z.number().int().min(0).max(99)),
  inventory: z.array(z.string()).default([]),
  conditions: z.array(z.string()).default([])
});

export const AddInvestigatorPayloadSchema = z.object({
  investigator: InvestigatorStateSchema
});

export const GmPublishNarrationPayloadSchema = z.object({
  text: z.string().min(1),
  targetSeatId: z.string().nullable().optional(),
  authorName: z.string().optional()
});

export const GmSecretNotePayloadSchema = z.object({
  title: z.string().min(1),
  content: z.string().min(1),
  hiddenRollNotation: z.string().optional()
});

export const EstablishFactPayloadSchema = z.object({
  fact: z.string().min(1)
});

export const RollDicePayloadSchema = z.object({
  notation: z.string().min(1),
  label: z.string().optional(),
  secret: z.boolean().default(false)
});

export const LlmProviderKindSchema = z.enum(['mock', 'openai-compat', 'anthropic', 'gemini']);

export const LlmSettingsSchema = z.object({
  provider: LlmProviderKindSchema.default('mock'),
  baseUrl: z.string().default('https://api.openai.com/v1'),
  apiKey: z.string().default(''),
  model: z.string().default('gpt-4o-mini'),
  gmIntentProvider: LlmProviderKindSchema.optional(),
  gmIntentBaseUrl: z.string().optional(),
  gmIntentApiKey: z.string().optional(),
  gmIntentModel: z.string().optional(),
  contextWindowTokens: z.number().int().min(4096).max(200000).default(32768),
  maxOutputTokens: z.number().int().min(128).max(8192).default(1024),
  temperature: z.number().min(0).max(2).default(0.8)
});

export const IntentProposalSchema = z.object({
  actionType: ActionTypeSchema,
  payload: z.record(z.string(), z.unknown()),
  stakes: z.string().optional(),
  preRollRevealClue: z.object({
    clueId: z.string(),
    title: z.string(),
    summary: z.string()
  }).optional()
});

export const LoreEntryInputSchema = z.object({
  title: z.string().min(1),
  keys: z.array(z.string()).default([]),
  secondaryKeys: z.array(z.string()).optional(),
  content: z.string().min(1),
  visibility: z.enum(['public', 'gm_secret']).default('public'),
  unlockClueId: z.string().nullable().optional(),
  priority: z.number().int().default(100),
  enabled: z.boolean().default(true),
  constant: z.boolean().default(false)
});
