import { useEffect, useState } from "react";
import { BACKEND_URL, isRecord, readJsonResponse } from "../api";
import type { ServerStatusValue } from "../components/ServerStatus";

export function useServerStatus() {
  const [status, setStatus] = useState<ServerStatusValue>("checking");

  useEffect(() => {
    let active = true;
    async function checkServer() {
      setStatus("checking");
      try {
        const response = await fetch(`${BACKEND_URL}/api/health`, {
          method: "GET",
          cache: "no-store",
        });
        const data = await readJsonResponse(response);
        if (active) {
          setStatus(
            response.ok && isRecord(data) && data.status === "ok"
              ? "online"
              : "offline",
          );
        }
      } catch {
        if (active) setStatus("offline");
      }
    }
    void checkServer();
    const intervalId = window.setInterval(checkServer, 5000);
    return () => {
      active = false;
      window.clearInterval(intervalId);
    };
  }, []);

  return status;
}
