import { createFoliateAdapter } from 'adapter-foliate';
import { createMusicEngine, NEUTRAL_MOOD } from 'music-engine';
import { closeBook, onMoodChanged, openBook, reportLocation } from 'tauri-plugin-soundtrack-api';

// This adapter is used to integrate the Book Soundtrack feature into the Folioreader application.
export const soundtrackAdapter = createFoliateAdapter();

// The music: one engine for the app (Tone.js has a single global audio context). It follows the
// mood of the segment being read; it starts silent and plays only after the user presses play
// (the WebView allows audio only after a user gesture).
const engine = createMusicEngine();

/** The book whose moods are played; moods of another (closed) book are ignored. */
let currentBookId: string | null = null;

soundtrackAdapter.onBookOpened(e => {
  currentBookId = e.bookId;
  openBook(e.data).catch(err => console.warn('[soundtrack] open_book failed', err));
});

soundtrackAdapter.onBookClosed(() => {
  currentBookId = null;
  music.pause();
  // The next book starts from a neutral mood, not from where this one ended.
  engine.setMood(NEUTRAL_MOOD);
  closeBook().catch(err => console.warn('[soundtrack] close_book failed', err));
});

soundtrackAdapter.onLocationChanged(e => {
  reportLocation(e).catch(err => console.warn('[soundtrack] report_location failed', err));
});

// Only segments with an analysis send a mood; for the others the music keeps the last one.
onMoodChanged(({ bookId, segment, mood, source }) => {
  if (bookId !== currentBookId) return;
  engine.setMood(mood);
  if (import.meta.env.DEV) {
    const { valence, arousal, tension, tags } = mood;
    console.debug(
      `[soundtrack] mood #${segment} via=${source} V=${valence.toFixed(2)} A=${arousal.toFixed(2)} T=${tension.toFixed(2)} tags=[${tags.join(', ')}]`,
    );
  }
}).catch(err => console.warn('[soundtrack] onMoodChanged failed', err));

if (import.meta.env.DEV) {
  soundtrackAdapter.onBookOpened(e => console.debug('[soundtrack] book opened', e.bookId));
  soundtrackAdapter.onBookClosed(() => console.debug('[soundtrack] book closed'));
}

// The player state for the UI (SoundtrackControl), as a tiny external store.

export interface MusicState {
  playing: boolean;
  /** 0..1 */
  volume: number;
}

const VOLUME_KEY = 'soundtrack.volume';

function loadVolume(): number {
  const stored = Number(localStorage.getItem(VOLUME_KEY));
  return localStorage.getItem(VOLUME_KEY) !== null && Number.isFinite(stored) ? Math.min(1, Math.max(0, stored)) : 0.8;
}

let musicState: MusicState = { playing: false, volume: loadVolume() };
const listeners = new Set<() => void>();
engine.setVolume(musicState.volume);

function setMusicState(next: Partial<MusicState>) {
  musicState = { ...musicState, ...next };
  listeners.forEach(listener => listener());
}

export const music = {
  getState: (): MusicState => musicState,
  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  /** Call it from a click (autoplay rules). */
  play() {
    if (musicState.playing) return;
    setMusicState({ playing: true });
    engine.start().catch(err => {
      console.warn('[soundtrack] music start failed', err);
      setMusicState({ playing: false });
    });
  },
  pause() {
    if (!musicState.playing) return;
    setMusicState({ playing: false });
    engine.stop();
  },
  /** The volume is remembered between sessions; whether it plays is not (it starts paused). */
  setVolume(volume: number) {
    engine.setVolume(volume);
    setMusicState({ volume });
    localStorage.setItem(VOLUME_KEY, String(volume));
  },
};
