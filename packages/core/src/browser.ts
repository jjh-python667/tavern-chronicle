export { GEAR_CATALOG, gearEffectLabel, isMedicalEffect } from './gear-catalog.js';
export * from './bestiary.js';
export * from './recap.js';
export * from './play-modes.js';
export * from './destiny-deck.js';
export * from './templates.js';
export * from './diagnostics.js';
export * from './oracle-sparks.js';
export {
  ALL_MODULE_DIFFICULTY_IDS,
  CAMPAIGN_EASTER_EGGS,
  DIFFICULTY_PACING_CURVES,
  detectTriggeredEasterEggs,
  getModuleDifficultyProfile,
  listEasterEggsForModule,
  normalizeDifficultyTier,
  type DifficultyPacingCurve,
  type DifficultyTierKey,
  type EasterEggDef,
  type EasterEggRarity,
  type ModuleDifficultyProfile
} from './modules/easter-eggs.js';
export {
  ALL_TAXONOMY_MODULE_IDS,
  SCENARIO_CATEGORIES,
  SCENARIO_CATEGORY_MAP,
  SCENARIO_DIFFICULTY_BANDS,
  SCENARIO_PACE_MAP,
  SCENARIO_RADAR_AXES,
  SCENARIO_TAXONOMY_SEEDS,
  SCENARIO_TONE_MAP,
  computeCompositeChallenge,
  computeTierAdjustedRadar,
  inferKnownModuleId,
  resolveDifficultyBand,
  resolveScenarioTaxonomy,
  type RadarAxisKey,
  type RadarAxisMeta,
  type ScenarioCategoryId,
  type ScenarioCategoryMeta,
  type ScenarioClassificationInput,
  type ScenarioDifficultyBand,
  type ScenarioDifficultyBandMeta,
  type ScenarioPaceId,
  type ScenarioPaceMeta,
  type ScenarioRadarScores,
  type ScenarioTaxonomyProfile,
  type ScenarioTaxonomySeed,
  type ScenarioToneId,
  type ScenarioToneMeta
} from './modules/taxonomy.js';
export {
  DEDUCTION_DIFFICULTY_LIST,
  DEDUCTION_DIFFICULTY_MAP,
  DEVILS_BARGAIN_CATALOG,
  DIRECTOR_DIFFICULTY_TUNING,
  DIRECTOR_TIER_LABELS,
  getDeductionDifficultyMeta,
  getDirectorDifficultyTuning,
  pickDevilsBargainForBeat,
  type DevilsBargainOffer,
  type DirectorDifficultyTuning
} from './director.js';
export {
  computeActiveContradictions,
  computePunchCardConflicts,
  isCurrentLocationSensorOffline,
  resolveActiveLoopSliceId
} from './meta-narrative.js';
export {
  ATMOSPHERE_PRESET_IDS,
  ATMOSPHERE_PRESET_META,
  MOTION_QUALITY_META,
  MOTION_STORAGE_KEYS,
  createVisibilityAwareLoop,
  getMotionCapabilities,
  isAtmospherePresetId,
  readMotionQualityPreference,
  resolveAtmospherePreset,
  resolveEffectiveMotionQuality,
  resolveSceneThemeTokens,
  writeMotionQualityPreference,
  type AtmospherePresetId,
  type AtmospherePresetMeta,
  type MotionCapabilities,
  type MotionPrefStorage,
  type MotionQuality,
  type MotionQualityMeta,
  type SceneThemeTokens,
  type VisibilityLoopController
} from './atmosphere.js';
