import React, { useMemo } from 'react';
import { Activity, Radio, ShieldCheck } from 'lucide-react';

interface WaveformPanelProps {
  timeline: number; // 0..1
  consensusScore: number; // 0..1
  alertState: 'normal' | 'monitoring' | 'consensus' | 'dispatched';
  shearStressPa: number;
}

function buildEcgPath(severity: number, width = 260, height = 52): string {
  const pts: string[] = [];
  const samples = 120;
  for (let i = 0; i <= samples; i++) {
    const u = i / samples;
    const cycle = (u * 2.5) % 1;
    let y = 0;

    // P wave
    y += Math.exp(-Math.pow((cycle - 0.16) / 0.032, 2)) * 0.16;
    // Q dip
    y -= Math.exp(-Math.pow((cycle - 0.27) / 0.015, 2)) * 0.18;
    // R spike
    y += Math.exp(-Math.pow((cycle - 0.305) / 0.014, 2)) * 0.92;
    // S dip
    y -= Math.exp(-Math.pow((cycle - 0.34) / 0.016, 2)) * 0.28;
    // ST-segment elevation increases dynamically with plaque rupture severity
    const stWindow = Math.exp(-Math.pow((cycle - 0.44) / 0.075, 2));
    y += stWindow * (0.04 + severity * 0.56);
    // T wave
    y += Math.exp(-Math.pow((cycle - 0.58) / 0.055, 2)) * (0.28 + severity * 0.18);

    const px = u * width;
    const py = height * 0.72 - y * (height * 0.58);
    pts.push(`${i === 0 ? 'M' : 'L'}${px.toFixed(1)},${py.toFixed(1)}`);
  }
  return pts.join(' ');
}

function buildBioZPath(severity: number, width = 260, height = 42): string {
  const pts: string[] = [];
  const samples = 80;
  for (let i = 0; i <= samples; i++) {
    const u = i / samples;
    const base = 0.5 + Math.sin(u * Math.PI * 10) * 0.08 + Math.sin(u * Math.PI * 20) * 0.04;
    const dip = severity * 0.36 * Math.min(1, Math.max(0, (u - 0.25) / 0.55));
    const px = u * width;
    const py = height * (0.86 - (base - dip) * 0.78);
    pts.push(`${i === 0 ? 'M' : 'L'}${px.toFixed(1)},${py.toFixed(1)}`);
  }
  return pts.join(' ');
}

function buildPpgPath(severity: number, width = 260, height = 42): string {
  const pts: string[] = [];
  const samples = 90;
  for (let i = 0; i <= samples; i++) {
    const u = i / samples;
    const cycle = (u * 3.0) % 1;
    const wave =
      Math.exp(-Math.pow((cycle - 0.24) / 0.09, 2)) * 0.75 +
      Math.exp(-Math.pow((cycle - 0.44) / 0.12, 2)) * 0.28;
    const drop = 1 - severity * 0.48 * Math.min(1, Math.max(0, (u - 0.15) / 0.65));
    const px = u * width;
    const py = height * (0.88 - wave * drop * 0.76);
    pts.push(`${i === 0 ? 'M' : 'L'}${px.toFixed(1)},${py.toFixed(1)}`);
  }
  return pts.join(' ');
}

