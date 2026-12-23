import { createClient, type RealtimeChannel, type SupabaseClient } from '@supabase/supabase-js';
import type {
  AdapterEvent,
  BotPace,
  MatchState,
  PlayerRole,
  PlayerState,
  RoomSettings,
} from '../types/game';
import {
  AVATAR_COLORS,
  DEFAULT_ROOM_SETTINGS,
  SABOTAGE_CHARGES_PER_ROUND,
} from '../types/game';
import { deriveRoomSecret } from '../engine/qrToken';
import { clockSync, getSyncedNow } from '../engine/clockSync';

export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
export const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
export const HAS_SUPABASE_CONFIG = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

const BOT_NAMES = ['Aarav', 'Zara', 'Kabir', 'Maya', 'Dev', 'Nisha', 'Rohan', 'Tara'];

export function createBotPlayer(index: number, pace: BotPace): PlayerState {
  const name = BOT_NAMES[index % BOT_NAMES.length];
  return {
    id: `bot_${index}_${name.toLowerCase()}`,
    nickname: `${name} (AI)`,
    color: AVATAR_COLORS[(index + 2) % AVATAR_COLORS.length],
    isHost: false,
    isBot: true,
    botPace: pace,
    role: 'RUNNER',
    status: 'RUNNING',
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
    syncOffsetMs: 0,
    rttMs: 12 + Math.floor(Math.random() * 18),
    connected: true,
    victorySnapUrl: null,
    deadHeatTie: false,
    duelWins: 0,
  };
}

export function createInitialMatchState(
  roomCode: string,
  hostPlayer: PlayerState,
  initialSettings: Partial<RoomSettings> = {},
  transportMode: 'supabase' | 'local' = HAS_SUPABASE_CONFIG ? 'supabase' : 'local'
): MatchState {
  const settings: RoomSettings = { ...DEFAULT_ROOM_SETTINGS, ...initialSettings };
  return {
    roomCode: roomCode.toUpperCase(),
    roomSecret: deriveRoomSecret(roomCode),
    roundNumber: 1,
    isTiebreaker: false,
    raceStartAt: null,
    countdownStartAt: null,
    activeCycle: null,
    nextCycle: null,
    cycleCount: 0,
    phaseOverride: null,
    settings,
    players: { [hostPlayer.id]: hostPlayer },
    snaps: [],
    winnerIds: [],
    transportMode,
    duelTargetWins: 2, // Best-of-3 duel
  };
}

export interface RoomAdapterCallbacks {
  onEvent: (event: AdapterEvent) => void;
  onStatusChange?: (status: 'connected' | 'local' | 'connecting' | 'disconnected') => void;
}

/**
 * Pluggable multiplayer room transport:
 * - Uses Supabase Realtime (Broadcast + Presence) when VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY exist
 *   AND the game mode is not forced to Solo.
 * - Falls back seamlessly to Local BroadcastChannel (so two browser tabs on one machine can play together!)
 *   and in-memory Solo demo mode.
 */
export class RoomAdapter {
  private roomCode = '';
  private mode: 'supabase' | 'local' = 'local';
  private supabase: SupabaseClient | null = null;
  private channel: RealtimeChannel | null = null;
  private broadcastChannel: BroadcastChannel | null = null;
  private callbacks: RoomAdapterCallbacks;
  private selfId = '';
  private pingTimer: number | null = null;
  private pendingPings = new Map<string, number>();

  constructor(callbacks: RoomAdapterCallbacks) {
    this.callbacks = callbacks;
  }

  getMode(): 'supabase' | 'local' {
    return this.mode;
  }

  setCallbacks(callbacks: RoomAdapterCallbacks): void {
    this.callbacks = callbacks;
  }

  async connect(params: {
    roomCode: string;
    player: PlayerState;
    forceLocal?: boolean;
    isHost: boolean;
  }): Promise<'supabase' | 'local'> {
    this.disconnect();
    this.roomCode = params.roomCode.toUpperCase();
    this.selfId = params.player.id;

    const useSupabase = !params.forceLocal && HAS_SUPABASE_CONFIG && SUPABASE_URL && SUPABASE_ANON_KEY;

    if (params.isHost) {
      clockSync.setAsAuthority();
    } else {
      clockSync.reset();
    }

    if (useSupabase) {
      this.mode = 'supabase';
      this.callbacks.onStatusChange?.('connecting');
      try {
        this.supabase = createClient(SUPABASE_URL!, SUPABASE_ANON_KEY!, {
          realtime: { params: { eventsPerSecond: 20 } },
        });
        const channelName = `night-run-${this.roomCode}`;
        this.channel = this.supabase.channel(channelName, {
          config: { broadcast: { self: false }, presence: { key: params.player.id } },
        });

        this.channel
          .on('broadcast', { event: 'game_event' }, ({ payload }) => {
            if (payload) {
              this.handleIncomingEvent(payload as AdapterEvent);
            }
          })
          .on('presence', { event: 'leave' }, ({ key }) => {
            if (key && key !== this.selfId) {
              this.callbacks.onEvent({ type: 'player_leave', payload: { id: key } });
            }
          })
          .subscribe(async (status) => {
            if (status === 'SUBSCRIBED') {
              this.callbacks.onStatusChange?.('connected');
              await this.channel?.track({
                id: params.player.id,
                nickname: params.player.nickname,
                role: params.player.role,
              });
              if (!params.isHost) {
                this.send({ type: 'player_join', payload: params.player });
                this.send({ type: 'request_sync', payload: { requesterId: params.player.id } });
                this.runClockSyncBurst();
                this.startPeriodicSync();
              }
            } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
              this.callbacks.onStatusChange?.('disconnected');
            }
          });

        return 'supabase';
      } catch {
        // Fallback to local mode if Supabase init fails
        this.mode = 'local';
      }
    }

