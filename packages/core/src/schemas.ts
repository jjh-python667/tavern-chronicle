import { z } from 'zod';

export const CampaignModeSchema = z.enum(['tavern', 'ai_gm', 'human_gm']);
export const CampaignPlayStyleSchema = z.enum(['story', 'classic', 'roguelike', 'oneshot']);
export const DeductionDifficultySchema = z.enum(['story_immersion', 'classic_mystery', 'abyss_hardcore']);
export const CheckDifficultySchema = z.enum(['regular', 'hard', 'extreme']);
export const MAP_ACTIONS = [
  'SET_TACTICAL_MAP', 'UPSERT_MAP_TOKEN', 'MOVE_MAP_TOKEN', 'REMOVE_MAP_TOKEN', 'UPDATE_MAP_FOG', 'TOGGLE_MAP_DOOR', 'TOGGLE_MAP_LIGHT'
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
export const MapWallSchema = z.object({
  id: mapId,
  points: z.array(point).min(2).max(64)
}).strict();
export const MapLightSchema = point.extend({
  id: mapId,
  enabled: z.boolean().optional(),
  locked: z.boolean().optional(),
  secret: z.boolean().optional(),
  label: z.string().trim().min(1).max(64).optional(),
  range: z.number().min(8).max(4096),
  color: mapColor.optional(),
  intensity: z.number().min(0.1).max(2).optional()
});
export const ToggleMapLightPayloadSchema = MapLightSchema.pick({
  id: true, enabled: true, locked: true, secret: true, label: true
});
export const MapDoorSchema = z.object({
  id: mapId,
  x1: pixel,
  y1: pixel,
  x2: pixel,
  y2: pixel,
  open: z.boolean(),
  locked: z.boolean().optional(),
  secret: z.boolean().optional(),
  label: z.string().trim().min(1).max(64).optional()
}).strict();
export const ToggleMapDoorPayloadSchema = z.object({
  id: mapId,
  open: z.boolean().optional(),
  locked: z.boolean().optional(),
  secret: z.boolean().optional()
}).strict();
export const MapPresetIdSchema = z.string().regex(/^[a-z0-9_-]{1,64}$/);
export const UpdateMapFogPayloadSchema = z.object({
  enabled: z.boolean(),
  shapes: z.array(FogShapeSchema).max(256)
}).strict();
export const SetTacticalMapPayloadSchema = z.object({
  assetId: mapId.nullable(),
  presetId: MapPresetIdSchema.nullable().optional(),
  width: pixel.int().positive(),
  height: pixel.int().positive(),
  grid: MapGridSchema,
  walls: z.array(MapWallSchema).max(512).optional(),
  doors: z.array(MapDoorSchema).max(128).optional(),
  lights: z.array(MapLightSchema).max(128).optional(),
  dynamicVision: z.boolean().optional(),
  reset: z.boolean().optional()
}).strict();
export const TacticalMapStateSchema = SetTacticalMapPayloadSchema.omit({ reset: true }).extend({
  tokens: z.array(MapTokenSchema).max(256),
  fog: UpdateMapFogPayloadSchema
});
export const UpsertMapTokenPayloadSchema = z.union([
  MapTokenSchema, z.object({ tokens: z.array(MapTokenSchema).min(1).max(64) }).strict()
]);
export const MoveMapTokenPayloadSchema = z.union([
  point.extend({ id: mapId }),
  z.object({ moves: z.array(point.extend({ id: mapId })).min(1).max(64) }).strict()
]);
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
  'UPDATE_SUMMARY',
  'RESOLVE_COC_COMBAT',
  'APPLY_HEALING',
  'GROW_SKILLS',
  'RESOLVE_DND_ATTACK',
  'SAVING_THROW',
  'CAST_SPELL',
  'DEATH_SAVE',
  'UPDATE_CONDITION',
  'TAKE_REST',
  'ADVANCE_CLOCK',
  'UPDATE_NPC_ATTITUDE',
  'DRAW_DESTINY',
  'SPEND_MOMENTUM',
  'RESOLVE_DESTINY_CHOICE',
  'INTERVENE_DESTINY',
  'REVEAL_DESTINY_EVENT',
  'NUDGE_OMEN',
  'USE_ITEM',
  'SUBMIT_DEDUCTION',
  'UPDATE_DIRECTOR_CONFIG',
  'ASSIGN_LOOP_SLICE',
  'DEPOSIT_ANCHOR_ITEM',
  'CLAIM_ANCHOR_ITEM',
  'SET_NARRATIVE_FILTER',
  'EMIT_TRUTH_BREACH',
  'PUNCH_CLUE_CARD',
  'MUTATE_CLUE_VERSION',
  'TOGGLE_SENSOR_ZONE',
  'TRIGGER_ECHO_RESONANCE',
  'RELAY_PARTNER_RADIO'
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
  reason: z.string().optional(),
  npcId: z.string().min(1).optional()
});

