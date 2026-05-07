import {
  createChannel,
  getChannels,
  getChannel,
  getChannelMessages,
  sendChannelMessage,
  editMessage,
  deleteMessage,
  addReaction,
  removeReaction,
  addMember,
  removeMember,
  banMember,
  updateMemberRole,
  inviteToChannel,
  getMyInvites,
  acceptInvite,
  rejectInvite,
  getDMConversations,
  createOrOpenDM,
  getDMMessages,
  sendDMMessage,
  updatePresence,
  getPresence,
  updateChannel,
  deleteChannel,
} from "./community.feature";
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

// ─── CANAIS ─────────────────────────────────────────────────────────

export async function fetchCreateChannel(input: CreateChannelInput) {
  const response = await createChannel(input);
  if (!response.success) throw new Error("Falha ao criar canal");
  return response.data;
}

export async function fetchChannels() {
  const response = await getChannels();
  if (!response.success) throw new Error("Falha ao carregar canais");
  return response.data;
}

export async function fetchChannel(channelId: string) {
  const response = await getChannel(channelId);
  if (!response.success) throw new Error("Falha ao carregar detalhe do canal");
  return response.data;
}

export async function fetchUpdateChannel(
  channelId: string,
  input: UpdateChannelInput,
) {
  const response = await updateChannel(channelId, input);
  if (!response.success) throw new Error("Falha ao atualizar canal");
  return response.data;
}

export async function fetchDeleteChannel(channelId: string) {
  const response = await deleteChannel(channelId);
  if (!response.success) throw new Error("Falha ao apagar canal");
  return response.success;
}

// ─── MENSAGENS ───────────────────────────────────────────────────────

export async function fetchChannelMessages(channelId: string, limit?: number) {
  const response = await getChannelMessages(channelId, limit);
  if (!response.success) throw new Error("Falha ao carregar mensagens");
  return response.data;
}

export async function fetchSendChannelMessage(
  channelId: string,
  input: SendMessageInput,
) {
  const response = await sendChannelMessage(channelId, input);
  if (!response.success) throw new Error("Falha ao enviar mensagem");
  return response.data;
}

export async function fetchEditMessage(
  messageId: string,
  input: EditMessageInput,
) {
  const response = await editMessage(messageId, input);
  if (!response.success) throw new Error("Falha ao editar mensagem");
  return response.data;
}

export async function fetchDeleteMessage(messageId: string) {
  const response = await deleteMessage(messageId);
  if (!response.success) throw new Error("Falha ao apagar mensagem");
  return response.success;
}

// ─── REAÇÕES ─────────────────────────────────────────────────────────

export async function fetchAddReaction(
  messageId: string,
  input: AddReactionInput,
) {
  const response = await addReaction(messageId, input);
  if (!response.success) throw new Error("Falha ao adicionar reação");
  return response.data;
}

export async function fetchRemoveReaction(messageId: string, emoji: string) {
  const response = await removeReaction(messageId, emoji);
  if (!response.success) throw new Error("Falha ao remover reação");
  return response.success;
}

// ─── MEMBROS ─────────────────────────────────────────────────────────

export async function fetchAddMember(channelId: string, input: AddMemberInput) {
  const response = await addMember(channelId, input);
  if (!response.success) throw new Error("Falha ao adicionar membro");
  return response.data;
}

export async function fetchRemoveMember(
  channelId: string,
  userId: string,
  input: RemoveMemberInput,
) {
  const response = await removeMember(channelId, userId, input);
  return response.success;
}

export async function fetchBanMember(
  channelId: string,
  userId: string,
  input: BanMemberInput,
) {
  const response = await banMember(channelId, userId, input);
  return response.success;
}

export async function fetchUpdateMemberRole(
  channelId: string,
  userId: string,
  input: UpdateMemberRoleInput,
) {
  const response = await updateMemberRole(channelId, userId, input);
  return response.data;
}

// ─── CONVITES ────────────────────────────────────────────────────────

export async function fetchInviteToChannel(
  channelId: string,
  input: InviteToChannelInput,
) {
  const response = await inviteToChannel(channelId, input);
  if (!response.success) throw new Error("Falha ao enviar convite");
  return response.data;
}

export async function fetchMyInvites() {
  const response = await getMyInvites();
  if (!response.success) throw new Error("Falha ao carregar convites");
  return response.data;
}

export async function fetchAcceptInvite(code: string) {
  const response = await acceptInvite(code);
  if (!response.success) throw new Error("Falha ao aceitar convite");
  return response.data;
}

export async function fetchRejectInvite(code: string) {
  const response = await rejectInvite(code);
  if (!response.success) throw new Error("Falha ao rejeitar convite");
  return response.success;
}

// ─── DMs ─────────────────────────────────────────────────────────────

export async function fetchDMConversations() {
  const response = await getDMConversations();
  if (!response.success) throw new Error("Falha ao carregar DMs");
  return response.data;
}

export async function fetchCreateOrOpenDM(participantId?: string) {
  const response = await createOrOpenDM(participantId);
  if (!response.success) throw new Error("Falha ao abrir DM");
  return response.data;
}

export async function fetchDMMessages(dmId: string, limit?: number) {
  const response = await getDMMessages(dmId, limit);
  if (!response.success) throw new Error("Falha ao carregar mensagens da DM");

  const payload = response.data;
  if (Array.isArray(payload)) return payload;

  return Array.isArray(payload.messages) ? payload.messages : [];
}

export async function fetchSendDMMessage(participantId: string, input: SendDMInput) {
  const response = await sendDMMessage(participantId, input);
  if (!response.success) throw new Error("Falha ao enviar DM");
  return response.data.message;
}

// ─── PRESENÇA ────────────────────────────────────────────────────────

export async function fetchUpdatePresence(input: UpdatePresenceInput) {
  const response = await updatePresence(input);
  if (!response.success) throw new Error("Falha ao atualizar presença");
  return response.data;
}

export async function fetchPresence(userId: string) {
  const response = await getPresence(userId);
  if (!response.success) throw new Error("Falha ao carregar presença");
  return response.data;
}
