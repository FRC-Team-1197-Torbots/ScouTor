import { useRef, useState } from "react";
import "./MatchVodPlayer.css";

export interface VodControls {
  play: () => void;
  pause: () => void;
  seekTo: (seconds: number) => void;
}

function ytCommand(iframe: HTMLIFrameElement, func: string, args: unknown[] = []) {
  iframe.contentWindow?.postMessage(
    JSON.stringify({ event: "command", func, args }),
    "https://www.youtube-nocookie.com"
  );
}

interface MatchVodPlayerProps {
  youtubeId: string;
  matchLabel: string;
  controlsRef?: React.MutableRefObject<VodControls | null>;
}

export default function MatchVodPlayer({ youtubeId, matchLabel, controlsRef }: MatchVodPlayerProps) {
  const [collapsed, setCollapsed] = useState(false);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  // Populate controlsRef so the parent can call play/pause
  function attachControls(el: HTMLIFrameElement | null) {
    (iframeRef as React.MutableRefObject<HTMLIFrameElement | null>).current = el;
    if (controlsRef) {
      controlsRef.current = el
        ? {
            play: () => ytCommand(el, "playVideo"),
            pause: () => ytCommand(el, "pauseVideo"),
            seekTo: (seconds: number) => ytCommand(el, "seekTo", [seconds, true]),
          }
        : null;
    }
  }

  const embedUrl =
    `https://www.youtube-nocookie.com/embed/${youtubeId}` +
    `?rel=0&modestbranding=1&enablejsapi=1`;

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
          <iframe
            ref={attachControls}
            className="vod-frame"
            src={embedUrl}
            title={`Match VOD — ${matchLabel}`}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        </div>
      )}
    </div>
  );
}
