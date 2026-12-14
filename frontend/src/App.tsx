import { useState } from "react";
import { useAuth } from "./hooks/useAuth";
import { useChatSession } from "./hooks/useChatSession";
import { useServerStatus } from "./hooks/useServerStatus";
import { AccountMenu } from "./components/AccountMenu";
import { AuthPage } from "./components/AuthPage";
import { ChatList } from "./components/ChatList";
import { DeleteChatDialog } from "./components/DeleteChatDialog";
import { Prompt } from "./components/Prompt";
import { ChatHistory } from "./components/ChatHistory";
import { ChatWordmark } from "./components/ChatWordmark";
import { ModelViewer } from "./components/ModelViewer";
import { ServerStatus } from "./components/ServerStatus";
import "./styles/home.css";

function App() {
  const authState = useAuth();
  const chat = useChatSession(authState.auth);
  const serverStatus = useServerStatus();
  const [modelToView, setModelToView] = useState<string | null>(null);

  if (!authState.auth) {
    return (
      <AuthPage
        mode={authState.mode}
        setMode={authState.setMode}
        username={authState.username}
        setUsername={authState.setUsername}
        password={authState.password}
        setPassword={authState.setPassword}
        showPassword={authState.showPassword}
        setShowPassword={authState.setShowPassword}
        status={authState.status}
        error={authState.error}
        submit={authState.submit}
        serverStatus={<ServerStatus status={serverStatus} />}
      />
    );
  }

  const hasConversation =
    chat.selectedChatId !== null ||
    chat.pendingMessage !== null ||
    chat.chatHistoryStatus === "error";
  const isChatHistoryVisible =
    chat.pendingMessage !== null ||
    chat.chatHistoryStatus === "error" ||
    (chat.selectedChatId !== null &&
      (chat.submitting ||
        (chat.chatHistory?.messages.length ?? 0) > 0));
  const homeStateClass = hasConversation
    ? ` home-with-chat${chat.firstMessageTransition ? " home-first-submit" : ""}`
    : " home-new-chat";

  function logout() {
    chat.resetChatState();
    authState.logout();
  }

  return (
    <main
      className={`home${chat.query && isChatHistoryVisible ? " home-with-query" : ""}${homeStateClass}`}
    >
      <AccountMenu
        username={authState.auth.username}
        onLogout={logout}
      />
      <ChatList
        chats={chat.chats}
        status={chat.chatStatus}
        error={chat.chatError}
        selectedId={chat.selectedChatId}
        deletingId={chat.deletingChatId}
        deleteError={chat.chatDeleteError}
        onSelect={chat.selectChat}
        onRetry={chat.refreshChats}
        onCreate={chat.createChat}
        onDelete={(id) => {
          const selectedChat = chat.chats.find((item) => item.id === id);
          if (selectedChat) chat.setChatToDelete(selectedChat);
        }}
      />
      {chat.chatToDelete ? (
        <DeleteChatDialog
          chatName={chat.chatToDelete.name}
          onCancel={() => chat.setChatToDelete(null)}
          onConfirm={() => {
            const chatId = chat.chatToDelete?.id;
            chat.setChatToDelete(null);
            if (chatId !== undefined) void chat.deleteChat(chatId);
          }}
        />
      ) : null}
      {hasConversation ? (
        <ChatWordmark historyVisible={isChatHistoryVisible} />
      ) : null}
      {isChatHistoryVisible ? (
        <ChatHistory
          history={chat.chatHistory}
          pendingMessage={chat.pendingMessage}
          status={chat.chatHistoryStatus}
          error={chat.chatHistoryError}
          scrollKey={`${chat.selectedChatId}:${chat.submitting ? "loading" : "idle"}`}
          onRetry={chat.refreshChats}
          onOpenModel={setModelToView}
        />
      ) : null}
      <Prompt
        query={chat.query}
        setQuery={chat.setQuery}
        submit={chat.sendQuery}
        loading={chat.submitting}
        showScrollToPrompt={
          isChatHistoryVisible &&
          chat.chatHistoryStatus === "success" &&
          Boolean(chat.chatHistory?.messages.length)
        }
      />
      {modelToView !== null ? (
        <ModelViewer model={modelToView} onClose={() => setModelToView(null)} />
      ) : null}
      <ServerStatus status={serverStatus} />
    </main>
  );
}

export default App;
