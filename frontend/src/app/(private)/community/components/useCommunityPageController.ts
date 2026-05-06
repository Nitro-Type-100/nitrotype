"use client";

import { useMemo, useState, useEffect, useCallback, useRef } from "react";
import type {
  CommunityUser,
  DirectMessage,
  CommunityMember,
  MemberRole as CommunityMemberRole,
  OnlineStatus,
  CommunityChannel,
  CommunityMessage,
} from "@/data/community-mock";
import {
  fetchChannels,
  fetchCreateChannel,
  fetchChannel,
  fetchChannelMessages,
  fetchSendChannelMessage,
  fetchEditMessage,
  fetchDeleteMessage,
  fetchAddReaction,
  fetchRemoveReaction,
  fetchRemoveMember,
  fetchBanMember,
  fetchUpdateMemberRole,
  fetchInviteToChannel,
  fetchMyInvites,
  fetchAcceptInvite,
  fetchRejectInvite,
  fetchDMConversations,
  fetchCreateOrOpenDM,
  fetchDMMessages,
  fetchSendDMMessage,
  fetchUpdateChannel,
  fetchDeleteChannel,
  fetchUpdatePresence,
  fetchPresence,
} from "@/features/community/api/community.service";
import {
  ChannelType,
  UserPresenceStatus,
  MemberRole as ApiMemberRole,
  type DMConversation as ApiDMConversation,
  type Message as ApiMessage,
} from "@/features/community/model/community.type";
import {
  type SocketDMMessagePayload,
  type SocketPresencePayload,
  type SocketReactionAddedPayload,
  type SocketReactionRemovedPayload,
  type SocketMessageEditedPayload,
  useCommunitySocket,
} from "@/features/community/hooks/use-community-socket";
import { useTranslation } from "@/lib/i18n";
import { useSession, signOut } from "next-auth/react";
import { toast } from "sonner";
import {
  fetchUserMe,
  fetchUsers,
  fetchUsersBySearch,
} from "@/lib/api/endpoints/user/user.service";
import { ApiRequestError } from "@/lib/api/errors";
import {
  communityPageLabelsByLocale,
  communityPageNoticesByLocale,
} from "./community-page.labels";
import {
  getInitials,
  isUuid,
  mapApiChannelToCommunityChannel,
  mapApiMessageToCommunityMember,
  mapApiMessageToUiMessage,
  mapApiUserToCommunityUser,
  mapConversationToDM,
  mapPresenceToOnlineStatus,
} from "./community-page.mappers";

type UiMessage = CommunityMessage;

type UiInvite = {
  code: string;
  channelId: string;
  channelName: string;
  expiresAt: string;
};

type SidebarNotice = {
  kind: "success" | "error" | "info";
  message: string;
};

type MessagePayload = {
  content: string;
  mentions?: string[];
  attachmentIds?: string[];
  replyToId?: string;
};

const PRESENCE_HEARTBEAT_MS = 15000;
const PRESENCE_STALE_AFTER_MS = 45000;

type DMMessageEnvelope = {
  conversation?: ApiDMConversation;
  message?: ApiMessage;
};

function filterUsersByQuery(users: CommunityUser[], query: string) {
  const normalizedQuery = query.trim().toLowerCase();
  if (!normalizedQuery) return users;

  return users.filter(
    (user) =>
      user.name.toLowerCase().includes(normalizedQuery) ||
      user.username.toLowerCase().includes(normalizedQuery),
  );
}

function resolvePresenceStatus(status: UserPresenceStatus, lastSeenAt: string): OnlineStatus {
  const mapped = mapPresenceToOnlineStatus(status);
  const lastSeenTime = new Date(lastSeenAt).getTime();
  if (Number.isNaN(lastSeenTime)) return mapped;

  const isStale = Date.now() - lastSeenTime > PRESENCE_STALE_AFTER_MS;
  return isStale ? "offline" : mapped;
}

function mapSocketPresenceStatus(status?: string): OnlineStatus {
  switch ((status ?? "").toUpperCase()) {
    case "ONLINE":
      return "online";
    case "IDLE":
      return "away";
    case "DND":
      return "dnd";
    default:
      return "offline";
  }
}

function upsertUiMessage(messages: UiMessage[], nextMessage: UiMessage): UiMessage[] {
  const existingIndex = messages.findIndex(
    (message) => message.id === nextMessage.id,
  );

  if (existingIndex === -1) {
    return [...messages, nextMessage];
  }

  return messages.map((message, index) =>
    index === existingIndex ? nextMessage : message,
  );
}

function upsertUiMessageRecord(
  collections: Record<string, UiMessage[]>,
  collectionId: string,
  nextMessage: UiMessage,
) {
  return {
    ...collections,
    [collectionId]: upsertUiMessage(collections[collectionId] ?? [], nextMessage),
  };
}

function patchUiMessageRecordById(
  collections: Record<string, UiMessage[]>,
  messageId: string,
  updater: (message: UiMessage) => UiMessage,
) {
  let changed = false;
  const nextCollections: Record<string, UiMessage[]> = {};

  for (const [collectionId, messages] of Object.entries(collections)) {
    const nextMessages = messages.map((message) => {
      if (message.id !== messageId) return message;
      changed = true;
      return updater(message);
    });

    nextCollections[collectionId] = nextMessages;
  }

  return changed ? nextCollections : collections;
}

function normalizeSocketDMMessage(
  payload: SocketDMMessagePayload["message"],
): DMMessageEnvelope | null {
  if (!payload || typeof payload !== "object") return null;

  if ("id" in payload && typeof payload.id === "string") {
    return { message: payload as ApiMessage };
  }

  const envelope = payload as DMMessageEnvelope;
  if (envelope.message && typeof envelope.message.id === "string") {
    return envelope;
  }

  return null;
}

function resolveDMCounterpartId(
  conversation: ApiDMConversation | undefined,
  currentUserId: string | undefined,
  authorId: string,
  participantId: string,
) {
  if (conversation) {
    if (conversation.participantAId === currentUserId) {
      return conversation.participantBId;
    }

    if (conversation.participantBId === currentUserId) {
      return conversation.participantAId;
    }
  }

  if (authorId && authorId !== currentUserId) {
    return authorId;
  }

  return participantId !== currentUserId ? participantId : undefined;
}

function normalizeParticipantUsername(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, "_");
}

function isGenericDMName(name: string, userId: string): boolean {
  const normalized = name.trim().toLowerCase();
  const userSuffix = userId.slice(0, 6).toLowerCase();

  return (
    normalized === `user ${userSuffix}` ||
    normalized === `utilizador ${userSuffix}` ||
    normalized === `utilisateur ${userSuffix}` ||
    normalized === "utilizador desconhecido" ||
    normalized === "unknown"
  );
}

function isGenericDMUsername(username: string, userId: string): boolean {
  const normalized = username.trim().toLowerCase();

  return (
    normalized === userId.slice(0, 10).toLowerCase() ||
    normalized.startsWith("user_")
  );
}

