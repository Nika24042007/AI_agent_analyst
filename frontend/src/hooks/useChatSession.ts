import { useEffect, useState, type SubmitEvent } from "react";
import { BACKEND_URL, isRecord, readJsonResponse } from "../api";
import type { AuthToken, Chat, ChatHistory as ChatHistoryData } from "../types";

export type PendingMessage = {
  text: string;
  response: string | null;
};

function isChatList(value: unknown): value is Chat[] {
  return (
    Array.isArray(value) &&
    value.every(
      (chat) =>
        isRecord(chat) &&
        typeof chat.id === "number" &&
        typeof chat.name === "string",
    )
  );
}

function isChatHistory(value: unknown): value is ChatHistoryData {
  if (
    !isRecord(value) ||
    typeof value.id !== "number" ||
    typeof value.name !== "string"
  ) {
    return false;
  }
  return (
    Array.isArray(value.messages) &&
    value.messages.every(
      (message) =>
        isRecord(message) &&
        typeof message.id === "number" &&
        typeof message.chat === "number" &&
        typeof message.time === "string" &&
        typeof message.text === "string" &&
        Array.isArray(message.files) &&
        (typeof message.ai_response_text === "string" ||
          message.ai_response_text === null) &&
        (typeof message.ai_response_model === "string" ||
          message.ai_response_model === null),
    )
  );
}

