export type Difficulty = 'easy' | 'normal' | 'chaos';
export type GameMode = 'solo' | 'duel' | 'squad';
export type PenaltyMode = 'pushback' | 'three_strike' | 'instant';
export type FinishMode = 'steps' | 'qr' | 'judge';
export type BotPace = 'slow' | 'pro' | 'demon';
export type Language = 'en' | 'hinglish' | 'gu';
export type PoseCommand = 'overhead' | 'horizontal' | 'tilt_left';
export type SabotageSound = 'goat' | 'airhorn' | 'laugh' | 'rooster';

export type RoundPhase =
  | 'IDLE'
  | 'COUNTDOWN'
  | 'GREEN'
  | 'GRACE'
  | 'SETTLE'
  | 'RED_LOCK'
  | 'ROUND_END';

export type PlayerRole = 'RUNNER' | 'JUDGE' | 'BEACON';

export type PlayerStatus =
  | 'RUNNING'
  | 'PENALIZED'
  | 'FINISHED'
  | 'ELIMINATED'
  | 'SPECTATOR';

export type ScreenName =
  | 'home'
  | 'lobby'
  | 'calibrate'
  | 'game'
  | 'beacon'
  | 'judge'
  | 'spectator'
  | 'podium';

export interface DifficultyConfig {
  label: string;
  graceMs: number;
  k: number; // deadzone multiplier above baselineStd
  fillRate: number; // crack % per sec per unit excess RMS
  sneakRate: number; // crack % per sec on rhythmic slow walk
  burstMultiplier: number; // instant burst factor over deadzone
  decayRate: number; // crack % decay per sec when still
  minGreenMs: number;
  maxGreenMs: number;
  minRedMs: number;
  maxRedMs: number;
}

export const DIFFICULTY_PRESETS: Record<Difficulty, DifficultyConfig> = {
  easy: {
    label: 'Easy',
    graceMs: 1200,
    k: 4.5,
    fillRate: 36,
    sneakRate: 18,
    burstMultiplier: 4.5,
    decayRate: 32,
    minGreenMs: 3000,
    maxGreenMs: 6500,
    minRedMs: 2000,
    maxRedMs: 3500,
  },
  normal: {
    label: 'Normal',
    graceMs: 900,
    k: 3.3,
    fillRate: 48,
    sneakRate: 26,
    burstMultiplier: 4.0,
    decayRate: 28,
    minGreenMs: 2500,
    maxGreenMs: 6000,
    minRedMs: 2200,
    maxRedMs: 3800,
  },
  chaos: {
    label: 'Chaos',
    graceMs: 650,
    k: 2.3,
    fillRate: 62,
    sneakRate: 34,
    burstMultiplier: 3.5,
    decayRate: 24,
    minGreenMs: 2500,
    maxGreenMs: 5500,
    minRedMs: 2500,
    maxRedMs: 4000,
  },
};

export const SETTLE_MS = 300;
export const DEAD_HEAT_WINDOW_MS = 150;
export const PUSHBACK_DURATION_MS = 5000;
export const PUSHBACK_STEP_PENALTY = 4;
export const HOLD_TO_FINISH_MS = 1200;
export const SABOTAGE_CHARGES_PER_ROUND = 2;
export const SABOTAGE_COOLDOWN_MS = 6000;
export const QR_SLOT_MS = 4000;

export const AVATAR_COLORS = [
  '#00E676',
  '#00E5FF',
  '#FFC400',
  '#FF4081',
  '#B388FF',
  '#FF6E40',
  '#64FFDA',
  '#EA80FC',
  '#FFFF00',
  '#69F0AE',
  '#40C4FF',
  '#FFAB40',
];

export interface RoomSettings {
  gameMode: GameMode;
  difficulty: Difficulty;
  penaltyMode: PenaltyMode;
  finishMode: FinishMode;
  targetSteps: number; // 8-40
  minGreenTimeSec: number; // 2.0-10.0
  fakeOutEnabled: boolean;
  ghostHornEnabled: boolean;
  poseCommandsEnabled: boolean;
  victorySnapEnabled: boolean;
  language: Language;
  botPace: BotPace;
}

export const DEFAULT_ROOM_SETTINGS: RoomSettings = {
  gameMode: 'solo',
  difficulty: 'normal',
  penaltyMode: 'pushback',
  finishMode: 'steps',
  targetSteps: 20,
  minGreenTimeSec: 3.0,
  fakeOutEnabled: true,
  ghostHornEnabled: true,
  poseCommandsEnabled: false,
  victorySnapEnabled: true,
  language: 'en',
  botPace: 'pro',
};

