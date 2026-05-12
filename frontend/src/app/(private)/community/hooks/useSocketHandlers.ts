"use client";

import { useCallback } from "react";
import type { CommunityUser, CommunityMember, OnlineStatus, DirectMessage } from "../types";
import type { UiMessage } from "../types/controller.types";
import type {
    Message as ApiMessage,
} from "@/lib/api/endpoints/community/community.type";
import {
    type SocketDMMessagePayload,
    type SocketPresencePayload,
    type SocketReactionAddedPayload,
    type SocketReactionRemovedPayload,
    type SocketMessageEditedPayload,
    useCommunitySocket,
} from "@/features/community/hooks/use-community-socket";
import { signOut } from "next-auth/react";
import { toast } from "sonner";
import {
    mapApiMessageToCommunityMember,
    mapApiMessageToUiMessage,
    getInitials,
} from "../mappers/index.mappers";
import { mapSocketPresenceStatus } from "../utils/presence.utils";
import { normalizeSocketDMMessage, resolveDMCounterpartId } from "../utils/dm.utils";
import { upsertUiMessageRecord, patchUiMessageRecordById } from "../utils/message.utils";

interface UseSocketHandlersParams {
    resolvedCurrentUserId: string | undefined;
    selectedId: string;
    presenceByUserId: Record<string, OnlineStatus>;
    hydrateLiveMessage: (message: ApiMessage) => ApiMessage;
    setUserPresence: (userId: string, status: OnlineStatus) => void;
    upsertCommunityUser: (user: CommunityUser) => void;
    setChannelMessagesById: React.Dispatch<React.SetStateAction<Record<string, UiMessage[]>>>;
    setChannelMembersById: React.Dispatch<React.SetStateAction<Record<string, CommunityMember[]>>>;
    setDmMessagesById: React.Dispatch<React.SetStateAction<Record<string, UiMessage[]>>>;
    upsertDMPreview: (params: {
        conversationId: string;
        counterpartId: string;
        message: ApiMessage;
        conversation?: any;
    }) => void;
    setPlatformChannels: React.Dispatch<React.SetStateAction<any[]>>;
    setPrivateGroups: React.Dispatch<React.SetStateAction<any[]>>;
    setSelectedId: React.Dispatch<React.SetStateAction<string>>;
}

