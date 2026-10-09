/**
 * Web Audio API synthesizer & Speech Synthesis announcer for iPad bus terminal feedback.
 * No external audio files needed; works reliably on iPad iOS Safari and all modern browsers.
 */

let audioCtx: AudioContext | null = null;
let cachedVoices: SpeechSynthesisVoice[] = [];
let isSpeechUnlocked = false;
let activeUtterance: SpeechSynthesisUtterance | null = null;

// Initialize iOS audioSession if supported (Safari 16.4+ / iPadOS)
if (typeof navigator !== 'undefined' && 'audioSession' in navigator) {
  try {
    (navigator as unknown as { audioSession: { type: string } }).audioSession.type = 'playback';
  } catch {
    // Ignore unsupported environments
  }
}

// Fallback HTML5 audio instances synthesized with identical chime tones
let fallbackArrivalAudio: HTMLAudioElement | null = null;
let fallbackDepartAudio: HTMLAudioElement | null = null;

/**
 * Generates an in-memory WAV Blob URL for an exact multi-tone chime.
 * Acts as an instant fail-safe if iOS Web Audio enters an 'interrupted' state.
 */
function createChimeWavBlobUrl(
  notes: Array<{ freq: number; start: number; duration: number }>,
  totalDuration: number,
  peakGain: number = 0.28
): string {
  if (typeof window === 'undefined') return '';
  try {
    const sampleRate = 22050;
    const numSamples = Math.ceil(totalDuration * sampleRate);
    const wavBytes = new Uint8Array(44 + numSamples * 2);
    const view = new DataView(wavBytes.buffer);

    const writeStr = (offset: number, str: string) => {
      for (let i = 0; i < str.length; i++) {
        view.setUint8(offset + i, str.charCodeAt(i));
      }
    };

    // RIFF header
    writeStr(0, 'RIFF');
    view.setUint32(4, 36 + numSamples * 2, true);
    writeStr(8, 'WAVE');
    writeStr(12, 'fmt ');
    view.setUint32(16, 16, true); // PCM chunk size
    view.setUint16(20, 1, true); // format = 1 (PCM)
    view.setUint16(22, 1, true); // mono
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true); // byte rate
    view.setUint16(32, 2, true); // block align
    view.setUint16(34, 16, true); // 16 bits
    writeStr(36, 'data');
    view.setUint32(40, numSamples * 2, true);

    // Synthesize sine tones with smooth attack & exponential decay
    for (let i = 0; i < numSamples; i++) {
      const t = i / sampleRate;
      let sample = 0;
      for (const n of notes) {
        if (t >= n.start && t < n.start + n.duration) {
          const noteT = t - n.start;
          let env = 0;
          if (noteT < 0.03) {
            env = (noteT / 0.03) * peakGain;
          } else {
            const decay = (noteT - 0.03) / (n.duration - 0.03);
            env = peakGain * Math.exp(-decay * 5.2);
          }
          sample += Math.sin(2 * Math.PI * n.freq * noteT) * env;
        }
      }
      sample = Math.max(-1, Math.min(1, sample));
      view.setInt16(44 + i * 2, Math.round(sample * 32767), true);
    }

    const blob = new Blob([wavBytes], { type: 'audio/wav' });
    return URL.createObjectURL(blob);
  } catch (err) {
    console.warn('Could not create chime WAV Blob URL:', err);
    return '';
  }
}

function initFallbackAudios() {
  if (typeof window === 'undefined') return;
  try {
    if (!fallbackArrivalAudio) {
      const url = createChimeWavBlobUrl(
        [
          { freq: 659.25, start: 0.0, duration: 0.45 }, // E5
          { freq: 830.61, start: 0.16, duration: 0.45 }, // G#5
          { freq: 987.77, start: 0.32, duration: 0.45 }, // B5
        ],
        0.85,
        0.28
      );
      if (url) {
        fallbackArrivalAudio = new Audio(url);
        fallbackArrivalAudio.preload = 'auto';
      }
    }
    if (!fallbackDepartAudio) {
      const url = createChimeWavBlobUrl(
        [
          { freq: 293.66, start: 0.0, duration: 0.5 }, // D4
          { freq: 440.0, start: 0.18, duration: 0.5 }, // A4
        ],
        0.75,
        0.24
      );
      if (url) {
        fallbackDepartAudio = new Audio(url);
        fallbackDepartAudio.preload = 'auto';
      }
    }
  } catch (e) {
    console.warn('Fallback audio init error:', e);
  }
}

function playFallbackArrival() {
  try {
    initFallbackAudios();
    if (fallbackArrivalAudio) {
      fallbackArrivalAudio.currentTime = 0;
      fallbackArrivalAudio.play().catch(() => {});
    }
  } catch {}
}