export interface ScheduledCycle {
  cycleIndex: number;
  greenStartAt: number;
  stopAt: number;
  graceMs: number;
  settleMs: number;
  redEndAt: number;
  isFakeOut: boolean;
  fakeOutAt: number | null;
  fakeOutDurationMs: number;
  poseCommand: PoseCommand | null;
}

export interface PlayerState {
  id: string;
  nickname: string;
  color: string;
  isHost: boolean;
  isBot: boolean;
  botPace?: BotPace;
  role: PlayerRole;
  status: PlayerStatus;
  steps: number;
  greenElapsedMs: number;
  crackMeter: number; // 0..100
  strikes: number; // 0..3
  penaltiesCount: number;
  maxCrackReached: number;
  sabotagesSent: number;
  sabotageCharges: number;
  finishTimeMs: number | null; // elapsed from raceStartAt
  finishedAtSynced: number | null;
  penaltyUntilSynced: number | null;
  lastSabotageReceivedAt: number;
  syncOffsetMs: number;
  rttMs: number;
  connected: boolean;
  victorySnapUrl?: string | null;
  deadHeatTie?: boolean;
  duelWins: number;
}

export interface PhotoSnapEntry {
  playerId: string;
  nickname: string;
  imageUrl: string;
  timeMs: number | null;
  label: string;
}

export interface MatchState {
  roomCode: string;
  roomSecret: string;
  roundNumber: number;
  isTiebreaker: boolean;
  raceStartAt: number | null; // synced timestamp when Round 1/current round goes GREEN
  countdownStartAt: number | null;
  activeCycle: ScheduledCycle | null;
  nextCycle: ScheduledCycle | null;
  cycleCount: number;
  phaseOverride: RoundPhase | null;
  settings: RoomSettings;
  players: Record<string, PlayerState>;
  snaps: PhotoSnapEntry[];
  winnerIds: string[];
  transportMode: 'supabase' | 'local';
  duelTargetWins: number;
}

export interface CalibrationData {
  baselineMean: number;
  baselineStd: number;
  calibratedAt: number;
  sampleCount: number;
}

export interface SensorTelemetry {
  rawX: number;
  rawY: number;
  rawZ: number;
  linX: number;
  linY: number;
  linZ: number;
  magnitude: number;
  rms: number;
  deadzone: number;
  crackMeter: number;
  variance: number;
  tableWarning: boolean;
  tablePenaltyActive: boolean;
  sneakDetected: boolean;
  vibrationBlocked: boolean;
  vibrationBlockMsLeft: number;
  usingGravityFilter: boolean;
  beta: number | null;
  gamma: number | null;
  poseValid: boolean;
  poseCheckActive: boolean;
  baselineMean: number;
  baselineStd: number;
  sensorActive: boolean;
}

export interface StepTelemetry {
  steps: number;
  cadenceHz: number;
  fakeShakeDetected: boolean;
  lastStepAt: number;
}

export interface SuperlativeBadge {
  id: string;
  title: string;
  subtitle: string;
  playerId: string;
  nickname: string;
  color: string;
  icon: 'shield' | 'zap' | 'activity' | 'volume';
}

export type AdapterEvent =
  | { type: 'room_state'; payload: MatchState }
  | { type: 'cycle_scheduled'; payload: { cycle: ScheduledCycle; next: boolean; roundNumber: number } }
  | { type: 'player_telemetry'; payload: Partial<PlayerState> & { id: string } }
  | { type: 'player_finish'; payload: { id: string; finishedAtSynced: number; victorySnapUrl?: string | null; label?: string } }
  | { type: 'sabotage'; payload: { fromId: string; fromName: string; targetId: string; sound: SabotageSound; sentAt: number } }
  | { type: 'clock_ping'; payload: { requesterId: string; pingId: string; t0: number } }
  | { type: 'clock_pong'; payload: { requesterId: string; pingId: string; t0: number; hostNow: number } }
  | { type: 'request_sync'; payload: { requesterId: string } }
  | { type: 'round_control'; payload: { action: 'start' | 'end' | 'tiebreaker' | 'lobby'; raceStartAt?: number; countdownStartAt?: number; roundNumber?: number; isTiebreaker?: boolean; cycle?: ScheduledCycle } }
  | { type: 'settings_update'; payload: Partial<RoomSettings> }
  | { type: 'player_join'; payload: PlayerState }
  | { type: 'player_leave'; payload: { id: string } }
  | { type: 'player_role'; payload: { id: string; role: PlayerRole } }
  | { type: 'photo_snap'; payload: PhotoSnapEntry };
