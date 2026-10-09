/**
 * Web Audio API synthesizer & Speech Synthesis announcer for iPad bus terminal feedback.
 * No external audio files needed; works reliably on iPad iOS Safari and all modern browsers.
 */

let audioCtx: AudioContext | null = null;
let cachedVoices: SpeechSynthesisVoice[] = [];
let isSpeechUnlocked = false;
let activeUtterance: SpeechSynthesisUtterance | null = null;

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

export function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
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
    const ctx = getAudioContext();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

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

// Auto-register user interaction listeners so any touch/click immediately primes audio and speech
if (typeof window !== 'undefined') {
  const primeOnInteraction = () => {
    unlockAudio();
  };
  window.addEventListener('click', primeOnInteraction, { passive: true, capture: true });
  window.addEventListener('touchstart', primeOnInteraction, { passive: true, capture: true });
  window.addEventListener('touchend', primeOnInteraction, { passive: true, capture: true });
  window.addEventListener('pointerdown', primeOnInteraction, { passive: true, capture: true });
}

export function playArrivalChime() {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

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
  } catch (err) {
    console.warn('Audio chime playback error:', err);
  }
}

export function playDepartChime() {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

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
  } catch (err) {
    console.warn('Audio depart playback error:', err);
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


