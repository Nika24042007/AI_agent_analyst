export const BACKEND_URL = (
  import.meta.env.VITE_BACKEND_URL || "http://localhost:8000"
).replace(/\/+$/, "");

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export async function readJsonResponse(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text.trim()) {
    throw new Error(`Сервер вернул пустой ответ (HTTP ${response.status})`);
  }

  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`Сервер вернул не JSON (HTTP ${response.status})`);
  }
}
