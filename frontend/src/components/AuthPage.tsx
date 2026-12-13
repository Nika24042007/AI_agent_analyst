import type { ReactNode, SubmitEvent } from "react";
import logo from "../assets/logo.svg";
import type { AuthMode } from "../types";
import "../styles/auth.css";

type Props = {
  mode: AuthMode;
  setMode: (mode: AuthMode) => void;
  username: string;
  setUsername: (value: string) => void;
  password: string;
  setPassword: (value: string) => void;
  showPassword: boolean;
  setShowPassword: (value: boolean) => void;
  status: "idle" | "loading" | "error";
  error: string;
  submit: (event: SubmitEvent<HTMLFormElement>) => void;
  serverStatus: ReactNode;
};

export function AuthPage(props: Props) {
  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="auth-title">
        <img className="auth-logo" src={logo} alt="сурьёзно." />
        <div className="auth-tabs" role="tablist" aria-label="Авторизация">
          {(["login", "register"] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              role="tab"
              aria-selected={props.mode === mode}
              className={props.mode === mode ? "auth-tab-active" : ""}
              onClick={() => {
                props.setMode(mode);
                props.setShowPassword(false);
              }}
            >
              {mode === "login" ? "Вход" : "Регистрация"}
            </button>
          ))}
        </div>

        <h1 id="auth-title">
          {props.mode === "login" ? "Войдите в аккаунт" : "Создайте аккаунт"}
        </h1>
        <form className="auth-form" onSubmit={props.submit}>
          <label htmlFor="auth-username">Имя пользователя</label>
          <input
            id="auth-username"
            name="username"
            type="text"
            autoComplete="username"
            value={props.username}
            onChange={(event) => props.setUsername(event.target.value)}
            maxLength={50}
            disabled={props.status === "loading"}
            required
          />

          <label htmlFor="auth-password">Пароль</label>
          <div className="password-field">
            <input
              id="auth-password"
              name="password"
              type={props.showPassword ? "text" : "password"}
              autoComplete={props.mode === "login" ? "current-password" : "new-password"}
              value={props.password}
              onChange={(event) => props.setPassword(event.target.value)}
              maxLength={72}
              disabled={props.status === "loading"}
              required
            />
            <button
              type="button"
              className="password-toggle"
              onClick={() => props.setShowPassword(!props.showPassword)}
              aria-label={props.showPassword ? "Скрыть пароль" : "Показать пароль"}
              aria-pressed={props.showPassword}
              disabled={props.status === "loading"}
              title={props.showPassword ? "Скрыть пароль" : "Показать пароль"}
            >
              {props.showPassword ? (
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M3 3l18 18M10.6 10.7a2 2 0 002.7 2.7M9.9 5.2A10.8 10.8 0 0112 5c5.5 0 9 7 9 7a16 16 0 01-2.1 3.1M6.2 6.2C4.1 7.7 3 10 3 12c0 0 3.5 7 9 7a9.5 9.5 0 003.3-.6" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M3 12s3.5-7 9-7 9 7 9 7-3.5 7-9 7-9-7-9-7z" />
                  <circle cx="12" cy="12" r="3" />
                </svg>
              )}
            </button>
          </div>

          {props.status === "error" ? (
            <p className="auth-error" role="alert">{props.error}</p>
          ) : null}

          <button className="auth-submit" type="submit" disabled={props.status === "loading"}>
            {props.status === "loading"
              ? "Подождите..."
              : props.mode === "login"
                ? "Войти"
                : "Зарегистрироваться"}
          </button>
        </form>
      </section>
      {props.serverStatus}
    </main>
  );
}
