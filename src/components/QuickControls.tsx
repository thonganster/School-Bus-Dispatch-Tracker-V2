import React, { useState } from 'react';
import { 
  RotateCcw, 
  Volume2, 
  VolumeX, 
  Maximize2, 
  Settings2, 
  Tv, 
  Sun, 
  Moon, 
  Search, 
  CheckCircle2, 
  X, 
  Tablet,
  Check,
  Megaphone,
  SlidersHorizontal,
  Settings
} from 'lucide-react';
import { BusState } from '../types';
import { unlockAudio } from '../utils/audio';

interface QuickControlsProps {
  totalBuses: number;
  onChangeTotalBuses: (count: number) => void;
  isCustomMode: boolean;
  onOpenCustomModal: () => void;
  onResetAll: () => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  voiceEnabled: boolean;
  onToggleVoice: () => void;
  onTestVoice?: () => void;
  onOpenVoiceSettings?: () => void;
  isCleanTvMode: boolean;
  onToggleCleanTvMode: () => void;
  isDarkTheme: boolean;
  onToggleTheme: () => void;
  onSetBusState: (busNumber: number, state: BusState) => void;
  onOpenInstallModal?: () => void;
}

export const QuickControls: React.FC<QuickControlsProps> = ({
  totalBuses,
  onChangeTotalBuses,
  isCustomMode,
  onOpenCustomModal,
  onResetAll,
  soundEnabled,
  onToggleSound,
  voiceEnabled,
  onToggleVoice,
  onTestVoice,
  onOpenVoiceSettings,
  isCleanTvMode,
  onToggleCleanTvMode,
  isDarkTheme,
  onToggleTheme,
  onSetBusState,
  onOpenInstallModal,
}) => {
  const [quickInput, setQuickInput] = useState('');
  const [showConfirmReset, setShowConfirmReset] = useState(false);

  const handleQuickSet = (targetState: BusState) => {
    unlockAudio();
    const num = parseInt(quickInput, 10);
    if (!isNaN(num) && num >= 1 && num <= 999) {
      onSetBusState(num, targetState);
      setQuickInput('');
    }
  };

  const handleQuickSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    unlockAudio();
    handleQuickSet('arrived');
  };

  const toggleFullScreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  };

  return (
    <div className="w-full bg-slate-950 text-white px-3 sm:px-6 py-2 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs select-none">
      {/* Left: Quick bus number input for teacher on iPad */}
      <div className="flex items-center gap-2">
        <form onSubmit={handleQuickSubmit} className="flex items-center gap-1.5">
          <input
            id="quick-bus-input"
            type="number"
            min={1}
            max={totalBuses}
            placeholder="Bus #"
            value={quickInput}
            onChange={(e) => setQuickInput(e.target.value)}
            className="w-18 sm:w-20 px-2.5 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-amber-300 font-bold placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500 text-xs text-center"
          />
          <button
            type="button"
            onClick={() => handleQuickSet('arrived')}
            className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs transition-colors shadow-sm flex items-center gap-1"
            title="Mark Arrived (Green + Voice 'Bus #')"
          >
            <Check className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Green</span>
          </button>
          <button
            type="button"
            onClick={() => handleQuickSet('departed')}
            className="px-2.5 py-1.5 rounded-lg bg-rose-700 hover:bg-rose-600 text-white font-extrabold text-xs transition-colors shadow-sm flex items-center gap-1"
            title="Mark Left (Red)"
          >
            <X className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Red</span>
          </button>
          <button
            type="button"
            onClick={() => handleQuickSet('not_arrived')}
            className="px-2 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs transition-colors shadow-sm"
            title="Reset to Gray"
          >
            Gray
          </button>
        </form>

        {/* Bus Count Selectors */}
        <div className="flex items-center gap-1 bg-slate-900 border border-slate-800 p-0.5 rounded-lg text-[11px] font-semibold">
          <span className="hidden md:inline text-slate-400 px-1.5">Buses:</span>
          {[20, 30, 40, 50].map((count) => (
            <button
              key={count}
              type="button"
              onClick={() => onChangeTotalBuses(count)}
              className={`px-2 py-1 rounded-md transition-colors ${
                !isCustomMode && totalBuses === count
                  ? 'bg-amber-500 text-slate-950 font-bold'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {count}
            </button>
          ))}
          <button
            type="button"
            onClick={onOpenCustomModal}
            className={`px-2.5 py-1 rounded-md transition-colors flex items-center gap-1 ${
              isCustomMode
                ? 'bg-amber-500 text-slate-950 font-bold'
                : 'text-slate-400 hover:text-white'
            }`}
            title="Select custom buses running today (e.g. 1, 9, 20)"
          >
            <SlidersHorizontal className="w-3 h-3" />
            <span>Custom{isCustomMode ? ` (${totalBuses})` : ''}</span>
          </button>
        </div>
      </div>

      {/* Right: iPad Action controls */}
      <div className="flex items-center gap-2">
        {/* Reset Confirmation */}
        {showConfirmReset ? (
          <div className="flex items-center gap-1 bg-rose-950/80 border border-rose-600/60 p-1 rounded-lg">
            <span className="text-[11px] text-rose-200 px-1 font-semibold">Reset all to Gray?</span>
            <button
              onClick={() => {
                onResetAll();
                setShowConfirmReset(false);
              }}
              className="px-2 py-1 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded text-[11px]"
            >
              Yes
            </button>
            <button
              onClick={() => setShowConfirmReset(false)}
              className="px-2 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded text-[11px]"
            >
              Cancel
            </button>
          </div>
        ) : (
          <button
            id="reset-all-buses-btn"
            onClick={() => setShowConfirmReset(true)}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-rose-950/40 text-slate-300 hover:text-rose-200 border border-slate-800 hover:border-rose-800/40 transition-colors"
            title="Reset all buses back to Gray for the next day"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Reset Day</span>
          </button>
        )}

        {/* Audio chime & Voice announcement controls */}
        <div className="flex items-center gap-1.5 bg-slate-900 border border-slate-800 p-0.5 rounded-xl">
          {/* Main Sound / Chime Ping toggle */}
          <button
            id="sound-toggle-btn"
            type="button"
            onClick={() => {
              unlockAudio();
              onToggleSound();
            }}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
              soundEnabled
                ? 'bg-slate-800 text-amber-400 border border-slate-700'
                : 'bg-slate-950/60 text-slate-500 hover:text-slate-400 border border-slate-800'
            }`}
            title={soundEnabled ? 'Arrival chime ping is ON' : 'All sounds are MUTED'}
          >
            {soundEnabled ? <Volume2 className="w-3.5 h-3.5 text-amber-400" /> : <VolumeX className="w-3.5 h-3.5 text-slate-500" />}
            <span className="hidden md:inline">{soundEnabled ? 'Sound ON' : 'Muted'}</span>
          </button>

          {/* Dedicated Voice Readout Toggle: Turns off voice only, keeping the chime ping */}
          <button
            id="voice-toggle-btn"
            type="button"
            onClick={() => {
              unlockAudio();
              onToggleVoice();
            }}
            disabled={!soundEnabled}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
              !soundEnabled
                ? 'opacity-40 cursor-not-allowed text-slate-500 border border-slate-800'
                : voiceEnabled
                ? 'bg-emerald-950 text-emerald-300 border border-emerald-500/60 shadow-sm'
                : 'bg-amber-950/40 text-amber-300 border border-amber-600/50 hover:bg-amber-900/50'
            }`}
            title={
              !soundEnabled
                ? 'Turn sound on to enable voice'
                : voiceEnabled
                ? 'Voice Readout is ON (Speaks "BUS #" on tap). Click to turn off voice while keeping the chime ping sound!'
                : 'Voice Readout is OFF (Ping sound still plays on tap!). Click to turn voice announcements back on.'
            }
          >
            <Megaphone className={`w-3.5 h-3.5 ${voiceEnabled ? 'text-emerald-400' : 'text-amber-400'}`} />
            <span>{voiceEnabled ? 'Voice: ON' : 'Voice: OFF (Ping Only)'}</span>
          </button>

          {/* Voice Settings Modal Link */}
          {soundEnabled && onOpenVoiceSettings && (
            <button
              type="button"
              onClick={() => {
                unlockAudio();
                onOpenVoiceSettings();
              }}
              className="px-2 py-1.5 rounded-lg text-xs font-semibold text-slate-300 hover:text-white hover:bg-slate-800 border border-transparent hover:border-slate-700 flex items-center gap-1 transition-colors"
              title="Change Voice Accent, Speed & Pitch"
            >
              <Settings className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden sm:inline">Settings</span>
            </button>
          )}

          {/* Test Chime / Voice */}
          {soundEnabled && onTestVoice && (
            <button
              type="button"
              onClick={() => {
                unlockAudio();
                onTestVoice();
              }}
              className="px-2.5 py-1.5 rounded-lg text-xs font-bold text-amber-300 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 transition-colors flex items-center gap-1"
              title={voiceEnabled ? 'Test Chime Ping + Voice ("Bus 1")' : 'Test Chime Ping Sound (Voice is OFF)'}
            >
              <Volume2 className="w-3 h-3 text-amber-400" />
              <span>Test</span>
            </button>
          )}
        </div>

        {/* Dark/Light TV theme toggle */}
        <button
          onClick={onToggleTheme}
          className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800 transition-colors"
          title="Toggle High-Contrast Dark / Light Theme"
        >
          {isDarkTheme ? <Sun className="w-4 h-4 text-amber-300" /> : <Moon className="w-4 h-4 text-slate-300" />}
        </button>

        {/* iPad Offline App / Install Guide */}
        {onOpenInstallModal && (
          <button
            id="open-pwa-modal-btn"
            onClick={onOpenInstallModal}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-700/80 hover:bg-emerald-600 text-white border border-emerald-500/50 font-bold transition-colors"
            title="Install as offline app on iPad"
          >
            <Tablet className="w-3.5 h-3.5 text-amber-300" />
            <span className="hidden sm:inline">Offline iPad App</span>
          </button>
        )}

        {/* Fullscreen TV Mode */}
        <button
          id="fullscreen-tv-btn"
          onClick={toggleFullScreen}
          className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-800 transition-colors"
          title="Toggle Fullscreen for TV display"
        >
          <Maximize2 className="w-3.5 h-3.5 text-sky-400" />
          <span className="hidden lg:inline">Fullscreen TV</span>
        </button>
      </div>
    </div>
  );
};

