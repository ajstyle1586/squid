import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  AdapterEvent,
  CalibrationData,
  Language,
  MatchState,
  PlayerRole,
  PlayerState,
  RoomSettings,
  RoundPhase,
  SabotageSound,
  ScheduledCycle,
  ScreenName,
  SensorTelemetry,
  StepTelemetry,
} from './types/game';
import {
  DEAD_HEAT_WINDOW_MS,
  DEFAULT_ROOM_SETTINGS,
  PUSHBACK_DURATION_MS,
  PUSHBACK_STEP_PENALTY,
  SABOTAGE_CHARGES_PER_ROUND,
  SABOTAGE_COOLDOWN_MS,
} from './types/game';
import {
  buildScheduledCycle,
  clockSync,
  evaluateCyclePhase,
  getSyncedNow,
} from './engine/clockSync';
import {
  DEFAULT_CALIBRATION,
  SensorEngine,
  requestSensorPermissions,
  safeVibrate,
  type PermissionResult,
} from './engine/sensorEngine';
import { audioSynth } from './engine/audioSynth';
import { TRANSLATIONS } from './engine/i18n';
import {
  captureQuickSnap,
  generatePlayerId,
  generateRoomCode,
  releaseWakeLock,
  requestWakeLock,
} from './engine/mediaUtils';
import { deriveRoomSecret } from './engine/qrToken';
import {
  HAS_SUPABASE_CONFIG,
  RoomAdapter,
  createBotPlayer,
  createHumanPlayer,
  createInitialMatchState,
} from './services/roomAdapter';
import { HomeScreen } from './components/HomeScreen';
import { LobbyScreen } from './components/LobbyScreen';
import { CalibrationScreen } from './components/CalibrationScreen';
import { ActivePlayerScreen } from './components/ActivePlayerScreen';
import { FinishBeaconScreen } from './components/FinishBeaconScreen';
import { JudgeScreen } from './components/JudgeScreen';
import { SpectatorScreen } from './components/SpectatorScreen';
import { PodiumScreen } from './components/PodiumScreen';
import { QrScannerModal } from './components/QrScannerModal';
import { SensorDebugDrawer } from './components/SensorDebugDrawer';
import { LaunchIntro } from './components/LaunchIntro';
import { InstructionsModal } from './components/InstructionsModal';
import type { RulesLanguage } from './data/instructionsContent';

const PB_STORAGE_KEY = 'night_run_personal_best_ms';
const RULES_LANG_KEY = 'rl_rules_lang';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

function readInitialRulesLang(): RulesLanguage {
  try {
    const saved = localStorage.getItem(RULES_LANG_KEY);
    return saved === 'gu' ? 'gu' : 'en';
  } catch {
    return 'en';
  }
}

function detectIosSafari(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  const isIos = /iPad|iPhone|iPod/.test(ua);
  const isStandalone =
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (navigator as unknown as { standalone?: boolean }).standalone === true;
  return isIos && !isStandalone;
}

const EMPTY_SENSOR_TELEMETRY: SensorTelemetry = {
  rawX: 0,
  rawY: 0,
  rawZ: 0,
  linX: 0,
  linY: 0,
  linZ: 0,
  magnitude: 0,
  rms: 0,
  deadzone: 0.44,
  crackMeter: 0,
  variance: 0,
  tableWarning: false,
  tablePenaltyActive: false,
  sneakDetected: false,
  vibrationBlocked: false,
  vibrationBlockMsLeft: 0,
  usingGravityFilter: false,
  beta: null,
  gamma: null,
  poseValid: true,
  poseCheckActive: false,
  baselineMean: DEFAULT_CALIBRATION.baselineMean,
  baselineStd: DEFAULT_CALIBRATION.baselineStd,
  sensorActive: false,
};

const EMPTY_STEP_TELEMETRY: StepTelemetry = {
  steps: 0,
  cadenceHz: 0,
  fakeShakeDetected: false,
  lastStepAt: 0,
};

function readInitialRoomCode(): string {
  if (typeof window === 'undefined') return '';
  const params = new URLSearchParams(window.location.search);
  const code = params.get('room') || '';
  return code.replace(/\D/g, '').slice(0, 4);
}

function readPersonalBest(): number | null {
  try {
    const raw = localStorage.getItem(PB_STORAGE_KEY);
    if (!raw) return null;
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? n : null;
  } catch {
    return null;
  }
}

