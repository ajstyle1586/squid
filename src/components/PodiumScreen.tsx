import React from 'react';
import {
  Activity,
  ArrowLeft,
  Camera,
  HelpCircle,
  RotateCcw,
  Shield,
  Trophy,
  Volume2,
  Zap,
} from 'lucide-react';
import type { MatchState, PlayerState, SuperlativeBadge } from '../types/game';
import { DEAD_HEAT_WINDOW_MS } from '../types/game';
import { formatRaceTime } from '../engine/mediaUtils';

interface PodiumScreenProps {
  match: MatchState;
  selfId: string;
  isHost: boolean;
  personalBestMs: number | null;
  onRematch: () => void;
  onTiebreaker: () => void;
  onOpenInstructions: () => void;
  onBackToLobby: () => void;
}

function computeSuperlatives(players: PlayerState[]): SuperlativeBadge[] {
  const runners = players.filter((p) => p.role === 'RUNNER');
  if (runners.length === 0) return [];
  const badges: SuperlativeBadge[] = [];

  // Speed Demon (fastest finish)
  const finished = runners
    .filter((p) => p.finishTimeMs !== null)
    .sort((a, b) => (a.finishTimeMs ?? 999999) - (b.finishTimeMs ?? 999999));
  if (finished.length > 0) {
    badges.push({
      id: 'speed',
      title: 'Speed Demon',
      subtitle: formatRaceTime(finished[0].finishTimeMs),
      playerId: finished[0].id,
      nickname: finished[0].nickname,
      color: '#00E5FF',
      icon: 'zap',
    });
  }

  // Ice Statue (lowest maxCrackReached among runners)
  const ice = [...runners].sort((a, b) => a.maxCrackReached - b.maxCrackReached)[0];
  if (ice) {
    badges.push({
      id: 'ice',
      title: 'Ice Statue',
      subtitle: `Peak crack ${Math.round(ice.maxCrackReached)}%`,
      playerId: ice.id,
      nickname: ice.nickname,
      color: '#00E676',
      icon: 'shield',
    });
  }

  // Shakiest Hands (highest maxCrackReached or penalties)
  const shaky = [...runners].sort(
    (a, b) =>
      b.penaltiesCount * 100 + b.maxCrackReached - (a.penaltiesCount * 100 + a.maxCrackReached)
  )[0];
  if (shaky && (shaky.maxCrackReached > 0 || shaky.penaltiesCount > 0)) {
    badges.push({
      id: 'shaky',
      title: 'Shakiest Hands',
      subtitle: `${shaky.penaltiesCount} penal · ${Math.round(shaky.maxCrackReached)}%`,
      playerId: shaky.id,
      nickname: shaky.nickname,
      color: '#FF1744',
      icon: 'activity',
    });
  }

  // Prankster (most sabotages sent)
  const prankster = [...players].sort((a, b) => b.sabotagesSent - a.sabotagesSent)[0];
  if (prankster && prankster.sabotagesSent > 0) {
    badges.push({
      id: 'prankster',
      title: 'Prankster',
      subtitle: `${prankster.sabotagesSent} horn${prankster.sabotagesSent > 1 ? 's' : ''} fired`,
      playerId: prankster.id,
      nickname: prankster.nickname,
      color: '#FFC400',
      icon: 'volume',
    });
  }

  return badges;
}

