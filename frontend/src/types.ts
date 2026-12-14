export type AuthMode = "login" | "register";

export type AuthToken = {
  accessToken: string;
  username: string;
};

export type Chat = {
  id: number;
  name: string;
};

export type ChatMessage = {
  id: number;
  chat: number;
  time: string;
  text: string;
  files: unknown[];
  ai_response_text: string | null;
  ai_response_model: string | null;
};

export type ChatHistory = {
  id: number;
  name: string;
  messages: ChatMessage[];
};