export function useSocketHandlers({
    resolvedCurrentUserId,
    selectedId,
    presenceByUserId,
    hydrateLiveMessage,
    setUserPresence,
    upsertCommunityUser,
    setChannelMessagesById,
    setChannelMembersById,
    setDmMessagesById,
    upsertDMPreview,
    setPlatformChannels,
    setPrivateGroups,
    setSelectedId,
}: UseSocketHandlersParams) {
    const handleSocketPresence = useCallback(
        (payload: SocketPresencePayload) => {
            if (!payload.userId) return;
            setUserPresence(payload.userId, mapSocketPresenceStatus(payload.status));
        },
        [setUserPresence],
    );

    const handleSocketChannelMessage = useCallback(
        ({ channelId, message }: { channelId: string; message: ApiMessage }) => {
            const hydratedMessage = hydrateLiveMessage(message);
            const mappedMessage = mapApiMessageToUiMessage(hydratedMessage);
            setChannelMessagesById((prev) =>
                upsertUiMessageRecord(prev, channelId, mappedMessage),
            );

            if (!hydratedMessage.author) return;

            const mappedMember = mapApiMessageToCommunityMember(hydratedMessage);
            const nextMemberStatus =
                presenceByUserId[mappedMember.id] ?? mappedMember.status;

            setChannelMembersById((prev) => {
                const currentMembers = prev[channelId] ?? [];
                const existingIndex = currentMembers.findIndex(
                    (member) => member.id === mappedMember.id,
                );

                if (existingIndex === -1) {
                    return {
                        ...prev,
                        [channelId]: [
                            ...currentMembers,
                            {
                                ...mappedMember,
                                status: nextMemberStatus,
                            },
                        ],
                    };
                }

                return {
                    ...prev,
                    [channelId]: currentMembers.map((member, index) =>
                        index === existingIndex
                            ? {
                                ...mappedMember,
                                ...member,
                                status: presenceByUserId[mappedMember.id] ?? member.status,
                            }
                            : member,
                    ),
                };
            });

            const displayName =
                hydratedMessage.author.name?.trim() ||
                hydratedMessage.author.username ||
                hydratedMessage.author.email?.split("@")[0] ||
                hydratedMessage.author.id;

            upsertCommunityUser({
                id: hydratedMessage.author.id,
                name: displayName,
                username:
                    hydratedMessage.author.username ||
                    hydratedMessage.author.email?.split("@")[0] ||
                    hydratedMessage.author.id.slice(0, 10),
                initials: getInitials(displayName),
                status: presenceByUserId[hydratedMessage.author.id] ?? "offline",
            });
        },
        [hydrateLiveMessage, presenceByUserId, upsertCommunityUser, setChannelMessagesById, setChannelMembersById],
    );

    const handleSocketDMMessage = useCallback(
        (payload: SocketDMMessagePayload) => {
            const normalized = normalizeSocketDMMessage(payload.message);
            if (!normalized?.message) return;

            const message = hydrateLiveMessage(normalized.message);
            const conversationId = normalized.conversation?.id ?? message.dmId;
            if (!conversationId) return;

            setDmMessagesById((prev) =>
                upsertUiMessageRecord(prev, conversationId, mapApiMessageToUiMessage(message)),
            );

            const counterpartId = resolveDMCounterpartId(
                normalized.conversation,
                resolvedCurrentUserId,
                message.authorId,
                payload.participantId,
            );

            if (message.author && message.authorId !== resolvedCurrentUserId) {
                const displayName =
                    message.author.name?.trim() ||
                    message.author.username ||
                    message.author.email?.split("@")[0] ||
                    message.author.id;

                upsertCommunityUser({
                    id: message.author.id,
                    name: displayName,
                    username:
                        message.author.username ||
                        message.author.email?.split("@")[0] ||
                        message.author.id.slice(0, 10),
                    initials: getInitials(displayName),
                    status: presenceByUserId[message.author.id] ?? "offline",
                });
            }

            if (!counterpartId) return;

            upsertDMPreview({
                conversationId,
                counterpartId,
                message,
                conversation: normalized.conversation,
            });
        },
        [
            hydrateLiveMessage,
            presenceByUserId,
            resolvedCurrentUserId,
            upsertCommunityUser,
            upsertDMPreview,
            setDmMessagesById,
        ],
    );

    const handleSocketReactionAdded = useCallback(
        (payload: SocketReactionAddedPayload) => {
            const updatedMessage = hydrateLiveMessage(payload.reaction);
            const mappedMessage = mapApiMessageToUiMessage(updatedMessage);
            const nextMessage: UiMessage =
                payload.userId === resolvedCurrentUserId
                    ? {
                        ...mappedMessage,
                        reactions: (mappedMessage.reactions ?? []).map((reaction) =>
                            reaction.emoji === payload.emoji
                                ? {
                                    ...reaction,
                                    reacted: true,
                                    count: Math.max(reaction.count, 1),
                                }
                                : reaction,
                        ),
                    }
                    : mappedMessage;

            if (updatedMessage.channelId) {
                setChannelMessagesById((prev) =>
                    upsertUiMessageRecord(prev, updatedMessage.channelId as string, nextMessage),
                );
            }

            if (updatedMessage.dmId) {
                setDmMessagesById((prev) =>
                    upsertUiMessageRecord(prev, updatedMessage.dmId as string, nextMessage),
                );
            }
        },
        [hydrateLiveMessage, resolvedCurrentUserId, setChannelMessagesById, setDmMessagesById],
    );

    const handleSocketReactionRemoved = useCallback(
        (payload: SocketReactionRemovedPayload) => {
            const updateMessage = (message: UiMessage) => {
                const nextReactions = (message.reactions ?? [])
                    .map((reaction) => {
                        if (reaction.emoji !== payload.emoji) return reaction;

                        return {
                            ...reaction,
                            reacted:
                                payload.userId === resolvedCurrentUserId ? false : reaction.reacted,
                            count: Math.max(reaction.count - 1, 0),
                        };
                    })
                    .filter((reaction) => reaction.count > 0);

                return {
                    ...message,
                    reactions: nextReactions,
                };
            };

            setChannelMessagesById((prev) =>
                patchUiMessageRecordById(prev, payload.messageId, updateMessage),
            );
            setDmMessagesById((prev) =>
                patchUiMessageRecordById(prev, payload.messageId, updateMessage),
            );
        },
        [resolvedCurrentUserId, setChannelMessagesById, setDmMessagesById],
    );

    const handleSocketMessageEdited = useCallback(
        (payload: SocketMessageEditedPayload) => {
            const { messageId, content, channelId, dmId } = payload;

            const updateMessage = (msg: UiMessage) => ({
                ...msg,
                content,
                edited: true,
            });

            if (channelId) {
                setChannelMessagesById((prev) =>
                    patchUiMessageRecordById(prev, messageId, updateMessage),
                );
            } else if (dmId) {
                setDmMessagesById((prev) =>
                    patchUiMessageRecordById(prev, messageId, updateMessage),
                );
            }
        },
        [setChannelMessagesById, setDmMessagesById],
    );

    const { connected: communitySocketConnected, emit: emitCommunityEvent } =
        useCommunitySocket({
            userId: resolvedCurrentUserId,
            handlers: {
                onConnect: () => {
                    if (resolvedCurrentUserId) {
                        setUserPresence(resolvedCurrentUserId, "online");
                    }
                },
                onDisconnect: () => {
                    if (resolvedCurrentUserId) {
                        setUserPresence(resolvedCurrentUserId, "offline");
                    }
                },
                onConnectError: (message) => {
                    console.warn("[CommunitySocket] Connection error:", message);
                    const lowerMsg = message.toLowerCase();
                    if (lowerMsg.includes("unauthorized") || lowerMsg.includes("auth") || lowerMsg.includes("token")) {
                        signOut({ callbackUrl: "/login" });
                    }
                },
                onError: (payload: any) => {
                    if (!payload || (typeof payload === "object" && Object.keys(payload).length === 0)) {
                        return;
                    }

                    console.warn("[CommunitySocket] Error:", payload);
                    const message = typeof payload === "string" ? payload : payload?.message;

                    if (message) {
                        const lowerMsg = message.toLowerCase();

                        if (lowerMsg.includes("unauthorized") || lowerMsg.includes("auth") || lowerMsg.includes("token") || lowerMsg.includes("sessão expirou")) {
                            signOut({ callbackUrl: "/login" });
                            return;
                        }

                        toast.error(message);
                        if (lowerMsg.includes("banned") || lowerMsg.includes("banido") || lowerMsg.includes("removed") || lowerMsg.includes("removido") || lowerMsg.includes("kick")) {
                            const channelToFilter = selectedId;
                            setPrivateGroups((prev) => prev.filter((ch) => ch.id !== channelToFilter));
                            setPlatformChannels((prev) => prev.filter((ch) => ch.id !== channelToFilter));
                            setSelectedId("announcements");
                        }
                    }
                },
                onChannelMessage: handleSocketChannelMessage,
                onDMMessage: handleSocketDMMessage,
                onUserOnline: ({ userId }) => {
                    setUserPresence(userId, "online");
                },
                onUserOffline: ({ userId }) => {
                    setUserPresence(userId, "offline");
                },
                onPresenceUpdated: handleSocketPresence,
                onPresenceStatus: handleSocketPresence,
                onReactionAdded: handleSocketReactionAdded,
                onReactionRemoved: handleSocketReactionRemoved,
                onMessageEdited: handleSocketMessageEdited,
            },
        });

    return {
        communitySocketConnected,
        emitCommunityEvent,
    };
}
