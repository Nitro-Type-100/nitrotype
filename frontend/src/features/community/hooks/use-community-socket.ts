"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";
import { API_URL } from "@/lib/api/config";
import { getSocketConfig } from "@/features/config";
import type {
  DMConversation,
  Message,
} from "@/lib/api/endpoints/community/community.type";

export interface SocketChannelMessagePayload {
  channelId: string;
  message: Message;
}

export interface SocketDMMessageEnvelope {
  conversation?: DMConversation;
  message?: Message;
}

export interface SocketDMMessagePayload {
  participantId: string;
  message: Message | SocketDMMessageEnvelope;
}

export interface SocketPresencePayload {
  id?: string;
  userId: string;
  status?: string;
  lastSeenAt?: string | Date;
  createdAt?: string | Date;
  updatedAt?: string | Date;
}

export interface SocketReactionAddedPayload {
  messageId: string;
  emoji: string;
  userId: string;
  reaction: Message;
}

export interface SocketReactionRemovedPayload {
  messageId: string;
  emoji: string;
  userId: string;
}

export interface SocketMessageEditedPayload {
  messageId: string;
  content: string;
  channelId?: string;
  dmId?: string;
}

export interface CommunitySocketHandlers {
  onConnect?: (socket: Socket) => void;
  onDisconnect?: (reason: string) => void;
  onConnectError?: (message: string) => void;
  onError?: (payload: unknown) => void;
  onChannelMessage?: (payload: SocketChannelMessagePayload) => void;
  onDMMessage?: (payload: SocketDMMessagePayload) => void;
  onUserOnline?: (payload: { userId: string }) => void;
  onUserOffline?: (payload: { userId: string }) => void;
  onPresenceUpdated?: (payload: SocketPresencePayload) => void;
  onPresenceStatus?: (payload: SocketPresencePayload) => void;
  onReactionAdded?: (payload: SocketReactionAddedPayload) => void;
  onReactionRemoved?: (payload: SocketReactionRemovedPayload) => void;
  onMessageEdited?: (payload: SocketMessageEditedPayload) => void;
}

interface UseCommunitySocketOptions {
  userId?: string;
  enabled?: boolean;
  handlers?: CommunitySocketHandlers;
}



function resolveSocketErrorMessage(payload: unknown): string | null {
  if (payload instanceof Error) return payload.message;
  if (typeof payload === "string") return payload;
  if (
    payload &&
    typeof payload === "object" &&
    "message" in payload &&
    typeof payload.message === "string"
  ) {
    return payload.message;
  }

  return null;
}

export function useCommunitySocket({
  userId,
  enabled = true,
  handlers,
}: UseCommunitySocketOptions) {
  const handlersRef = useRef<CommunitySocketHandlers>({});
  const socketRef = useRef<Socket | null>(null);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    handlersRef.current = handlers ?? {};
  }, [handlers]);

  useEffect(() => {
    if (!enabled || !userId) return;

    const { origin, path } = getSocketConfig();
    const socket = io(`${origin}/community`, {
      path,
      auth: { userId },
      transports: ["websocket"],
      withCredentials: true,
      autoConnect: true,
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
    });

    socketRef.current = socket;

    const handleConnect = () => {
      setConnected(true);
      setError(null);
      handlersRef.current.onConnect?.(socket);
    };

    const handleDisconnect = (reason: string) => {
      setConnected(false);
      handlersRef.current.onDisconnect?.(reason);
    };

    const handleConnectError = (connectError: Error) => {
      setConnected(false);
      setError(connectError.message);
      handlersRef.current.onConnectError?.(connectError.message);
    };

    const handleError = (payload: unknown) => {
      const message = resolveSocketErrorMessage(payload);
      if (message) {
        setError(message);
      }

      handlersRef.current.onError?.(payload);
    };

    socket.on("connect", handleConnect);
    socket.on("disconnect", handleDisconnect);
    socket.on("connect_error", handleConnectError);
    socket.on("error", handleError);
    socket.on("channel:message", (payload: SocketChannelMessagePayload) => {
      handlersRef.current.onChannelMessage?.(payload);
    });
    socket.on("dm:message", (payload: SocketDMMessagePayload) => {
      handlersRef.current.onDMMessage?.(payload);
    });
    socket.on("user:online", (payload: { userId: string }) => {
      handlersRef.current.onUserOnline?.(payload);
    });
    socket.on("user:offline", (payload: { userId: string }) => {
      handlersRef.current.onUserOffline?.(payload);
    });
    socket.on("presence:updated", (payload: SocketPresencePayload) => {
      handlersRef.current.onPresenceUpdated?.(payload);
    });
    socket.on("presence:status", (payload: SocketPresencePayload) => {
      handlersRef.current.onPresenceStatus?.(payload);
    });
    socket.on("message:reaction:added", (payload: SocketReactionAddedPayload) => {
      handlersRef.current.onReactionAdded?.(payload);
    });
    socket.on(
      "message:reaction:removed",
      (payload: SocketReactionRemovedPayload) => {
        handlersRef.current.onReactionRemoved?.(payload);
      },
    );
    socket.on("message:edited", (payload: SocketMessageEditedPayload) => {
      handlersRef.current.onMessageEdited?.(payload);
    });

    return () => {
      socket.disconnect();
      if (socketRef.current === socket) {
        socketRef.current = null;
      }
      setConnected(false);
    };
  }, [enabled, userId]);

  const emit = useCallback((event: string, payload?: Record<string, unknown>) => {
    socketRef.current?.emit(event, payload);
  }, []);

  const disconnect = useCallback(() => {
    socketRef.current?.disconnect();
    socketRef.current = null;
    setConnected(false);
  }, []);

  return {
    connected,
    error,
    emit,
    disconnect,
  };
}
