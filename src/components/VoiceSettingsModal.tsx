import React, { useState, useEffect } from 'react';
import { 
  X, 
  Volume2, 
  Play, 
  RotateCcw, 
  Check, 
  Sliders, 
  Sparkles,
  Globe
} from 'lucide-react';
import { 
  getAvailableVoices, 
  getSavedVoiceConfig, 
  saveVoiceConfig, 
  speakVoicePreview,
  VoiceConfig 
} from '../utils/audio';

interface VoiceSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onVoiceChanged?: (config: VoiceConfig) => void;
}

export const VoiceSettingsModal: React.FC<VoiceSettingsModalProps> = ({
  isOpen,
  onClose,
  onVoiceChanged,
}) => {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoiceName, setSelectedVoiceName] = useState<string>('');
  const [rate, setRate] = useState<number>(0.95);
  const [pitch, setPitch] = useState<number>(1.05);
  const [showAllLanguages, setShowAllLanguages] = useState<boolean>(false);
  const [isPlayingPreview, setIsPlayingPreview] = useState<boolean>(false);

  // Load voices and saved preferences when opening
  useEffect(() => {
    if (!isOpen) return;

    const saved = getSavedVoiceConfig();
    setSelectedVoiceName(saved.voiceName);
    setRate(saved.rate);
    setPitch(saved.pitch);

    const updateVoices = () => {
      const v = getAvailableVoices();
      setVoices(v);
      // If no voice is saved yet, find the current default active voice
      if (!saved.voiceName && v.length > 0) {
        const preferred = v.find(item => 
          item.lang.startsWith('en') && 
          (item.name.includes('Samantha') || 
           item.name.includes('Karen') || 
           item.name.includes('Daniel') || 
           item.name.includes('Alex') ||
           item.name.includes('Google US English') ||
           item.name.includes('Natural'))
        ) || v.find(item => item.lang.startsWith('en')) || v[0];
        if (preferred) {
          setSelectedVoiceName(preferred.name);
        }
      }
    };

    updateVoices();

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.onvoiceschanged = updateVoices;
    }
  }, [isOpen]);

  if (!isOpen) return null;

  // Filter voices: default to English voices for clarity, with a toggle for all languages
  const filteredVoices = voices.filter(v => {
    if (showAllLanguages) return true;
    return v.lang.toLowerCase().startsWith('en');
  });

  const handleTestSpeech = (voiceName: string = selectedVoiceName, customRate: number = rate, customPitch: number = pitch) => {
    setIsPlayingPreview(true);
    speakVoicePreview({ voiceName, rate: customRate, pitch: customPitch }, 'Bus 1');
    setTimeout(() => {
      setIsPlayingPreview(false);
    }, 1200);
  };

  const handleSave = () => {
    const config: VoiceConfig = {
      voiceName: selectedVoiceName,
      rate,
      pitch,
    };
    saveVoiceConfig(config);
    if (onVoiceChanged) {
      onVoiceChanged(config);
    }
    onClose();
  };

  const handleResetDefaults = () => {
    const defaultConfig: VoiceConfig = {
      voiceName: '',
      rate: 0.95,
      pitch: 1.05,
    };
    setSelectedVoiceName('');
    setRate(0.95);
    setPitch(1.05);
    saveVoiceConfig(defaultConfig);
    if (onVoiceChanged) {
      onVoiceChanged(defaultConfig);
    }
    handleTestSpeech('', 0.95, 1.05);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/80 backdrop-blur-sm animate-in fade-in select-none">
      <div 
        className="w-full max-w-xl bg-slate-900 border border-slate-700 rounded-3xl shadow-2xl flex flex-col max-h-[92vh] overflow-hidden text-white"
        role="dialog"
        aria-modal="true"
        aria-labelledby="voice-settings-title"
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-slate-800 bg-slate-950/60">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center justify-center shadow-inner">
              <Volume2 className="w-5 h-5" />
            </div>
            <div>
              <h2 id="voice-settings-title" className="text-base sm:text-lg font-black tracking-tight flex items-center gap-2">
                Announcement Voice
              </h2>
              <p className="text-xs text-slate-400">
                Change voice accent, speaking speed, and pitch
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
        <div className="p-4 sm:p-6 overflow-y-auto space-y-5">
          {/* Voice Selection List */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-amber-400">
                Select Voice ({filteredVoices.length} Available)
              </label>
              <button
                type="button"
                onClick={() => setShowAllLanguages(!showAllLanguages)}
                className="text-[11px] text-slate-400 hover:text-white flex items-center gap-1 font-semibold"
              >
                <Globe className="w-3 h-3" />
                <span>{showAllLanguages ? 'Show English Only' : 'Show All Languages'}</span>
              </button>
            </div>

            {filteredVoices.length === 0 ? (
              <div className="p-4 rounded-2xl bg-slate-950/60 border border-slate-800 text-center text-xs text-slate-400">
                Loading available voices from your device...
              </div>
            ) : (
              <div className="max-h-52 overflow-y-auto rounded-2xl bg-slate-950/70 border border-slate-800 divide-y divide-slate-800/60">
                {filteredVoices.map((v) => {
                  const isSelected = selectedVoiceName === v.name;
                  return (
                    <div
                      key={v.name}
                      onClick={() => setSelectedVoiceName(v.name)}
                      className={`flex items-center justify-between p-2.5 sm:px-3.5 cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-emerald-950/60 text-emerald-300'
                          : 'hover:bg-slate-800/50 text-slate-200'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0 pr-2">
                        <div className={`w-2 h-2 rounded-full shrink-0 ${isSelected ? 'bg-emerald-400' : 'bg-transparent'}`} />
                        <div className="truncate">
                          <span className="font-bold text-xs truncate block">{v.name}</span>
                          <span className="text-[10px] text-slate-500 font-mono">{v.lang}</span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedVoiceName(v.name);
                          handleTestSpeech(v.name);
                        }}
                        className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-bold text-amber-300 flex items-center gap-1 shrink-0 transition-colors"
                        title={`Listen to sample in ${v.name}`}
                      >
                        <Play className="w-2.5 h-2.5 fill-current" />
                        <span>Hear</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Speed / Rate Slider & Presets */}
          <div className="bg-slate-950/60 p-4 rounded-2xl border border-slate-800 space-y-2.5">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="text-slate-300">Speaking Speed</span>
              <span className="font-mono text-amber-400 bg-slate-800 px-2 py-0.5 rounded-md">
                {rate.toFixed(2)}x
              </span>
            </div>
            <input
              type="range"
              min="0.75"
              max="1.3"
              step="0.05"
              value={rate}
              onChange={(e) => setRate(parseFloat(e.target.value))}
              className="w-full accent-amber-400 cursor-pointer"
            />
            <div className="flex items-center justify-between gap-1.5 pt-1">
              {[
                { label: 'Slow (0.8x)', val: 0.8 },
                { label: 'Normal (0.95x)', val: 0.95 },
                { label: 'Brisk (1.1x)', val: 1.1 },
                { label: 'Fast (1.25x)', val: 1.25 },
              ].map(preset => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => setRate(preset.val)}
                  className={`flex-1 py-1 rounded-lg text-[10px] font-bold transition-colors ${
                    Math.abs(rate - preset.val) < 0.04
                      ? 'bg-amber-500 text-slate-950 font-black'
                      : 'bg-slate-800 hover:bg-slate-700 text-slate-400'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          {/* Pitch Slider & Presets */}
          <div className="bg-slate-950/60 p-4 rounded-2xl border border-slate-800 space-y-2.5">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="text-slate-300">Voice Pitch</span>
              <span className="font-mono text-amber-400 bg-slate-800 px-2 py-0.5 rounded-md">
                {pitch.toFixed(2)}
              </span>
            </div>
            <input
              type="range"
              min="0.8"
              max="1.3"
              step="0.05"
              value={pitch}
              onChange={(e) => setPitch(parseFloat(e.target.value))}
              className="w-full accent-amber-400 cursor-pointer"
            />
            <div className="flex items-center justify-between gap-1.5 pt-1">
              {[
                { label: 'Deep (0.85)', val: 0.85 },
                { label: 'Natural (1.05)', val: 1.05 },
                { label: 'High (1.2)', val: 1.2 },
              ].map(preset => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => setPitch(preset.val)}
                  className={`flex-1 py-1 rounded-lg text-[10px] font-bold transition-colors ${
                    Math.abs(pitch - preset.val) < 0.04
                      ? 'bg-amber-500 text-slate-950 font-black'
                      : 'bg-slate-800 hover:bg-slate-700 text-slate-400'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          {/* Live Test Bar */}
          <div className="p-3.5 rounded-2xl bg-emerald-950/40 border border-emerald-500/40 flex items-center justify-between gap-3">
            <div>
              <span className="text-xs font-bold text-emerald-200 block">Preview Announcement:</span>
              <span className="text-[11px] text-emerald-400/80 font-mono">Will announce "BUS 1"</span>
            </div>
            <button
              type="button"
              onClick={() => handleTestSpeech()}
              className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs shadow-md flex items-center gap-1.5 transition-transform active:scale-95"
            >
              <Play className="w-3 h-3 fill-current" />
              <span>{isPlayingPreview ? 'Speaking...' : 'Test "Bus 1"'}</span>
            </button>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-t border-slate-800 bg-slate-950/60">
          <button
            type="button"
            onClick={handleResetDefaults}
            className="px-3 py-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 text-xs font-semibold flex items-center gap-1 transition-colors"
            title="Reset voice and pitch to original defaults"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Default</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 font-semibold text-xs transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs transition-colors shadow-lg shadow-emerald-950/50 flex items-center gap-1.5"
            >
              <Check className="w-4 h-4" />
              Save Voice
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
