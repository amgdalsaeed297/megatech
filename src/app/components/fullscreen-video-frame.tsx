"use client";

import { Maximize, Minimize } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

type Props = {
  children: ReactNode;
  className?: string;
  showFullscreenButton?: boolean;
};

export function FullscreenVideoFrame({
  children,
  className = "",
  showFullscreenButton = true,
}: Props) {
  const frameRef = useRef<HTMLDivElement>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [fullscreenError, setFullscreenError] = useState(false);

  useEffect(() => {
    const updateFullscreenState = () => {
      setIsFullscreen(document.fullscreenElement === frameRef.current);
    };

    document.addEventListener("fullscreenchange", updateFullscreenState);
    return () => document.removeEventListener("fullscreenchange", updateFullscreenState);
  }, []);

  const toggleFullscreen = async () => {
    const frame = frameRef.current;
    if (!frame) return;

    setFullscreenError(false);
    try {
      if (document.fullscreenElement === frame) {
        await document.exitFullscreen();
      } else if (frame.requestFullscreen) {
        await frame.requestFullscreen();
      } else {
        setFullscreenError(true);
      }
    } catch {
      setFullscreenError(true);
    }
  };

  return (
    <div className={`lesson-video-frame ${className}`.trim()} ref={frameRef}>
      {children}
      {showFullscreenButton && (
        <button
          className="lesson-video-fullscreen"
          type="button"
          aria-label={isFullscreen ? "الخروج من ملء الشاشة" : "ملء الشاشة"}
          aria-pressed={isFullscreen}
          title={isFullscreen ? "الخروج من ملء الشاشة" : "ملء الشاشة"}
          onClick={toggleFullscreen}
        >
          {isFullscreen ? <Minimize size={20} /> : <Maximize size={20} />}
        </button>
      )}
      {fullscreenError && (
        <p className="lesson-video-fullscreen-error" role="alert">
          تعذر تفعيل وضع ملء الشاشة في هذا المتصفح.
        </p>
      )}
    </div>
  );
}
