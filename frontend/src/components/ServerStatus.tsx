import "../styles/ServerStatus.css";

export type ServerStatusValue = "checking" | "online" | "offline";

export function ServerStatus({ status }: { status: ServerStatusValue }) {
  return (
    <div
      className={`server-status server-status-${status}`}
      role="status"
      aria-live="polite"
    >
      <span className="server-status-dot" aria-hidden="true" />
      Сервер:
      {status === "checking"
        ? " проверка..."
        : status === "online"
          ? " доступен"
          : " недоступен"}
    </div>
  );
}
import "../styles/ServerStatus.css";
