/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { BusItem, BusState, BoardStats } from './types';
import { BoardHeader } from './components/BoardHeader';
import { BusBoard } from './components/BusBoard';
import { QuickControls } from './components/QuickControls';
import { PWAInstallModal } from './components/PWAInstallModal';
import { CustomBusModal } from './components/CustomBusModal';
import { VoiceSettingsModal } from './components/VoiceSettingsModal';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { announceBusArrival, playArrivalChime, playDepartChime, unlockAudio, speakVoicePreview, getSavedVoiceConfig } from './utils/audio';
import { Volume2 } from 'lucide-react';

const STORAGE_KEY_BUS_BOARD = 'school_bus_board_50_v2';
const STORAGE_KEY_COUNT = 'school_bus_board_count_v2';
const STORAGE_KEY_SOUND = 'school_bus_board_sound_v2';
const STORAGE_KEY_VOICE = 'school_bus_board_voice_v2';
const STORAGE_KEY_THEME = 'school_bus_board_theme_v2';
const STORAGE_KEY_CUSTOM_BUSES = 'school_bus_board_custom_list_v2';
const STORAGE_KEY_IS_CUSTOM = 'school_bus_board_is_custom_v2';

const DEFAULT_BUS_COUNT = 50;

function createInitialBuses(count: number): BusItem[] {
  const list: BusItem[] = [];
  for (let i = 1; i <= count; i++) {
    // Provide a clean initial state (all gray)
    let state: BusState = 'not_arrived';
    let arrivedAt: string | undefined = undefined;
    let departedAt: string | undefined = undefined;

    if (i === 1) {
      state = 'arrived';
      arrivedAt = '3:15 PM';
    } else if (i === 7) {
      state = 'arrived';
      arrivedAt = '3:18 PM';
    } else if (i === 3) {
      state = 'departed';
      departedAt = '3:12 PM';
    }

    list.push({
      id: i,
      busNumber: i,
      state,
      arrivedAt,
      departedAt,
    });
  }
  return list;
}