export const GearEffectSchema = z.object({
  type: z.enum(['heal_hp', 'restore_san', 'grant_bonus_die', 'grant_momentum', 'clear_darkness']),
  notation: z.string().min(1).max(32).optional(),
  amount: z.number().int().min(0).max(99).optional()
});

export const GearItemSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(40),
  kind: z.enum(['consumable', 'tool', 'key_item']),
  uses: z.number().int().min(0).max(99),
  maxUses: z.number().int().min(1).max(99),
  effect: GearEffectSchema,
  exhausted: z.boolean().optional()
});

export const UseItemPayloadSchema = z.object({
  actorId: z.string().min(1),
  itemId: z.string().min(1).optional(),
  itemName: z.string().min(1).optional(),
  targetActorId: z.string().min(1).optional()
});

export const SubmitDeductionPayloadSchema = z.object({
  actorId: z.string().min(1),
  clueIds: z.array(z.string().min(1)).min(2).max(3),
  guess: z.string().max(200).optional()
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
  targetSeatId: z.string().nullable().optional(),
  loopSliceId: z.string().min(1).optional(),
  failForward: z.boolean().optional()
});

export const WhisperPayloadSchema = z.object({
  senderSeatId: z.string().min(1),
  senderName: z.string().min(1),
  targetSeatId: z.string().min(1),
  targetName: z.string().min(1).optional(),
  text: z.string().min(1)
});

export const SpellSlotPoolSchema = z.object({
  current: z.number().int().min(0).max(20),
  max: z.number().int().min(0).max(20)
});

export const HitDicePoolSchema = z.object({
  current: z.number().int().min(0).max(40),
  max: z.number().int().min(1).max(40),
  die: z.string().min(2).max(16).default('1d8')
});

export const DeathSavesSchema = z.object({
  successes: z.number().int().min(0).max(3).default(0),
  failures: z.number().int().min(0).max(3).default(0)
});

const ImageDataUrlSchema = z
  .string()
  .max(3_500_000)
  .refine((v) => v === '' || v.startsWith('data:image/'), '仅支持有效的 data:image/ 图片格式');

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
  tempHp: z.number().int().min(0).max(999).optional(),
  spellSlots: z.record(z.string(), SpellSlotPoolSchema).optional(),
  hitDice: HitDicePoolSchema.optional(),
  deathSaves: DeathSavesSchema.optional(),
  savingThrowProficiencies: z.array(z.string().min(1)).optional(),
  checkedSkills: z.array(z.string().min(1)).optional(),
  sanLostInSession: z.number().int().min(0).max(999).optional(),
  attributes: z.record(z.string(), z.number().int()).optional(),
  skills: z.record(z.string(), z.number().int().min(-20).max(99)),
  inventory: z.array(z.string()).default([]),
  gear: z.array(GearItemSchema).optional(),
  pendingBonusDie: z.boolean().optional(),
  conditions: z.array(z.string()).default([]),
  notes: z.string().max(4000).optional(),
  avatarDataUrl: ImageDataUrlSchema.nullable().optional(),
  isEnemy: z.boolean().optional(),
  defaultAttack: z
    .object({
      name: z.string().min(1).max(64),
      skillOrBonus: z.number().int().min(-20).max(99),
      damage: z.string().min(1).max(32)
    })
    .optional()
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
  tempHp: z.number().int().min(0).max(999).optional(),
  spellSlots: z.record(z.string(), SpellSlotPoolSchema).optional(),
  hitDice: HitDicePoolSchema.optional(),
  deathSaves: DeathSavesSchema.optional(),
  savingThrowProficiencies: z.array(z.string().min(1)).optional(),
  checkedSkills: z.array(z.string().min(1)).optional(),
  sanLostInSession: z.number().int().min(0).max(999).optional(),
  attributes: z.record(z.string(), z.number().int()).optional(),
  skills: z.record(z.string(), z.number().int().min(-20).max(99)).optional(),
  inventory: z.array(z.string()).optional(),
  notes: z.string().max(4000).optional(),
  avatarDataUrl: ImageDataUrlSchema.nullable().optional()
});

export const ResolveCocCombatPayloadSchema = z.object({
  actorId: z.string().min(1),
  targetActorId: z.string().min(1).optional(),
  targetName: z.string().min(1).max(64).default('敌对目标'),
  attackSkill: z.string().min(1).default('格斗'),
  attackBonusDice: z.number().int().min(0).max(2).default(0),
  attackPenaltyDice: z.number().int().min(0).max(2).default(0),
  defenseMode: z.enum(['dodge', 'fight_back', 'none']).default('dodge'),
  defenseSkill: z.string().min(1).optional(),
  defenseSkillValue: z.number().int().min(1).max(99).optional(),
  defenseBonusDice: z.number().int().min(0).max(2).default(0),
  defensePenaltyDice: z.number().int().min(0).max(2).default(0),
  damageNotation: z.string().min(1).default('1d3'),
  damageBonus: z.string().optional(),
  counterDamageNotation: z.string().min(1).default('1d3'),
  counterDamageBonus: z.string().optional(),
  reason: z.string().max(240).optional()
});

