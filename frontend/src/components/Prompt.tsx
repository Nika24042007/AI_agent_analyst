import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type SubmitEvent,
} from "react";
import logo from "../assets/logo.svg";
import uploadIcon from "../assets/upload.svg";
import "../styles/Prompt.css";

type Props = {
  query: string;
  setQuery: (value: string) => void;
  submit: (event: SubmitEvent<HTMLFormElement>) => void;
  loading: boolean;
  showScrollToPrompt: boolean;
};

export function Prompt(props: Props) {
  const promptInputRef = useRef<HTMLTextAreaElement>(null);
  const promptFormRef = useRef<HTMLFormElement>(null);
  const [showScrollToBottom, setShowScrollToBottom] = useState(false);

  useLayoutEffect(() => {
    const promptInput = promptInputRef.current;
    const promptForm = promptFormRef.current;
    if (!promptInput || !promptForm) return;
    const currentHeight = promptInput.getBoundingClientRect().height;
    const currentFormHeight = promptForm.getBoundingClientRect().height;
    promptInput.style.transition = "none";
    promptForm.style.transition = "none";
    promptInput.style.height = "auto";
    const nextHeight = promptInput.scrollHeight;
    promptInput.style.height = `${currentHeight}px`;
    promptForm.style.height = `${currentFormHeight}px`;
    void promptForm.offsetHeight;
    promptInput.style.removeProperty("transition");
    promptForm.style.removeProperty("transition");
    promptInput.style.height = `${nextHeight}px`;
    promptForm.style.height = `${Math.max(48, currentFormHeight + nextHeight - currentHeight)}px`;
  }, [props.query]);

  useEffect(() => {
    if (!props.showScrollToPrompt) return;

    const prompt = promptFormRef.current;
    const lastMessage = document.querySelector<HTMLElement>(
      ".chat-history-item:last-child",
    );
    const history = document.querySelector<HTMLElement>(".chat-history");
    if (!prompt || !lastMessage || !history) {
      const frame = window.requestAnimationFrame(() =>
        setShowScrollToBottom(false),
      );
      return () => window.cancelAnimationFrame(frame);
    }

    const promptElement = prompt;
    const lastMessageElement = lastMessage;

    function updateVisibility() {
      const promptRect = promptElement.getBoundingClientRect();
      const messageRect = lastMessageElement.getBoundingClientRect();
      const overlapsHorizontally =
        promptRect.left < messageRect.right &&
        promptRect.right > messageRect.left;
      setShowScrollToBottom(
        overlapsHorizontally && messageRect.bottom >= promptRect.top,
      );
    }

    const resizeObserver = new ResizeObserver(updateVisibility);
    resizeObserver.observe(promptElement);
    resizeObserver.observe(lastMessageElement);
    resizeObserver.observe(history);
    window.addEventListener("scroll", updateVisibility, { passive: true });
    window.addEventListener("resize", updateVisibility);
    const frame = window.requestAnimationFrame(updateVisibility);

    return () => {
      window.cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      window.removeEventListener("scroll", updateVisibility);
      window.removeEventListener("resize", updateVisibility);
    };
  }, [props.showScrollToPrompt]);

  return (
    <>
      <div className="home-wordmark">
        <img className="wordmark" src={logo} alt="сурьёзно." />
      </div>
      <div className="home-prompt">
        <form ref={promptFormRef} className="prompt" onSubmit={props.submit}>
          <div className="prompt-field">
            <textarea
              ref={promptInputRef}
              className="prompt-input"
              rows={1}
              value={props.query}
              onChange={(event) => props.setQuery(event.target.value)}
              disabled={props.loading}
              placeholder="Какой-нибудь промптик сюда напишите..."
              aria-label="Запрос"
              title={props.query}
            />
            {props.query ? (
              <button
                className="prompt-send"
                type="submit"
                disabled={props.loading}
                aria-label="Отправить запрос"
              >
                <img src={uploadIcon} alt="" />
              </button>
            ) : null}
          </div>
          {props.showScrollToPrompt ? (
            <button
              className={`scroll-to-prompt${showScrollToBottom ? " scroll-to-prompt-visible" : ""}`}
              type="button"
              aria-label="В конец страницы"
              aria-hidden={!showScrollToBottom}
              disabled={!showScrollToBottom}
              tabIndex={showScrollToBottom ? 0 : -1}
              onClick={() => {
                window.scrollTo({
                  top: document.documentElement.scrollHeight,
                  behavior: "smooth",
                });
              }}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 5v14m-6-6 6 6 6-6" />
              </svg>
            </button>
          ) : null}
        </form>
      </div>
    </>
  );
}