function playFallbackDepart() {
  try {
    initFallbackAudios();
    if (fallbackDepartAudio) {
      fallbackDepartAudio.currentTime = 0;
      fallbackDepartAudio.play().catch(() => {});
    }
  } catch {}
}

// Pre-init fallback audios on browser load
if (typeof window !== 'undefined') {
  initFallbackAudios();
}

// Initialize and listen to voiceschanged event safely across all browsers
if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  try {
    const loadVoices = () => {
      const v = window.speechSynthesis.getVoices();
      if (v && v.length > 0) {
        cachedVoices = v;
      }
    };
    loadVoices();
    window.speechSynthesis.addEventListener('voiceschanged', loadVoices);
    // Polling voices for iOS Safari which populates them asynchronously
    setTimeout(loadVoices, 100);
    setTimeout(loadVoices, 400);
    setTimeout(loadVoices, 1200);
  } catch {
    // Ignore environments where speechSynthesis is restricted
  }
}

/**
 * Returns a healthy AudioContext instance.
 * Automatically recovers from iOS Safari 'interrupted' or 'closed' states
 * when switching between apps or returning from the background.
 */
export function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioContextClass) return null;

  // On iOS Safari, switching to another app transitions AudioContext to 'interrupted'.
  // If interrupted or closed, discard the dead context so a fresh one is created.
  if (audioCtx && (audioCtx.state === 'closed' || (audioCtx.state as string) === 'interrupted')) {
    try {
      audioCtx.close().catch(() => {});
    } catch {}
    audioCtx = null;
  }

  if (!audioCtx) {
    try {
      audioCtx = new AudioContextClass();
    } catch (e) {
      console.warn('Failed creating AudioContext:', e);
      return null;
    }
  }

  // Attempt resume if not currently running
  if (audioCtx && audioCtx.state !== 'running') {
    audioCtx.resume().catch(() => {});
  }

  return audioCtx;
}

/**
 * Prime and unlock audio context & speech synthesis during direct user gesture (tap/touch)
 * Crucial for deployed domains (like Vercel) and iOS Safari where browser autoplay policies require gesture activation.
 */
export function unlockAudio() {
  try {
    // 1. Ensure iOS audioSession is set to playback mode
    if (typeof navigator !== 'undefined' && 'audioSession' in navigator) {
      try {
        (navigator as unknown as { audioSession: { type: string } }).audioSession.type = 'playback';
      } catch {}
    }

    // 2. Pre-load/warm up fallback audio elements
    initFallbackAudios();
    if (fallbackArrivalAudio) {
      fallbackArrivalAudio.load();
    }
    if (fallbackDepartAudio) {
      fallbackDepartAudio.load();
    }

    // 3. Ensure healthy Web Audio Context and wake the hardware with a 1-sample silent buffer
    const ctx = getAudioContext();
    if (ctx) {
      if (ctx.state !== 'running') {
        ctx.resume().catch(() => {});
      }
      try {
        const silent = ctx.createBuffer(1, 1, 22050);
        const src = ctx.createBufferSource();
        src.buffer = silent;
        src.connect(ctx.destination);
        src.start(0);
      } catch {}
    }

    // 4. Prime speech synthesis
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
      }

      const freshVoices = window.speechSynthesis.getVoices();
      if (freshVoices.length > 0) {
        cachedVoices = freshVoices;
      }

      // Safe, standard iOS WebKit primer: valid parameters (rate: 1.0, pitch: 1.0, lang: en-US)
      if (!isSpeechUnlocked) {
        const primer = new SpeechSynthesisUtterance(' ');
        primer.lang = 'en-US';
        primer.volume = 0;
        primer.rate = 1.0;
        primer.pitch = 1.0;
        primer.onstart = () => {
          isSpeechUnlocked = true;
        };
        primer.onend = () => {
          isSpeechUnlocked = true;
        };
        primer.onerror = () => {
          // Allow retrying on next gesture if aborted
          isSpeechUnlocked = false;
        };
        window.speechSynthesis.speak(primer);
      }
    }
  } catch {
    // Ignore unlock issues
  }
}

export function getIsAudioUnlocked(): boolean {
  return isSpeechUnlocked;
}

