import { Music, Pause, Volume2, VolumeX } from "lucide-react";
import React, { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { music } from "../../soundtrack";
import "./SoundtrackControl.css";

// Book Soundtrack: play/pause and volume in the reader's header. The music starts paused with
// every book; the button click is also the user gesture the WebView needs to allow audio.

/** After a mouse/touch click the control lets go of the focus, so that the arrow keys keep turning
 *  pages (the reader ignores keys from inputs; a focused slider would take them, see the scrubber). */
const releaseFocus = (e: React.MouseEvent<HTMLElement> | React.PointerEvent<HTMLElement>) => {
  if (e.detail > 0 || e.type === "pointerup") e.currentTarget.blur();
};

export const SoundtrackControl: React.FC = () => {
  const { playing, volume } = useSyncExternalStore(music.subscribe, music.getState);
  const [isVolumeOpen, setIsVolumeOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  // Close the volume popover on a click outside it.
  useEffect(() => {
    if (!isVolumeOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setIsVolumeOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [isVolumeOpen]);

  const playLabel = playing ? "Pause soundtrack" : "Play soundtrack";

  return (
    <div className="soundtrack-control" ref={rootRef}>
      <button
        type="button"
        className={`header-icon-btn ${playing ? "active" : ""}`}
        onClick={(e) => {
          if (playing) music.pause();
          else music.play();
          releaseFocus(e);
        }}
        title={playLabel}
        aria-label={playLabel}
        aria-pressed={playing}
      >
        {playing ? <Pause size={16} /> : <Music size={16} />}
      </button>
      <button
        type="button"
        className={`header-icon-btn ${isVolumeOpen ? "active" : ""}`}
        onClick={(e) => {
          setIsVolumeOpen((open) => !open);
          releaseFocus(e);
        }}
        title="Soundtrack volume"
        aria-label="Soundtrack volume"
        aria-expanded={isVolumeOpen}
      >
        {volume === 0 ? <VolumeX size={16} /> : <Volume2 size={16} />}
      </button>
      {isVolumeOpen && (
        <div className="soundtrack-volume-popover">
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={volume}
            onChange={(e) => music.setVolume(Number(e.target.value))}
            onPointerUp={releaseFocus}
            aria-label="Soundtrack volume"
          />
          <span className="soundtrack-volume-value">{Math.round(volume * 100)}</span>
        </div>
      )}
    </div>
  );
};
