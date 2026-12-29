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
      const frame = frameRef.current;
      const fullscreen =
        document.fullscreenElement === frame ||
        (document as Document & { webkitFullscreenElement?: Element }).webkitFullscreenElement === frame;
      setIsFullscreen(fullscreen);
      if (!fullscreen) {
        const orientation = screen.orientation as (ScreenOrientation & {
          unlock?: () => void;
        }) | undefined;
        orientation?.unlock?.();
      }
    };

    document.addEventListener("fullscreenchange", updateFullscreenState);
    document.addEventListener("webkitfullscreenchange", updateFullscreenState);
    return () => {
      document.removeEventListener("fullscreenchange", updateFullscreenState);
      document.removeEventListener("webkitfullscreenchange", updateFullscreenState);
    };
  }, []);

  const toggleFullscreen = async () => {
    const frame = frameRef.current;
    if (!frame) return;

    setFullscreenError(false);
    try {
      if (document.fullscreenElement === frame ||
        (document as Document & { webkitFullscreenElement?: Element }).webkitFullscreenElement === frame) {
        if (document.exitFullscreen) {
          await document.exitFullscreen();
        } else {
          const webkitDocument = document as Document & { webkitExitFullscreen?: () => Promise<void> };
          await webkitDocument.webkitExitFullscreen?.();
        }
        return;
      }

      const video = frame.querySelector("video") as (HTMLVideoElement & {
        webkitEnterFullscreen?: () => void;
      }) | null;
      if (video?.webkitEnterFullscreen) {
        video.webkitEnterFullscreen();
        return;
      }
      if (frame.requestFullscreen) {
        await frame.requestFullscreen();
        const orientation = screen.orientation as ScreenOrientation & {
          lock?: (orientation: "landscape" | "portrait") => Promise<void>;
        };
        try {
          await orientation?.lock?.("landscape");
        } catch {
          // Orientation lock is optional and not supported by every mobile browser.
        }
        return;
      }
      const webkitFrame = frame as HTMLDivElement & {
        webkitRequestFullscreen?: () => Promise<void> | void;
      };
      if (webkitFrame.webkitRequestFullscreen) {
        await webkitFrame.webkitRequestFullscreen();
        return;
      }
      setFullscreenError(true);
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
