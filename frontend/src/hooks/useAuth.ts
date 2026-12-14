import { useState, type SubmitEvent } from "react";
import { BACKEND_URL, isRecord, readJsonResponse } from "../api";
import type { AuthMode, AuthToken } from "../types";

export function useAuth() {
  const [auth, setAuth] = useState<AuthToken | null>(() => {
    const accessToken = localStorage.getItem("access_token");
    return accessToken
      ? {
          accessToken,
          username: localStorage.getItem("username") || "Пользователь",
        }
      : null;
  });
  const [mode, setMode] = useState<AuthMode>("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [status, setStatus] = useState<"idle" | "loading" | "error">("idle");
  const [error, setError] = useState("");

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanUsername = username.trim();
    if (!cleanUsername || !password) {
      setStatus("error");
      setError("Введите имя пользователя и пароль");
      return;
    }
    setStatus("loading");
    setError("");
    try {
      const response = await fetch(`${BACKEND_URL}/api/auth/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: cleanUsername, password }),
      });
      const data = await readJsonResponse(response);
      if (!response.ok || !isRecord(data) || typeof data.access_token !== "string") {
        throw new Error(
          isRecord(data) && typeof data.detail === "string"
            ? data.detail
            : "Не удалось выполнить вход",
        );
      }
      localStorage.setItem("access_token", data.access_token);
      localStorage.setItem("username", cleanUsername);
      setAuth({ accessToken: data.access_token, username: cleanUsername });
      setPassword("");
      setStatus("idle");
    } catch (submitError) {
      setStatus("error");
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Не удалось выполнить вход",
      );
    }
  }

  function changeMode(nextMode: AuthMode) {
    setMode(nextMode);
    setStatus("idle");
    setError("");
  }

  function logout() {
    localStorage.removeItem("access_token");
    localStorage.removeItem("username");
    setAuth(null);
    setPassword("");
    setShowPassword(false);
    setStatus("idle");
    setError("");
  }

  return {
    auth,
    mode,
    setMode: changeMode,
    username,
    setUsername,
    password,
    setPassword,
    showPassword,
    setShowPassword,
    status,
    error,
    submit,
    logout,
  };
}
