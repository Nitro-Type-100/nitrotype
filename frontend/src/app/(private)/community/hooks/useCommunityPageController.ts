"use client";

import { useMemo, useState, useEffect, useCallback } from "react";
import type {
    CommunityChannel,
    CommunityMember,
    MemberRole as CommunityMemberRole,
    OnlineStatus,
    DirectMessage,
} from "../types";
import type { SidebarNotice, MessagePayload, UiMessage } from "../types/controller.types";
import type { Message as ApiMessage } from "@/lib/api/endpoints/community/community.type";
import {
    fetchChannels,
    fetchCreateChannel,
    fetchUpdateChannel,
    fetchDeleteChannel,
    fetchRemoveMember,
    fetchBanMember,
    fetchUpdateMemberRole,
    fetchInviteToChannel,
    fetchPresence,
    fetchChannel,
    fetchChannelMessages,
    fetchSendChannelMessage,
    fetchEditMessage,
    fetchDeleteMessage,
    fetchAddReaction,
    fetchRemoveReaction,
    fetchDMMessages,
    fetchSendDMMessage,
} from "@/lib/api/endpoints/community/community.service";
import {
    ChannelType,
    MemberRole as ApiMemberRole,
} from "@/lib/api/endpoints/community/community.type";
import { useTranslation } from "@/lib/i18n";
import { useSession, signOut } from "next-auth/react";
import { toast } from "sonner";
import { fetchUserMe } from "@/lib/api/endpoints/user/user.service";
import { ApiRequestError } from "@/lib/api/errors";
import {
    communityPageLabelsByLocale,
    communityPageNoticesByLocale,
} from "../locates/community-page.labels";
import {
    mapApiChannelToCommunityChannel,
    mapApiMessageToCommunityMember,
    mapApiMessageToUiMessage,
    getInitials,
    isUuid,
} from "../mappers/index.mappers";
import { resolvePresenceStatus } from "../utils/presence.utils";
import { usePresenceHeartbeat } from "./usePresenceHeartbeat";
import { useCommunityUsers } from "./useCommunityUsers";
import { useInvites } from "./useInvites";
import { useDMConversations } from "./useDMConversations";
import { useSocketHandlers } from "./useSocketHandlers";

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

    const [sidebarNotice, setSidebarNotice] = useState<SidebarNotice | null>(null);

    // Message state (lifted to orchestrator for socket handler access)
    const [channelMessagesById, setChannelMessagesById] = useState<Record<string, UiMessage[]>>({});
    const [channelMembersById, setChannelMembersById] = useState<Record<string, CommunityMember[]>>({});
    const [dmMessagesById, setDmMessagesById] = useState<Record<string, UiMessage[]>>({});
    const [, setMessagesLoading] = useState(false);
    const [, setMessagesError] = useState<string | null>(null);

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
                } catch { }
            }
            return next;
        });
    }, []);

    const [memberPanelOpen, setMemberPanelOpen] = useState(true);
    const [createGroupOpen, setCreateGroupOpen] = useState(false);
    const [editGroupOpen, setEditGroupOpen] = useState(false);
    const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

    // Fetch fallback user ID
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

    // Persist selected ID
    useEffect(() => {
        if (selectedId) {
            try {
                localStorage.setItem("community_selected_id", selectedId);
            } catch { }
        }
    }, [selectedId]);

    // Sidebar notice auto-dismiss
    useEffect(() => {
        if (!sidebarNotice) return;

        const timeoutId = window.setTimeout(() => {
            setSidebarNotice(null);
        }, 5000);

        return () => {
            window.clearTimeout(timeoutId);
        };
    }, [sidebarNotice]);

    // Presence heartbeat
    usePresenceHeartbeat();

    // Community users
    const {
        setCommunityUsers,
        usersById,
        presenceByUserId,
        setPresenceByUserId,
        upsertCommunityUser,
        setUserPresence,
        loadCommunityUsers,
        handleSearchUsers,
        selectableUsers,
    } = useCommunityUsers({
        resolvedCurrentUserId,
        notices,
        setSidebarNotice,
    });

    // Channel loading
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

    const allChannels = useMemo(
        () => [...platformChannels, ...privateGroups],
        [platformChannels, privateGroups],
    );
    const channelNamesById = useMemo(
        () => new Map(allChannels.map((channel) => [channel.id, channel.name])),
        [allChannels],
    );

    const selectedChannel = allChannels.find((channel) => channel.id === selectedId);

    // Invites
    const {
        invitesLoading,
        sidebarInvites,
        loadInvites,
        handleAcceptInviteCode,
        handleRejectInviteCode,
    } = useInvites({
        channelNamesById,
        notices,
        loadChannels,
        setSidebarNotice,
        setSelectedId,
    });

    // Hydrate live message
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

    const resolveCurrentUserId = useCallback(async () => {
        if (resolvedCurrentUserId) return resolvedCurrentUserId;

        try {
            const me = await fetchUserMe();
            return me.id;
        } catch {
            return undefined;
        }
    }, [resolvedCurrentUserId]);

    // DM conversations
    const {
        setApiDMs,
        setExtraDMs,
        dms,
        loadDMConversations,
        upsertDMPreview,
        selectedDMMembers: getSelectedDMMembers,
        handleAddDirectFriends,
    } = useDMConversations({
        resolvedCurrentUserId,
        locale,
        usersById,
        presenceByUserId,
        session,
        notices,
        setCommunityUsers,
        setSidebarNotice,
        setSelectedId,
        setMobileSidebarOpen,
        resolveCurrentUserId,
    });

    const selectedDM = dms.find((dm) => dm.id === selectedId);

    // Socket handlers (now with actual setters)
    const {
        communitySocketConnected,
        emitCommunityEvent,
    } = useSocketHandlers({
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
    });

    // ── Channel detail loading ──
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

    // ── Channel messages loading ──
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
    }, [hydrateLiveMessage, resolvedCurrentUserId, selectedChannel?.id, setCommunityUsers]);

    // ── DM messages loading ──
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

    // ── Socket join/leave for channels ──
    useEffect(() => {
        const channelId = selectedChannel?.id;
        if (!communitySocketConnected || !channelId) return;

        emitCommunityEvent("channel:join", { channelId });

        return () => {
            emitCommunityEvent("channel:leave", { channelId });
        };
    }, [communitySocketConnected, emitCommunityEvent, selectedChannel?.id]);

    // ── Socket join/leave for DMs ──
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

    // ── Computed: selected channel members ──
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
                    status: knownUser?.status ?? ("offline" as OnlineStatus),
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

    const selectedDMMembers = useMemo(
        () => getSelectedDMMembers(selectedDM),
        [getSelectedDMMembers, selectedDM],
    );

    const messages = selectedChannel ? (channelMessagesById[selectedChannel.id] ?? []) : [];
    const dmMessages = selectedDM ? (dmMessagesById[selectedDM.id] ?? []) : [];

    // ── Load effects ──
    useEffect(() => {
        let cancelled = false;
        queueMicrotask(() => { if (!cancelled) void loadChannels(); });
        return () => { cancelled = true; };
    }, [loadChannels]);

    useEffect(() => {
        let cancelled = false;
        queueMicrotask(() => { if (!cancelled) void loadCommunityUsers(); });
        return () => { cancelled = true; };
    }, [loadCommunityUsers]);

    useEffect(() => {
        let cancelled = false;
        queueMicrotask(() => { if (!cancelled) void loadInvites(); });
        return () => { cancelled = true; };
    }, [loadInvites]);

    useEffect(() => {
        const intervalId = window.setInterval(() => {
            void loadInvites();
        }, 15000);
        return () => { window.clearInterval(intervalId); };
    }, [loadInvites]);

    useEffect(() => {
        let cancelled = false;
        queueMicrotask(() => { if (!cancelled) void loadDMConversations(); });
        return () => { cancelled = true; };
    }, [loadDMConversations]);

    // Auto-select channel/DM when selection becomes invalid
    useEffect(() => {
        if (channelsLoading) return;

        const selectedStillExists =
            allChannels.some((channel) => channel.id === selectedId) ||
            dms.some((dm) => dm.id === selectedId);

        if (selectedStillExists) return;

        const isDmId = selectedId && !selectedId.startsWith("ch-");
        if (isDmId && dms.length === 0) return;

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
    }, [allChannels, dms, channelsLoading, selectedId]);

    // Refresh presence for selected DM user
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
    }, [selectedDM?.userId, setPresenceByUserId]);

    // Load missing presence for channel members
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
    }, [presenceByUserId, resolvedCurrentUserId, selectedChannelMembers, setPresenceByUserId]);

    // ── Action handlers ──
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