export const ApplyHealingPayloadSchema = z.object({
  actorId: z.string().min(1),
  targetActorId: z.string().min(1),
  mode: z.enum(['first_aid', 'medicine', 'potion', 'spell']).default('first_aid'),
  notation: z.string().min(1).optional(),
  reason: z.string().max(240).optional()
});

export const GrowSkillsPayloadSchema = z.object({
  actorId: z.string().min(1),
  skills: z.array(z.string().min(1)).max(32).optional()
});

export const ResolveDndAttackPayloadSchema = z.object({
  actorId: z.string().min(1),
  targetActorId: z.string().min(1).optional(),
  targetName: z.string().min(1).max(64).default('目标'),
  attackName: z.string().min(1).max(64).default('武器攻击'),
  attackBonus: z.number().int().min(-10).max(30).default(4),
  targetAc: z.number().int().min(1).max(40).optional(),
  damageNotation: z.string().min(1).default('1d8+2'),
  advantage: z.boolean().default(false),
  disadvantage: z.boolean().default(false),
  reason: z.string().max(240).optional()
});

export const SavingThrowPayloadSchema = z.object({
  actorId: z.string().min(1),
  ability: z.string().min(1),
  dc: z.number().int().min(1).max(40).default(12),
  advantage: z.boolean().default(false),
  disadvantage: z.boolean().default(false),
  reason: z.string().max(240).optional()
});

export const CastSpellPayloadSchema = z.object({
  actorId: z.string().min(1),
  spellName: z.string().min(1).max(80),
  slotLevel: z.number().int().min(0).max(9).default(1),
  concentration: z.boolean().default(false),
  note: z.string().max(240).optional()
});

export const DeathSavePayloadSchema = z.object({
  actorId: z.string().min(1)
});

export const UpdateConditionPayloadSchema = z.object({
  actorId: z.string().min(1),
  op: z.enum(['add', 'remove']),
  condition: z.string().trim().min(1).max(64)
});

export const TakeRestPayloadSchema = z.object({
  actorId: z.string().min(1),
  kind: z.enum(['short', 'long']),
  hitDiceToSpend: z.number().int().min(0).max(20).default(1),
  drawInterlude: z.boolean().optional()
});

export const NpcAttitudeSchema = z.enum(['hostile', 'wary', 'neutral', 'friendly', 'trusted']);

export const AdvanceClockPayloadSchema = z.object({
  clockId: z.string().min(1),
  delta: z.number().int().min(-20).max(20),
  title: z.string().min(1).max(80).optional(),
  max: z.number().int().min(1).max(24).optional(),
  visibility: z.enum(['public', 'gm_only']).optional(),
  reason: z.string().max(240).optional()
});

export const UpdateNpcAttitudePayloadSchema = z.object({
  npcId: z.string().min(1),
  attitude: NpcAttitudeSchema,
  name: z.string().min(1).max(64).optional(),
  locationId: z.string().optional(),
  publicSummary: z.string().max(400).optional(),
  reason: z.string().max(240).optional()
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
  tension: z.string().min(1),
  backdropDataUrl: ImageDataUrlSchema.nullable().optional()
});

export const SetInitiativePayloadSchema = z.object({
  active: z.boolean().default(true),
  round: z.number().int().min(1).default(1),
  turnIndex: z.number().int().min(0).default(0),
  rollForInvestigatorIds: z.array(z.string().min(1)).min(1).optional(),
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
  narrationLength: z.enum(['concise', 'standard', 'literary']).default('standard'),
  narrationTone: z.enum(['noir', 'lighthearted', 'epic']).default('noir'),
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

export const DrawDestinyPayloadSchema = z.object({
  actorId: z.string().min(1).optional(),
  cardId: z.string().min(1).optional(),
  visibility: z.enum(['public', 'gm_only']).optional()
});

export const ResolveDestinyChoicePayloadSchema = z.object({
  choiceId: z.string().min(1),
  actorId: z.string().min(1).optional()
});

export const InterveneDestinyPayloadSchema = z.object({
  payWith: z.enum(['momentum', 'luck']),
  actorId: z.string().min(1).optional()
});

export const RevealDestinyPayloadSchema = z.object({
  actorId: z.string().min(1).optional()
});

export const NudgeOmenPayloadSchema = z.object({
  delta: z.number().int().min(-3).max(6)
});

export const SpendMomentumPayloadSchema = z.object({
  actorId: z.string().min(1),
  actorName: z.string().min(1).optional(),
  purpose: z.string().max(120).optional()
});
