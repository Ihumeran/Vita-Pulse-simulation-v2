import React, { useState } from 'react';
import { ExternalLink, FileText, Image as ImageIcon, Maximize2, X } from 'lucide-react';
import {
  getAssetCandidateUrls,
  REFERENCE_ITEMS,
  type ReferenceDocItem,
} from '../data/assets';

interface ReferenceDrawerProps {
  open: boolean;
  onClose: () => void;
}

const CATEGORIES: Array<'All' | ReferenceDocItem['category']> = [
  'All',
  'System',
  'Module A',
  'Module B',
  'Clinical Doc',
];

const AssetImageCard: React.FC<{
  item: ReferenceDocItem;
  onExpand: (item: ReferenceDocItem, resolvedUrl: string) => void;
}> = ({ item, onExpand }) => {
  const candidates = getAssetCandidateUrls(item.repoPath);
  const [urlIndex, setUrlIndex] = useState(0);
  const [failed, setFailed] = useState(false);

  const handleImgError = () => {
    if (urlIndex + 1 < candidates.length) {
      setUrlIndex((i) => i + 1);
    } else {
      setFailed(true);
    }
  };

  return (
    <div className="overflow-hidden rounded-lg border border-slate-700/70 bg-slate-900/75">
      <div className="relative aspect-[16/10] w-full bg-slate-950">
        {failed ? (
          <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 px-4 text-center text-slate-400">
            <ImageIcon className="h-6 w-6 text-slate-500" />
            <span className="text-xs font-medium text-slate-300">{item.title}</span>
            <span className="text-[11px] text-slate-500">Blueprint preview unavailable</span>
          </div>
        ) : (
          <>
            <img
              src={candidates[urlIndex]}
              alt={item.title}
              referrerPolicy="no-referrer"
              loading="lazy"
              onError={handleImgError}
              className="h-full w-full object-cover"
            />
            <button
              onClick={() => onExpand(item, candidates[urlIndex])}
              className="absolute right-2 bottom-2 flex h-7 w-7 items-center justify-center rounded-md border border-slate-600/80 bg-slate-950/80 text-slate-200 transition-colors hover:bg-slate-800 cursor-pointer"
              title="Open full size"
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>
          </>
        )}
      </div>
      <div className="p-3">
        <div className="flex items-center justify-between gap-2">
          <h4 className="text-xs font-semibold text-slate-100">{item.title}</h4>
          <span className="text-[10px] text-slate-400">{item.category}</span>
        </div>
        <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
          {item.description}
        </p>
      </div>
    </div>
  );
};

export const ReferenceDrawer: React.FC<ReferenceDrawerProps> = ({ open, onClose }) => {
  const [category, setCategory] = useState<'All' | ReferenceDocItem['category']>('All');
  const [lightbox, setLightbox] = useState<{ item: ReferenceDocItem; url: string } | null>(null);

  if (!open) return null;

  const filtered = REFERENCE_ITEMS.filter(
    (item) => category === 'All' || item.category === category
  );

  const synopsisCandidates = getAssetCandidateUrls('doc/Synopsis');

  return (
    <>
      <div
        className="fixed inset-y-0 right-0 z-40 flex w-full max-w-[440px] flex-col border-l border-slate-700/80 bg-[#0b1220]/96 shadow-2xl"
        role="dialog"
        aria-label="Reference Blueprints and Docs"
      >
        <div className="flex items-center justify-between border-b border-slate-700/70 px-5 py-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-100">
              Reference Blueprints & Docs
            </h2>
            <p className="mt-0.5 text-[11px] text-slate-400">
              Branch vita-pulse-files · 8 schematics · Technical PDF
            </p>
          </div>
          <button
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-md border border-slate-700/70 text-slate-300 transition-colors hover:bg-slate-800 hover:text-white cursor-pointer"
            aria-label="Close reference drawer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Filter bar */}
        <div className="flex items-center gap-1 overflow-x-auto border-b border-slate-800 px-4 py-2.5 vp-scroll">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => setCategory(cat)}
              className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                category === cat
                  ? 'bg-sky-500/20 text-sky-200 border border-sky-500/40'
                  : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/70 border border-transparent'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Scrollable blueprint & PDF list */}
        <div className="flex-1 space-y-3 overflow-y-auto p-4 vp-scroll">
          {filtered.map((item) => {
            if (item.type === 'pdf') {
              return (
                <div
                  key={item.id}
                  className="overflow-hidden rounded-lg border border-slate-700/70 bg-slate-900/75 p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-sky-500/40 bg-sky-500/15 text-sky-300">
                        <FileText className="h-4 w-4" />
                      </div>
                      <div>
                        <h4 className="text-xs font-semibold text-slate-100">
                          {item.title}
                        </h4>
                        <span className="text-[10px] text-slate-400">
                          PDF 1.4 · 272 KB · doc/Synopsis
                        </span>
                      </div>
                    </div>
                    <a
                      href={synopsisCandidates[0]}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center gap-1 rounded-md border border-slate-600/80 bg-slate-800 px-2.5 py-1 text-[11px] font-medium text-slate-100 transition-colors hover:bg-slate-700 whitespace-nowrap shrink-0"
                    >
                      Open PDF
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                  <p className="mt-2.5 text-[11px] leading-relaxed text-slate-400">
                    {item.description}
                  </p>
                  <div className="mt-3 overflow-hidden rounded-md border border-slate-800 bg-slate-950">
                    <iframe
                      title="VITA-PULSE Synopsis PDF"
                      src={synopsisCandidates[0]}
                      className="h-[340px] w-full"
                    />
                  </div>
                </div>
              );
            }

            return (
              <AssetImageCard
                key={item.id}
                item={item}
                onExpand={(doc, url) => setLightbox({ item: doc, url })}
              />
            );
          })}
        </div>
      </div>

      {/* Fullscreen Lightbox */}
      {lightbox && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/92 p-6"
          onClick={() => setLightbox(null)}
        >
          <div
            className="relative flex max-h-[92vh] max-w-[92vw] flex-col overflow-hidden rounded-xl border border-slate-700 bg-[#0b1220] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-100">
                  {lightbox.item.title}
                </h3>
                <p className="text-[11px] text-slate-400">
                  {lightbox.item.description}
                </p>
              </div>
              <button
                onClick={() => setLightbox(null)}
                className="flex h-8 w-8 items-center justify-center rounded-md border border-slate-700 text-slate-300 hover:bg-slate-800 hover:text-white cursor-pointer"
                aria-label="Close preview"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="overflow-auto bg-slate-950 p-3">
              <img
                src={lightbox.url}
                alt={lightbox.item.title}
                referrerPolicy="no-referrer"
                className="max-h-[78vh] w-auto object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
};
