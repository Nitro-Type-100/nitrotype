import type {
  CommunityChannel,
  CommunityMember,
  CommunityMessage,
  CommunityUser,
  DirectMessage,
  OnlineStatus,
} from "@/data/community-mock";
import {
  type Channel,
  type Message as ApiMessage,
  type DMConversation,
  UserPresenceStatus,
  type UserPresence,
} from "@/features/community/model/community.type";
import type { ApiUser } from "@/lib/api/endpoints/user/user.type";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isUuid(value: string): boolean {
  return UUID_PATTERN.test(value);
}

export function getInitials(value: string): string {
  return (
    value
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "U"
  );
}

export function mapApiChannelToCommunityChannel(
  channel: Channel,
  isPrivate: boolean
): CommunityChannel {
  return {
    id: channel.id,
    name: channel.name,
    slug: channel.slug,
    description: channel.description ?? "",
    isPrivate,
    isPlatformManaged: channel.isPlatformManaged,
    memberCount: channel.memberCount,
    unreadCount: 0,
    createdBy: channel.createdBy,
  };
}

export function mapApiMessageToUiMessage(message: ApiMessage): CommunityMessage {
  const resolvedAuthorId =
    message.authorId || message.author?.id || `unknown-${message.id}`;
  const authorName =
    message.author?.name?.trim() ||
    message.author?.username ||
    `User ${resolvedAuthorId.slice(0, 6)}`;
  const authorInitials = getInitials(authorName);

  return {
    id: message.id,
    authorId: resolvedAuthorId,
    authorName,
    authorInitials,
    authorRole: "GROUP_MEMBER",
    content: message.content,
    createdAt: message.createdAt,
    edited: Boolean(message.edited),
    reactions: message.reactions ?? [],
    mentions: message.mentions ?? [],
    authorAvatarUrl: message.author?.avatarUrl ?? undefined,
  };
}

export function mapApiUserToCommunityUser(user: ApiUser): CommunityUser {
  const profileUsername = user.profile?.username?.trim();
  const emailUsername = user.email?.split("@")[0]?.trim();
  const displayName =
    user.name?.trim() ||
    profileUsername ||
    emailUsername ||
    `User ${user.id.slice(0, 8)}`;
  const username = profileUsername || emailUsername || user.id.slice(0, 10);

  return {
    id: user.id,
    name: displayName,
    username,
    initials: getInitials(displayName),
    status: "offline",
  };
}

export function mapApiMessageToCommunityMember(message: ApiMessage): CommunityMember {
  const resolvedAuthorId =
    message.authorId || message.author?.id || `unknown-${message.id}`;
  const authorName =
    message.author?.name?.trim() ||
    message.author?.username ||
    `User ${resolvedAuthorId.slice(0, 6)}`;
  const usernameFallback =
    message.author?.username ||
    message.author?.email?.split("@")[0] ||
    `user_${resolvedAuthorId.slice(0, 8)}`;

  return {
    id: resolvedAuthorId,
    name: authorName,
    username: usernameFallback,
    avatarInitials: getInitials(authorName),
    role: "GROUP_MEMBER",
    status: "offline",
  };
}

export function mapPresenceToOnlineStatus(status: UserPresence["status"]): OnlineStatus {
  if (status === UserPresenceStatus.ONLINE) return "online";
  if (status === UserPresenceStatus.IDLE) return "away";
  return "offline";
}

export function mapConversationToDM(
  conversation: DMConversation,
  currentUserId: string | undefined,
  usersById: Map<string, CommunityUser>,
  locale: "pt" | "en" | "fr",
): DirectMessage {
  const counterpartId =
    conversation.participantId ??
    (currentUserId && conversation.participantAId === currentUserId
      ? conversation.participantBId
      : conversation.participantAId);

  const knownUser = usersById.get(counterpartId);
  const participantName = conversation.participantName?.trim();
  const participantUsername = participantName
    ? participantName.toLowerCase().replace(/\s+/g, "_")
    : undefined;
  const fallbackName =
    locale === "fr"
      ? `Utilisateur ${counterpartId.slice(0, 6)}`
      : locale === "pt"
        ? `Utilizador ${counterpartId.slice(0, 6)}`
        : `User ${counterpartId.slice(0, 6)}`;

  const resolvedName = participantName || knownUser?.name || fallbackName;
  const resolvedUsername =
    participantUsername || knownUser?.username || counterpartId.slice(0, 10);

  return {
    id: conversation.id,
    userId: counterpartId,
    name: resolvedName,
    username: resolvedUsername,
    initials: knownUser?.initials ?? getInitials(resolvedName),
    status: knownUser?.status ?? "offline",
    lastMessage:
      locale === "fr"
        ? "Ouvrir la conversation"
        : locale === "pt"
          ? "Abrir conversa"
          : "Open conversation",
    lastAt: conversation.lastMessageAt ?? conversation.updatedAt,
  };
}
