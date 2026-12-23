import React, { useState } from 'react';
import { ArrowLeft, Flame, HelpCircle, Volume2, Trophy, Flag } from 'lucide-react';
import type { MatchState, PlayerState, RoundPhase, SabotageSound } from '../types/game';
import { SABOTAGE_COOLDOWN_MS } from '../types/game';
import { TRANSLATIONS } from '../engine/i18n';
import { getSyncedNow } from '../engine/clockSync';
import { formatRaceTime } from '../engine/mediaUtils';

interface SpectatorScreenProps {
  match: MatchState;
  selfPlayer: PlayerState;
  phase: RoundPhase;
  onSendSabotage: (targetId: string, sound: SabotageSound) => void;
  onEndRound: () => void;
  onOpenInstructions: () => void;
  onBack: () => void;
}

const SOUND_OPTIONS: Array<{ id: SabotageSound; emoji: string }> = [
  { id: 'goat', emoji: '🐐' },
  { id: 'airhorn', emoji: '📢' },
  { id: 'laugh', emoji: '😂' },
  { id: 'rooster', emoji: '🐓' },
];

export const SpectatorScreen: React.FC<SpectatorScreenProps> = ({
  match,
  selfPlayer,
  phase,
  onSendSabotage,
  onEndRound,
  onOpenInstructions,
  onBack,
}) => {
  const [selectedSound, setSelectedSound] = useState<SabotageSound>('airhorn');
  const t = TRANSLATIONS[match.settings.language];
  const now = getSyncedNow();

  const runners = Object.values(match.players).filter((p) => p.role === 'RUNNER');
  const activeRunners = runners.filter(
    (r) => r.status === 'RUNNING' || r.status === 'PENALIZED'
  );
  const finishedRunners = runners
    .filter((r) => r.status === 'FINISHED')
    .sort((a, b) => (a.finishTimeMs ?? 0) - (b.finishTimeMs ?? 0));

  const charges = selfPlayer.sabotageCharges;
  const ghostEnabled = match.settings.ghostHornEnabled;

  return (
    <div className="min-h-[100dvh] w-full bg-black text-white safe-top safe-bottom safe-x py-5 pb-24">
      <div className="mx-auto max-w-lg flex flex-col gap-4">
        {/* Top bar */}
        <div className="flex items-center justify-between pr-16">
          <button
            onClick={onBack}
            className="flex h-11 items-center gap-1.5 rounded-2xl bg-zinc-900 border border-zinc-800 px-3.5 text-sm font-black active:scale-95"
          >
            <ArrowLeft className="h-4 w-4" /> Back
          </button>

          <div className="flex items-center gap-2">
            <button
              onClick={onOpenInstructions}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-zinc-900 border border-zinc-700 text-neonCyan active:scale-95"
              aria-label="Rules"
            >
              <HelpCircle className="h-5 w-5" />
            </button>
            <span
              className={`rounded-full px-3.5 py-1 text-xs font-black ${
                phase === 'GREEN'
                  ? 'bg-neonGreen text-black'
                  : phase === 'GRACE'
                  ? 'bg-neonAmber text-black'
                  : phase === 'RED_LOCK'
                  ? 'bg-neonRed text-white'
                  : 'bg-zinc-800 text-zinc-200'
              }`}
            >
              {phase}
            </span>
          </div>
        </div>

        {/* Ghost Horn Sabotage Launcher */}
        {ghostEnabled && (
          <div className="rounded-3xl border-2 border-neonAmber/70 bg-zinc-950 p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Volume2 className="h-5 w-5 text-neonAmber" />
                <span className="text-base font-black">GHOST HORN SABOTAGE</span>
              </div>
              <span className="rounded-full bg-neonAmber px-3 py-0.5 text-xs font-black text-black">
                {charges} LEFT
              </span>
            </div>

            <div className="grid grid-cols-4 gap-2 mb-3">
              {SOUND_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  onClick={() => setSelectedSound(opt.id)}
                  className={`flex flex-col items-center gap-1 rounded-2xl border-2 py-2.5 text-xs font-black transition ${
                    selectedSound === opt.id
                      ? 'border-neonAmber bg-neonAmber/20 text-white'
                      : 'border-zinc-800 bg-zinc-900 text-zinc-400'
                  }`}
                >
                  <span className="text-2xl">{opt.emoji}</span>
                  <span>{t.sabotageLabel[opt.id]}</span>
                </button>
              ))}
            </div>

            <div className="text-[11px] font-semibold text-zinc-400">
              Audio-only prank — zero vibration so sensors stay fair. 6s cooldown per target.
            </div>
          </div>
        )}

        {/* Active Runners */}
        <div className="flex flex-col gap-2.5">
          <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-zinc-400">
            <Flame className="h-4 w-4 text-neonRed" /> Active Runners ({activeRunners.length})
          </div>
          {activeRunners.length === 0 ? (
            <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-4 text-center text-sm font-bold text-zinc-400">
              All runners finished or eliminated!
            </div>
          ) : (
            activeRunners.map((r) => {
              const cooldownLeft = Math.max(
                0,
                r.lastSabotageReceivedAt + SABOTAGE_COOLDOWN_MS - now
              );
              const canPrank = ghostEnabled && charges > 0 && cooldownLeft <= 0 && r.id !== selfPlayer.id;

              return (
                <div
                  key={r.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-zinc-800 bg-zinc-950 px-4 py-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-3.5 w-3.5 rounded-full shrink-0"
                        style={{ backgroundColor: r.color }}
                      />
                      <span className="text-base font-black truncate">{r.nickname}</span>
                      {r.status === 'PENALIZED' && (
                        <span className="rounded bg-neonRed/25 px-1.5 py-0.5 text-[10px] font-black text-neonRed">
                          FROZEN
                        </span>
                      )}
                    </div>
                    <div className="mt-1 flex items-center gap-3 font-mono text-xs text-zinc-400">
                      <span>{r.steps} steps</span>
                      <span className={r.crackMeter > 50 ? 'text-neonRed' : 'text-zinc-300'}>
                        Crack {Math.round(r.crackMeter)}%
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
                      <div
                        className="h-full bg-neonGreen transition-all"
                        style={{
                          width: `${Math.min(
                            100,
                            (r.steps / Math.max(1, match.settings.targetSteps * 0.75)) * 100
                          )}%`,
                        }}
                      />
                    </div>
                  </div>

                  {ghostEnabled && r.id !== selfPlayer.id && (
                    <button
                      disabled={!canPrank}
                      onClick={() => onSendSabotage(r.id, selectedSound)}
                      className={`shrink-0 rounded-2xl px-4 py-3 text-xs font-black active:scale-95 ${
                        canPrank
                          ? 'bg-neonAmber text-black shadow-[0_0_16px_rgba(255,196,0,0.4)]'
                          : 'bg-zinc-900 text-zinc-500 border border-zinc-800'
                      }`}
                    >
                      {cooldownLeft > 0
                        ? `${Math.ceil(cooldownLeft / 1000)}s`
                        : charges > 0
                        ? 'PRANK!'
                        : 'EMPTY'}
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Finished List */}
        {finishedRunners.length > 0 && (
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-neonCyan">
              <Trophy className="h-4 w-4" /> Finished ({finishedRunners.length})
            </div>
            {finishedRunners.map((r, i) => (
              <div
                key={r.id}
                className="flex items-center justify-between rounded-2xl border border-neonCyan/30 bg-neonCyan/5 px-4 py-2.5"
              >
                <div className="flex items-center gap-2">
                  <span className="font-mono font-black text-neonCyan">#{i + 1}</span>
                  <span className="font-black text-sm">{r.nickname}</span>
                </div>
                <span className="font-mono text-sm font-black">
                  {formatRaceTime(r.finishTimeMs)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Host quick finish round */}
      {selfPlayer.isHost && (
        <div className="fixed inset-x-0 bottom-0 border-t border-zinc-800 bg-black/95 px-4 py-3 safe-bottom">
          <div className="mx-auto max-w-lg">
            <button
              onClick={onEndRound}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-neonCyan py-3.5 text-base font-black text-black active:scale-[0.98]"
            >
              <Flag className="h-5 w-5" /> END ROUND &amp; SHOW PODIUM
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