// Auto-register user interaction & app visibility listeners
if (typeof window !== 'undefined') {
  const primeOnInteraction = () => {
    unlockAudio();
  };
  window.addEventListener('click', primeOnInteraction, { passive: true, capture: true });
  window.addEventListener('touchstart', primeOnInteraction, { passive: true, capture: true });
  window.addEventListener('touchend', primeOnInteraction, { passive: true, capture: true });
  window.addEventListener('pointerdown', primeOnInteraction, { passive: true, capture: true });

  // Handle switching apps / backgrounding on iPad iOS
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        // Proactively suspend audio context so iOS Safari doesn't corrupt it
        if (audioCtx && audioCtx.state === 'running') {
          audioCtx.suspend().catch(() => {});
        }
      } else if (document.visibilityState === 'visible') {
        // Came back from another app! If context became interrupted or closed, reset it
        if (audioCtx && (audioCtx.state === 'closed' || (audioCtx.state as string) === 'interrupted')) {
          try {
            audioCtx.close().catch(() => {});
          } catch {}
          audioCtx = null;
        }
        getAudioContext();
      }
    });

    window.addEventListener('pageshow', () => {
      if (audioCtx && (audioCtx.state === 'closed' || (audioCtx.state as string) === 'interrupted')) {
        try {
          audioCtx.close().catch(() => {});
        } catch {}
        audioCtx = null;
      }
      getAudioContext();
    });

    window.addEventListener('focus', () => {
      if (audioCtx && (audioCtx.state === 'closed' || (audioCtx.state as string) === 'interrupted')) {
        try {
          audioCtx.close().catch(() => {});
        } catch {}
        audioCtx = null;
      }
      getAudioContext();
    });
  }
}

function playWebAudioArrival(ctx: AudioContext) {
  const now = ctx.currentTime;
  // Friendly 3-tone announcement chime (E5 -> G#5 -> B5)
  const notes = [659.25, 830.61, 987.77];
  notes.forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now + idx * 0.16);

    gain.gain.setValueAtTime(0, now + idx * 0.16);
    gain.gain.linearRampToValueAtTime(0.25, now + idx * 0.16 + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.16 + 0.45);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now + idx * 0.16);
    osc.stop(now + idx * 0.16 + 0.5);
  });
}

function playWebAudioDepart(ctx: AudioContext) {
  const now = ctx.currentTime;
  // Two-tone departure horn / chime (D4 -> A4)
  [293.66, 440.0].forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now + idx * 0.18);

    gain.gain.setValueAtTime(0, now + idx * 0.18);
    gain.gain.linearRampToValueAtTime(0.2, now + idx * 0.18 + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.18 + 0.5);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now + idx * 0.18);
    osc.stop(now + idx * 0.18 + 0.55);
  });
}

export function playArrivalChime() {
  try {
    const ctx = getAudioContext();
    if (ctx && ctx.state === 'running') {
      playWebAudioArrival(ctx);
    } else {
      // If Web Audio was interrupted or not yet resumed, play the instant fallback chime
      playFallbackArrival();
      ctx?.resume().catch(() => {});
    }
  } catch (err) {
    console.warn('Audio chime playback error:', err);
    playFallbackArrival();
  }
}

export function playDepartChime() {
  try {
    const ctx = getAudioContext();
    if (ctx && ctx.state === 'running') {
      playWebAudioDepart(ctx);
    } else {
      playFallbackDepart();
      ctx?.resume().catch(() => {});
    }
  } catch (err) {
    console.warn('Audio depart playback error:', err);
    playFallbackDepart();
  }
}

const STORAGE_KEY_VOICE_NAME = 'school_bus_board_selected_voice_name_v2';
const STORAGE_KEY_VOICE_RATE = 'school_bus_board_voice_rate_v2';
const STORAGE_KEY_VOICE_PITCH = 'school_bus_board_voice_pitch_v2';

export interface VoiceConfig {
  voiceName: string;
  rate: number;
  pitch: number;
}

export function getSavedVoiceConfig(): VoiceConfig {
  if (typeof window === 'undefined') {
    return { voiceName: '', rate: 0.95, pitch: 1.05 };
  }
  try {
    const savedName = localStorage.getItem(STORAGE_KEY_VOICE_NAME) || '';
    const savedRate = localStorage.getItem(STORAGE_KEY_VOICE_RATE);
    const savedPitch = localStorage.getItem(STORAGE_KEY_VOICE_PITCH);
    return {
      voiceName: savedName,
      rate: savedRate ? parseFloat(savedRate) : 0.95,
      pitch: savedPitch ? parseFloat(savedPitch) : 1.05,
    };
  } catch {
    return { voiceName: '', rate: 0.95, pitch: 1.05 };
  }
}

export function saveVoiceConfig(config: VoiceConfig) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY_VOICE_NAME, config.voiceName);
    localStorage.setItem(STORAGE_KEY_VOICE_RATE, config.rate.toString());
    localStorage.setItem(STORAGE_KEY_VOICE_PITCH, config.pitch.toString());
  } catch (err) {
    console.warn('Error saving voice config', err);
  }
}

export function getAvailableVoices(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return [];
  }
  if (cachedVoices.length === 0) {
    cachedVoices = window.speechSynthesis.getVoices();
  }
  return cachedVoices;
}

