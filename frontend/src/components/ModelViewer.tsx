import { useEffect, useRef, useState } from "react";
import Tree from "react-d3-tree";
import { buildModelTree, highlightModelSyntax, renderModelTreeNode } from "../model";
import "../styles/model.css";

type Props = {
  model: string;
  onClose: () => void;
};

export function ModelViewer({ model, onClose }: Props) {
  const [mode, setMode] = useState<"tree" | "code">("tree");
  const [copyState, setCopyState] = useState<"idle" | "copied" | "error">("idle");
  const treeRef = useRef<HTMLDivElement>(null);
  const [treeSize, setTreeSize] = useState({ width: 720, height: 480 });

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  useEffect(() => {
    const container = treeRef.current;
    if (!container || mode !== "tree") return;
    const updateSize = () =>
      setTreeSize({
        width: Math.max(container.clientWidth, 320),
        height: Math.max(container.clientHeight, 360),
      });
    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(container);
    return () => observer.disconnect();
  }, [mode]);

  async function copyModel() {
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error("Буфер обмена недоступен");
      }
      await navigator.clipboard.writeText(model);
      setCopyState("copied");
    } catch {
      setCopyState("error");
    }
    window.setTimeout(() => setCopyState("idle"), 2000);
  }

  return (
    <div
      className="model-viewer-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className="model-viewer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="model-viewer-title"
      >
        <header className="model-viewer-header">
          <h2 id="model-viewer-title">Просмотр модели</h2>
          <button
            type="button"
            className="model-viewer-close"
            autoFocus
            onClick={onClose}
            aria-label="Закрыть просмотр модели"
          >
            ×
          </button>
        </header>
        <div className="model-viewer-tabs" role="tablist" aria-label="Вид модели">
          <button
            type="button"
            role="tab"
            aria-selected={mode === "tree"}
            className={mode === "tree" ? "is-active" : ""}
            onClick={() => setMode("tree")}
          >
            Дерево
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "code"}
            className={mode === "code" ? "is-active" : ""}
            onClick={() => setMode("code")}
          >
            Код
          </button>
        </div>
        {mode === "tree" ? (
          <div className="model-tree" ref={treeRef}>
            <Tree
              data={buildModelTree(model)}
              orientation="horizontal"
              translate={{ x: 64, y: treeSize.height / 2 }}
              dimensions={treeSize}
              zoomable
              draggable
              collapsible
              zoom={0.75}
              scaleExtent={{ min: 0.35, max: 2 }}
              pathFunc="step"
              nodeSize={{ x: 180, y: 110 }}
              separation={{ siblings: 1.2, nonSiblings: 1.4 }}
              renderCustomNodeElement={renderModelTreeNode}
            />
          </div>
        ) : (
          <pre className="model-viewer-content">
            <code>{highlightModelSyntax(model)}</code>
          </pre>
        )}
        <button type="button" className="answer-model-copy" onClick={copyModel}>
          {copyState === "copied"
            ? "Скопировано"
            : copyState === "error"
              ? "Ошибка"
              : "Скопировать"}
        </button>
      </section>
    </div>
  );
}
