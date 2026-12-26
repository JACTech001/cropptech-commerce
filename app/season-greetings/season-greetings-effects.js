"use client";

import { useEffect } from "react";

const tracks = [
  "https://commons.wikimedia.org/wiki/Special:Redirect/file/We_Wish_you_a_Merry_Christmas_(ISRC_USUAN1100369).mp3",
  "https://commons.wikimedia.org/wiki/Special:Redirect/file/John_Bartmann_-_Auld_Lang_Syne.ogg"
];

export default function SeasonGreetingsEffects() {
  useEffect(() => {
    const audio = new Audio(tracks[0]);
    audio.preload = "auto";
    audio.volume = 0.32;
    let trackIndex = 0;
    let started = false;
    let scrollTimer;

    const startMusic = () => {
      if (started) return;
      started = true;
      audio.play().catch(() => {
        started = false;
      });
    };

    const onFirstInteraction = () => {
      startMusic();
      window.removeEventListener("pointerdown", onFirstInteraction);
      window.removeEventListener("keydown", onFirstInteraction);
    };

    const onTrackEnd = () => {
      trackIndex = (trackIndex + 1) % tracks.length;
      audio.src = tracks[trackIndex];
      audio.load();
      audio.play().catch(() => {
        started = false;
      });
    };

    audio.addEventListener("ended", onTrackEnd);
    audio.play().then(() => {
      started = true;
    }).catch(() => {
      window.addEventListener("pointerdown", onFirstInteraction, { once: true });
      window.addEventListener("keydown", onFirstInteraction, { once: true });
    });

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
      window.clearInterval(scrollTimer);
      audio.pause();
      audio.removeEventListener("ended", onTrackEnd);
      window.removeEventListener("pointerdown", onFirstInteraction);
      window.removeEventListener("keydown", onFirstInteraction);
      audio.src = "";
    };
  }, []);

  return (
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
      <style jsx>{`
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
    </div>
  );
}
