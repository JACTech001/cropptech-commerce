"use client";

import { useEffect, useState } from "react";

const tracks = [
  "https://commons.wikimedia.org/wiki/Special:Redirect/file/We_Wish_you_a_Merry_Christmas_(ISRC_USUAN1100369).mp3",
  "https://commons.wikimedia.org/wiki/Special:Redirect/file/John_Bartmann_-_Auld_Lang_Syne.ogg"
];

export default function SeasonGreetingsEffects() {
  const [needsTap, setNeedsTap] = useState(false);

  useEffect(() => {
    const audio = new Audio(tracks[0]);
    audio.preload = "auto";
    audio.volume = 0.32;
    audio.setAttribute("playsinline", "");
    let trackIndex = 0;
    let started = false;
    let disposed = false;
    let scrollTimer;

    const removeInteractionListeners = () => {
      window.removeEventListener("pointerdown", onFirstInteraction);
      window.removeEventListener("touchstart", onFirstInteraction);
      window.removeEventListener("keydown", onFirstInteraction);
      window.removeEventListener("click", onFirstInteraction);
      window.removeEventListener("season-greetings-start-music", onFirstInteraction);
    };

    const startMusic = async () => {
      if (started || disposed) return;
      try {
        await audio.play();
        if (disposed) {
          audio.pause();
          return;
        }
        started = true;
        setNeedsTap(false);
        removeInteractionListeners();
      } catch {
        // Browsers commonly block sound until a real visitor interaction.
        setNeedsTap(true);
      }
    };

    function onFirstInteraction() {
      startMusic();
    }

    const onTrackEnd = async () => {
      trackIndex = (trackIndex + 1) % tracks.length;
      audio.src = tracks[trackIndex];
      audio.load();
      try {
        await audio.play();
      } catch {
        started = false;
        setNeedsTap(true);
        window.addEventListener("pointerdown", onFirstInteraction);
        window.addEventListener("touchstart", onFirstInteraction, { passive: true });
        window.addEventListener("keydown", onFirstInteraction);
        window.addEventListener("click", onFirstInteraction);
      }
    };

    const onAudioError = () => {
      // If a remote mirror is temporarily unavailable, try the next licensed track.
      if (trackIndex === 0) {
        trackIndex = 1;
        audio.src = tracks[trackIndex];
        audio.load();
        if (started) audio.play().catch(() => {
          started = false;
          setNeedsTap(true);
        });
      }
    };

    audio.addEventListener("ended", onTrackEnd);
    audio.addEventListener("error", onAudioError);
    window.addEventListener("pointerdown", onFirstInteraction);
    window.addEventListener("touchstart", onFirstInteraction, { passive: true });
    window.addEventListener("keydown", onFirstInteraction);
    window.addEventListener("click", onFirstInteraction);
    window.addEventListener("season-greetings-start-music", onFirstInteraction);

    // Attempt immediate playback; if the browser blocks it, the first touch/click/key
    // starts the music. The listeners remain active until playback really succeeds.
    startMusic();

    scrollTimer = window.setInterval(() => {
      const currentBottom = window.scrollY + window.innerHeight;
      const pageBottom = document.documentElement.scrollHeight;
      if (currentBottom >= pageBottom - 4) {
        window.clearInterval(scrollTimer);
        return;
      }
      const step = Math.max(220, Math.round(window.innerHeight * 0.58));
      window.scrollBy({ top: step, behavior: "smooth" });
    }, 3000);

    return () => {
      disposed = true;
      window.clearInterval(scrollTimer);
      audio.pause();
      audio.removeEventListener("ended", onTrackEnd);
      audio.removeEventListener("error", onAudioError);
      removeInteractionListeners();
      audio.src = "";
    };
  }, []);

  return (
    <>
      {needsTap && (
        <button
          type="button"
          className="season-music-hint"
          aria-label="Start instrumental music"
          title="Start instrumental music"
          onClick={() => window.dispatchEvent(new Event("season-greetings-start-music"))}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 9v6h4l5 4V5L8 9H4Z" />
            <path d="M16 9a5 5 0 0 1 0 6M18.5 6.5a8.5 8.5 0 0 1 0 11" />
          </svg>
        </button>
      )}
      <div className="season-leaf-fall" aria-hidden="true">
        {Array.from({ length: 18 }, (_, index) => (
          <span
            key={index}
            className="season-falling-leaf"
            style={{
              left: `${(index * 37 + 9) % 100}%`,
              animationDelay: `${-((index * 1.73) % 16)}s`,
              animationDuration: `${12 + ((index * 7) % 9)}s`,
              fontSize: `${11 + ((index * 3) % 9)}px`
            }}
          >
            {index % 3 === 0 ? "🌿" : "🍃"}
          </span>
        ))}
      </div>
      <style jsx>{`
        .season-music-hint {
          position: fixed;
          left: 50%;
          bottom: 18px;
          transform: translateX(-50%);
          z-index: 20;
          width: 48px;
          height: 48px;
          display: grid;
          place-items: center;
          padding: 0;
          border: 0;
          border-radius: 50%;
          background: #a40000;
          color: #fff;
          box-shadow: 0 4px 18px rgba(0,0,0,.2);
          cursor: pointer;
          pointer-events: auto;
        }
        .season-music-hint svg {
          width: 25px;
          height: 25px;
          fill: none;
          stroke: currentColor;
          stroke-width: 1.8;
          stroke-linecap: round;
          stroke-linejoin: round;
        }
        .season-music-hint:focus-visible {
          outline: 3px solid #fff;
          outline-offset: 3px;
        }
        .season-leaf-fall {
          position: fixed;
          inset: 0;
          overflow: hidden;
          pointer-events: none;
          z-index: 5;
        }
        .season-falling-leaf {
          position: absolute;
          top: -36px;
          opacity: .62;
          animation-name: seasonLeafDrift;
          animation-timing-function: linear;
          animation-iteration-count: infinite;
          filter: drop-shadow(0 1px 1px rgba(0,0,0,.08));
        }
        @keyframes seasonLeafDrift {
          0% { transform: translate3d(0, -4vh, 0) rotate(0deg); opacity: 0; }
          10% { opacity: .62; }
          50% { transform: translate3d(34px, 52vh, 0) rotate(180deg); }
          90% { opacity: .58; }
          100% { transform: translate3d(-22px, 108vh, 0) rotate(360deg); opacity: 0; }
        }
        @media (prefers-reduced-motion: reduce) {
          .season-falling-leaf { animation: none; display: none; }
        }
      `}</style>
    </>
  );
}
