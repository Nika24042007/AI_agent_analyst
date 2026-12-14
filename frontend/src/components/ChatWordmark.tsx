import { useEffect, useRef, useState } from "react";
import logo from "../assets/logo.svg";
import "../styles/ChatWordmark.css";

type Props = {
  historyVisible: boolean;
};

export function ChatWordmark({ historyVisible }: Props) {
  const wordmarkRef = useRef<HTMLDivElement>(null);
  const [overlapsFirstMessage, setOverlapsFirstMessage] = useState(false);

  useEffect(() => {
    if (!historyVisible) return;

    const wordmark = wordmarkRef.current;
    const history = document.querySelector<HTMLElement>(".chat-history");
    if (!wordmark || !history) return;

    const wordmarkElement = wordmark;
    const historyElement = history;
    let frameId: number | null = null;

    function updateOverlap() {
      frameId = null;
      const firstMessage =
        historyElement.querySelector<HTMLElement>(".chat-history-item");
      if (!firstMessage) {
        setOverlapsFirstMessage(false);
        return;
      }

      const wordmarkRect = wordmarkElement.getBoundingClientRect();
      const messageRect = firstMessage.getBoundingClientRect();
      const horizontalPadding = wordmarkRect.width * 0.05;
      const verticalPadding = wordmarkRect.height * 0.05;
      const overlaps =
        wordmarkRect.left - horizontalPadding < messageRect.right &&
        wordmarkRect.right + horizontalPadding > messageRect.left &&
        wordmarkRect.top - verticalPadding < messageRect.bottom &&
        wordmarkRect.bottom + verticalPadding > messageRect.top;
      setOverlapsFirstMessage(overlaps);
    }

    function scheduleUpdate() {
      if (frameId === null) {
        frameId = window.requestAnimationFrame(updateOverlap);
      }
    }

    const resizeObserver = new ResizeObserver(scheduleUpdate);
    resizeObserver.observe(wordmarkElement);
    resizeObserver.observe(historyElement);
    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate);
    scheduleUpdate();

    return () => {
      resizeObserver.disconnect();
      window.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
      if (frameId !== null) window.cancelAnimationFrame(frameId);
    };
  }, [historyVisible]);

  return (
    <div className="chat-wordmark-slot">
      <div
        className={`chat-wordmark${overlapsFirstMessage ? " chat-wordmark-overlapping chat-wordmark-shrunk" : ""}`}
        ref={wordmarkRef}
      >
        <img
          className="chat-wordmark-image"
          src={logo}
          alt="сурьёзно."
        />
      </div>
    </div>
  );
}