function upsertDMCollection(collection: DirectMessage[], nextDM: DirectMessage) {
  const existing = collection.find(
    (dm) => dm.id === nextDM.id || dm.userId === nextDM.userId,
  );

  const merged: DirectMessage = existing
    ? {
        ...existing,
        ...nextDM,
      }
    : nextDM;

  if (existing) {
    if (
      isGenericDMName(merged.name, merged.userId) &&
      !isGenericDMName(existing.name, existing.userId)
    ) {
      merged.name = existing.name;
    }

    if (
      isGenericDMUsername(merged.username, merged.userId) &&
      !isGenericDMUsername(existing.username, existing.userId)
    ) {
      merged.username = existing.username;
    }

    if (
      (!merged.initials || merged.initials === "U") &&
      existing.initials
    ) {
      merged.initials = existing.initials;
    }
  }

  return [
    merged,
    ...collection.filter(
      (dm) => dm.id !== nextDM.id && dm.userId !== nextDM.userId,
    ),
  ];
}

export function useCommunityPageController() {
  const { locale } = useTranslation();
  const { data: session } = useSession();
  const currentUserId = session?.user?.id;
  const [fallbackCurrentUserId, setFallbackCurrentUserId] = useState<
    string | undefined
  >();
  const resolvedCurrentUserId = currentUserId ?? fallbackCurrentUserId;

  const [platformChannels, setPlatformChannels] = useState<CommunityChannel[]>([]);
  const [privateGroups, setPrivateGroups] = useState<CommunityChannel[]>([]);
  const [channelsLoading, setChannelsLoading] = useState(true);
  const [channelsError, setChannelsError] = useState<string | null>(null);

  const labels = communityPageLabelsByLocale[locale];
  const notices = communityPageNoticesByLocale[locale];

  const [channelMessagesById, setChannelMessagesById] = useState<Record<string, UiMessage[]>>({});
  const [channelMembersById, setChannelMembersById] = useState<Record<string, CommunityMember[]>>({});
  const [, setMessagesLoading] = useState(false);
  const [, setMessagesError] = useState<string | null>(null);

  const [communityUsers, setCommunityUsers] = useState<CommunityUser[]>([]);
  const communityUsersRef = useRef<CommunityUser[]>([]);
  const currentUserIdRef = useRef<string | undefined>(resolvedCurrentUserId);

  useEffect(() => {
    if (currentUserId) return;

    let cancelled = false;

    void fetchUserMe()
      .then((me) => {
        if (!cancelled) {
          setFallbackCurrentUserId((prev) => prev ?? me.id);
        }
      })
      .catch((error) => {
        // Backend doesn't recognize the session or user no longer exists
        if (
          error instanceof ApiRequestError &&
          (error.status === 401 || error.status === 403 || error.status === 404 || error.status === 500)
        ) {
          signOut({ callbackUrl: "/login" });
        }
        return undefined;
      });

    return () => {
      cancelled = true;
    };
  }, [currentUserId]);

  useEffect(() => {
    communityUsersRef.current = communityUsers;
  }, [communityUsers]);

  useEffect(() => {
    currentUserIdRef.current = resolvedCurrentUserId;
  }, [resolvedCurrentUserId]);

  const usersById = useMemo(
    () => new Map(communityUsers.map((user) => [user.id, user])),
    [communityUsers],
  );

  const [pendingInvites, setPendingInvites] = useState<UiInvite[]>([]);
  const [invitesLoading, setInvitesLoading] = useState(false);
  const [sidebarNotice, setSidebarNotice] = useState<SidebarNotice | null>(null);

  const [apiDMs, setApiDMs] = useState<DirectMessage[]>([]);
  const [extraDMs, setExtraDMs] = useState<DirectMessage[]>([]);
  const [dmMessagesById, setDmMessagesById] = useState<Record<string, UiMessage[]>>({});
  const [presenceByUserId, setPresenceByUserId] = useState<Record<string, OnlineStatus>>({});

  const upsertCommunityUser = useCallback(
    (user: CommunityUser) => {
      if (!user.id || user.id === resolvedCurrentUserId) return;

      setCommunityUsers((prev) => {
        const existingIndex = prev.findIndex((entry) => entry.id === user.id);

        if (existingIndex === -1) {
          return [...prev, user];
        }

        const existing = prev[existingIndex];
        const nextUser = {
          ...existing,
          ...user,
        };

        if (
          existing.name === nextUser.name &&
          existing.username === nextUser.username &&
          existing.initials === nextUser.initials &&
          existing.status === nextUser.status
        ) {
          return prev;
        }

        return prev.map((entry, index) =>
          index === existingIndex ? nextUser : entry,
        );
      });
    },
    [resolvedCurrentUserId],
  );

  const setUserPresence = useCallback((userId: string, status: OnlineStatus) => {
    if (!userId) return;

    setPresenceByUserId((prev) =>
      prev[userId] === status ? prev : { ...prev, [userId]: status },
    );

    setCommunityUsers((prev) => {
      let changed = false;

      const nextUsers = prev.map((user) => {
        if (user.id !== userId || user.status === status) {
          return user;
        }

        changed = true;
        return {
          ...user,
          status,
        };
      });

      return changed ? nextUsers : prev;
    });
  }, []);

  const upsertDMPreview = useCallback(
    ({
      conversationId,
      counterpartId,
      message,
      conversation,
    }: {
      conversationId: string;
      counterpartId: string;
      message: ApiMessage;
      conversation?: ApiDMConversation;
    }) => {
      const knownUser = usersById.get(counterpartId);
      const participantName = conversation?.participantName?.trim();
      const participantUsername = participantName
        ? normalizeParticipantUsername(participantName)
        : undefined;
      const messageAuthorId = message.authorId || message.author?.id || "";
      const incomingFromCounterpart = messageAuthorId === counterpartId;

      const fallbackName =
        knownUser?.name ||
        participantName ||
        (incomingFromCounterpart
          ? message.author?.name?.trim() ||
            message.author?.username ||
            message.author?.email?.split("@")[0]
          : undefined) ||
        `User ${counterpartId.slice(0, 6)}`;
      const fallbackUsername =
        knownUser?.username ||
        participantUsername ||
        (incomingFromCounterpart
          ? message.author?.username ||
            message.author?.email?.split("@")[0]
          : undefined) ||
        counterpartId.slice(0, 10);

      const nextDM: DirectMessage = {
        id: conversationId,
        userId: counterpartId,
        name: fallbackName,
        username: fallbackUsername,
        initials: knownUser?.initials ?? getInitials(fallbackName),
        status: presenceByUserId[counterpartId] ?? knownUser?.status ?? "offline",
        lastMessage: message.content,
        lastAt: message.createdAt,
      };

      setApiDMs((prev) =>
        prev.some((dm) => dm.id === conversationId || dm.userId === counterpartId)
          ? upsertDMCollection(prev, nextDM)
          : prev,
      );
      setExtraDMs((prev) => upsertDMCollection(prev, nextDM));
    },
    [presenceByUserId, usersById],
  );

  const hydrateLiveMessage = useCallback(
    (message: ApiMessage): ApiMessage => {
      const knownAuthor = usersById.get(message.authorId);
      const isCurrentUser = message.authorId === resolvedCurrentUserId;
      const fallbackUsername =
        message.author?.username ||
        (isCurrentUser
          ? session?.user?.email?.split("@")[0]?.trim()
          : undefined) ||
        knownAuthor?.username ||
        (message.authorId ? `user_${message.authorId.slice(0, 8)}` : "user");
      const fallbackName =
        message.author?.name?.trim() ||
        (isCurrentUser ? session?.user?.name?.trim() : undefined) ||
        knownAuthor?.name ||
        (message.authorId ? `User ${message.authorId.slice(0, 6)}` : "User");
      const fallbackEmail =
        message.author?.email?.trim() ||
        (isCurrentUser ? session?.user?.email?.trim() : undefined) ||
        `${fallbackUsername}@local`;

      if (
        message.author &&
        message.author.name?.trim() &&
        message.author.username
      ) {
        return message;
      }

      return {
        ...message,
        author: {
          id: message.authorId,
          name: fallbackName,
          username: fallbackUsername,
          email: fallbackEmail,
        },
      };
    },
    [resolvedCurrentUserId, session?.user?.email, session?.user?.name, usersById],
  );

  const dms = useMemo(() => {
    const existingUserIds = new Set(apiDMs.map((dm) => dm.userId));
    const merged = [
      ...apiDMs,
      ...extraDMs.filter((dm) => !existingUserIds.has(dm.userId)),
    ];

    return merged.map((dm) => ({
      ...dm,
      status: presenceByUserId[dm.userId] ?? dm.status,
    }));
  }, [apiDMs, extraDMs, presenceByUserId]);

  const allChannels = useMemo(
    () => [...platformChannels, ...privateGroups],
    [platformChannels, privateGroups],
  );
  const channelNamesById = useMemo(
    () => new Map(allChannels.map((channel) => [channel.id, channel.name])),
    [allChannels],
  );

  const [rejectedCodes, setRejectedCodes] = useState<string[]>(() => {
    if (typeof window !== "undefined") {
      try {
        const saved = localStorage.getItem("rejected_invites");
        return saved ? JSON.parse(saved) : [];
      } catch {
        return [];
      }
    }
    return [];
  });

  const sidebarInvites = useMemo(
    () =>
      pendingInvites
        .filter((invite) => !rejectedCodes.includes(invite.code))
        .map((invite) => ({
          code: invite.code,
          channelName:
            invite.channelName ||
            channelNamesById.get(invite.channelId) ||
            `#${invite.channelId.slice(0, 8)}`,
          expiresAt: invite.expiresAt,
        })),
    [channelNamesById, pendingInvites, rejectedCodes],
  );

  const [selectedId, setSelectedId] = useState<string>(() => {
    if (typeof window !== "undefined") {
      try {
        return localStorage.getItem("community_selected_id") || "";
      } catch {
        return "";
      }
    }
    return "";
  });

  useEffect(() => {
    if (selectedId) {
      try {
        localStorage.setItem("community_selected_id", selectedId);
      } catch {}
    }
  }, [selectedId]);

  const [removedMemberIdsByChannel, setRemovedMemberIdsByChannel] = useState<Record<string, string[]>>(() => {
    if (typeof window !== "undefined") {
      try {
        const saved = localStorage.getItem("community_removed_members");
        return saved ? JSON.parse(saved) : {};
      } catch {
        return {};
      }
    }
    return {};
  });

  const registerRemovedMember = useCallback((channelId: string, memberId: string) => {
    setRemovedMemberIdsByChannel((prev) => {
      const current = prev[channelId] ?? [];
      if (current.includes(memberId)) return prev;
      const next = {
        ...prev,
        [channelId]: [...current, memberId],
      };
      if (typeof window !== "undefined") {
        try {
          localStorage.setItem("community_removed_members", JSON.stringify(next));
        } catch {}
      }
      return next;
    });
  }, []);

  const [memberPanelOpen, setMemberPanelOpen] = useState(true);
  const [createGroupOpen, setCreateGroupOpen] = useState(false);
  const [editGroupOpen, setEditGroupOpen] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const selectedChannel = allChannels.find((channel) => channel.id === selectedId);
  const selectedDM = dms.find((dm) => dm.id === selectedId);
  const selectedChannelMembers = useMemo(() => {
    if (!selectedChannel) return [];

    const removedList = removedMemberIdsByChannel[selectedChannel.id] ?? [];

    const channelMembers = (channelMembersById[selectedChannel.id] ?? []).filter(
      (m) => !removedList.includes(m.id)
    );

    const visibleMessageMembers = (channelMessagesById[selectedChannel.id] ?? [])
      .map((message) => {
        const knownUser = usersById.get(message.authorId);
        const fallbackName =
          knownUser?.name ||
          message.authorName ||
          `User ${message.authorId.slice(0, 6)}`;

        return {
          id: message.authorId,
          name: fallbackName,
          username:
            knownUser?.username ||
            fallbackName.toLowerCase().replace(/\s+/g, "_") ||
            message.authorId.slice(0, 10),
          avatarInitials: knownUser?.initials || message.authorInitials,
          role: "GROUP_MEMBER" as const,
          status: knownUser?.status ?? "offline",
        };
      })
      .filter((member) => Boolean(member.id) && !removedList.includes(member.id));

    const selfFallback: CommunityMember[] =
      channelMembers.length === 0 &&
      visibleMessageMembers.length === 0 &&
      resolvedCurrentUserId
        ? [
            {
              id: resolvedCurrentUserId,
              name: session?.user?.name?.trim() || "You",
              username: session?.user?.email?.split("@")[0]?.trim() || "you",
              avatarInitials: getInitials(session?.user?.name?.trim() || "You"),
              role: "GROUP_MEMBER",
              status: "online",
            },
          ]
        : [];

    let baseMembers = Array.from(
      new Map(
        [...selfFallback, ...visibleMessageMembers, ...channelMembers].map((member) => [
          member.id,
          member,
        ]),
      ).values(),
    );

    if (channelMembers.length > 0) {
      const activeIds = new Set(channelMembers.map((m) => m.id));
      baseMembers = baseMembers.filter((member) => member.id === resolvedCurrentUserId || activeIds.has(member.id));
    }

    return baseMembers.map((member) => {
      const resolvedStatus =
        member.id === resolvedCurrentUserId
          ? (presenceByUserId[member.id] ?? "online")
          : (presenceByUserId[member.id] ?? member.status);

      let resolvedRole = member.role;
      if (selectedChannel.isPrivate && selectedChannel.createdBy && member.id === selectedChannel.createdBy) {
        resolvedRole = "GROUP_OWNER";
      }

      return {
        ...member,
        role: resolvedRole,
        status: resolvedStatus,
      };
    });
  }, [
    channelMembersById,
    channelMessagesById,
    presenceByUserId,
    removedMemberIdsByChannel,
    resolvedCurrentUserId,
    selectedChannel,
    session?.user?.email,
    session?.user?.name,
    usersById,
  ]);

  const mentionCandidates = selectedChannelMembers.map((member) => ({
    id: member.id,
    name: member.name,
    username: member.username,
  }));

  const selectedDMMembers = useMemo(() => {
    if (!selectedDM) return [];

    const knownCounterpart = usersById.get(selectedDM.userId);
    const currentUserName = session?.user?.name?.trim() || "You";
    const currentUserUsername =
      session?.user?.email?.split("@")[0]?.trim() || "you";
    const currentUserStatus =
      resolvedCurrentUserId && presenceByUserId[resolvedCurrentUserId]
        ? presenceByUserId[resolvedCurrentUserId]
        : "online";
    const counterpartStatus =
      presenceByUserId[selectedDM.userId] ?? selectedDM.status;

    const members: CommunityMember[] = [
      {
        id: resolvedCurrentUserId ?? "self",
        name: currentUserName,
        username: currentUserUsername,
        avatarInitials: getInitials(currentUserName),
        role: "GROUP_MEMBER",
        status: currentUserStatus,
      },
      {
        id: selectedDM.userId,
        name: selectedDM.name || knownCounterpart?.name || "User",
        username:
          selectedDM.username || knownCounterpart?.username || selectedDM.userId,
        avatarInitials: selectedDM.initials || knownCounterpart?.initials || getInitials(selectedDM.name || knownCounterpart?.name || "User"),
        role: "GROUP_MEMBER",
        status: counterpartStatus,
      },
    ];

    return Array.from(new Map(members.map((member) => [member.id, member])).values());
  }, [
    presenceByUserId,
    resolvedCurrentUserId,
    selectedDM,
    session?.user?.email,
    session?.user?.name,
    usersById,
  ]);

  const selectableUsers = useMemo(
    () => communityUsers.filter((user) => user.id !== resolvedCurrentUserId),
    [communityUsers, resolvedCurrentUserId],
  );

  const loadChannels = useCallback(async () => {
    try {
      setChannelsLoading(true);
      setChannelsError(null);
      const data = await fetchChannels();
      setPlatformChannels(data.public.map((channel) => mapApiChannelToCommunityChannel(channel, false)));
      setPrivateGroups(data.private.map((channel) => mapApiChannelToCommunityChannel(channel, true)));
    } catch {
      setChannelsError("Failed to load channels");
    } finally {
      setChannelsLoading(false);
    }
  }, []);

  const loadCommunityUsers = useCallback(async () => {
    const discovered = new Map<string, CommunityUser>();
    let userDirectoryRestricted = false;

    function rememberUser(user: CommunityUser) {
      if (!user.id || user.id === resolvedCurrentUserId) return;
      if (discovered.has(user.id)) return;
      discovered.set(user.id, user);
    }

    try {
      const users = await fetchUsers();
      users.forEach((user) => {
        try {
          rememberUser(mapApiUserToCommunityUser(user));
        } catch {
          // Skip malformed user records without breaking full list loading.
        }
      });
    } catch (error) {
      if (error instanceof ApiRequestError && error.status === 403) {
        userDirectoryRestricted = true;
      }
    }

    try {
      const channels = await fetchChannels();
      const channelIds = [...channels.public, ...channels.private].map(
        (channel) => channel.id,
      );

      await Promise.all(
        channelIds.map(async (channelId) => {
          try {
            const messages = await fetchChannelMessages(channelId, 50);
            messages.forEach((message) => {
              if (!message.author) return;

              const displayName =
                message.author.name?.trim() ||
                message.author.username ||
                message.author.email ||
                message.author.id;

              rememberUser({
                id: message.author.id,
                name: displayName,
                username:
                  message.author.username ||
                  message.author.email?.split("@")[0] ||
                  message.author.id.slice(0, 10),
                initials: getInitials(displayName),
                status: "offline",
              });
            });
          } catch {
            // Continue discovering users from remaining channels.
          }
        }),
      );
    } catch {
      // Ignore; channel message discovery is best effort.
    }

    try {
      const conversations = await fetchDMConversations();
      conversations.forEach((conversation) => {
        const counterpartId =
          conversation.participantId ??
          (resolvedCurrentUserId &&
          conversation.participantAId === resolvedCurrentUserId
            ? conversation.participantBId
            : conversation.participantAId);
        const participantName = conversation.participantName?.trim();

        const existing = discovered.get(counterpartId);
        rememberUser(
          existing ?? {
            id: counterpartId,
            name: participantName || `User ${counterpartId.slice(0, 8)}`,
            username:
              (participantName
                ? normalizeParticipantUsername(participantName)
                : undefined) || counterpartId.slice(0, 10),
            initials: getInitials(participantName || counterpartId),
            status: "offline",
          },
        );
      });
    } catch {
      // Ignore; DM discovery is best effort.
    }

    if (discovered.size === 0) {
      try {
        const me = await fetchUserMe();
        const mapped = mapApiUserToCommunityUser(me);
        rememberUser(mapped);
      } catch {
        // Keep empty directory if no fallback source is available.
      }
    }

    setCommunityUsers((prev) => {
      const merged = new Map(prev.map((user) => [user.id, user]));
      discovered.forEach((user, id) => {
        if (!merged.has(id)) merged.set(id, user);
      });
      return Array.from(merged.values());
    });

    if (discovered.size === 0 && userDirectoryRestricted) {
      setSidebarNotice({
        kind: "info",
        message: notices.userDirectoryRestricted,
      });
    }
  }, [notices.userDirectoryRestricted, resolvedCurrentUserId]);

  const loadInvites = useCallback(async () => {
    try {
      setInvitesLoading(true);
      const invites = await fetchMyInvites();
      setPendingInvites(
        invites
          .filter((invite) => invite.status === "PENDING")
          .map((invite) => ({
            code: invite.code,
            channelId: invite.channelId,
            channelName: invite.channelName,
            expiresAt: invite.expiresAt,
          })),
      );
    } catch {
      setPendingInvites([]);
    } finally {
      setInvitesLoading(false);
    }
  }, []);

  const loadDMConversations = useCallback(async () => {
    try {
      const conversations = await fetchDMConversations();
      const mappedConversations = conversations.map((conversation) =>
        mapConversationToDM(conversation, resolvedCurrentUserId, usersById, locale),
      );
      setApiDMs(mappedConversations);

      setCommunityUsers((prev) => {
        const known = new Set(prev.map((user) => user.id));
        const additions = mappedConversations
          .filter(
            (dm) =>
              dm.userId !== resolvedCurrentUserId && !known.has(dm.userId),
          )
          .map((dm) => ({
            id: dm.userId,
            name: dm.name,
            username: dm.username,
            initials: dm.initials,
            status: dm.status,
          }));

        return additions.length > 0 ? [...prev, ...additions] : prev;
      });

      return mappedConversations;
    } catch (error) {
      console.error("Failed to load DM conversations:", error);
      return [];
    }
  }, [locale, resolvedCurrentUserId, usersById]);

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
    [hydrateLiveMessage, presenceByUserId, upsertCommunityUser],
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
    [hydrateLiveMessage, resolvedCurrentUserId],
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
    [resolvedCurrentUserId],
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
    [],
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
          // Only sign out if the connection error is due to authentication failure
          if (lowerMsg.includes("unauthorized") || lowerMsg.includes("auth") || lowerMsg.includes("token")) {
            signOut({ callbackUrl: "/login" });
          }
        },
        onError: (payload: any) => {
          if (!payload || (typeof payload === "object" && Object.keys(payload).length === 0)) {
            return; // Ignore empty error payloads
          }
          
          console.warn("[CommunitySocket] Error:", payload);
          const message = typeof payload === "string" ? payload : payload?.message;
          
          if (message) {
            const lowerMsg = message.toLowerCase();
            
            // If session expired, redirect to login
            if (lowerMsg.includes("unauthorized") || lowerMsg.includes("auth") || lowerMsg.includes("token") || lowerMsg.includes("sessão expirou")) {
              signOut({ callbackUrl: "/login" });
              return;
            }

            toast.error(message);
            // If the error implies they were removed/banned from the current channel, redirect to general group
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

  useEffect(() => {
    let cancelled = false;

    queueMicrotask(() => {
      if (!cancelled) {
        void loadChannels();
      }
    });

    return () => {
      cancelled = true;
    };
  }, [loadChannels]);

  useEffect(() => {
    let cancelled = false;

    queueMicrotask(() => {
      if (!cancelled) {
        void loadCommunityUsers();
      }
    });

    return () => {
      cancelled = true;
    };
  }, [loadCommunityUsers]);

  useEffect(() => {
    let cancelled = false;

    queueMicrotask(() => {
      if (!cancelled) {
        void loadInvites();
      }
    });

    return () => {
      cancelled = true;
    };
  }, [loadInvites]);

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      void loadInvites();
    }, 15000);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [loadInvites]);

  useEffect(() => {
    let cancelled = false;

    queueMicrotask(() => {
      if (!cancelled) {
        void loadDMConversations();
      }
    });

    return () => {
      cancelled = true;
    };
  }, [loadDMConversations]);

  useEffect(() => {
    const channelId = selectedChannel?.id;
    if (!communitySocketConnected || !channelId) return;

    emitCommunityEvent("channel:join", { channelId });

    return () => {
      emitCommunityEvent("channel:leave", { channelId });
    };
  }, [communitySocketConnected, emitCommunityEvent, selectedChannel?.id]);

  useEffect(() => {
    const participantId = selectedDM?.userId;
    if (!communitySocketConnected || !participantId || !isUuid(participantId)) {
      return;
    }

    emitCommunityEvent("dm:join", { participantId });

    return () => {
      emitCommunityEvent("dm:leave", { participantId });
    };
  }, [communitySocketConnected, emitCommunityEvent, selectedDM?.userId]);

  useEffect(() => {
    if (!sidebarNotice) return;

    const timeoutId = window.setTimeout(() => {
      setSidebarNotice(null);
    }, 5000);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [sidebarNotice]);

  useEffect(() => {
    let cancelled = false;

    async function heartbeatOnline() {
      try {
        await fetchUpdatePresence({ status: UserPresenceStatus.ONLINE });
      } catch {
        if (cancelled) return;
      }
    }

    void heartbeatOnline();

    const heartbeatId = window.setInterval(() => {
      void heartbeatOnline();
    }, PRESENCE_HEARTBEAT_MS);

    return () => {
      cancelled = true;
      window.clearInterval(heartbeatId);
      void fetchUpdatePresence({ status: UserPresenceStatus.OFFLINE }).catch(() => {
        return undefined;
      });
    };
  }, []);

  useEffect(() => {
    if (channelsLoading) return;

    const selectedStillExists =
      allChannels.some((channel) => channel.id === selectedId) ||
      dms.some((dm) => dm.id === selectedId);

    if (selectedStillExists) return;

    const isDmId = selectedId && !selectedId.startsWith("ch-");
    if (isDmId && apiDMs.length === 0) return;

    queueMicrotask(() => {
      setSelectedId((currentSelectedId) => {
        const currentStillExists =
          allChannels.some((channel) => channel.id === currentSelectedId) ||
          dms.some((dm) => dm.id === currentSelectedId);

        if (currentStillExists) return currentSelectedId;
        if (allChannels.length > 0) return allChannels[0].id;
        if (dms.length > 0) return dms[0].id;
        return currentSelectedId;
      });
    });
  }, [allChannels, dms, apiDMs.length, channelsLoading, selectedId]);

  useEffect(() => {
    const channelId = selectedChannel?.id;
    if (!channelId) return;

    let cancelled = false;

    async function loadChannelDetail(currentChannelId: string) {
      try {
        const detailedChannel = await fetchChannel(currentChannelId);
        if (cancelled) return;

        const mapped = mapApiChannelToCommunityChannel(
          detailedChannel,
          detailedChannel.type === ChannelType.PRIVATE,
        );

        setPlatformChannels((prev) =>
          prev.map((channel) =>
            channel.id === currentChannelId ? mapped : channel,
          ),
        );
        setPrivateGroups((prev) =>
          prev.map((channel) =>
            channel.id === currentChannelId ? mapped : channel,
          ),
        );
      } catch {
        // Silent fallback to already loaded list data.
      }
    }

    void loadChannelDetail(channelId);

    return () => {
      cancelled = true;
    };
  }, [selectedChannel?.id]);

  useEffect(() => {
    const channelId = selectedChannel?.id;
    if (!channelId) return;

    let cancelled = false;

    async function loadMessages(currentChannelId: string) {
      try {
        setMessagesLoading(true);
        setMessagesError(null);

        const data = await fetchChannelMessages(currentChannelId, 50);
        if (cancelled) return;

        const hydratedMessages = data.map((message) => hydrateLiveMessage(message));

        setChannelMessagesById((prev) => ({
          ...prev,
          [currentChannelId]: hydratedMessages.map(mapApiMessageToUiMessage),
        }));

        const members = Array.from(
          new Map(
            hydratedMessages.map((message) => {
              const member = mapApiMessageToCommunityMember(message);
              return [member.id, member] as const;
            }),
          ).values(),
        );

        if (members.length > 0) {
          setChannelMembersById((prev) => {
            const existing = prev[currentChannelId] ?? [];
            const merged = Array.from(
              new Map([...members, ...existing].map((m) => [m.id, m])).values()
            );
            return {
              ...prev,
              [currentChannelId]: merged,
            };
          });
          setCommunityUsers((prev) => {
            const known = new Set(prev.map((user) => user.id));
            const additions = members
              .filter(
                (member) =>
                  member.id !== resolvedCurrentUserId && !known.has(member.id),
              )
              .map((member) => ({
                id: member.id,
                name: member.name,
                username: member.username,
                initials: member.avatarInitials,
                status: member.status,
              }));

            return additions.length > 0 ? [...prev, ...additions] : prev;
          });
        }
      } catch {
        if (!cancelled) setMessagesError("Falha ao carregar mensagens");
      } finally {
        if (!cancelled) setMessagesLoading(false);
      }
    }

    void loadMessages(channelId);

    return () => {
      cancelled = true;
    };
  }, [hydrateLiveMessage, resolvedCurrentUserId, selectedChannel?.id]);

  useEffect(() => {
    const dmId = selectedDM?.id;
    if (!dmId || !isUuid(dmId)) return;

    let cancelled = false;

    async function loadDMMessages(currentDmId: string) {
      try {
        const data = await fetchDMMessages(currentDmId, 50);
        if (cancelled) return;

        const hydratedMessages = data.map((message) => hydrateLiveMessage(message));

        setDmMessagesById((prev) => ({
          ...prev,
          [currentDmId]: hydratedMessages.map(mapApiMessageToUiMessage),
        }));
      } catch {
        // Keep existing local messages on fetch failure.
      }
    }

    void loadDMMessages(dmId);

    return () => {
      cancelled = true;
    };
  }, [hydrateLiveMessage, selectedDM?.id]);

  useEffect(() => {
    const userId = selectedDM?.userId;
    if (!userId || !isUuid(userId)) return;

    let cancelled = false;

    async function refreshPresence(targetUserId: string) {
      try {
        const presence = await fetchPresence(targetUserId);
        if (cancelled) return;

        if (!presence) return;

        setPresenceByUserId((prev) => {
          const nextStatus = resolvePresenceStatus(
            presence.status,
            presence.lastSeenAt,
          );
          if (prev[targetUserId] === nextStatus) return prev;

          return {
            ...prev,
            [targetUserId]: nextStatus,
          };
        });
      } catch {
        // Presence is optional for UI.
      }
    }

    void refreshPresence(userId);

    return () => {
      cancelled = true;
    };
  }, [selectedDM?.userId]);

  useEffect(() => {
    const missingPresenceUserIds = Array.from(
      new Set(
        selectedChannelMembers
          .map((member) => member.id)
          .filter(
            (userId) =>
              isUuid(userId) &&
              userId !== resolvedCurrentUserId &&
              !(userId in presenceByUserId),
          ),
      ),
    );

    if (missingPresenceUserIds.length === 0) return;

    let cancelled = false;

    async function loadMissingPresence() {
      const results = await Promise.allSettled(
        missingPresenceUserIds.map((userId) => fetchPresence(userId)),
      );

      if (cancelled) return;

      setPresenceByUserId((prev) => {
        let changed = false;
        const next = { ...prev };

        missingPresenceUserIds.forEach((userId, index) => {
          const result = results[index];
          if (result.status !== "fulfilled") return;

          const mappedStatus = resolvePresenceStatus(
            result.value.status,
            result.value.lastSeenAt,
          );
          if (next[userId] === mappedStatus) return;

          next[userId] = mappedStatus;
          changed = true;
        });

        return changed ? next : prev;
      });
    }

    void loadMissingPresence();

    return () => {
      cancelled = true;
    };
  }, [presenceByUserId, resolvedCurrentUserId, selectedChannelMembers]);

  const messages = selectedChannel ? (channelMessagesById[selectedChannel.id] ?? []) : [];
  const dmMessages = selectedDM ? (dmMessagesById[selectedDM.id] ?? []) : [];

  const resolveCurrentUserId = useCallback(async () => {
    if (resolvedCurrentUserId) return resolvedCurrentUserId;

    try {
      const me = await fetchUserMe();
      return me.id;
    } catch {
      return undefined;
    }
  }, [resolvedCurrentUserId]);

  function handleSelect(id: string) {
    setSelectedId(id);
    setMobileSidebarOpen(false);
  }

  function bumpChannelMemberCount(channelId: string, delta: number) {
    if (delta === 0) return;

    const applyDelta = (channels: CommunityChannel[]) =>
      channels.map((channel) => {
        if (channel.id !== channelId) return channel;

        return {
          ...channel,
          memberCount: Math.max((channel.memberCount ?? 0) + delta, 0),
        };
      });

    setPlatformChannels((prev) => applyDelta(prev));
    setPrivateGroups((prev) => applyDelta(prev));
  }

  async function handleAddDirectFriends(users: CommunityUser[]) {
    const selfId = await resolveCurrentUserId();
    const targetUsers = users.filter((user) => user.id !== selfId);
    if (targetUsers.length === 0) {
      setSidebarNotice({ kind: "error", message: notices.dmSelfError });
      setMobileSidebarOpen(false);
      return;
    }

    let createFailed = false;

    try {
      await Promise.all(
        targetUsers.map((user) => fetchCreateOrOpenDM(user.id)),
      );
    } catch {
      createFailed = true;
      // Keep UI unchanged if backend requires invitation acceptance first.
    }

    const refreshedConversations = await loadDMConversations();

    const existingConversation = refreshedConversations.find((dm) =>
      targetUsers.some((user) => user.id === dm.userId),
    );

    if (existingConversation) {
      setSelectedId(existingConversation.id);
      setMobileSidebarOpen(false);
      setSidebarNotice({ kind: "success", message: notices.dmReady });
      return;
    }

    setMobileSidebarOpen(false);
    setSidebarNotice({
      kind: createFailed ? "error" : "info",
      message: createFailed ? notices.dmError : notices.dmPending,
    });
  }

  function updateDMPreview(dmId: string, content: string) {
    const now = new Date().toISOString();

    setApiDMs((prev) =>
      prev.map((dm) =>
        dm.id === dmId ? { ...dm, lastMessage: content, lastAt: now } : dm,
      ),
    );
    setExtraDMs((prev) =>
      prev.map((dm) =>
        dm.id === dmId ? { ...dm, lastMessage: content, lastAt: now } : dm,
      ),
    );
  }

  async function handleInviteToGroup(groupId: string, userIds: string[]) {
    const selfId = await resolveCurrentUserId();
    const validUserIds = userIds.filter(
      (userId) => isUuid(userId) && userId !== selfId,
    );
    if (validUserIds.length === 0) {
      setSidebarNotice({ kind: "error", message: notices.inviteSelfError });
      return;
    }

    try {
      const results = await Promise.allSettled(
        validUserIds.map((userId) =>
          fetchInviteToChannel(groupId, { invitedUserId: userId }),
        ),
      );

      const sentCount = results.filter((result) => result.status === "fulfilled").length;
      const failedCount = validUserIds.length - sentCount;

      if (sentCount > 0 && failedCount === 0) {
        setSidebarNotice({ kind: "success", message: notices.inviteSent(sentCount) });
      } else if (sentCount > 0) {
        setSidebarNotice({
          kind: "info",
          message: notices.invitePartial(sentCount, failedCount),
        });
      } else {
        setSidebarNotice({ kind: "error", message: notices.inviteError });
      }
    } catch (error) {
      setSidebarNotice({ kind: "error", message: notices.inviteError });
      console.error("Failed to invite members:", error);
    }
  }

  const handleSearchUsers = useCallback(
    async (query: string) => {
      const normalizedQuery = query.trim();
      const resolvedCurrentUserId = currentUserIdRef.current;
      const currentSelectableUsers = communityUsersRef.current.filter(
        (user) => user.id !== resolvedCurrentUserId,
      );

      if (!normalizedQuery) return currentSelectableUsers;

      if (normalizedQuery.length < 3) {
        return filterUsersByQuery(currentSelectableUsers, normalizedQuery);
      }

      try {
        const users = await fetchUsersBySearch(normalizedQuery);
        return users
          .map((user) => mapApiUserToCommunityUser(user))
          .filter((user) => user.id !== resolvedCurrentUserId);
      } catch {
        return filterUsersByQuery(currentSelectableUsers, normalizedQuery);
      }
    },
    [],
  );

  async function handleAcceptInviteCode(code: string) {
    setPendingInvites((prev) => prev.filter((invite) => invite.code !== code));

    const result = await fetchAcceptInvite(code).then(
      (data) => ({ success: true, data, error: null }),
      (error) => ({ success: false, data: null, error })
    );

    if (result.success) {
      await Promise.all([loadChannels(), loadInvites()]);
      setSidebarNotice({ kind: "success", message: notices.inviteAccepted });
    } else {
      void loadInvites();
      const error = result.error;
      let errorMsg: string = notices.inviteAcceptError;

      if (error instanceof ApiRequestError) {
        const msgLower = (error.message || "").toLowerCase();
        if (
          msgLower.includes("banido") ||
          msgLower.includes("banned") ||
          msgLower.includes("ban")
        ) {
          errorMsg = notices.banned;
        } else if (
          msgLower.includes("membro") ||
          msgLower.includes("member") ||
          msgLower.includes("já") ||
          msgLower.includes("already")
        ) {
          errorMsg = notices.alreadyMember;
        } else if (error.status !== 500) {
          errorMsg = error.message;
        }
      }
      toast.error(errorMsg);
    }
  }

  async function handleRejectInviteCode(code: string) {
    setPendingInvites((prev) => prev.filter((invite) => invite.code !== code));
    setRejectedCodes((prev) => {
      const next = [...prev, code];
      try {
        localStorage.setItem("rejected_invites", JSON.stringify(next));
      } catch {}
      return next;
    });
    setSidebarNotice({ kind: "info", message: "Convite recusado" });
  }

  async function handleUpdateChannelMemberRole(
    memberId: string,
    role: CommunityMemberRole,
  ) {
    if (!selectedChannel) return;
    const channelId = selectedChannel.id;

    if (!isUuid(memberId)) {
      setChannelMembersById((prev) => ({
        ...prev,
        [channelId]: (prev[channelId] ?? []).map((member) =>
          member.id === memberId ? { ...member, role } : member,
        ),
      }));
      return;
    }

    try {
      await fetchUpdateMemberRole(channelId, memberId, {
        userId: memberId,
        role: ApiMemberRole[role as keyof typeof ApiMemberRole],
      });

      setChannelMembersById((prev) => ({
        ...prev,
        [channelId]: (prev[channelId] ?? []).map((member) =>
          member.id === memberId ? { ...member, role } : member,
        ),
      }));
    } catch (error) {
      const message =
        error instanceof ApiRequestError
          ? error.status === 403
            ? notices.noPermission
            : error.message
          : notices.roleError;
      toast.error(message);
    }
  }

  async function handleRemoveChannelMember(memberId: string) {
    if (!selectedChannel) return;
    const channelId = selectedChannel.id;
    const wasMember = (channelMembersById[channelId] ?? []).some(
      (member) => member.id === memberId,
    );

    try {
      if (isUuid(memberId)) {
        await fetchRemoveMember(channelId, memberId, {
          userId: memberId,
          notifyChannel: false,
        });
      }

      setChannelMembersById((prev) => ({
        ...prev,
        [channelId]: (prev[channelId] ?? []).filter((member) => member.id !== memberId),
      }));

      registerRemovedMember(channelId, memberId);

      if (wasMember) {
        bumpChannelMemberCount(channelId, -1);
      }
    } catch (error) {
      const message =
        error instanceof ApiRequestError
          ? error.status === 403
            ? notices.noPermission
            : error.message
          : notices.removeError;
      toast.error(message);
    }
  }

  async function handleBanChannelMember(memberId: string) {
    if (!selectedChannel) return;
    const channelId = selectedChannel.id;
    const wasMember = (channelMembersById[channelId] ?? []).some(
      (member) => member.id === memberId,
    );

    try {
      if (isUuid(memberId)) {
        await fetchBanMember(channelId, memberId, {
          userId: memberId,
        });
      }

      setChannelMembersById((prev) => ({
        ...prev,
        [channelId]: (prev[channelId] ?? []).filter((member) => member.id !== memberId),
      }));

      registerRemovedMember(channelId, memberId);

      if (wasMember) {
        bumpChannelMemberCount(channelId, -1);
      }
    } catch (error) {
      const message =
        error instanceof ApiRequestError
          ? error.status === 403
            ? notices.noPermission
            : error.message
          : notices.banError;
      toast.error(message);
    }
  }

  async function handleSendDMMessage(payload: MessagePayload) {
    if (!selectedDM) return;

    const dmId = selectedDM.id;
    const toUserId = selectedDM.userId;

    if (!isUuid(toUserId)) {
      return;
    }

    if (communitySocketConnected) {
      emitCommunityEvent("dm:join", { participantId: toUserId });
      emitCommunityEvent("dm:message", {
        participantId: toUserId,
        content: payload.content,
        replyToId: payload.replyToId,
      });
      return;
    }

    const created = await fetchSendDMMessage(toUserId, {
      toUserId,
      content: payload.content,
      replyToId: payload.replyToId,
    });

    if (isUuid(dmId)) {
      const mapped = mapApiMessageToUiMessage(hydrateLiveMessage(created));
      setDmMessagesById((prev) => ({
        ...prev,
        [dmId]: [...(prev[dmId] ?? []), mapped],
      }));
      updateDMPreview(dmId, payload.content);
    }

    const refreshedConversations = await loadDMConversations();
    const resolvedConversation = refreshedConversations.find(
      (conversation) => conversation.userId === toUserId,
    );

    if (resolvedConversation) {
      setExtraDMs((prev) =>
        prev.filter((dm) => dm.userId !== resolvedConversation.userId),
      );
      setSelectedId(resolvedConversation.id);
      updateDMPreview(resolvedConversation.id, payload.content);
    }
  }

  async function handleEditDMMessage(messageId: string, content: string) {
    if (!selectedDM) return;
    const dmId = selectedDM.id;

    const updated = await fetchEditMessage(messageId, { content });
    const mapped = mapApiMessageToUiMessage(updated);

    setDmMessagesById((prev) => {
      const current = prev[dmId] ?? [];
      return {
        ...prev,
        [dmId]: current.map((msg) => (msg.id === messageId ? mapped : msg)),
      };
    });
  }

  async function handleDeleteDMMessage(messageId: string) {
    if (!selectedDM) return;
    const dmId = selectedDM.id;

    await fetchDeleteMessage(messageId);

    setDmMessagesById((prev) => {
      const current = prev[dmId] ?? [];
      return {
        ...prev,
        [dmId]: current.filter((msg) => msg.id !== messageId),
      };
    });
  }

  async function handleAddDMMessageReaction(messageId: string, emoji: string) {
    if (!selectedDM) return;
    const dmId = selectedDM.id;

    if (communitySocketConnected && isUuid(selectedDM.userId)) {
      emitCommunityEvent("dm:join", { participantId: selectedDM.userId });
      emitCommunityEvent("message:reaction:add", {
        messageId,
        emoji,
        type: "dm",
        participantId: selectedDM.userId,
      });
      return;
    }

    const updated = await fetchAddReaction(messageId, { emoji });
    const mapped = mapApiMessageToUiMessage(updated);

    setDmMessagesById((prev) => {
      const current = prev[dmId] ?? [];
      return {
        ...prev,
        [dmId]: current.map((msg) => {
          if (msg.id !== messageId) return msg;

          const reactionExists = (mapped.reactions ?? []).some(
            (reaction) => reaction.emoji === emoji,
          );

          const reactionsWithTarget = reactionExists
            ? mapped.reactions ?? []
            : [...(mapped.reactions ?? []), { emoji, count: 1, reacted: false }];

          return {
            ...mapped,
            reactions: reactionsWithTarget.map((reaction) =>
              reaction.emoji === emoji
                ? {
                    ...reaction,
                    reacted: true,
                    count: Math.max(reaction.count, 1),
                  }
                : reaction,
            ),
          };
        }),
      };
    });
  }

  async function handleRemoveDMMessageReaction(messageId: string, emoji: string) {
    if (!selectedDM) return;
    const dmId = selectedDM.id;

    if (communitySocketConnected && isUuid(selectedDM.userId)) {
      emitCommunityEvent("dm:join", { participantId: selectedDM.userId });
      emitCommunityEvent("message:reaction:remove", {
        messageId,
        emoji,
        type: "dm",
        participantId: selectedDM.userId,
      });
      return;
    }

    await fetchRemoveReaction(messageId, emoji);

    setDmMessagesById((prev) => {
      const current = prev[dmId] ?? [];
      return {
        ...prev,
        [dmId]: current.map((msg) => {
          if (msg.id !== messageId) return msg;

          const nextReactions = (msg.reactions ?? [])
            .map((reaction) => {
              if (reaction.emoji !== emoji) return reaction;

              return {
                ...reaction,
                reacted: false,
                count: Math.max(reaction.count - 1, 0),
              };
            })
            .filter((reaction) => reaction.count > 0);

          return {
            ...msg,
            reactions: nextReactions,
          };
        }),
      };
    });
  }

  async function handleCreateGroup(name: string, description?: string) {
    try {
      const created = await fetchCreateChannel({
        name,
        description,
        type: ChannelType.PRIVATE,
        isPlatformManaged: false,
      });
      await loadChannels();
      setSelectedId(created.id);
      setCreateGroupOpen(false);
    } catch (error) {
      console.error("Failed to create group:", error);
    }
  }

  async function handleUpdateGroup(name: string, description?: string) {
    if (!selectedChannel) return;
    try {
      await fetchUpdateChannel(selectedChannel.id, { name, description });
      await loadChannels();
      setEditGroupOpen(false);
      toast.success("Grupo atualizado com sucesso");
    } catch (error) {
      console.error("Failed to update group:", error);
      toast.error("Falha ao atualizar grupo");
    }
  }

  async function handleDeleteGroup() {
    if (!selectedChannel) return;
    try {
      await fetchDeleteChannel(selectedChannel.id);
      await loadChannels();
      setSelectedId("");
      setEditGroupOpen(false);
      toast.success("Grupo removido com sucesso");
    } catch (error) {
      console.error("Failed to delete group:", error);
      toast.error("Falha ao remover grupo");
    }
  }

  async function handleSendChannelMessage(payload: MessagePayload) {
    if (!selectedChannel) return;

    if (communitySocketConnected) {
      emitCommunityEvent("channel:join", { channelId: selectedChannel.id });
      emitCommunityEvent("channel:message", {
        channelId: selectedChannel.id,
        content: payload.content,
        mentions: payload.mentions,
        attachmentIds: payload.attachmentIds,
        replyToId: payload.replyToId,
      });
      return;
    }

    const created = await fetchSendChannelMessage(selectedChannel.id, {
      content: payload.content,
      mentions: payload.mentions,
      attachmentIds: payload.attachmentIds,
      replyToId: payload.replyToId,
    });

    const mapped = mapApiMessageToUiMessage(hydrateLiveMessage(created));

    setChannelMessagesById((prev) => ({
      ...prev,
      [selectedChannel.id]: [...(prev[selectedChannel.id] ?? []), mapped],
    }));
  }

  async function handleEditChannelMessage(messageId: string, content: string) {
    if (!selectedChannel) return;
    const channelId = selectedChannel.id;

    const updated = await fetchEditMessage(messageId, { content });
    const mapped = mapApiMessageToUiMessage(updated);

    setChannelMessagesById((prev) => {
      const current = prev[channelId] ?? [];
      return {
        ...prev,
        [channelId]: current.map((msg) => (msg.id === messageId ? mapped : msg)),
      };
    });
  }

  async function handleDeleteChannelMessage(messageId: string) {
    if (!selectedChannel) return;
    const channelId = selectedChannel.id;

    await fetchDeleteMessage(messageId);

    setChannelMessagesById((prev) => {
      const current = prev[channelId] ?? [];
      return {
        ...prev,
        [channelId]: current.filter((msg) => msg.id !== messageId),
      };
    });
  }

  async function handleAddChannelMessageReaction(messageId: string, emoji: string) {
    if (!selectedChannel) return;
    const channelId = selectedChannel.id;

    if (communitySocketConnected) {
      emitCommunityEvent("channel:join", { channelId });
      emitCommunityEvent("message:reaction:add", {
        messageId,
        emoji,
        type: "channel",
        channelId,
      });
      return;
    }

    const updated = await fetchAddReaction(messageId, { emoji });
    const mapped = mapApiMessageToUiMessage(updated);

    setChannelMessagesById((prev) => {
      const current = prev[channelId] ?? [];
      return {
        ...prev,
        [channelId]: current.map((msg) => {
          if (msg.id !== messageId) return msg;

          const reactionExists = (mapped.reactions ?? []).some(
            (reaction) => reaction.emoji === emoji,
          );

          const reactionsWithTarget = reactionExists
            ? mapped.reactions ?? []
            : [...(mapped.reactions ?? []), { emoji, count: 1, reacted: false }];

          return {
            ...mapped,
            reactions: reactionsWithTarget.map((reaction) =>
              reaction.emoji === emoji
                ? {
                    ...reaction,
                    reacted: true,
                    count: Math.max(reaction.count, 1),
                  }
                : reaction,
            ),
          };
        }),
      };
    });
  }

  async function handleRemoveChannelMessageReaction(messageId: string, emoji: string) {
    if (!selectedChannel) return;
    const channelId = selectedChannel.id;

    if (communitySocketConnected) {
      emitCommunityEvent("channel:join", { channelId });
      emitCommunityEvent("message:reaction:remove", {
        messageId,
        emoji,
        type: "channel",
        channelId,
      });
      return;
    }

    await fetchRemoveReaction(messageId, emoji);

    setChannelMessagesById((prev) => {
      const current = prev[channelId] ?? [];
      return {
        ...prev,
        [channelId]: current.map((msg) => {
          if (msg.id !== messageId) return msg;

          const nextReactions = (msg.reactions ?? [])
            .map((reaction) => {
              if (reaction.emoji !== emoji) return reaction;

              return {
                ...reaction,
                reacted: false,
                count: Math.max(reaction.count - 1, 0),
              };
            })
            .filter((reaction) => reaction.count > 0);

          return {
            ...msg,
            reactions: nextReactions,
          };
        }),
      };
    });
  }

  return {
    labels,
    currentUserId: resolvedCurrentUserId,
    channelsLoading,
    channelsError,
    platformChannels,
    privateGroups,
    dms,
    selectableUsers,
    sidebarInvites,
    invitesLoading,
    sidebarNotice,
    setSidebarNotice,
    selectedId,
    handleSelect,
    createGroupOpen,
    setCreateGroupOpen,
    memberPanelOpen,
    setMemberPanelOpen,
    mobileSidebarOpen,
    setMobileSidebarOpen,
    selectedChannel,
    selectedDM,
    messages,
    dmMessages,
    mentionCandidates,
    selectedChannelMembers,
    selectedDMMembers,
    handleInviteToGroup,
    handleSearchUsers,
    handleAcceptInviteCode,
    handleRejectInviteCode,
    handleAddDirectFriends,
    handleSendChannelMessage,
    handleEditChannelMessage,
    handleDeleteChannelMessage,
    handleAddChannelMessageReaction,
    handleRemoveChannelMessageReaction,
    handleSendDMMessage,
    handleEditDMMessage,
    handleDeleteDMMessage,
    handleAddDMMessageReaction,
    handleRemoveDMMessageReaction,
    handleUpdateChannelMemberRole,
    handleRemoveChannelMember,
    handleBanChannelMember,
    handleCreateGroup,
    handleUpdateGroup,
    handleDeleteGroup,
    editGroupOpen,
    setEditGroupOpen,
  };
}
