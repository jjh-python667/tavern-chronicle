import { z } from 'zod';

export const CampaignModeSchema = z.enum(['tavern', 'ai_gm', 'human_gm']);
export const CheckDifficultySchema = z.enum(['regular', 'hard', 'extreme']);
export const MAP_ACTIONS = [
  'SET_TACTICAL_MAP', 'UPSERT_MAP_TOKEN', 'MOVE_MAP_TOKEN', 'REMOVE_MAP_TOKEN', 'UPDATE_MAP_FOG'
] as const;

const mapId = z.string().regex(/^[A-Za-z0-9_-]{1,96}$/);
const pixel = z.number().min(0).max(16384);
const mapColor = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const point = z.object({ x: pixel, y: pixel }).strict();
export const MapGridSchema = z.object({
  enabled: z.boolean().default(true),
  size: z.number().min(4).max(2048).default(64),
  unitLabel: z.string().trim().min(1).max(12).default('米'),
  unitScale: z.number().positive().max(10000).default(1.5),
  offsetX: z.number().min(-16384).max(16384).default(0),
  offsetY: z.number().min(-16384).max(16384).default(0),
  color: mapColor.optional()
}).strict();

export const MapTokenSchema = point.extend({
  id: mapId,
  actorId: z.string().min(1).max(128).nullable().optional(),
  label: z.string().trim().min(1).max(64),
  kind: z.enum(['pc', 'npc', 'monster', 'prop']),
  size: z.number().min(0.25).max(8).default(1),
  color: mapColor.default('#2c897b'),
  hidden: z.boolean().default(false),
  locked: z.boolean().default(false)
});
export const FogShapeSchema = z.object({
  id: mapId,
  mode: z.enum(['cover', 'reveal']),
  points: z.array(point).min(3).max(128)
}).strict();
export const UpdateMapFogPayloadSchema = z.object({
  enabled: z.boolean(),
  shapes: z.array(FogShapeSchema).max(256)
}).strict();
export const SetTacticalMapPayloadSchema = z.object({
  assetId: mapId.nullable(),
  width: pixel.int().positive(),
  height: pixel.int().positive(),
  grid: MapGridSchema,
  reset: z.boolean().optional()
}).strict();
export const TacticalMapStateSchema = SetTacticalMapPayloadSchema.omit({ reset: true }).extend({
  tokens: z.array(MapTokenSchema).max(256),
  fog: UpdateMapFogPayloadSchema
});
export const UpsertMapTokenPayloadSchema = z.union([
  MapTokenSchema, z.object({ tokens: z.array(MapTokenSchema).min(1).max(64) }).strict()
]);
export const MoveMapTokenPayloadSchema = point.extend({ id: mapId });
export const RemoveMapTokenPayloadSchema = z.object({ id: mapId }).strict();

export const ActionTypeSchema = z.enum([
  ...MAP_ACTIONS,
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
  'GM_PUBLISH_NARRATION',
  'UPDATE_INVESTIGATOR',
  'BURN_LUCK',
  'REQUEST_CHECK',
  'SHARE_HANDOUT',
  'CHANGE_SCENE',
  'SET_INITIATIVE',
  'UPDATE_SUMMARY'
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
  maxSan: z.number().int().min(0),
  mp: z.number().int().min(0),
  maxMp: z.number().int().min(0),
  luck: z.number().int().min(0).max(99),
  ac: z.number().int().min(1).max(40).optional(),
  level: z.number().int().min(1).max(20).optional(),
  attributes: z.record(z.string(), z.number().int()).optional(),
  skills: z.record(z.string(), z.number().int().min(-20).max(99)),
  inventory: z.array(z.string()).default([]),
  conditions: z.array(z.string()).default([]),
  notes: z.string().max(4000).optional()
});

