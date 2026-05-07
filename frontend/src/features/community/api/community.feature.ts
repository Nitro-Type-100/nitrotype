import { apiFetch } from "@/lib/api/client";
import {
  CreateChannelInput,
  AddMemberInput,
  RemoveMemberInput,
  BanMemberInput,
  UpdateMemberRoleInput,
  SendMessageInput,
  SendDMInput,
  AddReactionInput,
  EditMessageInput,
  InviteToChannelInput,
  UpdatePresenceInput,
  UpdateChannelInput,
} from "../model/community.input";
import {
  ChannelResponse,
  ChannelListResponse,
  MessageResponse,
  MessageListResponse,
  MemberResponse,
  InviteResponse,
  InviteListResponse,
  DMConversationListResponse,
  PresenceResponse,
  DMConversationResponse,
  DMMessagesResponse,
  DMSendMessageResponse,
} from "../model/community.response";

// ─── CANAIS ─────────────────────────────────────────────────────────

export function createChannel(input: CreateChannelInput) {
  return apiFetch<ChannelResponse>("/community/channels", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function getChannels() {
  return apiFetch<ChannelListResponse>("/community/channels");
}

export function getChannel(channelId: string) {
  return apiFetch<ChannelResponse>(`/community/channels/${channelId}`);
}

export function updateChannel(channelId: string, input: UpdateChannelInput) {
  return apiFetch<ChannelResponse>(`/community/channels/${channelId}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export function deleteChannel(channelId: string) {
  return apiFetch<{ success: boolean }>(`/community/channels/${channelId}`, {
    method: "DELETE",
  });
}

// ─── MENSAGENS ───────────────────────────────────────────────────────

export function getChannelMessages(channelId: string, limit: number = 50) {
  return apiFetch<MessageListResponse>(
    `/community/channels/${channelId}/messages?limit=${limit}`,
  );
}

export function sendChannelMessage(channelId: string, input: SendMessageInput) {
  return apiFetch<MessageResponse>(
    `/community/channels/${channelId}/messages`,
    {
      method: "POST",
      body: JSON.stringify(input),
    },
  );
}

export function editMessage(messageId: string, input: EditMessageInput) {
  return apiFetch<MessageResponse>(`/community/messages/${messageId}`, {
    method: "PATCH",
    body: JSON.stringify({ ...input, messageId }),
  });
}

export function deleteMessage(messageId: string) {
  return apiFetch<{ success: boolean }>(`/community/messages/${messageId}`, {
    method: "DELETE",
  });
}

// ─── REAÇÕES ─────────────────────────────────────────────────────────

export function addReaction(messageId: string, input: AddReactionInput) {
  return apiFetch<MessageResponse>(
    `/community/messages/${messageId}/reactions`,
    {
      method: "PUT",
      body: JSON.stringify({ ...input, messageId }),
    },
  );
}

export function removeReaction(messageId: string, emoji: string) {
  return apiFetch<{ success: boolean }>(
    `/community/messages/${messageId}/reactions/${encodeURIComponent(emoji)}`,
    {
      method: "DELETE",
    },
  );
}

// ─── MEMBROS ─────────────────────────────────────────────────────────

export function addMember(channelId: string, input: AddMemberInput) {
  return apiFetch<MemberResponse>(`/community/channels/${channelId}/members`, {
    method: "POST",
    body: JSON.stringify({ ...input, channelId }),
  });
}

export function removeMember(
  channelId: string,
  userId: string,
  input: RemoveMemberInput,
) {
  return apiFetch<{ success: boolean }>(
    `/community/channels/${channelId}/members/${userId}`,
    {
      method: "DELETE",
      body: JSON.stringify({ ...input, channelId, userId }),
    },
  );
}

export function banMember(
  channelId: string,
  userId: string,
  input: BanMemberInput,
) {
  return apiFetch<{ success: boolean }>(
    `/community/channels/${channelId}/members/${userId}/ban`,
    {
      method: "POST",
      body: JSON.stringify({ ...input, channelId, userId }),
    },
  );
}

export function updateMemberRole(
  channelId: string,
  userId: string,
  input: UpdateMemberRoleInput,
) {
  return apiFetch<MemberResponse>(
    `/community/channels/${channelId}/members/${userId}/role`,
    {
      method: "PATCH",
      body: JSON.stringify({ ...input, channelId, userId }),
    },
  );
}

// ─── CONVITES ────────────────────────────────────────────────────────

export function inviteToChannel(
  channelId: string,
  input: InviteToChannelInput,
) {
  return apiFetch<InviteResponse>(`/community/channels/${channelId}/invites`, {
    method: "POST",
    body: JSON.stringify({ ...input }),
  });
}

export function getMyInvites() {
  return apiFetch<InviteListResponse>("/community/invites");
}

export function acceptInvite(code: string) {
  return apiFetch<MemberResponse>(`/community/invites/${code}/accept`, {
    method: "POST",
  });
}

export function rejectInvite(code: string) {
  return apiFetch<{ success: boolean }>(`/community/invites/${code}/reject`, {
    method: "POST",
  });
}

// ─── DMs ─────────────────────────────────────────────────────────────

export function getDMConversations() {
  return apiFetch<DMConversationListResponse>("/community/dms");
}

export function createOrOpenDM(participantId?: string) {
  return apiFetch<DMConversationResponse>("/community/dms", {
    method: "POST",
    body: participantId ? JSON.stringify({ participantId }) : undefined,
  });
}

export function getDMMessages(dmId: string, limit: number = 50) {
  return apiFetch<DMMessagesResponse>(
    `/community/dms/${dmId}/messages?limit=${limit}`,
  );
}

export function sendDMMessage(participantId: string, input: SendDMInput) {
  const targetParticipantId = input.toUserId || participantId;

  return apiFetch<DMSendMessageResponse>(
    `/community/dms/${targetParticipantId}/messages`,
    {
    method: "POST",
    body: JSON.stringify(input),
    },
  );
}

// ─── PRESENÇA ────────────────────────────────────────────────────────

export function updatePresence(input: UpdatePresenceInput) {
  return apiFetch<PresenceResponse>("/community/presence", {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export function getPresence(userId: string) {
  return apiFetch<PresenceResponse>(`/community/presence/${userId}`);
}