export function useChatSession(auth: AuthToken | null) {
  const [chats, setChats] = useState<Chat[]>([]);
  const [chatStatus, setChatStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [chatError, setChatError] = useState("");
  const [chatRefresh, setChatRefresh] = useState(0);
  const [deletingChatId, setDeletingChatId] = useState<number | null>(null);
  const [chatToDelete, setChatToDelete] = useState<Chat | null>(null);
  const [chatDeleteError, setChatDeleteError] = useState("");
  const [selectedChatId, setSelectedChatId] = useState<number | null>(null);
  const [chatHistory, setChatHistory] = useState<ChatHistoryData | null>(null);
  const [chatHistoryStatus, setChatHistoryStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [chatHistoryError, setChatHistoryError] = useState("");
  const [query, setQuery] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [pendingMessage, setPendingMessage] = useState<PendingMessage | null>(null);
  const [firstMessageTransition, setFirstMessageTransition] = useState(false);

  useEffect(() => {
    if (!firstMessageTransition) return;
    const timeoutId = window.setTimeout(() => setFirstMessageTransition(false), 420);
    return () => window.clearTimeout(timeoutId);
  }, [firstMessageTransition]);

  useEffect(() => {
    if (!auth) return;
    const accessToken = auth.accessToken;
    let active = true;
    async function loadChats() {
      setChatStatus("loading");
      setChatError("");
      try {
        const response = await fetch(`${BACKEND_URL}/api/chats`, {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        const data = await readJsonResponse(response);
        if (!response.ok) {
          throw new Error(
            isRecord(data) && typeof data.detail === "string"
              ? data.detail
              : "Не удалось загрузить список чатов",
          );
        }
        if (!isChatList(data)) throw new Error("Сервер вернул список чатов в неизвестном формате");
        if (active) {
          setChats(data);
          setChatStatus("success");
        }
      } catch (loadError) {
        if (active) {
          setChats([]);
          setChatStatus("error");
          setChatError(
            loadError instanceof Error
              ? loadError.message
              : "Не удалось загрузить список чатов",
          );
        }
      }
    }
    void loadChats();
    return () => {
      active = false;
    };
  }, [auth, chatRefresh]);

  useEffect(() => {
    if (!auth || selectedChatId === null) return;
    const accessToken = auth.accessToken;
    let active = true;
    async function loadChatHistory() {
      setChatHistoryStatus("loading");
      setChatHistoryError("");
      try {
        const response = await fetch(`${BACKEND_URL}/api/chats/${selectedChatId}`, {
          headers: { Authorization: `Bearer ${accessToken}` },
          cache: "no-store",
        });
        const data = await readJsonResponse(response);
        if (!response.ok) {
          throw new Error(
            isRecord(data) && typeof data.detail === "string"
              ? data.detail
              : "Не удалось загрузить историю чата",
          );
        }
        if (!isChatHistory(data)) throw new Error("Сервер вернул историю чата в неизвестном формате");
        if (active) {
          setChatHistory(data);
          setChatHistoryStatus("success");
          setPendingMessage(null);
        }
      } catch (loadError) {
        if (active) {
          setChatHistory(null);
          setChatHistoryStatus("error");
          setPendingMessage(null);
          setChatHistoryError(
            loadError instanceof Error
              ? loadError.message
              : "Не удалось загрузить историю чата",
          );
        }
      }
    }
    void loadChatHistory();
    return () => {
      active = false;
    };
  }, [auth, selectedChatId, chatRefresh]);

  function resetChatState() {
    setChats([]);
    setChatStatus("idle");
    setChatError("");
    setDeletingChatId(null);
    setChatToDelete(null);
    setChatDeleteError("");
    setSelectedChatId(null);
    setChatHistory(null);
    setChatHistoryStatus("idle");
    setChatHistoryError("");
    setSubmitting(false);
    setPendingMessage(null);
    setFirstMessageTransition(false);
    setQuery("");
  }

  async function sendQuery(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const request = query.trim();
    if (!request || submitting) return;
    setSubmitting(true);
    setPendingMessage({ text: request, response: null });
    if (selectedChatId === null) setFirstMessageTransition(true);
    setChatHistoryStatus("idle");
    setChatHistoryError("");
    setQuery("");
    try {
      const response = await fetch(`${BACKEND_URL}/api/ask`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${auth?.accessToken || ""}`,
        },
        body: JSON.stringify({ text: request, chat_id: selectedChatId }),
      });
      const data = await readJsonResponse(response);
      if (!response.ok) {
        throw new Error(
          isRecord(data) && typeof data.detail === "string"
            ? data.detail
            : "Не удалось отправить запрос",
        );
      }
      if (!isRecord(data) || typeof data.interpretation !== "string") {
        throw new Error("Сервер вернул ответ в неизвестном формате");
      }
      setPendingMessage({ text: request, response: data.interpretation });
      if (typeof data.chat_id === "number") setSelectedChatId(data.chat_id);
      setChatRefresh((current) => current + 1);
    } catch (sendError) {
      setPendingMessage(null);
      setChatHistoryStatus("error");
      setChatHistoryError(
        sendError instanceof Error
          ? sendError.message
          : "Не удалось получить ответ от сервера",
      );
    } finally {
      setSubmitting(false);
    }
  }

  function createChat() {
    setSelectedChatId(null);
    setChatHistory(null);
    setChatHistoryStatus("idle");
    setChatHistoryError("");
    setSubmitting(false);
    setPendingMessage(null);
    setFirstMessageTransition(false);
    setQuery("");
  }

  function selectChat(id: number) {
    if (selectedChatId === id) return;
    setSubmitting(false);
    setPendingMessage(null);
    setFirstMessageTransition(false);
    setChatHistory(null);
    setChatHistoryStatus("idle");
    setChatHistoryError("");
    setSelectedChatId(id);
  }

  async function deleteChat(chatId: number) {
    if (!auth) return;
    setDeletingChatId(chatId);
    setChatDeleteError("");
    try {
      const response = await fetch(`${BACKEND_URL}/api/chats/${chatId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${auth.accessToken}` },
      });
      const data = await readJsonResponse(response);
      if (!response.ok) {
        throw new Error(
          isRecord(data) && typeof data.detail === "string"
            ? data.detail
            : "Не удалось удалить чат",
        );
      }
      setChats((current) => current.filter((item) => item.id !== chatId));
      if (selectedChatId === chatId) createChat();
    } catch (deleteError) {
      setChatDeleteError(
        deleteError instanceof Error
          ? deleteError.message
          : "Не удалось удалить чат",
      );
    } finally {
      setDeletingChatId(null);
    }
  }

  return {
    chats,
    chatStatus,
    chatError,
    deletingChatId,
    chatToDelete,
    setChatToDelete,
    chatDeleteError,
    selectedChatId,
    chatHistory,
    chatHistoryStatus,
    chatHistoryError,
    query,
    setQuery,
    submitting,
    pendingMessage,
    firstMessageTransition,
    refreshChats: () => setChatRefresh((current) => current + 1),
    resetChatState,
    sendQuery,
    createChat,
    selectChat,
    deleteChat,
  };
}