export const WaveformPanel: React.FC<WaveformPanelProps> = ({
  timeline,
  consensusScore,
  alertState,
  shearStressPa,
}) => {
  const severity = Math.min(1, Math.max(0, (timeline - 0.08) / 0.68));
  const ecgPath = useMemo(() => buildEcgPath(severity), [severity]);
  const bioZPath = useMemo(() => buildBioZPath(severity), [severity]);
  const ppgPath = useMemo(() => buildPpgPath(severity), [severity]);

  const stMv = (0.04 + severity * 0.42).toFixed(2);
  const bioOhm = (42.8 - severity * 6.4).toFixed(1);
  const spo2 = (98.4 - severity * 6.8).toFixed(1);
  const hr = Math.round(72 + severity * 42);

  const gateStatus =
    alertState === 'dispatched'
      ? 'Locked & Dispatched'
      : alertState === 'consensus'
        ? 'Consensus Reached'
        : alertState === 'monitoring'
          ? 'Evaluating Signals'
          : 'Baseline Nominal';

  const gateTone =
    alertState === 'dispatched' || alertState === 'consensus'
      ? 'text-amber-300'
      : alertState === 'monitoring'
        ? 'text-sky-300'
        : 'text-emerald-300';

  return (
    <div className="w-[296px] rounded-xl border border-slate-700/70 bg-[#0b1220]/90 p-3.5 text-slate-100 shadow-2xl">
      <div className="flex items-center justify-between border-b border-slate-700/60 pb-2.5">
        <div className="flex items-center gap-2">
          <Activity className="h-4 w-4 text-sky-400" />
          <span className="text-xs font-semibold tracking-wide text-slate-100">
            PulseNode Waveforms
          </span>
        </div>
        <span className="font-mono-tabular text-[11px] text-slate-400">
          {hr} bpm
        </span>
      </div>

      <div className="mt-3 space-y-3">
        {/* ECG Lead II / ST Elevation */}
        <div>
          <div className="mb-1 flex items-baseline justify-between text-[11px]">
            <span className="font-medium text-slate-300">ECG · ST-Segment</span>
            <span
              className={`font-mono-tabular ${severity > 0.4 ? 'text-amber-300' : 'text-emerald-300'}`}
            >
              +{stMv} mV
            </span>
          </div>
          <svg
            viewBox="0 0 260 52"
            className="h-12 w-full rounded-md border border-slate-800 bg-[#070d18]"
          >
            <path d="M0,37 L260,37" stroke="rgba(148,163,184,0.14)" strokeWidth="1" />
            <path
              d={ecgPath}
              fill="none"
              stroke={severity > 0.45 ? '#f59e0b' : '#34d399'}
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
          </svg>
        </div>

        {/* Bio-Impedance Dip */}
        <div>
          <div className="mb-1 flex items-baseline justify-between text-[11px]">
            <span className="font-medium text-slate-300">Bio-Impedance</span>
            <span className="font-mono-tabular text-sky-300">{bioOhm} Ω</span>
          </div>
          <svg
            viewBox="0 0 260 42"
            className="h-10 w-full rounded-md border border-slate-800 bg-[#070d18]"
          >
            <path
              d={bioZPath}
              fill="none"
              stroke="#38bdf8"
              strokeWidth="1.7"
              strokeLinejoin="round"
            />
          </svg>
        </div>

        {/* PPG / NIRS Perfusion Drop */}
        <div>
          <div className="mb-1 flex items-baseline justify-between text-[11px]">
            <span className="font-medium text-slate-300">PPG / NIRS Perfusion</span>
            <span className="font-mono-tabular text-rose-300">{spo2}% SpO₂</span>
          </div>
          <svg
            viewBox="0 0 260 42"
            className="h-10 w-full rounded-md border border-slate-800 bg-[#070d18]"
          >
            <path
              d={ppgPath}
              fill="none"
              stroke={severity > 0.4 ? '#fb7185' : '#60a5fa'}
              strokeWidth="1.7"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      </div>

      {/* HELIOS-AI Deterministic Consensus Gate */}
      <div className="mt-3.5 border-t border-slate-700/60 pt-2.5">
        <div className="flex items-center justify-between text-[11px]">
          <span className="flex items-center gap-1.5 font-medium text-slate-300">
            <ShieldCheck className="h-3.5 w-3.5 text-sky-400" />
            HELIOS-AI Gate
          </span>
          <span className={`font-medium ${gateTone}`}>{gateStatus}</span>
        </div>

        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
          <div
            className="h-full transition-all duration-150"
            style={{
              width: `${Math.round(consensusScore * 100)}%`,
              backgroundColor:
                consensusScore >= 0.85
                  ? '#f59e0b'
                  : consensusScore >= 0.45
                    ? '#38bdf8'
                    : '#10b981',
            }}
          />
        </div>

        <div className="mt-1.5 flex items-center justify-between text-[10px] text-slate-400 font-mono-tabular">
          <span className="flex items-center gap-1">
            <Radio className="h-3 w-3 text-sky-400" />
            BLE/MICS stream
          </span>
          <span>
            Shear {shearStressPa.toFixed(1)} Pa · {(consensusScore * 100).toFixed(0)}%
          </span>
        </div>
      </div>
    </div>
  );
};