export const PodiumScreen: React.FC<PodiumScreenProps> = ({
  match,
  selfId,
  isHost,
  personalBestMs,
  onRematch,
  onTiebreaker,
  onOpenInstructions,
  onBackToLobby,
}) => {
  const allPlayers = Object.values(match.players);
  const runners = allPlayers.filter((p) => p.role === 'RUNNER');

  const sortedRunners = [...runners].sort((a, b) => {
    const aFin = a.status === 'FINISHED' && a.finishTimeMs !== null;
    const bFin = b.status === 'FINISHED' && b.finishTimeMs !== null;
    if (aFin && bFin) return (a.finishTimeMs ?? 0) - (b.finishTimeMs ?? 0);
    if (aFin) return -1;
    if (bFin) return 1;
    if (a.status === 'ELIMINATED' && b.status !== 'ELIMINATED') return 1;
    if (b.status === 'ELIMINATED' && a.status !== 'ELIMINATED') return -1;
    return b.steps - a.steps;
  });

  // Detect DEAD HEAT TIE (<= 150ms between top finishes or any adjacent finishes)
  const tieIds = new Set<string>();
  const finishedOnly = sortedRunners.filter(
    (r) => r.status === 'FINISHED' && r.finishTimeMs !== null
  );
  for (let i = 1; i < finishedOnly.length; i++) {
    const prev = finishedOnly[i - 1];
    const curr = finishedOnly[i];
    if (
      prev.finishTimeMs !== null &&
      curr.finishTimeMs !== null &&
      Math.abs(curr.finishTimeMs - prev.finishTimeMs) <= DEAD_HEAT_WINDOW_MS
    ) {
      tieIds.add(prev.id);
      tieIds.add(curr.id);
    }
  }
  const hasTopTie =
    finishedOnly.length >= 2 &&
    tieIds.has(finishedOnly[0].id) &&
    tieIds.has(finishedOnly[1].id);

  const superlatives = computeSuperlatives(allPlayers);
  const winner = finishedOnly[0] ?? sortedRunners[0];

  const isDuel = match.settings.gameMode === 'duel';

  return (
    <div className="min-h-[100dvh] w-full bg-black text-white safe-top safe-bottom safe-x py-6 pb-28">
      <div className="mx-auto max-w-lg flex flex-col gap-5">
        {/* Header */}
        <div className="text-center">
          <div className="flex items-center justify-center gap-2">
            <div className="inline-flex items-center gap-2 rounded-full border border-neonCyan/50 bg-neonCyan/10 px-4 py-1 text-xs font-black uppercase tracking-widest text-neonCyan">
              <Trophy className="h-4 w-4" />
              {match.isTiebreaker ? 'Tiebreaker Results' : `Round ${match.roundNumber} Podium`}
            </div>
            <button
              onClick={onOpenInstructions}
              className="flex h-8 w-8 items-center justify-center rounded-full border border-zinc-700 bg-zinc-900 text-neonCyan active:scale-95"
              aria-label="Rules"
            >
              <HelpCircle className="h-4 w-4" />
            </button>
          </div>

          {hasTopTie ? (
            <h1 className="mt-3 text-4xl font-black text-neonAmber animate-pulse">
              DEAD HEAT TIE!
            </h1>
          ) : winner ? (
            <h1 className="mt-3 text-4xl font-black tracking-tight text-white">
              {winner.nickname} WINS!
            </h1>
          ) : (
            <h1 className="mt-3 text-4xl font-black text-white">ROUND COMPLETE</h1>
          )}

          {personalBestMs !== null && match.settings.gameMode === 'solo' && (
            <div className="mt-1.5 font-mono text-xs font-bold text-neonGreen">
              Personal Best: {formatRaceTime(personalBestMs)}
            </div>
          )}

          {isDuel && (
            <div className="mt-2 inline-flex items-center gap-3 rounded-2xl border border-zinc-800 bg-zinc-950 px-4 py-2 font-mono text-sm font-black">
              {sortedRunners.slice(0, 2).map((r) => (
                <span key={r.id} style={{ color: r.color }}>
                  {r.nickname.replace(' (AI)', '')}: {r.duelWins}
                </span>
              ))}
              <span className="text-[10px] text-zinc-500">BO3</span>
            </div>
          )}
        </div>

        {/* Ranked Leaderboard */}
        <div className="flex flex-col gap-2.5">
          {sortedRunners.map((r, idx) => {
            const isTied = tieIds.has(r.id);
            const isSelf = r.id === selfId;
            return (
              <div
                key={r.id}
                className={`flex items-center justify-between rounded-2xl border-2 px-4 py-3.5 ${
                  idx === 0 && r.status === 'FINISHED'
                    ? 'border-neonCyan bg-neonCyan/10'
                    : isSelf
                    ? 'border-neonGreen/60 bg-neonGreen/10'
                    : 'border-zinc-800 bg-zinc-950'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl font-mono text-lg font-black ${
                      idx === 0
                        ? 'bg-neonCyan text-black'
                        : idx === 1
                        ? 'bg-zinc-200 text-black'
                        : idx === 2
                        ? 'bg-amber-600 text-white'
                        : 'bg-zinc-800 text-zinc-300'
                    }`}
                  >
                    {idx + 1}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-base font-black">{r.nickname}</span>
                      {isTied && (
                        <span className="rounded bg-neonAmber px-1.5 py-0.5 text-[10px] font-black text-black">
                          DEAD HEAT
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] font-mono text-zinc-400">
                      {r.status === 'FINISHED'
                        ? `${r.steps} steps · ${r.penaltiesCount} penal`
                        : r.status === 'ELIMINATED'
                        ? `Eliminated · ${r.steps} steps`
                        : `DNF · ${r.steps} steps`}
                    </div>
                  </div>
                </div>

                <div className="text-right font-mono shrink-0 ml-2">
                  <div
                    className={`text-lg font-black ${
                      r.status === 'FINISHED' ? 'text-white' : 'text-zinc-500'
                    }`}
                  >
                    {formatRaceTime(r.finishTimeMs)}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Fun Superlative Badges */}
        {superlatives.length > 0 && (
          <div>
            <div className="mb-2 text-xs font-black uppercase tracking-wider text-zinc-400">
              Night Court Awards
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {superlatives.map((b) => {
                const Icon =
                  b.icon === 'zap'
                    ? Zap
                    : b.icon === 'shield'
                    ? Shield
                    : b.icon === 'activity'
                    ? Activity
                    : Volume2;
                return (
                  <div
                    key={b.id}
                    className="rounded-2xl border border-zinc-800 bg-zinc-950 p-3 flex items-start gap-2.5"
                  >
                    <div
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                      style={{ backgroundColor: `${b.color}22`, color: b.color }}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-black text-white">{b.title}</div>
                      <div className="text-xs font-bold truncate" style={{ color: b.color }}>
                        {b.nickname}
                      </div>
                      <div className="text-[10px] font-mono text-zinc-400">{b.subtitle}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Victory Snap / Photo-Finish Gallery (ephemeral, auto-cleared next round) */}
        {match.snaps.length > 0 && (
          <div>
            <div className="mb-2 flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-zinc-400">
              <Camera className="h-4 w-4 text-neonCyan" /> Photo-Finish Gallery
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {match.snaps.map((snap, i) => (
                <div
                  key={`${snap.playerId}_${i}`}
                  className="overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950"
                >
                  <img
                    src={snap.imageUrl}
                    alt={`${snap.nickname} finish snap`}
                    className="h-36 w-full object-cover"
                  />
                  <div className="flex items-center justify-between px-2.5 py-1.5 text-[11px]">
                    <span className="font-black truncate">{snap.nickname}</span>
                    <span className="font-mono text-neonCyan">
                      {formatRaceTime(snap.timeMs)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Action Bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-zinc-800 bg-black/95 px-4 py-3 safe-bottom">
        <div className="mx-auto max-w-lg flex flex-col gap-2">
          {hasTopTie && isHost && (
            <button
              onClick={onTiebreaker}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-neonAmber py-3.5 text-base font-black text-black active:scale-[0.98]"
            >
              <Zap className="h-5 w-5" /> SUDDEN-DEATH TIEBREAKER SPRINT
            </button>
          )}
          <div className="flex gap-2">
            <button
              onClick={onBackToLobby}
              className="flex items-center justify-center gap-1.5 rounded-2xl border border-zinc-700 bg-zinc-900 px-4 py-3.5 text-sm font-black text-white active:scale-95"
            >
              <ArrowLeft className="h-4 w-4" /> Lobby
            </button>
            {isHost ? (
              <button
                onClick={onRematch}
                className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-neonGreen py-3.5 text-base font-black text-black active:scale-[0.98]"
              >
                <RotateCcw className="h-5 w-5" /> INSTANT REMATCH
              </button>
            ) : (
              <div className="flex flex-1 items-center justify-center rounded-2xl bg-zinc-900 text-xs font-bold text-zinc-400">
                Waiting for host…
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