export default function App() {
  const [totalBuses, setTotalBuses] = useState<number>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_COUNT);
      return saved ? parseInt(saved, 10) : DEFAULT_BUS_COUNT;
    } catch {
      return DEFAULT_BUS_COUNT;
    }
  });

  const [buses, setBuses] = useState<BusItem[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_BUS_BOARD);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch (e) {
      console.warn('Error reading saved buses', e);
    }
    return createInitialBuses(DEFAULT_BUS_COUNT);
  });

  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_SOUND);
      return saved !== null ? JSON.parse(saved) : true;
    } catch {
      return true;
    }
  });

  const [voiceEnabled, setVoiceEnabled] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_VOICE);
      return saved !== null ? JSON.parse(saved) : true;
    } catch {
      return true;
    }
  });

  const [lastAnnouncedBus, setLastAnnouncedBus] = useState<number | null>(null);

  const [isCustomMode, setIsCustomMode] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_IS_CUSTOM);
      return saved !== null ? JSON.parse(saved) : false;
    } catch {
      return false;
    }
  });

  const [customBusesList, setCustomBusesList] = useState<number[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_CUSTOM_BUSES);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
    }
    return [1, 9, 20];
  });

  const [isCustomModalOpen, setIsCustomModalOpen] = useState(false);
  const [isVoiceSettingsOpen, setIsVoiceSettingsOpen] = useState(false);

  const [isDarkTheme, setIsDarkTheme] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_THEME);
      return saved !== null ? JSON.parse(saved) : true;
    } catch {
      return true;
    }
  });

  const [isCleanTvMode, setIsCleanTvMode] = useState(false);
  const [isInstallModalOpen, setIsInstallModalOpen] = useState(false);
  const isOnline = useOnlineStatus();

  // Prime audio and speech synthesis on initial load
  useEffect(() => {
    unlockAudio();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const load = () => {
        const v = window.speechSynthesis.getVoices();
        if (v.length > 0) {
          const saved = localStorage.getItem('school_bus_board_selected_voice_name_v2');
          if (!saved) {
            const best = v.find(item => item.lang.startsWith('en') && (item.name.includes('Samantha') || item.name.includes('Daniel') || item.name.includes('Karen') || item.name.includes('Alex') || item.default)) || v.find(item => item.lang.startsWith('en'));
            if (best) {
              localStorage.setItem('school_bus_board_selected_voice_name_v2', best.name);
            }
          }
        }
      };
      load();
      window.speechSynthesis.addEventListener?.('voiceschanged', load);
      return () => window.speechSynthesis.removeEventListener?.('voiceschanged', load);
    }
  }, []);

  // Clear live announcement banner after 4.5 seconds (allowing 1s delay + speech time)
  useEffect(() => {
    if (lastAnnouncedBus !== null) {
      const timer = setTimeout(() => {
        setLastAnnouncedBus(null);
      }, 4500);
      return () => clearTimeout(timer);
    }
  }, [lastAnnouncedBus]);

  // Persist state
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_BUS_BOARD, JSON.stringify(buses));
    } catch (e) {
      console.warn('Error saving buses', e);
    }
  }, [buses]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_COUNT, totalBuses.toString());
    } catch (e) {
      console.warn('Error saving total buses', e);
    }
  }, [totalBuses]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_SOUND, JSON.stringify(soundEnabled));
    } catch (e) {
      console.warn('Error saving sound preference', e);
    }
  }, [soundEnabled]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_VOICE, JSON.stringify(voiceEnabled));
    } catch (e) {
      console.warn('Error saving voice preference', e);
    }
  }, [voiceEnabled]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_IS_CUSTOM, JSON.stringify(isCustomMode));
    } catch (e) {
      console.warn('Error saving isCustomMode', e);
    }
  }, [isCustomMode]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_CUSTOM_BUSES, JSON.stringify(customBusesList));
    } catch (e) {
      console.warn('Error saving customBusesList', e);
    }
  }, [customBusesList]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_THEME, JSON.stringify(isDarkTheme));
    } catch (e) {
      console.warn('Error saving theme', e);
    }
  }, [isDarkTheme]);

  // Adjust bus count if user switches between 20, 30, 40, 50 preset
  const handleChangeTotalBuses = (newCount: number) => {
    setIsCustomMode(false);
    setTotalBuses(newCount);
    setBuses(prev => {
      const existingMap = new Map(prev.map(b => [b.busNumber, b]));
      const list: BusItem[] = [];
      for (let i = 1; i <= newCount; i++) {
        const existing = existingMap.get(i);
        if (existing) {
          list.push(existing);
        } else {
          list.push({
            id: i,
            busNumber: i,
            state: 'not_arrived',
          });
        }
      }
      return list;
    });
  };

  // Switch to custom bus roster (e.g. 1, 9, 20)
  const handleApplyCustomBuses = (busNumbers: number[]) => {
    setIsCustomMode(true);
    setCustomBusesList(busNumbers);
    setTotalBuses(busNumbers.length);
    setBuses(prev => {
      const existingMap = new Map(prev.map(b => [b.busNumber, b]));
      return busNumbers.map((num) => {
        const existing = existingMap.get(num);
        if (existing) {
          return existing;
        }
        return {
          id: num,
          busNumber: num,
          state: 'not_arrived' as BusState,
        };
      });
    });
  };

  /**
   * Direct state setting triggered by gestures:
   * - 1 tap -> 'arrived' (Green) + Sound chime & Spoken Readout "BUS {num}" (only once)
   * - 2 quick taps -> 'departed' (Red)
   * - 3 quick taps -> 'not_arrived' (Gray)
   */
  const handleSetBusState = (busNumber: number, targetState: BusState) => {
    const nowTimeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    // Execute sound & speech side-effects outside of state updater to ensure exactly 1 invocation
    if (targetState === 'arrived') {
      if (soundEnabled) {
        announceBusArrival(busNumber, voiceEnabled);
      }
      setLastAnnouncedBus(busNumber);
    } else if (targetState === 'departed') {
      if (soundEnabled) {
        playDepartChime();
      }
    }

    setBuses(prev => prev.map(bus => {
      if (bus.busNumber !== busNumber) return bus;

      if (targetState === 'arrived') {
        return {
          ...bus,
          state: 'arrived',
          arrivedAt: nowTimeStr,
          departedAt: undefined,
        };
      } else if (targetState === 'departed') {
        return {
          ...bus,
          state: 'departed',
          departedAt: nowTimeStr,
        };
      } else {
        // 'not_arrived' (Gray / Reset)
        return {
          ...bus,
          state: 'not_arrived',
          arrivedAt: undefined,
          departedAt: undefined,
        };
      }
    }));
  };

  const handleTestVoice = () => {
    unlockAudio();
    playArrivalChime();
    if (voiceEnabled) {
      speakVoicePreview(getSavedVoiceConfig(), 'Bus 1');
    }
    setLastAnnouncedBus(1);
  };

  // Reset all buses to Gray for the next day
  const handleResetAll = () => {
    setBuses(prev => prev.map(b => ({
      ...b,
      state: 'not_arrived',
      arrivedAt: undefined,
      departedAt: undefined,
    })));
  };

  // Stats calculation
  const stats: BoardStats = {
    total: buses.length,
    notArrived: buses.filter(b => b.state === 'not_arrived').length,
    arrived: buses.filter(b => b.state === 'arrived').length,
    departed: buses.filter(b => b.state === 'departed').length,
  };

  return (
    <div className={`w-screen h-screen flex flex-col overflow-hidden select-none font-sans ${
      isDarkTheme ? 'bg-slate-950 text-white' : 'bg-slate-100 text-slate-900'
    }`}>
      {/* High-visibility TV Header & Color Legend for the Kids */}
      <BoardHeader
        stats={stats}
        isCleanTvMode={isCleanTvMode}
        schoolName="School Bus Dismissal Board"
        isOnline={isOnline}
        onOpenInstallModal={() => setIsInstallModalOpen(true)}
        onTestVoice={handleTestVoice}
      />

      {/* Main Bus Tiles Grid (High contrast, giant numbers for viewing on TV) */}
      <BusBoard
        buses={buses}
        onSetBusState={handleSetBusState}
        isDarkTheme={isDarkTheme}
        onOpenCustomModal={() => setIsCustomModalOpen(true)}
      />

      {/* iPad Operator Controls (Bus number quick-jump, bus count, sound, reset, TV fullscreen) */}
      <QuickControls
        totalBuses={totalBuses}
        onChangeTotalBuses={handleChangeTotalBuses}
        isCustomMode={isCustomMode}
        onOpenCustomModal={() => setIsCustomModalOpen(true)}
        onResetAll={handleResetAll}
        soundEnabled={soundEnabled}
        onToggleSound={() => setSoundEnabled(!soundEnabled)}
        voiceEnabled={voiceEnabled}
        onToggleVoice={() => setVoiceEnabled(!voiceEnabled)}
        onTestVoice={handleTestVoice}
        onOpenVoiceSettings={() => setIsVoiceSettingsOpen(true)}
        isCleanTvMode={isCleanTvMode}
        onToggleCleanTvMode={() => setIsCleanTvMode(!isCleanTvMode)}
        isDarkTheme={isDarkTheme}
        onToggleTheme={() => setIsDarkTheme(!isDarkTheme)}
        onSetBusState={handleSetBusState}
        onOpenInstallModal={() => setIsInstallModalOpen(true)}
      />

      {/* Custom Bus Roster Selection Modal */}
      <CustomBusModal
        isOpen={isCustomModalOpen}
        onClose={() => setIsCustomModalOpen(false)}
        currentCustomBuses={customBusesList}
        onApplyCustomBuses={handleApplyCustomBuses}
      />

      {/* Voice Selection & Speed/Pitch Settings Modal */}
      <VoiceSettingsModal
        isOpen={isVoiceSettingsOpen}
        onClose={() => setIsVoiceSettingsOpen(false)}
      />

      {/* Real-time Visual Audio Announcement Toast on TV / Screen */}
      {lastAnnouncedBus !== null && (
        <div 
          className="fixed top-20 right-4 sm:right-8 z-50 flex items-center gap-3 px-4 py-3 rounded-2xl bg-emerald-600 text-white font-bold shadow-2xl shadow-emerald-950/80 border-2 border-emerald-300 animate-bounce"
          role="status"
          aria-live="polite"
        >
          <div className="w-9 h-9 rounded-full bg-emerald-800 flex items-center justify-center shrink-0">
            <Volume2 className="w-5 h-5 text-emerald-200 animate-pulse" />
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-wider text-emerald-100 font-extrabold leading-none">
              {voiceEnabled ? 'Chime + Voice Announcement' : 'Arrival Chime (Ping Only)'}
            </div>
            <div className="text-xl font-black tracking-wide font-mono leading-tight">
              BUS {lastAnnouncedBus} ARRIVED
            </div>
          </div>
        </div>
      )}

      {/* iPad Installation & Offline Guide Modal */}
      <PWAInstallModal
        isOpen={isInstallModalOpen}
        onClose={() => setIsInstallModalOpen(false)}
        isOnline={isOnline}
      />

      {/* Non-intrusive offline indicator if iPad disconnects from Wi-Fi */}
      {!isOnline && (
        <div 
          onClick={() => setIsInstallModalOpen(true)}
          className="fixed bottom-14 left-4 z-40 flex items-center gap-2 px-3 py-1.5 rounded-xl bg-amber-500 text-slate-950 font-bold text-xs shadow-lg cursor-pointer hover:bg-amber-400 transition-colors"
        >
          <span className="w-2.5 h-2.5 rounded-full bg-slate-950 animate-ping"></span>
          <span>Offline Mode — All bus changes saved locally on iPad</span>
        </div>
      )}
    </div>
  );
}
