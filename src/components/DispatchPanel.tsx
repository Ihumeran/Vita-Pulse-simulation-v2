import React from 'react';
import { BellRing, Building2, Lock, RotateCcw } from 'lucide-react';
import type { HospitalNode } from '../types/simulation';

interface DispatchPanelProps {
  hospitals: HospitalNode[];
  consensusReached: boolean;
  bystanderAlertSent: boolean;
  onClaimHospital: (id: string) => void;
  onResetDispatch: () => void;
  onTriggerBystanderAlert: () => void;
}

export const DispatchPanel: React.FC<DispatchPanelProps> = ({
  hospitals,
  consensusReached,
  bystanderAlertSent,
  onClaimHospital,
  onResetDispatch,
  onTriggerBystanderAlert,
}) => {
  const claimedHospital = hospitals.find((h) => h.status === 'claimed');

  return (
    <div className="w-[300px] rounded-xl border border-slate-700/70 bg-[#0b1220]/90 p-3.5 text-slate-100 shadow-2xl">
      <div className="flex items-center justify-between border-b border-slate-700/60 pb-2.5">
        <div className="flex items-center gap-2">
          <Building2 className="h-4 w-4 text-emerald-400" />
          <span className="text-xs font-semibold tracking-wide">
            Atomic Dispatch Lock
          </span>
        </div>
        {claimedHospital && (
          <button
            onClick={onResetDispatch}
            className="flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium text-slate-300 transition-colors hover:bg-slate-800 hover:text-white cursor-pointer"
            title="Reset atomic lock"
          >
            <RotateCcw className="h-3 w-3" />
            Reset
          </button>
        )}
      </div>

      <p className="mt-2 text-[11px] leading-relaxed text-slate-400">
        Single-claim mutex prevents duplicate ambulance dispatch. One facility claims; peers lock automatically.
      </p>

      <div className="mt-2.5 space-y-2">
        {hospitals.map((h) => {
          const isClaimed = h.status === 'claimed';
          const isLocked = h.status === 'locked';
          return (
            <div
              key={h.id}
              className={`rounded-lg border px-2.5 py-2 transition-colors ${
                isClaimed
                  ? 'border-emerald-500/70 bg-emerald-950/35'
                  : isLocked
                    ? 'border-slate-700/50 bg-slate-900/50 opacity-70'
                    : 'border-slate-700/70 bg-slate-900/70'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-xs font-medium text-slate-100">
                  {h.name}
                </span>
                <span
                  className={`shrink-0 font-mono-tabular text-[10px] font-semibold ${
                    isClaimed
                      ? 'text-emerald-300'
                      : isLocked
                        ? 'text-amber-300'
                        : consensusReached
                          ? 'text-sky-300'
                          : 'text-slate-400'
                  }`}
                >
                  {isClaimed ? 'CLAIMED · ACTIVE' : isLocked ? 'CLAIMED' : 'STANDBY'}
                </span>
              </div>

              <div className="mt-1 flex items-center justify-between text-[10px] text-slate-400 font-mono-tabular">
                <span>
                  {h.distanceKm.toFixed(1)} km · ETA {h.etaMin} min
                </span>
                {isClaimed && h.lockCode ? (
                  <span className="text-emerald-300">{h.lockCode}</span>
                ) : isLocked ? (
                  <span className="flex items-center gap-1 text-amber-300/90">
                    <Lock className="h-2.5 w-2.5" />
                    Mutex locked
                  </span>
                ) : (
                  <button
                    onClick={() => onClaimHospital(h.id)}
                    className="rounded border border-sky-500/50 bg-sky-500/15 px-2 py-0.5 text-[10px] font-medium text-sky-200 transition-colors hover:bg-sky-500/30 cursor-pointer whitespace-nowrap"
                  >
                    Claim Case
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Anonymous Bystander / AED Alert */}
      <div className="mt-3 border-t border-slate-700/60 pt-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-200">
              <BellRing className="h-3.5 w-3.5 text-amber-400" />
              Bystander / AED Alert
            </div>
            <div className="mt-0.5 text-[10px] text-slate-400">
              {bystanderAlertSent
                ? 'Anonymous 150 m AED ping broadcast'
                : 'Zero-PII proximity alert ready'}
            </div>
          </div>
          <button
            onClick={onTriggerBystanderAlert}
            className={`shrink-0 rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
              bystanderAlertSent
                ? 'border border-emerald-500/50 bg-emerald-500/20 text-emerald-200'
                : 'border border-amber-500/60 bg-amber-500/20 text-amber-200 hover:bg-amber-500/30'
            }`}
          >
            {bystanderAlertSent ? 'Sent' : 'Alert AED'}
          </button>
        </div>
      </div>
    </div>
  );
};