    // Local / Demo Mode using BroadcastChannel for instant multi-tab room testing!
    this.mode = 'local';
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        this.broadcastChannel = new BroadcastChannel(`night-run-room-${this.roomCode}`);
        this.broadcastChannel.onmessage = (ev) => {
          if (ev.data) {
            this.handleIncomingEvent(ev.data as AdapterEvent);
          }
        };
      } catch {
        this.broadcastChannel = null;
      }
    }
    this.callbacks.onStatusChange?.('local');

    if (!params.isHost) {
      window.setTimeout(() => {
        this.send({ type: 'player_join', payload: params.player });
        this.send({ type: 'request_sync', payload: { requesterId: params.player.id } });
        this.runClockSyncBurst();
        this.startPeriodicSync();
      }, 120);
    }

    return 'local';
  }

  private handleIncomingEvent(event: AdapterEvent): void {
    // Intercept clock_pong internally to update serverClockOffset
    if (event.type === 'clock_pong' && event.payload.requesterId === this.selfId) {
      const t0 = this.pendingPings.get(event.payload.pingId);
      if (typeof t0 === 'number') {
        this.pendingPings.delete(event.payload.pingId);
        const t1 = Date.now();
        const { offsetMs, rttMs } = clockSync.addSample(t0, event.payload.hostNow, t1);
        this.send({
          type: 'player_telemetry',
          payload: { id: this.selfId, syncOffsetMs: offsetMs, rttMs },
        });
      }
      return;
    }

    this.callbacks.onEvent(event);
  }

  send(event: AdapterEvent): void {
    if (this.mode === 'supabase' && this.channel) {
      void this.channel.send({
        type: 'broadcast',
        event: 'game_event',
        payload: event,
      });
    } else if (this.broadcastChannel) {
      try {
        this.broadcastChannel.postMessage(event);
      } catch {
        // Ignore closed channel
      }
    }
  }

  replyPong(requesterId: string, pingId: string, t0: number): void {
    this.send({
      type: 'clock_pong',
      payload: {
        requesterId,
        pingId,
        t0,
        hostNow: getSyncedNow(),
      },
    });
  }

  /**
   * 5-round ping/pong timestamp exchange to calculate median serverClockOffset.
   */
  runClockSyncBurst(): void {
    for (let i = 0; i < 5; i++) {
      window.setTimeout(() => {
        if (!this.roomCode) return;
        const pingId = `${this.selfId}_${Date.now()}_${i}`;
        const t0 = Date.now();
        this.pendingPings.set(pingId, t0);
        this.send({
          type: 'clock_ping',
          payload: { requesterId: this.selfId, pingId, t0 },
        });
      }, i * 160);
    }
  }

  private startPeriodicSync(): void {
    if (this.pingTimer !== null) {
      window.clearInterval(this.pingTimer);
    }
    this.pingTimer = window.setInterval(() => {
      this.runClockSyncBurst();
    }, 20000);
  }

  disconnect(): void {
    if (this.pingTimer !== null) {
      window.clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
    this.pendingPings.clear();

    if (this.channel && this.supabase) {
      void this.supabase.removeChannel(this.channel);
      this.channel = null;
    }
    if (this.supabase) {
      this.supabase = null;
    }
    if (this.broadcastChannel) {
      try {
        this.broadcastChannel.close();
      } catch {
        // ignore
      }
      this.broadcastChannel = null;
    }
    this.roomCode = '';
  }
}

export function createHumanPlayer(
  id: string,
  nickname: string,
  isHost: boolean,
  role: PlayerRole = 'RUNNER',
  colorIndex = 0
): PlayerState {
  return {
    id,
    nickname: nickname.trim() || 'Runner',
    color: AVATAR_COLORS[colorIndex % AVATAR_COLORS.length],
    isHost,
    isBot: false,
    role,
    status: role === 'RUNNER' ? 'RUNNING' : 'SPECTATOR',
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
    syncOffsetMs: 0,
    rttMs: 0,
    connected: true,
    victorySnapUrl: null,
    deadHeatTie: false,
    duelWins: 0,
  };
}
