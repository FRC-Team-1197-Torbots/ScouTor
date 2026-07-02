import { useEffect, useRef, useState } from "react";
import "./MatchVodPlayer.css";

export interface VodControls {
  play: () => void;
  pause: () => void;
  seekTo: (seconds: number) => void;
  // Real playback position, straight from the player — this is what the
  // match clock resyncs against, since it's the only source of truth for
  // where the video actually is (not where we assume it should be).
  getCurrentTime: () => number | null;
}

interface YTPlayerInstance {
  playVideo(): void;
  pauseVideo(): void;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  getCurrentTime(): number;
  destroy(): void;
}

interface YTPlayerEvent {
  target: YTPlayerInstance;
  data?: number;
}

interface YTNamespace {
  Player: new (
    el: HTMLElement,
    options: {
      videoId: string;
      playerVars?: Record<string, number | string>;
      events?: {
        onReady?: (event: YTPlayerEvent) => void;
        onStateChange?: (event: YTPlayerEvent) => void;
      };
    }
  ) => YTPlayerInstance;
  PlayerState: { PLAYING: number };
}

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

// The official IFrame Player API (not the raw postMessage bridge) — it's the
// only way to get a real getCurrentTime() back from the embedded player.
let apiLoadPromise: Promise<YTNamespace> | null = null;

function loadYouTubeApi(): Promise<YTNamespace> {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (apiLoadPromise) return apiLoadPromise;

  apiLoadPromise = new Promise((resolve) => {
    const previousReady = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      previousReady?.();
      resolve(window.YT as YTNamespace);
    };
    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    document.head.appendChild(script);
  });
  return apiLoadPromise;
}

interface MatchVodPlayerProps {
  youtubeId: string;
  matchLabel: string;
  controlsRef?: React.MutableRefObject<VodControls | null>;
}

export default function MatchVodPlayer({ youtubeId, matchLabel, controlsRef }: MatchVodPlayerProps) {
  const [collapsed, setCollapsed] = useState(false);
  const mountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (collapsed || !mountRef.current) return;

    let cancelled = false;
    let player: YTPlayerInstance | null = null;

    loadYouTubeApi().then((YT) => {
      if (cancelled || !mountRef.current) return;
      player = new YT.Player(mountRef.current, {
        videoId: youtubeId,
        playerVars: { rel: 0, modestbranding: 1 },
        events: {
          onReady: (e) => {
            if (cancelled) return;
            const readyPlayer = e.target;
            if (controlsRef) {
              controlsRef.current = {
                play: () => readyPlayer.playVideo(),
                pause: () => readyPlayer.pauseVideo(),
                seekTo: (seconds) => readyPlayer.seekTo(seconds, true),
                getCurrentTime: () => readyPlayer.getCurrentTime(),
              };
            }
          },
        },
      });
    });

    return () => {
      cancelled = true;
      player?.destroy();
      if (controlsRef) controlsRef.current = null;
    };
  }, [youtubeId, collapsed, controlsRef]);

  return (
    <div className={`vod-player ${collapsed ? "collapsed" : ""}`}>
      <div className="vod-header">
        <span className="vod-badge">▶ VOD</span>
        <span className="vod-label">{matchLabel}</span>
        <button
          type="button"
          className="vod-toggle"
          onClick={() => setCollapsed((c) => !c)}
          aria-label={collapsed ? "Expand video" : "Collapse video"}
        >
          {collapsed ? "Show" : "Hide"}
        </button>
      </div>
      {!collapsed && (
        <div className="vod-frame-wrap">
          <div ref={mountRef} className="vod-mount" aria-label={`Match VOD — ${matchLabel}`} />
        </div>
      )}
    </div>
  );
}
