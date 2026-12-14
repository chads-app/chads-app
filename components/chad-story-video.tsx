"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";

export function ChadStoryVideo() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const [shouldLoad, setShouldLoad] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [userPaused, setUserPaused] = useState(false);

  // Lazy-load near viewport and auto-pause whenever scrolled offscreen
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const loadObserver = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setShouldLoad(true);
          loadObserver.disconnect();
        }
      },
      { rootMargin: "250px 0px" }
    );
    loadObserver.observe(container);

    const playObserver = new IntersectionObserver(
      (entries) => {
        const video = videoRef.current;
        if (!video) return;
        const visible = entries.some((e) => e.isIntersecting);

        if (visible && !prefersReducedMotion && !userPaused) {
          video
            .play()
            .then(() => setIsPlaying(true))
            .catch(() => setIsPlaying(false));
        } else if (!visible && !video.paused) {
          video.pause();
          setIsPlaying(false);
        }
      },
      { threshold: 0.2 }
    );
    playObserver.observe(container);

    return () => {
      loadObserver.disconnect();
      playObserver.disconnect();
    };
  }, [userPaused]);

  function togglePlayback() {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      setUserPaused(false);
      video
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => {});
    } else {
      setUserPaused(true);
      video.pause();
      setIsPlaying(false);
    }
  }

  return (
    <div
      ref={containerRef}
      className="group relative overflow-hidden rounded-3xl border border-slate-200/90 bg-[#111111] shadow-[0_24px_60px_-20px_rgba(15,23,42,0.32)]"
    >
      <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#181614]">
        <video
          ref={videoRef}
          src={shouldLoad ? "/chad-story.mp4" : undefined}
          muted
          loop
          playsInline
          preload={shouldLoad ? "metadata" : "none"}
          disablePictureInPicture
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          className="h-full w-full object-cover"
          aria-label="Animación de la evolución de una tarjeta perforada a una tarjeta NFC inteligente CHADS"
        />

        {/* Subtle editorial top-left badge */}
        <div className="pointer-events-none absolute left-4 top-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-black/55 px-3 py-1 text-[11px] font-bold tracking-wide text-white backdrop-blur-md">
          <span className="h-1.5 w-1.5 rounded-full bg-[#FF5500]" />
          <span>Del cartón perforado al toque NFC</span>
        </div>

        {/* Minimal Play/Pause button for accessibility & user control */}
        <button
          type="button"
          onClick={togglePlayback}
          aria-label={isPlaying ? "Pausar animación" : "Reproducir animación"}
          className="absolute bottom-3.5 right-3.5 inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-black/55 text-white backdrop-blur-md transition-all hover:bg-black/80"
        >
          {isPlaying ? (
            <Pause className="h-3.5 w-3.5" />
          ) : (
            <Play className="ml-0.5 h-3.5 w-3.5" />
          )}
        </button>
      </div>
    </div>
  );
}
