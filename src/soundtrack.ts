import { createFoliateAdapter } from 'adapter-foliate';
import { closeBook, onMoodChanged, openBook, reportLocation } from 'tauri-plugin-soundtrack-api';

// This adapter is used to integrate the Book Soundtrack feature into the Folioreader application.
export const soundtrackAdapter = createFoliateAdapter();

soundtrackAdapter.onBookOpened(e => {
  openBook(e.data).catch(err => console.warn('[soundtrack] open_book failed', err));
});

soundtrackAdapter.onBookClosed(() => {
  closeBook().catch(err => console.warn('[soundtrack] close_book failed', err));
});

soundtrackAdapter.onLocationChanged(e => {
  reportLocation(e).catch(err => console.warn('[soundtrack] report_location failed', err));
});

if (import.meta.env.DEV) {
  soundtrackAdapter.onBookOpened(e => console.debug('[soundtrack] book opened', e.bookId));
  soundtrackAdapter.onBookClosed(() => console.debug('[soundtrack] book closed'));
  // The music engine will subscribe here; until then, the moods are only logged.
  onMoodChanged(({ segment, mood, source }) => {
    const { valence, arousal, tension, tags } = mood;
    console.debug(
      `[soundtrack] mood #${segment} via=${source} V=${valence.toFixed(2)} A=${arousal.toFixed(2)} T=${tension.toFixed(2)} tags=[${tags.join(', ')}]`,
    );
  }).catch(err => console.warn('[soundtrack] onMoodChanged failed', err));
}
