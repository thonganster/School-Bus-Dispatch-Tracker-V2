import React, { useState, useEffect } from 'react';
import { 
  X, 
  Check, 
  SlidersHorizontal, 
  ArrowUpDown, 
  Trash2, 
  RotateCcw, 
  CheckSquare, 
  Square,
  BusFront,
  Sparkles
} from 'lucide-react';

interface CustomBusModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentCustomBuses: number[];
  onApplyCustomBuses: (busNumbers: number[]) => void;
}

export const CustomBusModal: React.FC<CustomBusModalProps> = ({
  isOpen,
  onClose,
  currentCustomBuses,
  onApplyCustomBuses,
}) => {
  // Input string for comma/space separated numbers (e.g. "1, 9, 20")
  const [inputText, setInputText] = useState('');
  // Set of selected bus numbers
  const [selectedBuses, setSelectedBuses] = useState<number[]>([]);
  // Whether to sort numerically or preserve manual order
  const [isSorted, setIsSorted] = useState(true);
  const [maxGridNumber, setMaxGridNumber] = useState(60);

  // Sync state when modal opens
  useEffect(() => {
    if (isOpen) {
      const initial = currentCustomBuses.length > 0 ? currentCustomBuses : [1, 9, 20];
      setSelectedBuses(initial);
      setInputText(initial.join(', '));
      // Adjust grid size to accommodate higher numbers if any
      const maxInList = Math.max(...initial, 60);
      setMaxGridNumber(Math.max(60, Math.ceil(maxInList / 10) * 10));
    }
  }, [isOpen, currentCustomBuses]);

  if (!isOpen) return null;

  // Parse text input into unique valid positive integers
  const parseNumbersFromText = (text: string): number[] => {
    const rawTokens = text.split(/[\s,;+]+/).filter(Boolean);
    const result: number[] = [];
    for (const token of rawTokens) {
      const parsed = parseInt(token, 10);
      if (!isNaN(parsed) && parsed > 0 && parsed <= 999 && !result.includes(parsed)) {
        result.push(parsed);
      }
    }
    return isSorted ? result.sort((a, b) => a - b) : result;
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setInputText(val);
    const parsed = parseNumbersFromText(val);
    setSelectedBuses(parsed);
  };

  const toggleBusNumber = (num: number) => {
    let next: number[];
    if (selectedBuses.includes(num)) {
      next = selectedBuses.filter(n => n !== num);
    } else {
      next = isSorted ? [...selectedBuses, num].sort((a, b) => a - b) : [...selectedBuses, num];
    }
    setSelectedBuses(next);
    setInputText(next.join(', '));
  };

  const handleApply = () => {
    const parsed = parseNumbersFromText(inputText);
    if (parsed.length === 0) {
      // Default fallback if emptied
      onApplyCustomBuses([1, 2, 3, 4, 5]);
    } else {
      onApplyCustomBuses(parsed);
    }
    onClose();
  };

  const handleQuickPreset = (numbers: number[]) => {
    const next = isSorted ? [...numbers].sort((a, b) => a - b) : numbers;
    setSelectedBuses(next);
    setInputText(next.join(', '));
  };

  const handleClearAll = () => {
    setSelectedBuses([]);
    setInputText('');
  };

  const handleToggleSort = () => {
    const newSorted = !isSorted;
    setIsSorted(newSorted);
    if (newSorted) {
      const sorted = [...selectedBuses].sort((a, b) => a - b);
      setSelectedBuses(sorted);
      setInputText(sorted.join(', '));
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/80 backdrop-blur-sm animate-in fade-in select-none">
      <div 
        className="w-full max-w-2xl bg-slate-900 border border-slate-700 rounded-3xl shadow-2xl flex flex-col max-h-[92vh] overflow-hidden text-white"
        role="dialog"
        aria-modal="true"
        aria-labelledby="custom-bus-title"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-slate-800 bg-slate-950/60">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center justify-center">
              <SlidersHorizontal className="w-5 h-5" />
            </div>
            <div>
              <h2 id="custom-bus-title" className="text-base sm:text-lg font-black tracking-tight flex items-center gap-2">
                Custom Bus Roster
              </h2>
              <p className="text-xs text-slate-400">
                Display only the buses running today (non-sequential or specific routes)
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
            title="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-4">
          {/* Text Input Row */}
          <div className="bg-slate-950/70 p-3.5 rounded-2xl border border-slate-800 space-y-2">
            <label className="text-xs font-bold text-amber-400 flex items-center justify-between">
              <span>Type or Paste Bus Numbers (e.g. 1, 9, 20, 35)</span>
              <span className="font-mono text-emerald-400 bg-emerald-950/80 px-2 py-0.5 rounded-md border border-emerald-800/60">
                {selectedBuses.length} {selectedBuses.length === 1 ? 'Bus' : 'Buses'} Selected
              </span>
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={inputText}
                onChange={handleInputChange}
                placeholder="e.g. 1, 9, 20, 24, 38..."
                className="flex-1 bg-slate-800 border border-slate-700 focus:border-amber-400 rounded-xl px-3.5 py-2.5 text-white font-mono text-sm placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-400/40"
              />
              <button
                type="button"
                onClick={handleToggleSort}
                className={`px-3 py-2.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-colors ${
                  isSorted 
                    ? 'bg-slate-800 border-slate-700 text-amber-300' 
                    : 'bg-slate-800/60 border-slate-700 text-slate-400'
                }`}
                title={isSorted ? 'Numbers are sorted in ascending order' : 'Preserving custom entered order'}
              >
                <ArrowUpDown className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{isSorted ? 'Sorted 1→9' : 'Input Order'}</span>
              </button>
            </div>
          </div>

          {/* Quick Preset Buttons */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="text-xs font-bold text-slate-400 mr-1">Quick Presets:</span>
            <button
              type="button"
              onClick={() => handleQuickPreset([1, 9, 20])}
              className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-300"
            >
              Example (1, 9, 20)
            </button>
            <button
              type="button"
              onClick={() => handleQuickPreset(Array.from({ length: 15 }, (_, i) => i + 1))}
              className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-300"
            >
              1 to 15
            </button>
            <button
              type="button"
              onClick={() => handleQuickPreset(Array.from({ length: 25 }, (_, i) => i + 1))}
              className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-300"
            >
              1 to 25
            </button>
            <button
              type="button"
              onClick={() => handleQuickPreset(Array.from({ length: 40 }, (_, i) => i + 1))}
              className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-300"
            >
              1 to 40
            </button>
            <button
              type="button"
              onClick={handleClearAll}
              className="px-2.5 py-1 rounded-lg bg-rose-950/40 hover:bg-rose-900/60 border border-rose-800/60 text-xs font-bold text-rose-300 flex items-center gap-1 ml-auto"
            >
              <Trash2 className="w-3 h-3" />
              Clear
            </button>
          </div>

          {/* Quick Tap Multi-Select Number Grid */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-300">
                Tap to Toggle Numbers (1 to {maxGridNumber}):
              </span>
              <button
                type="button"
                onClick={() => setMaxGridNumber(prev => Math.min(100, prev + 20))}
                className="text-[11px] text-amber-400 hover:underline font-semibold"
              >
                + More numbers
              </button>
            </div>
            
            <div className="grid grid-cols-6 sm:grid-cols-10 gap-1.5 p-3 rounded-2xl bg-slate-950/80 border border-slate-800 max-h-56 overflow-y-auto">
              {Array.from({ length: maxGridNumber }, (_, i) => i + 1).map((num) => {
                const isSelected = selectedBuses.includes(num);
                return (
                  <button
                    key={num}
                    type="button"
                    onClick={() => toggleBusNumber(num)}
                    className={`py-2 rounded-xl text-xs font-mono font-bold transition-all ${
                      isSelected
                        ? 'bg-emerald-600 text-white font-extrabold shadow-sm ring-1 ring-emerald-400 scale-[1.03]'
                        : 'bg-slate-800/80 text-slate-400 hover:bg-slate-700 hover:text-white'
                    }`}
                  >
                    {num}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Live Preview of Selected Buses */}
          <div className="p-3 rounded-xl bg-slate-800/50 border border-slate-700/60 text-xs flex items-center justify-between">
            <div className="flex items-center gap-2">
              <BusFront className="w-4 h-4 text-amber-400 shrink-0" />
              <span className="text-slate-300">
                Board will display: <span className="text-white font-bold font-mono">{selectedBuses.length > 0 ? selectedBuses.join(', ') : 'None'}</span>
              </span>
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-end gap-3 px-5 sm:px-6 py-4 border-t border-slate-800 bg-slate-950/60">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 font-semibold text-xs transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleApply}
            className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs transition-colors shadow-lg shadow-emerald-950/50 flex items-center gap-1.5"
          >
            <Check className="w-4 h-4" />
            Apply to Board ({selectedBuses.length} Buses)
          </button>
        </div>
      </div>
    </div>
  );
};
