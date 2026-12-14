import { useEffect, useRef } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { ChatHistory as ChatHistoryData } from "../types";
import { formatChatHistoryModel } from "../model";
import "../styles/ChatHistory.css";
import "../styles/answer.css";

type Props = {
  history: ChatHistoryData | null;
  pendingMessage: {
    text: string;
    response: string | null;
  } | null;
  status: "idle" | "loading" | "success" | "error";
  error: string;
  scrollKey?: string;
  onRetry: () => void;
  onOpenModel: (model: string) => void;
};

export function ChatHistory(props: Props) {
  const pendingMessageWasVisible = useRef(false);

  useEffect(() => {
    if (props.pendingMessage !== null) {
      pendingMessageWasVisible.current = true;
      return;
    }
    if (props.status !== "success" || !props.history) return;
    if (pendingMessageWasVisible.current) {
      pendingMessageWasVisible.current = false;
      return;
    }

    window.scrollTo({
      top: document.documentElement.scrollHeight,
      behavior: "instant",
    });
  }, [props.history, props.pendingMessage, props.status, props.scrollKey]);

  return (
    <section
      className="chat-history"
      aria-label={props.history ? `История чата: ${props.history.name}` : "История чата"}
    >
      {props.status === "error" ? (
        <div className="chat-history-status chat-history-error" role="alert">
          <p>{props.error}</p>
          <button type="button" onClick={props.onRetry}>Повторить</button>
        </div>
      ) : props.status === "loading" && props.pendingMessage === null ? (
        <p className="chat-history-status">Загружаем историю...</p>
      ) : props.history || props.pendingMessage !== null ? (
        <div className="chat-history-messages">
          {props.history?.messages.map((message) => {
            const model = formatChatHistoryModel(message.ai_response_model);
            const responseText = message.ai_response_text?.replaceAll(
              "model://view",
              "#model-viewer",
            );
            const responseWithModelLink =
              model !== undefined &&
              responseText &&
              !responseText.includes("[Посмотреть модель](#model-viewer)")
                ? `${responseText.replace(/\s*$/, "")}\n\n[Посмотреть модель](#model-viewer)`
                : responseText;
            return (
              <article className="chat-history-item" key={message.id}>
                <div className="chat-history-request">{message.text}</div>
                {message.ai_response_text ? (
                  <div className="chat-history-response answer-markdown">
                    <ReactMarkdown
                      remarkPlugins={[remarkGfm]}
                      components={{
                        a: ({ children, href, ...anchorProps }) =>
                          href === "#model-viewer" && model !== undefined ? (
                            <button
                              type="button"
                              className="model-viewer-trigger"
                              onClick={() => props.onOpenModel(model)}
                            >
                              {children}
                            </button>
                          ) : (
                            <a
                              {...anchorProps}
                              href={href}
                              target="_blank"
                              rel="noreferrer"
                              onClick={(event) => {
                                if (!href) event.preventDefault();
                              }}
                            >
                              {children}
                            </a>
                          ),
                      }}
                    >
                      {responseWithModelLink}
                    </ReactMarkdown>
                  </div>
                ) : null}
              </article>
            );
          })}
          {props.pendingMessage !== null ? (
            <article className="chat-history-item" aria-live="polite">
              <div className="chat-history-request">
                {props.pendingMessage.text}
              </div>
              <div className="chat-history-response answer-markdown">
                {props.pendingMessage.response === null ? (
                  "Ожидание ответа"
                ) : (
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>
                    {props.pendingMessage.response}
                  </ReactMarkdown>
                )}
              </div>
            </article>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
