import React from 'react';
import { Film, Play, X } from 'lucide-react';
import { CINEMATIC_SCENES } from '../data/assets';
import type { CinematicSceneId } from '../types/simulation';

interface CinematicOverlayProps {
  active: boolean;
  sceneId: CinematicSceneId;
  onSelectScene: (id: CinematicSceneId) => void;
  onClose: () => void;
}

export const CinematicOverlay: React.FC<CinematicOverlayProps> = ({
  active,
  sceneId,
  onSelectScene,
  onClose,
}) => {
  if (!active) return null;

  const currentScene = CINEMATIC_SCENES[sceneId];

  return (
    <div className="pointer-events-none fixed inset-x-0 top-16 z-30 flex flex-col items-center px-4">
      <div className="pointer-events-auto w-full max-w-2xl rounded-xl border border-slate-700/80 bg-[#0b1220]/94 p-3.5 shadow-2xl">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Film className="h-4 w-4 text-sky-400" />
            <span className="text-xs font-semibold text-slate-100">
              Cutscene View
            </span>
            <span className="text-[11px] text-slate-400">
              · {currentScene.title} · Real-time 3D loop (offline timeline)
            </span>
          </div>

          <button
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center rounded-md border border-slate-700 text-slate-300 transition-colors hover:bg-slate-800 hover:text-white cursor-pointer"
            aria-label="Exit cinematic view"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          {(Object.keys(CINEMATIC_SCENES) as CinematicSceneId[]).map((id) => {
            const sc = CINEMATIC_SCENES[id];
            const isActive = id === sceneId;
            return (
              <button
                key={id}
                onClick={() => onSelectScene(id)}
                className={`flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'border-sky-400/70 bg-sky-500/20 text-sky-100'
                    : 'border-slate-700/70 bg-slate-900/60 text-slate-300 hover:bg-slate-800'
                }`}
              >
                <Play className="h-2.5 w-2.5" />
                {sc.title}
              </button>
            );
          })}
        </div>

        <p className="mt-2 text-[11px] text-slate-400">{currentScene.subtitle}</p>
      </div>
    </div>
  );
};