export const UpdateInvestigatorPayloadSchema = z.object({
  actorId: z.string().min(1),
  name: z.string().min(1).optional(),
  occupation: z.string().min(1).optional(),
  hp: z.number().int().min(0).optional(),
  maxHp: z.number().int().min(1).optional(),
  san: z.number().int().min(0).optional(),
  maxSan: z.number().int().min(0).optional(),
  mp: z.number().int().min(0).optional(),
  maxMp: z.number().int().min(0).optional(),
  luck: z.number().int().min(0).max(99).optional(),
  ac: z.number().int().min(1).max(40).optional(),
  level: z.number().int().min(1).max(20).optional(),
  attributes: z.record(z.string(), z.number().int()).optional(),
  skills: z.record(z.string(), z.number().int().min(-20).max(99)).optional(),
  inventory: z.array(z.string()).optional(),
  notes: z.string().max(4000).optional()
});

export const BurnLuckPayloadSchema = z.object({
  actorId: z.string().min(1),
  amount: z.number().int().min(1).max(99),
  skillName: z.string().min(1).default('技能检定'),
  previousRoll: z.number().int().min(1).max(100).optional(),
  requiredThreshold: z.number().int().min(1).max(99).optional(),
  reason: z.string().optional()
});

export const RequestCheckPayloadSchema = z.object({
  targetSeatId: z.string().min(1),
  targetName: z.string().min(1).optional(),
  actorId: z.string().optional(),
  skillName: z.string().min(1),
  difficulty: CheckDifficultySchema.default('regular'),
  reason: z.string().default('守密人要求检定')
});

export const ShareHandoutPayloadSchema = z.object({
  handoutId: z.string().min(1),
  title: z.string().min(1),
  caption: z.string().default(''),
  imageDataUrl: z.string().max(4_000_000).nullable().optional(),
  targetSeatId: z.string().nullable().optional()
});

export const ChangeScenePayloadSchema = z.object({
  location: z.string().min(1),
  time: z.string().min(1),
  tension: z.string().min(1)
});

export const SetInitiativePayloadSchema = z.object({
  active: z.boolean().default(true),
  round: z.number().int().min(1).default(1),
  turnIndex: z.number().int().min(0).default(0),
  entries: z
    .array(
      z.object({
        actorId: z.string().min(1),
        name: z.string().min(1),
        score: z.number().int(),
        isNpc: z.boolean().optional()
      })
    )
    .default([])
});

export const UpdateSummaryPayloadSchema = z.object({
  summary: z.string().min(1).max(8000)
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

export const LlmPresetSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  provider: LlmProviderKindSchema,
  baseUrl: z.string().default(''),
  apiKey: z.string().default(''),
  model: z.string().default(''),
  gmIntentProvider: LlmProviderKindSchema.optional(),
  gmIntentBaseUrl: z.string().optional(),
  gmIntentApiKey: z.string().optional(),
  gmIntentModel: z.string().optional()
});

export const LlmSettingsSchema = z.object({
  provider: LlmProviderKindSchema.default('mock'),
  baseUrl: z.string().default('https://api.openai.com/v1'),
  apiKey: z.string().default(''),
  model: z.string().default('gpt-4o-mini'),
  gmIntentProvider: LlmProviderKindSchema.optional(),
  gmIntentBaseUrl: z.string().optional(),
  gmIntentApiKey: z.string().optional(),
  gmIntentModel: z.string().optional(),
  savedPresets: z.array(LlmPresetSchema).default([]),
  customSystemPrompt: z.string().max(4000).default(''),
  autoSummaryInterval: z.number().int().min(0).max(100).default(12),
  topP: z.number().min(0.05).max(1).default(0.95),
  frequencyPenalty: z.number().min(-2).max(2).default(0),
  presencePenalty: z.number().min(-2).max(2).default(0),
  userPersonaName: z.string().max(60).default('旅者'),
  userPersonaDesc: z.string().max(1500).default(''),
  contextWindowTokens: z.number().int().min(4096).max(200000).default(32768),
  maxOutputTokens: z.number().int().min(128).max(8192).default(1024),
  temperature: z.number().min(0).max(2).default(0.8)
}).transform(s => ({ ...s, maxOutputTokens: Math.min(s.maxOutputTokens, s.contextWindowTokens - 2048) }));

export const IntentProposalSchema = z.object({
  actionType: ActionTypeSchema,
  payload: z.record(z.string(), z.unknown()),
  stakes: z.string().optional(),
  onSuccess: z.object({
    clueId: z.string().optional(),
    locationId: z.string().optional()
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