let speechTimer: ReturnType<typeof setTimeout> | null = null;
let lastSpokenBus: number | null = null;
let lastSpokenTime = 0;

/**
 * Spoken announcement for bus arrival ("Bus 1", "Bus 2", etc.)
 * Uses Web Speech API with selected or best matching voice, custom rate, and custom pitch.
 * Delays the speech by 1 second after the chime begins so the chime finishes cleanly, followed by "Bus X".
 * Strictly de-duplicated so it only speaks once per tap.
 */
export function speakBusArrival(busNumber: number) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return;
  }

  // Prevent duplicate announcements of the same bus number within 2 seconds
  const now = Date.now();
  if (lastSpokenBus === busNumber && now - lastSpokenTime < 2000) {
    return;
  }
  lastSpokenBus = busNumber;
  lastSpokenTime = now;

  try {
    // Clear any pending speech timer from any previous trigger
    if (speechTimer) {
      clearTimeout(speechTimer);
      speechTimer = null;
    }

    // Play 1 second (1000ms) after the chime starts: ding-dong chime plays, followed by 1s pause, then "Bus X"
    speechTimer = setTimeout(() => {
      try {
        if (window.speechSynthesis.paused) {
          window.speechSynthesis.resume();
        }

        // Cancel previous only right here if actively speaking a prior utterance
        if (window.speechSynthesis.speaking) {
          window.speechSynthesis.cancel();
        }

        const config = getSavedVoiceConfig();
        const utterance = new SpeechSynthesisUtterance(`Bus ${busNumber}`);
        utterance.lang = 'en-US';
        utterance.rate = config.rate;
        utterance.pitch = config.pitch;
        utterance.volume = 1.0;

        const voices = getAvailableVoices();
        if (voices && voices.length > 0) {
          let chosen = config.voiceName ? voices.find(v => v.name === config.voiceName) : undefined;
          if (!chosen) {
            chosen = voices.find(v => 
              v.lang.startsWith('en') && 
              (v.name.includes('Samantha') || 
               v.name.includes('Daniel') || 
               v.name.includes('Karen') || 
               v.name.includes('Alex') || 
               v.default)
            ) || voices.find(v => v.lang.startsWith('en')) || voices[0];
          }
          if (chosen) {
            utterance.voice = chosen;
            utterance.lang = chosen.lang;
          }
        }

        activeUtterance = utterance;
        utterance.onstart = () => {
          isSpeechUnlocked = true;
        };
        utterance.onend = () => {
          activeUtterance = null;
          isSpeechUnlocked = true;
        };
        utterance.onerror = (err) => {
          activeUtterance = null;
          console.warn('Speech synthesis utterance error:', err);
        };

        window.speechSynthesis.speak(utterance);
        isSpeechUnlocked = true;

        // Keep Chrome / Safari speech synthesis engine alive if it stalls
        const watchdog = setInterval(() => {
          if (!window.speechSynthesis.speaking) {
            clearInterval(watchdog);
          } else if (window.speechSynthesis.paused) {
            window.speechSynthesis.resume();
          }
        }, 200);
      } catch (e) {
        console.warn('Speech speak error:', e);
      }
    }, 1000);
  } catch (err) {
    console.warn('Speech synthesis announcement error:', err);
  }
}

/**
 * Preview a selected voice, pitch, and speed
 */
export function speakVoicePreview(config: VoiceConfig, text: string = 'Bus 1') {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    unlockAudio();
    if (window.speechSynthesis.speaking) {
      window.speechSynthesis.cancel();
    }
    if (window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
    }

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-US';
    utterance.rate = config.rate;
    utterance.pitch = config.pitch;
    utterance.volume = 1.0;

    const voices = getAvailableVoices();
    if (config.voiceName && voices.length > 0) {
      const matched = voices.find(v => v.name === config.voiceName);
      if (matched) {
        utterance.voice = matched;
      }
    }

    activeUtterance = utterance;
    utterance.onstart = () => {
      isSpeechUnlocked = true;
    };
    utterance.onend = () => {
      activeUtterance = null;
      isSpeechUnlocked = true;
    };
    utterance.onerror = () => {
      activeUtterance = null;
    };

    window.speechSynthesis.speak(utterance);
    isSpeechUnlocked = true;
  } catch (err) {
    console.warn('Speech preview error:', err);
  }
}

/**
 * Combined announcement on green tap:
 * 1. Plays arrival chime sound
 * 2. Speaks "Bus {busNumber}" readout
 */
export function announceBusArrival(busNumber: number, voiceEnabled: boolean = true) {
  playArrivalChime();
  if (voiceEnabled) {
    speakBusArrival(busNumber);
  }
}