export default function App() {
  const [screen, setScreen] = useState<ScreenName>('home');
  const [nickname, setNickname] = useState<string>(() => {
    try {
      return localStorage.getItem('night_run_nick') || 'Runner';
    } catch {
      return 'Runner';
    }
  });
  const [joinCode, setJoinCode] = useState<string>(readInitialRoomCode);
  const [rulesLang, setRulesLang] = useState<RulesLanguage>(readInitialRulesLang);
  const [language, setLanguage] = useState<Language>(() =>
    readInitialRulesLang() === 'gu' ? 'gu' : 'en'
  );
  const [showIntro, setShowIntro] = useState(true);
  const [introKey, setIntroKey] = useState(0);
  const [instructionsOpen, setInstructionsOpen] = useState(false);
  const [deferredInstallPrompt, setDeferredInstallPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isIosSafari] = useState<boolean>(detectIosSafari);
  const [unlocked, setUnlocked] = useState(false);
  const [permissionStatus, setPermissionStatus] = useState<PermissionResult | null>(null);
  const [muted, setMuted] = useState(false);
  const [debugOpen, setDebugOpen] = useState(false);
  const [qrScannerOpen, setQrScannerOpen] = useState(false);
  const [personalBestMs, setPersonalBestMs] = useState<number | null>(readPersonalBest);

  const [selfId] = useState<string>(() => generatePlayerId());
  const [isHost, setIsHost] = useState(true);
  const [match, setMatch] = useState<MatchState>(() => {
    const host = createHumanPlayer(selfId, 'Runner', true, 'RUNNER', 0);
    return createInitialMatchState('0000', host, DEFAULT_ROOM_SETTINGS, 'local');
  });

  // Live evaluated phase state (updated by 60ms synced ticker)
  const [evalPhase, setEvalPhase] = useState<RoundPhase>('IDLE');
  const [phaseRemainingMs, setPhaseRemainingMs] = useState(0);
  const [phaseProgress, setPhaseProgress] = useState(0);
  const [inFakeOut, setInFakeOut] = useState(false);
  const [inFirstHalfOfGrace, setInFirstHalfOfGrace] = useState(false);
  const [poseCheckActive, setPoseCheckActive] = useState(false);
  const [countdownDigit, setCountdownDigit] = useState('3');
  const [penaltyRemainingMs, setPenaltyRemainingMs] = useState(0);

  // Live sensor / debug state
  const [telemetry, setTelemetry] = useState<SensorTelemetry>(EMPTY_SENSOR_TELEMETRY);
  const [stepTelemetry, setStepTelemetry] = useState<StepTelemetry>(EMPTY_STEP_TELEMETRY);
  const [syncOffsetMs, setSyncOffsetMs] = useState(0);
  const [rttMs, setRttMs] = useState(0);
  const [sabotageToast, setSabotageToast] = useState<{
    fromName: string;
    soundLabel: string;
  } | null>(null);
  const [hasCalibratedOnce, setHasCalibratedOnce] = useState(false);
  const [beaconStandaloneCode, setBeaconStandaloneCode] = useState<string>('4242');

  // Refs for fresh state inside intervals & callbacks
  const matchRef = useRef<MatchState>(match);
  matchRef.current = match;
  const screenRef = useRef<ScreenName>(screen);
  screenRef.current = screen;
  const isHostRef = useRef(isHost);
  isHostRef.current = isHost;
  const selfIdRef = useRef(selfId);
  const safeFreezeRef = useRef(false);
  const sensorRef = useRef<SensorEngine | null>(null);
  const adapterRef = useRef<RoomAdapter | null>(null);

  // Cue edge-detection refs so audio/voice fires once per transition
  const lastPhaseRef = useRef<RoundPhase>('IDLE');
  const lastFakeOutRef = useRef(false);
  const lastCountdownSecRef = useRef<number>(-1);
  const lastGreenTickAtRef = useRef<number>(0);
  const lastBroadcastAtRef = useRef<number>(0);
  const lastCycleScheduledForRef = useRef<number>(-1);
  const toastTimerRef = useRef<number | null>(null);

  // Persist nickname
  useEffect(() => {
    try {
      localStorage.setItem('night_run_nick', nickname);
    } catch {
      // ignore
    }
  }, [nickname]);

  // Screen Wake Lock during active play/beacon/judge/calibration
  useEffect(() => {
    const needsLock =
      screen === 'calibrate' ||
      screen === 'game' ||
      screen === 'beacon' ||
      screen === 'judge' ||
      screen === 'spectator';

    if (needsLock) {
      void requestWakeLock();
    } else {
      void releaseWakeLock();
    }
    return () => {
      void releaseWakeLock();
    };
  }, [screen]);

  // Initialize SensorEngine once
  if (!sensorRef.current) {
    sensorRef.current = new SensorEngine();
  }

  // Cleanup everything on app unmount
  useEffect(() => {
    const engine = sensorRef.current;
    return () => {
      engine?.stop();
      adapterRef.current?.disconnect();
      audioSynth.cleanup();
      void releaseWakeLock();
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  // Show incoming sabotage banner safely
  const triggerSabotageFx = useCallback((fromName: string, sound: SabotageSound) => {
    const lang = matchRef.current.settings.language;
    const label = TRANSLATIONS[lang].sabotageLabel[sound];
    audioSynth.playSabotageSound(sound); // Audio ONLY — zero vibration!
    setSabotageToast({ fromName, soundLabel: label });
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setSabotageToast(null);
    }, 2600);
  }, []);

  // Helper: update a player in match state
  const updatePlayer = useCallback(
    (id: string, patch: Partial<PlayerState>) => {
      setMatch((prev) => {
        const existing = prev.players[id];
        if (!existing) return prev;
        return {
          ...prev,
          players: {
            ...prev.players,
            [id]: { ...existing, ...patch },
          },
        };
      });
    },
    []
  );

  // Check if all runners have finished/eliminated (host ends round)
  const checkRoundComplete = useCallback((state: MatchState): boolean => {
    const runners = Object.values(state.players).filter((p) => p.role === 'RUNNER');
    if (runners.length === 0) return false;
    return runners.every((r) => r.status === 'FINISHED' || r.status === 'ELIMINATED');
  }, []);

  const finalizeRound = useCallback(() => {
    audioSynth.stopGreenMusic();
    audioSynth.stopHeartbeat();
    setMatch((prev) => {
      const runners = Object.values(prev.players).filter((p) => p.role === 'RUNNER');
      const finished = runners
        .filter((r) => r.status === 'FINISHED' && r.finishTimeMs !== null)
        .sort((a, b) => (a.finishTimeMs ?? 0) - (b.finishTimeMs ?? 0));

      const winnerIds: string[] = [];
      if (finished.length > 0 && finished[0].finishTimeMs !== null) {
        winnerIds.push(finished[0].id);
        for (let i = 1; i < finished.length; i++) {
          if (
            finished[i].finishTimeMs !== null &&
            Math.abs((finished[i].finishTimeMs ?? 0) - finished[0].finishTimeMs) <=
              DEAD_HEAT_WINDOW_MS
          ) {
            winnerIds.push(finished[i].id);
          }
        }
      }

      const nextPlayers = { ...prev.players };
      if (prev.settings.gameMode === 'duel' && winnerIds.length === 1) {
        const wid = winnerIds[0];
        if (nextPlayers[wid]) {
          nextPlayers[wid] = {
            ...nextPlayers[wid],
            duelWins: nextPlayers[wid].duelWins + 1,
          };
        }
      }

      // Mark deadHeatTie badges
      for (const r of finished) {
        nextPlayers[r.id] = {
          ...nextPlayers[r.id],
          deadHeatTie: winnerIds.length > 1 && winnerIds.includes(r.id),
        };
      }

      // Save Solo Personal Best
      if (prev.settings.gameMode === 'solo') {
        const me = nextPlayers[selfIdRef.current];
        if (me?.status === 'FINISHED' && me.finishTimeMs !== null) {
          setPersonalBestMs((oldPb) => {
            if (oldPb === null || me.finishTimeMs! < oldPb) {
              try {
                localStorage.setItem(PB_STORAGE_KEY, String(Math.round(me.finishTimeMs!)));
              } catch {
                // ignore
              }
              return me.finishTimeMs!;
            }
            return oldPb;
          });
        }
      }

      return {
        ...prev,
        players: nextPlayers,
        winnerIds,
        phaseOverride: 'ROUND_END',
      };
    });
    setScreen('podium');
  }, []);

  // Begin round with pre-scheduled countdown + cycle 0
  const startNewRound = useCallback(
    (isTiebreaker = false, incrementRound = false) => {
      const prev = matchRef.current;
      const now = getSyncedNow();
      const countdownStartAt = now + 200;
      const raceStartAt = countdownStartAt + 3200; // 3..2..1..RUN!
      const nextRoundNumber = incrementRound ? prev.roundNumber + 1 : prev.roundNumber;

      const effectiveSettings: RoomSettings = isTiebreaker
        ? { ...prev.settings, targetSteps: Math.max(8, Math.floor(prev.settings.targetSteps * 0.65)), minGreenTimeSec: 2 }
        : prev.settings;

      const firstCycle = buildScheduledCycle(
        0,
        raceStartAt,
        effectiveSettings.difficulty,
        effectiveSettings.fakeOutEnabled,
        effectiveSettings.poseCommandsEnabled
      );

      // Reset all players cleanly and wipe ephemeral victory snaps
      const resetPlayers: Record<string, PlayerState> = {};
      Object.values(prev.players).forEach((p) => {
        resetPlayers[p.id] = {
          ...p,
          status: p.role === 'RUNNER' ? 'RUNNING' : 'SPECTATOR',
          steps: 0,
          greenElapsedMs: 0,
          crackMeter: 0,
          strikes: 0,
          penaltiesCount: 0,
          maxCrackReached: 0,
          sabotagesSent: 0,
          sabotageCharges: SABOTAGE_CHARGES_PER_ROUND,
          finishTimeMs: null,
          finishedAtSynced: null,
          penaltyUntilSynced: null,
          lastSabotageReceivedAt: 0,
          victorySnapUrl: null,
          deadHeatTie: false,
        };
      });

      sensorRef.current?.resetRound();
      setStepTelemetry(EMPTY_STEP_TELEMETRY);
      setPenaltyRemainingMs(0);
      lastCycleScheduledForRef.current = 0;
      lastPhaseRef.current = 'COUNTDOWN';
      lastCountdownSecRef.current = -1;
      lastGreenTickAtRef.current = 0;

      const updated: MatchState = {
        ...prev,
        roundNumber: nextRoundNumber,
        isTiebreaker,
        countdownStartAt,
        raceStartAt,
        activeCycle: firstCycle,
        nextCycle: null,
        cycleCount: 1,
        phaseOverride: null,
        snaps: [],
        winnerIds: [],
        players: resetPlayers,
        settings: prev.settings,
      };
      setMatch(updated);

      if (isHostRef.current) {
        adapterRef.current?.send({
          type: 'round_control',
          payload: {
            action: isTiebreaker ? 'tiebreaker' : 'start',
            raceStartAt,
            countdownStartAt,
            roundNumber: nextRoundNumber,
            isTiebreaker,
            cycle: firstCycle,
          },
        });
      }

      const selfRole = updated.players[selfIdRef.current]?.role;
      if (selfRole === 'BEACON') setScreen('beacon');
      else if (selfRole === 'JUDGE') setScreen('judge');
      else setScreen('game');
    },
    []
  );

  // Trigger player finish using synced timestamp + optional Victory Snap
  const recordFinish = useCallback(
    async (playerId: string, providedSnap: string | null = null, label = 'Finish') => {
      const state = matchRef.current;
      const target = state.players[playerId];
      if (!target || target.status === 'FINISHED') return;

      const finishedAtSynced = getSyncedNow();
      const raceStart = state.raceStartAt ?? finishedAtSynced;
      const finishTimeMs = Math.max(100, finishedAtSynced - raceStart);

      if (playerId === selfIdRef.current) {
        audioSynth.playFinishFanfare();
        safeVibrate([80, 60, 120]);
      }

      updatePlayer(playerId, {
        status: 'FINISHED',
        finishedAtSynced,
        finishTimeMs,
        crackMeter: 0,
      });

      let snapUrl = providedSnap;
      if (
        !snapUrl &&
        playerId === selfIdRef.current &&
        state.settings.victorySnapEnabled &&
        state.settings.finishMode === 'steps'
      ) {
        // Ephemeral low-res victory snap (~400px), auto-stops camera track immediately
        snapUrl = await captureQuickSnap('user', 400);
      }

      if (snapUrl) {
        const entry = {
          playerId,
          nickname: target.nickname,
          imageUrl: snapUrl,
          timeMs: finishTimeMs,
          label,
        };
        setMatch((prev) => ({
          ...prev,
          snaps: [...prev.snaps, entry],
        }));
        adapterRef.current?.send({ type: 'photo_snap', payload: entry });
      }

      adapterRef.current?.send({
        type: 'player_finish',
        payload: { id: playerId, finishedAtSynced, victorySnapUrl: snapUrl, label },
      });

      // If Solo mode and self finished, auto-end round briefly after or keep watching
      if (playerId === selfIdRef.current && state.settings.gameMode === 'solo') {
        window.setTimeout(() => {
          finalizeRound();
        }, 1600);
      }
    },
    [updatePlayer, finalizeRound]
  );

  // Trigger motion crack penalty (Push-Back / 3-Strike / Instant Elimination)
  const handleCrackPenalty = useCallback(
    (_reason: 'crack' | 'burst' | 'sneak' | 'table' | 'pose') => {
      const state = matchRef.current;
      const me = state.players[selfIdRef.current];
      if (!me || me.status !== 'RUNNING') return;

      audioSynth.playShatterBuzzer();
      // Always use safeVibrate so vibration motor never triggers self-elimination!
      safeVibrate([180, 80, 220]);

      const mode = state.settings.penaltyMode;
      const nextPenalties = me.penaltiesCount + 1;
      const nextStrikes = me.strikes + 1;

      if (mode === 'instant' || (mode === 'three_strike' && nextStrikes >= 3)) {
        updatePlayer(selfIdRef.current, {
          status: 'ELIMINATED',
          strikes: nextStrikes,
          penaltiesCount: nextPenalties,
          crackMeter: 100,
          maxCrackReached: 100,
        });
        adapterRef.current?.send({
          type: 'player_telemetry',
          payload: {
            id: selfIdRef.current,
            status: 'ELIMINATED',
            strikes: nextStrikes,
            penaltiesCount: nextPenalties,
            crackMeter: 100,
            maxCrackReached: 100,
          },
        });
        sensorRef.current?.resetCrackMeter();
      } else {
        // Push-Back / Freeze 5s default so friends stay in the fun!
        const newSteps = sensorRef.current?.applyStepPenalty(PUSHBACK_STEP_PENALTY) ?? Math.max(0, me.steps - PUSHBACK_STEP_PENALTY);
        const penaltyUntil = getSyncedNow() + PUSHBACK_DURATION_MS;
        updatePlayer(selfIdRef.current, {
          status: 'PENALIZED',
          steps: newSteps,
          strikes: nextStrikes,
          penaltiesCount: nextPenalties,
          crackMeter: 0,
          maxCrackReached: 100,
          penaltyUntilSynced: penaltyUntil,
        });
        setPenaltyRemainingMs(PUSHBACK_DURATION_MS);
        adapterRef.current?.send({
          type: 'player_telemetry',
          payload: {
            id: selfIdRef.current,
            status: 'PENALIZED',
            steps: newSteps,
            strikes: nextStrikes,
            penaltiesCount: nextPenalties,
            penaltyUntilSynced: penaltyUntil,
          },
        });
        sensorRef.current?.resetCrackMeter();
      }
    },
    [updatePlayer]
  );

  // Wire SensorEngine callbacks
  useEffect(() => {
    const engine = sensorRef.current;
    if (!engine || screen === 'calibrate') return;
    engine.setCallbacks({
      onTelemetry: (tel) => {
        setTelemetry(tel);
        if (screenRef.current === 'game') {
          setMatch((prev) => {
            const me = prev.players[selfIdRef.current];
            if (!me) return prev;
            const maxC = Math.max(me.maxCrackReached, tel.crackMeter);
            if (Math.abs(me.crackMeter - tel.crackMeter) < 1 && maxC === me.maxCrackReached) {
              return prev;
            }
            return {
              ...prev,
              players: {
                ...prev.players,
                [selfIdRef.current]: {
                  ...me,
                  crackMeter: tel.crackMeter,
                  maxCrackReached: maxC,
                },
              },
            };
          });
        }
      },
      onCrackPenalty: handleCrackPenalty,
      onSneakTick: () => audioSynth.playCrackTick(0.65),
      onStepChange: (steps, cadenceHz, fakeShakeDetected) => {
        setStepTelemetry({ steps, cadenceHz, fakeShakeDetected, lastStepAt: performance.now() });
        updatePlayer(selfIdRef.current, { steps });
      },
    });
  }, [screen, handleCrackPenalty, updatePlayer]);

  // Handle incoming RoomAdapter events
  const handleAdapterEvent = useCallback(
    (event: AdapterEvent) => {
      switch (event.type) {
        case 'player_join': {
          setMatch((prev) => {
            const next = {
              ...prev,
              players: {
                ...prev.players,
                [event.payload.id]: event.payload,
              },
            };
            if (isHostRef.current) {
              window.setTimeout(() => {
                adapterRef.current?.send({ type: 'room_state', payload: next });
              }, 80);
            }
            return next;
          });
          break;
        }
        case 'player_leave': {
          setMatch((prev) => {
            const copy = { ...prev.players };
            delete copy[event.payload.id];
            return { ...prev, players: copy };
          });
          break;
        }
        case 'request_sync': {
          if (isHostRef.current) {
            adapterRef.current?.send({ type: 'room_state', payload: matchRef.current });
          }
          break;
        }
        case 'room_state': {
          if (!isHostRef.current) {
            setMatch((prev) => ({
              ...event.payload,
              players: {
                ...event.payload.players,
                ...(prev.players[selfIdRef.current]
                  ? { [selfIdRef.current]: prev.players[selfIdRef.current] }
                  : {}),
              },
            }));
          }
          break;
        }
        case 'settings_update': {
          setMatch((prev) => ({
            ...prev,
            settings: { ...prev.settings, ...event.payload },
          }));
          break;
        }
        case 'player_role': {
          updatePlayer(event.payload.id, { role: event.payload.role });
          break;
        }
        case 'clock_ping': {
          if (isHostRef.current) {
            adapterRef.current?.replyPong(
              event.payload.requesterId,
              event.payload.pingId,
              event.payload.t0
            );
          }
          break;
        }
        case 'player_telemetry': {
          updatePlayer(event.payload.id, event.payload);
          break;
        }
        case 'player_finish': {
          const st = matchRef.current;
          const finishTimeMs = st.raceStartAt
            ? Math.max(100, event.payload.finishedAtSynced - st.raceStartAt)
            : null;
          updatePlayer(event.payload.id, {
            status: 'FINISHED',
            finishedAtSynced: event.payload.finishedAtSynced,
            finishTimeMs,
          });
          break;
        }
        case 'photo_snap': {
          setMatch((prev) => ({
            ...prev,
            snaps: [...prev.snaps, event.payload],
          }));
          break;
        }
        case 'sabotage': {
          if (event.payload.targetId === selfIdRef.current) {
            updatePlayer(selfIdRef.current, { lastSabotageReceivedAt: event.payload.sentAt });
            triggerSabotageFx(event.payload.fromName, event.payload.sound);
          } else {
            updatePlayer(event.payload.targetId, { lastSabotageReceivedAt: event.payload.sentAt });
          }
          break;
        }
        case 'cycle_scheduled': {
          setMatch((prev) => ({
            ...prev,
            roundNumber: event.payload.roundNumber,
            nextCycle: event.payload.next ? event.payload.cycle : prev.nextCycle,
            activeCycle: event.payload.next ? prev.activeCycle : event.payload.cycle,
          }));
          break;
        }
        case 'round_control': {
          const p = event.payload;
          if (p.action === 'start' || p.action === 'tiebreaker') {
            sensorRef.current?.resetRound();
            setStepTelemetry(EMPTY_STEP_TELEMETRY);
            setPenaltyRemainingMs(0);
            lastPhaseRef.current = 'COUNTDOWN';
            lastCountdownSecRef.current = -1;
            setMatch((prev) => {
              const resetPlayers: Record<string, PlayerState> = {};
              Object.values(prev.players).forEach((pl) => {
                resetPlayers[pl.id] = {
                  ...pl,
                  status: pl.role === 'RUNNER' ? 'RUNNING' : 'SPECTATOR',
                  steps: 0,
                  greenElapsedMs: 0,
                  crackMeter: 0,
                  strikes: 0,
                  penaltiesCount: 0,
                  maxCrackReached: 0,
                  sabotagesSent: 0,
                  sabotageCharges: SABOTAGE_CHARGES_PER_ROUND,
                  finishTimeMs: null,
                  finishedAtSynced: null,
                  penaltyUntilSynced: null,
                  victorySnapUrl: null,
                  deadHeatTie: false,
                };
              });
              return {
                ...prev,
                roundNumber: p.roundNumber ?? prev.roundNumber,
                isTiebreaker: Boolean(p.isTiebreaker),
                raceStartAt: p.raceStartAt ?? null,
                countdownStartAt: p.countdownStartAt ?? null,
                activeCycle: p.cycle ?? null,
                nextCycle: null,
                phaseOverride: null,
                snaps: [],
                winnerIds: [],
                players: resetPlayers,
              };
            });
            const selfRole = matchRef.current.players[selfIdRef.current]?.role;
            if (selfRole === 'BEACON') setScreen('beacon');
            else if (selfRole === 'JUDGE') setScreen('judge');
            else setScreen('game');
          } else if (p.action === 'end') {
            finalizeRound();
          } else if (p.action === 'lobby') {
            audioSynth.cleanup();
            setScreen('lobby');
          }
          break;
        }
      }
    },
    [updatePlayer, triggerSabotageFx, finalizeRound]
  );

  // Initialize RoomAdapter once
  useEffect(() => {
    adapterRef.current = new RoomAdapter({
      onEvent: handleAdapterEvent,
    });
    return () => {
      adapterRef.current?.disconnect();
    };
  }, [handleAdapterEvent]);

  // Keep adapter callbacks synced
  useEffect(() => {
    adapterRef.current?.setCallbacks({ onEvent: handleAdapterEvent });
  }, [handleAdapterEvent]);

  // ---- Main Synced Game Clock Loop (60ms) ----
  useEffect(() => {
    const activeLoopScreens: ScreenName[] = ['game', 'spectator', 'judge'];
    if (!activeLoopScreens.includes(screen)) {
      audioSynth.stopGreenMusic();
      audioSynth.stopHeartbeat();
      return;
    }

    const timer = window.setInterval(() => {
      const state = matchRef.current;
      const now = getSyncedNow();
      setSyncOffsetMs(Math.round(clockSync.getOffset()));
      setRttMs(Math.round(clockSync.getRtt()));

      // Host promotes nextCycle when activeCycle expires & pre-schedules upcoming cycle 700ms ahead
      let currentCycle: ScheduledCycle | null = state.activeCycle;
      if (currentCycle && now >= currentCycle.redEndAt && !state.phaseOverride) {
        if (state.nextCycle) {
          currentCycle = state.nextCycle;
          setMatch((prev) => ({
            ...prev,
            activeCycle: prev.nextCycle,
            nextCycle: null,
          }));
        } else if (isHostRef.current) {
          const newCycle = buildScheduledCycle(
            currentCycle.cycleIndex + 1,
            currentCycle.redEndAt,
            state.settings.difficulty,
            state.settings.fakeOutEnabled,
            state.settings.poseCommandsEnabled
          );
          currentCycle = newCycle;
          lastCycleScheduledForRef.current = newCycle.cycleIndex;
          setMatch((prev) => ({
            ...prev,
            activeCycle: newCycle,
            cycleCount: prev.cycleCount + 1,
          }));
          adapterRef.current?.send({
            type: 'cycle_scheduled',
            payload: { cycle: newCycle, next: false, roundNumber: state.roundNumber },
          });
        }
      }

      // Host pre-schedules nextCycle ~800ms before activeCycle ends
      if (
        isHostRef.current &&
        currentCycle &&
        !state.nextCycle &&
        !state.phaseOverride &&
        currentCycle.redEndAt - now <= 800 &&
        lastCycleScheduledForRef.current < currentCycle.cycleIndex + 1
      ) {
        const upcoming = buildScheduledCycle(
          currentCycle.cycleIndex + 1,
          currentCycle.redEndAt,
          state.settings.difficulty,
          state.settings.fakeOutEnabled,
          state.settings.poseCommandsEnabled
        );
        lastCycleScheduledForRef.current = upcoming.cycleIndex;
        setMatch((prev) => ({ ...prev, nextCycle: upcoming }));
        adapterRef.current?.send({
          type: 'cycle_scheduled',
          payload: { cycle: upcoming, next: true, roundNumber: state.roundNumber },
        });
      }

      const ev = evaluateCyclePhase(
        currentCycle,
        now,
        state.countdownStartAt,
        state.raceStartAt,
        state.phaseOverride
      );

      setEvalPhase(ev.phase);
      setPhaseRemainingMs(ev.remainingMs);
      setPhaseProgress(ev.progress);
      setInFakeOut(ev.inFakeOut);
      setInFirstHalfOfGrace(ev.inFirstHalfOfGrace);
      setPoseCheckActive(ev.poseCheckActive);

      const me = state.players[selfIdRef.current];
      const t = TRANSLATIONS[state.settings.language];

      // Handle Push-Back penalty expiration
      let penaltyLeft = 0;
      if (me?.status === 'PENALIZED' && me.penaltyUntilSynced !== null) {
        penaltyLeft = Math.max(0, me.penaltyUntilSynced - now);
        setPenaltyRemainingMs(penaltyLeft);
        if (penaltyLeft === 0) {
          updatePlayer(selfIdRef.current, { status: 'RUNNING', penaltyUntilSynced: null });
          sensorRef.current?.resetCrackMeter();
        }
      } else {
        setPenaltyRemainingMs(0);
      }

      // Feed state to SensorEngine
      sensorRef.current?.updateGameState({
        phase: ev.phase,
        difficulty: state.settings.difficulty,
        safeFinishFreeze: safeFreezeRef.current || qrScannerOpen,
        poseCommand: currentCycle?.poseCommand ?? null,
        poseCheckActive: ev.poseCheckActive,
        penaltyLocked:
          !me || me.status !== 'RUNNING' || penaltyLeft > 0 || screen !== 'game',
      });

      // Accumulate greenElapsedMs for active self runner
      if (
        ev.phase === 'GREEN' &&
        me &&
        me.status === 'RUNNING' &&
        lastGreenTickAtRef.current > 0
      ) {
        const dt = Math.min(200, Math.max(0, now - lastGreenTickAtRef.current));
        if (dt > 0) {
          updatePlayer(selfIdRef.current, { greenElapsedMs: me.greenElapsedMs + dt });
        }
      }
      lastGreenTickAtRef.current = now;

      // Audio / Voice Cues on edge transitions (only on active player screen)
      if (screen === 'game' && me && me.status !== 'FINISHED' && me.status !== 'ELIMINATED') {
        if (ev.phase === 'COUNTDOWN') {
          const sec = Math.ceil(ev.remainingMs / 1000);
          setCountdownDigit(sec > 0 ? String(sec) : 'RUN!');
          if (sec !== lastCountdownSecRef.current && sec >= 1 && sec <= 3) {
            lastCountdownSecRef.current = sec;
            audioSynth.playCountdownTick(false);
          }
        }

        if (ev.phase !== lastPhaseRef.current) {
          const prevP = lastPhaseRef.current;
          lastPhaseRef.current = ev.phase;

          if (ev.phase === 'GREEN') {
            audioSynth.playCountdownTick(prevP === 'COUNTDOWN');
            audioSynth.startGreenMusic(1 + (currentCycle?.cycleIndex ?? 0) * 0.05);
            audioSynth.speakCue(t.runVoice, state.settings.language);
          } else if (ev.phase === 'GRACE') {
            audioSynth.playGraceStopCut();
            if (currentCycle?.poseCommand) {
              audioSynth.speakCue(t.poseVoice[currentCycle.poseCommand], state.settings.language);
            } else {
              audioSynth.speakCue(t.freezeVoice, state.settings.language);
            }
          } else if (ev.phase === 'RED_LOCK') {
            audioSynth.playRedLockCue();
            audioSynth.speakCue(t.statueVoice, state.settings.language);
          }
        }

        // Tape-Stop Fake-Out audio during GREEN (zero penalties!)
        if (ev.inFakeOut && !lastFakeOutRef.current) {
          audioSynth.playTapeStopFakeOut();
        }
        lastFakeOutRef.current = ev.inFakeOut;

        // Tension heartbeat / glass ticks when crackMeter 35-99% in RED_LOCK
        audioSynth.updateTensionHeartbeat(
          sensorRef.current?.getCrackMeter() ?? 0,
          ev.phase === 'RED_LOCK'
        );
      } else {
        audioSynth.stopGreenMusic();
        audioSynth.stopHeartbeat();
      }

      // Broadcast self telemetry every 400ms
      if (me && now - lastBroadcastAtRef.current >= 400) {
        lastBroadcastAtRef.current = now;
        adapterRef.current?.send({
          type: 'player_telemetry',
          payload: {
            id: selfIdRef.current,
            steps: me.steps,
            crackMeter: me.crackMeter,
            status: me.status,
            maxCrackReached: me.maxCrackReached,
          },
        });
      }

      // AI Ghost Bot simulation (host only)
      if (isHostRef.current && ev.phase !== 'COUNTDOWN' && ev.phase !== 'IDLE' && ev.phase !== 'ROUND_END') {
        const bots = Object.values(state.players).filter((p) => p.isBot);
        if (bots.length > 0) {
          setMatch((prev) => {
            const nextPlayers = { ...prev.players };
            let changed = false;
            for (const bot of bots) {
              const b = nextPlayers[bot.id];
              if (!b || b.status === 'ELIMINATED') continue;
              const pace = b.botPace ?? prev.settings.botPace;
              const stepChance =
                pace === 'demon' ? 0.24 : pace === 'pro' ? 0.16 : 0.11;

              if (b.status === 'PENALIZED' && b.penaltyUntilSynced && now >= b.penaltyUntilSynced) {
                nextPlayers[bot.id] = { ...b, status: 'RUNNING', penaltyUntilSynced: null };
                changed = true;
                continue;
              }

              if (b.status === 'RUNNING') {
                if (ev.phase === 'GREEN') {
                  const newGreen = b.greenElapsedMs + 60;
                  let newSteps = b.steps;
                  if (Math.random() < stepChance) {
                    newSteps += 1;
                  }
                  const newCrack = Math.max(0, b.crackMeter - 2);
                  nextPlayers[bot.id] = {
                    ...b,
                    greenElapsedMs: newGreen,
                    steps: newSteps,
                    crackMeter: newCrack,
                  };
                  changed = true;

                  const reqSteps = Math.floor(prev.settings.targetSteps * 0.75);
                  const reqGreen = prev.settings.minGreenTimeSec * 1000;
                  if (newSteps >= reqSteps && newGreen >= reqGreen) {
                    const finishTimeMs = prev.raceStartAt ? now - prev.raceStartAt : 10000;
                    nextPlayers[bot.id] = {
                      ...nextPlayers[bot.id],
                      status: 'FINISHED',
                      finishedAtSynced: now,
                      finishTimeMs,
                      crackMeter: 0,
                    };
                  }
                } else if (ev.phase === 'RED_LOCK') {
                  // Slight realistic bot crack wobble
                  const spikeChance = pace === 'demon' ? 0.012 : pace === 'pro' ? 0.028 : 0.05;
                  let newCrack = Math.max(0, b.crackMeter - 1.5);
                  if (Math.random() < spikeChance) {
                    newCrack = Math.min(100, b.crackMeter + 22 + Math.random() * 25);
                  }
                  let nextStatus: PlayerState['status'] = b.status;
                  let nextPen = b.penaltiesCount;
                  let nextPenUntil = b.penaltyUntilSynced;
                  let nextSteps = b.steps;
                  if (newCrack >= 100) {
                    nextPen += 1;
                    newCrack = 0;
                    if (prev.settings.penaltyMode === 'instant') {
                      nextStatus = 'ELIMINATED';
                    } else if (prev.settings.penaltyMode === 'three_strike' && nextPen >= 3) {
                      nextStatus = 'ELIMINATED';
                    } else {
                      nextStatus = 'PENALIZED';
                      nextPenUntil = now + PUSHBACK_DURATION_MS;
                      nextSteps = Math.max(0, b.steps - PUSHBACK_STEP_PENALTY);
                    }
                  }
                  nextPlayers[bot.id] = {
                    ...b,
                    crackMeter: newCrack,
                    maxCrackReached: Math.max(b.maxCrackReached, newCrack),
                    status: nextStatus,
                    penaltiesCount: nextPen,
                    penaltyUntilSynced: nextPenUntil,
                    steps: nextSteps,
                  };
                  changed = true;
                }
              }
            }
            return changed ? { ...prev, players: nextPlayers } : prev;
          });
        }

        // Auto-end round when all runners are finished or eliminated
        if (checkRoundComplete(matchRef.current)) {
          finalizeRound();
        }
      }
    }, 60);

    return () => window.clearInterval(timer);
  }, [screen, qrScannerOpen, updatePlayer, checkRoundComplete, finalizeRound]);

  // ---- Action Handlers ----
  const handleUnlock = async () => {
    const perms = await requestSensorPermissions();
    setPermissionStatus(perms);
    await audioSynth.unlock();
    sensorRef.current?.start();
    setUnlocked(true);
  };

  const handleToggleMute = () => {
    setMuted((prev) => {
      const next = !prev;
      audioSynth.setMuted(next);
      return next;
    });
  };

  const handleLanguageChange = (lang: Language) => {
    setLanguage(lang);
    const mappedRules: RulesLanguage = lang === 'gu' ? 'gu' : 'en';
    setRulesLang(mappedRules);
    try {
      localStorage.setItem(RULES_LANG_KEY, mappedRules);
    } catch {
      // ignore
    }
    setMatch((prev) => ({
      ...prev,
      settings: { ...prev.settings, language: lang },
    }));
  };

  const handleRulesLangChange = (lang: RulesLanguage) => {
    setRulesLang(lang);
    try {
      localStorage.setItem(RULES_LANG_KEY, lang);
    } catch {
      // ignore
    }
    setLanguage(lang === 'gu' ? 'gu' : 'en');
    setMatch((prev) => ({
      ...prev,
      settings: { ...prev.settings, language: lang === 'gu' ? 'gu' : 'en' },
    }));
  };

  // Capture Android PWA beforeinstallprompt event
  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredInstallPrompt(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => setDeferredInstallPrompt(null);
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const handleInstallPwa = async () => {
    if (!deferredInstallPrompt) return;
    try {
      await deferredInstallPrompt.prompt();
      await deferredInstallPrompt.userChoice;
    } catch {
      // ignore
    } finally {
      setDeferredInstallPrompt(null);
    }
  };

  const handleReplayIntro = () => {
    setIntroKey((k) => k + 1);
    setShowIntro(true);
  };

  const handleSoloRun = async () => {
    const code = generateRoomCode();
    const host = createHumanPlayer(selfId, nickname, true, 'RUNNER', 0);
    const bot1 = createBotPlayer(0, 'slow');
    const bot2 = createBotPlayer(1, 'pro');
    const bot3 = createBotPlayer(2, 'demon');

    const initial = createInitialMatchState(
      code,
      host,
      { ...DEFAULT_ROOM_SETTINGS, gameMode: 'solo', language },
      'local'
    );
    initial.players[bot1.id] = bot1;
    initial.players[bot2.id] = bot2;
    initial.players[bot3.id] = bot3;

    setIsHost(true);
    setMatch(initial);
    await adapterRef.current?.connect({
      roomCode: code,
      player: host,
      forceLocal: true,
      isHost: true,
    });
    setScreen('lobby');
  };

  const handleCreateRoom = async () => {
    const code = generateRoomCode();
    const host = createHumanPlayer(selfId, nickname, true, 'RUNNER', 0);
    const transportMode = HAS_SUPABASE_CONFIG ? 'supabase' : 'local';
    const initial = createInitialMatchState(
      code,
      host,
      { ...DEFAULT_ROOM_SETTINGS, gameMode: 'squad', language },
      transportMode
    );
    setIsHost(true);
    setMatch(initial);
    await adapterRef.current?.connect({
      roomCode: code,
      player: host,
      forceLocal: false,
      isHost: true,
    });
    setScreen('lobby');
  };

  const handleJoinRoom = async () => {
    if (joinCode.length !== 4) return;
    const player = createHumanPlayer(selfId, nickname, false, 'RUNNER', 1);
    const transportMode = HAS_SUPABASE_CONFIG ? 'supabase' : 'local';
    const initial = createInitialMatchState(
      joinCode,
      player,
      { ...DEFAULT_ROOM_SETTINGS, gameMode: 'squad', language },
      transportMode
    );
    setIsHost(false);
    setMatch(initial);
    await adapterRef.current?.connect({
      roomCode: joinCode,
      player,
      forceLocal: false,
      isHost: false,
    });
    setScreen('lobby');
  };

  const handleOpenBeaconFromHome = () => {
    const code = joinCode.length === 4 ? joinCode : generateRoomCode();
    setBeaconStandaloneCode(code);
    setMatch((prev) => ({
      ...prev,
      roomCode: code,
      roomSecret: deriveRoomSecret(code),
    }));
    setScreen('beacon');
  };

  const handleUpdateSettings = (patch: Partial<RoomSettings>) => {
    if (patch.language) setLanguage(patch.language);
    setMatch((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
    adapterRef.current?.send({ type: 'settings_update', payload: patch });
  };

  const handleSetRole = (role: PlayerRole) => {
    updatePlayer(selfId, { role });
    adapterRef.current?.send({ type: 'player_role', payload: { id: selfId, role } });
  };

  const handleAddBot = () => {
    setMatch((prev) => {
      const count = Object.values(prev.players).filter((p) => p.isBot).length;
      if (count >= 8) return prev;
      const bot = createBotPlayer(count, prev.settings.botPace);
      return {
        ...prev,
        players: { ...prev.players, [bot.id]: bot },
      };
    });
  };

  const handleRemoveBots = () => {
    setMatch((prev) => {
      const keep: Record<string, PlayerState> = {};
      Object.values(prev.players).forEach((p) => {
        if (!p.isBot) keep[p.id] = p;
      });
      return { ...prev, players: keep };
    });
  };

  const handleStartFromLobby = () => {
    if (!hasCalibratedOnce && match.players[selfId]?.role === 'RUNNER') {
      setScreen('calibrate');
    } else {
      startNewRound(false, false);
    }
  };

  const handleCalibrationComplete = (data: CalibrationData) => {
    sensorRef.current?.setCalibration(data);
    setHasCalibratedOnce(true);
    startNewRound(false, false);
  };

  const handleSendSabotage = (targetId: string, sound: SabotageSound) => {
    const me = match.players[selfId];
    const target = match.players[targetId];
    if (!me || !target || me.sabotageCharges <= 0) return;
    const now = getSyncedNow();
    if (now < target.lastSabotageReceivedAt + SABOTAGE_COOLDOWN_MS) return;

    updatePlayer(selfId, {
      sabotageCharges: Math.max(0, me.sabotageCharges - 1),
      sabotagesSent: me.sabotagesSent + 1,
    });
    updatePlayer(targetId, { lastSabotageReceivedAt: now });

    adapterRef.current?.send({
      type: 'sabotage',
      payload: {
        fromId: selfId,
        fromName: me.nickname,
        targetId,
        sound,
        sentAt: now,
      },
    });
  };

  const handleSafeFreezeChange = useCallback((active: boolean) => {
    safeFreezeRef.current = active;
  }, []);

  const selfPlayer =
    match.players[selfId] ?? createHumanPlayer(selfId, nickname, isHost, 'RUNNER', 0);

  return (
    <div className="min-h-[100dvh] w-full bg-black text-white">
      {showIntro && (
        <LaunchIntro
          key={introKey}
          language={language}
          muted={muted}
          onUnlockAudio={async () => {
            await audioSynth.unlock();
          }}
          onComplete={() => setShowIntro(false)}
        />
      )}

      {screen === 'home' && (
        <HomeScreen
          nickname={nickname}
          onNicknameChange={setNickname}
          joinCode={joinCode}
          onJoinCodeChange={setJoinCode}
          language={language}
          onLanguageChange={handleLanguageChange}
          unlocked={unlocked}
          permissionStatus={permissionStatus}
          muted={muted}
          onToggleMute={handleToggleMute}
          onUnlock={handleUnlock}
          onSoloRun={handleSoloRun}
          onCreateRoom={handleCreateRoom}
          onJoinRoom={handleJoinRoom}
          onOpenBeacon={handleOpenBeaconFromHome}
          onOpenInstructions={() => setInstructionsOpen(true)}
          onReplayIntro={handleReplayIntro}
          canInstallPwa={Boolean(deferredInstallPrompt)}
          isIosSafari={isIosSafari}
          onInstallPwa={() => void handleInstallPwa()}
          hasSupabase={HAS_SUPABASE_CONFIG}
        />
      )}

      {screen === 'lobby' && (
        <LobbyScreen
          match={match}
          selfId={selfId}
          isHost={isHost}
          syncOffsetMs={syncOffsetMs}
          rttMs={rttMs}
          sensorEngine={sensorRef.current}
          onUpdateSettings={handleUpdateSettings}
          onSetRole={handleSetRole}
          onAddBot={handleAddBot}
          onRemoveBots={handleRemoveBots}
          onStartRace={handleStartFromLobby}
          onOpenBeacon={() => setScreen('beacon')}
          onOpenJudge={() => setScreen('judge')}
          onOpenInstructions={() => setInstructionsOpen(true)}
          onBackHome={() => {
            adapterRef.current?.disconnect();
            audioSynth.cleanup();
            setScreen('home');
          }}
        />
      )}

      {screen === 'calibrate' && (
        <CalibrationScreen
          sensorEngine={sensorRef.current}
          language={match.settings.language}
          onComplete={handleCalibrationComplete}
          onSkip={() => {
            setHasCalibratedOnce(true);
            startNewRound(false, false);
          }}
        />
      )}

      {screen === 'game' && (
        <ActivePlayerScreen
          match={match}
          selfPlayer={selfPlayer}
          phase={evalPhase}
          phaseRemainingMs={phaseRemainingMs}
          phaseProgress={phaseProgress}
          inFakeOut={inFakeOut}
          inFirstHalfOfGrace={inFirstHalfOfGrace}
          poseCommand={match.activeCycle?.poseCommand ?? null}
          poseCheckActive={poseCheckActive}
          countdownDigit={countdownDigit}
          telemetry={telemetry}
          stepTelemetry={stepTelemetry}
          sabotageToast={sabotageToast}
          penaltyRemainingMs={penaltyRemainingMs}
          onSafeFreezeChange={handleSafeFreezeChange}
          onTriggerFinish={() => void recordFinish(selfId, null, 'Victory Snap')}
          onOpenQrScanner={() => setQrScannerOpen(true)}
          onGoSpectator={() => setScreen('spectator')}
          onLeaveToLobby={() => {
            audioSynth.cleanup();
            setScreen('lobby');
          }}
        />
      )}

      {screen === 'beacon' && (
        <FinishBeaconScreen
          roomCode={match.roomCode === '0000' ? beaconStandaloneCode : match.roomCode}
          roomSecret={
            match.roomCode === '0000'
              ? deriveRoomSecret(beaconStandaloneCode)
              : match.roomSecret
          }
          onBack={() => setScreen(match.roomCode === '0000' ? 'home' : 'lobby')}
        />
      )}

      {screen === 'judge' && (
        <JudgeScreen
          match={match}
          onTapRunnerFinish={(runnerId, snap) =>
            void recordFinish(runnerId, snap, 'Photo-Finish')
          }
          onBack={() => setScreen(match.raceStartAt ? 'spectator' : 'lobby')}
        />
      )}

      {screen === 'spectator' && (
        <SpectatorScreen
          match={match}
          selfPlayer={selfPlayer}
          phase={evalPhase}
          onSendSabotage={handleSendSabotage}
          onEndRound={() => {
            adapterRef.current?.send({ type: 'round_control', payload: { action: 'end' } });
            finalizeRound();
          }}
          onOpenInstructions={() => setInstructionsOpen(true)}
          onBack={() => setScreen('game')}
        />
      )}

      {screen === 'podium' && (
        <PodiumScreen
          match={match}
          selfId={selfId}
          isHost={isHost}
          personalBestMs={personalBestMs}
          onRematch={() => startNewRound(false, true)}
          onTiebreaker={() => startNewRound(true, true)}
          onOpenInstructions={() => setInstructionsOpen(true)}
          onBackToLobby={() => {
            adapterRef.current?.send({ type: 'round_control', payload: { action: 'lobby' } });
            audioSynth.cleanup();
            setScreen('lobby');
          }}
        />
      )}

      {/* Bilingual Instructions / Rules Modal (ગુજરાતી | English) */}
      <InstructionsModal
        open={instructionsOpen}
        rulesLang={rulesLang}
        onChangeRulesLang={handleRulesLangChange}
        onClose={() => setInstructionsOpen(false)}
      />

      {/* QR Scanner Modal for Pro Finish Mode */}
      <QrScannerModal
        open={qrScannerOpen}
        roomCode={match.roomCode}
        roomSecret={match.roomSecret}
        onClose={() => setQrScannerOpen(false)}
        onSuccess={() => {
          setQrScannerOpen(false);
          void recordFinish(selfId, null, 'QR Finish');
        }}
      />

      {/* Always-accessible collapsible Sensor Debug & Desktop Test Drawer (hidden during launch intro) */}
      {!showIntro && (
        <SensorDebugDrawer
          open={debugOpen}
          onToggle={() => setDebugOpen((v) => !v)}
          telemetry={telemetry}
          stepTelemetry={stepTelemetry}
          syncOffsetMs={syncOffsetMs}
          rttMs={rttMs}
          currentPhase={evalPhase}
          phaseOverride={match.phaseOverride}
          onSimStep={() => {
            sensorRef.current?.simulateStep();
          }}
          onSimShakeBurst={() => {
            sensorRef.current?.simulateShakeBurst();
          }}
          onSimSneak={() => {
            sensorRef.current?.simulateSneakWave();
          }}
          onSimFinish={() => {
            if (screen === 'game') {
              void recordFinish(selfId, null, 'Sim Finish');
            }
          }}
          onForcePhase={(p) => {
            setMatch((prev) => ({ ...prev, phaseOverride: p }));
          }}
          onTestVibrate={() => {
            safeVibrate([150, 60, 150]);
          }}
        />
      )}
    </div>
  );
}
