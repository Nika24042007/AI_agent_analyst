import { useEffect, useRef } from "react";
import styles from "../styles/DeleteChatDialog.module.css";

type Props = {
  chatName: string;
  onCancel: () => void;
  onConfirm: () => void;
};

export function DeleteChatDialog({ chatName, onCancel, onConfirm }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-labelledby="delete-chat-title"
      aria-describedby="delete-chat-description"
      onCancel={(event) => {
        event.preventDefault();
        onCancel();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onCancel();
      }}
    >
      <h2 id="delete-chat-title">Удалить чат?</h2>
      <p id="delete-chat-description">
        Чат «{chatName}» будет удалён без возможности восстановления.
      </p>
      <div className={styles.actions}>
        <button
          type="button"
          className={styles.cancel}
          autoFocus
          onClick={onCancel}
        >
          Отмена
        </button>
        <button
          type="button"
          className={styles.confirm}
          onClick={onConfirm}
        >
          Удалить
        </button>
      </div>
    </dialog>
  );
}
