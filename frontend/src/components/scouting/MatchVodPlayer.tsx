import { useState } from "react";
import "./MatchVodPlayer.css";

interface MatchVodPlayerProps {
  youtubeId: string;
  matchLabel: string;
}

export default function MatchVodPlayer({ youtubeId, matchLabel }: MatchVodPlayerProps) {
  const [collapsed, setCollapsed] = useState(false);

  const embedUrl =
    `https://www.youtube-nocookie.com/embed/${youtubeId}` +
    `?rel=0&modestbranding=1`;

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
