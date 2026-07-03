import type { QueuedRecord } from "../../types/scouting";
import "./SyncRoleMenu.css";

interface SyncRoleMenuProps {
  pending: QueuedRecord[];
  onSend: () => void;
  onReceive: () => void;
}

export default function SyncRoleMenu({ pending, onSend, onReceive }: SyncRoleMenuProps) {
  return (
    <div className="sync-role-menu">
      <div className="sync-role-menu-status">
        {pending.length > 0 ? (
          <>
            <p className="sync-role-menu-count">
              {pending.length} record{pending.length === 1 ? "" : "s"} waiting to sync
            </p>
            <ul className="sync-role-menu-list">
              {pending.map((q) => (
                <li key={q.id}>
                  Match {q.record.matchNumber} — Team {q.record.teamNumber}
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="sync-role-menu-count sync-role-menu-count--empty">
            Nothing waiting to sync right now.
          </p>
        )}
      </div>

      <div className="sync-role-menu-actions">
        <button
          type="button"
          className="sync-role-menu-button sync-role-menu-button--primary"
          onClick={onSend}
          disabled={pending.length === 0}
        >
          Send My Records
        </button>
        <button type="button" className="sync-role-menu-button" onClick={onReceive}>
          Scan &amp; Submit for Someone Else
        </button>
      </div>
    </div>
  );
}
