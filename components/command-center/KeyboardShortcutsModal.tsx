'use client';

import React from 'react';
import { X } from 'lucide-react';

export interface KeyboardShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

/** Accessible keyboard shortcuts dialog for Operations Console hotkeys. */
export const KeyboardShortcutsModal: React.FC<KeyboardShortcutsModalProps> = ({
  isOpen,
  onClose,
}) => {
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="shortcuts-legend-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
    >
      <div className="w-full max-w-sm bg-slate-950 border border-slate-700 rounded-2xl p-5 shadow-2xl space-y-3 font-mono text-xs">
        <div className="flex items-center justify-between border-b border-slate-800 pb-2">
          <h2 id="shortcuts-legend-title" className="font-bold text-white uppercase">
            Console Keyboard Shortcuts
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shortcuts legend"
            className="p-1 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
        <ul className="space-y-2 text-slate-200">
          <li className="flex justify-between">
            <span>Run Full Swarm Cycle</span>
            <kbd className="px-2 py-0.5 rounded bg-slate-800 text-cyan-300">Space / 3</kbd>
          </li>
          <li className="flex justify-between">
            <span>Simulate Highway Flash Flood</span>
            <kbd className="px-2 py-0.5 rounded bg-slate-800 text-rose-300">1</kbd>
          </li>
          <li className="flex justify-between">
            <span>Trigger Cold-Chain Emergency</span>
            <kbd className="px-2 py-0.5 rounded bg-slate-800 text-amber-300">2</kbd>
          </li>
          <li className="flex justify-between">
            <span>Toggle Shortcuts Legend</span>
            <kbd className="px-2 py-0.5 rounded bg-slate-800 text-slate-100">?</kbd>
          </li>
          <li className="flex justify-between">
            <span>Collapse Drawers</span>
            <kbd className="px-2 py-0.5 rounded bg-slate-800 text-slate-100">Esc</kbd>
          </li>
        </ul>
      </div>
    </div>
  );
};
