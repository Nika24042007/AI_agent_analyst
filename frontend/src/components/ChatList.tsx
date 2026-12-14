import type { Chat } from "../types";
import "../styles/ChatList.css";

type Props = {
  chats: Chat[];
  status: "idle" | "loading" | "success" | "error";
  error: string;
  selectedId: number | null;
  deletingId: number | null;
  deleteError: string;
  onSelect: (id: number) => void;
  onRetry: () => void;
  onCreate: () => void;
  onDelete: (id: number) => void;
};

export function ChatList(props: Props) {
  return (
    <aside className="chat-list" aria-labelledby="chat-list-title">
      <div className="chat-list-header">
        <h2 id="chat-list-title">Доступные чаты</h2>
        <button
          type="button"
          className="chat-list-create"
          onClick={props.onCreate}
          aria-label="Создать новый чат"
          title="Новый чат"
        >
          +
        </button>
      </div>
      {props.status === "loading" || props.status === "idle" ? (
        <p>Загружаем чаты...</p>
      ) : props.status === "error" ? (
        <div className="chat-list-error" role="alert">
          <p>{props.error}</p>
          <button type="button" onClick={props.onRetry}>Повторить</button>
        </div>
      ) : props.chats.length > 0 ? (
        <ul>
          {props.chats.map((chat) => (
            <li key={chat.id}>
              <button
                type="button"
                className={`chat-list-select${props.selectedId === chat.id ? " chat-list-item-active" : ""}`}
                onClick={() => props.onSelect(chat.id)}
                disabled={props.deletingId === chat.id}
                title={chat.name}
              >
                <span className="chat-list-name">{chat.name}</span>
              </button>
              <button
                type="button"
                className="chat-list-delete"
                onClick={() => props.onDelete(chat.id)}
                disabled={props.deletingId === chat.id}
                aria-label={`Удалить чат «${chat.name}»`}
                title="Удалить чат"
              >
                {props.deletingId === chat.id ? "..." : "×"}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p>У вас пока нет чатов</p>
      )}
      {props.deleteError ? (
        <p className="chat-list-delete-error" role="alert">{props.deleteError}</p>
      ) : null}
    </aside>
  );
}
