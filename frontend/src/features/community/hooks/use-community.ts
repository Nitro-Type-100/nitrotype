import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  fetchCreateChannel,
  fetchChannels,
  fetchChannel,
  fetchChannelMessages,
  fetchSendChannelMessage,
  fetchAddMember,
  fetchMyInvites,
  fetchAcceptInvite,
  fetchDMConversations,
  fetchCreateOrOpenDM,
  fetchDMMessages,
  fetchSendDMMessage,
  fetchUpdatePresence,
  fetchPresence,
  fetchUpdateChannel,
  fetchDeleteChannel,
} from "@/features/community/services/community.service";
import {
  CreateChannelInput,
  AddMemberInput,
  SendMessageInput,
  SendDMInput,
  UpdatePresenceInput,
  UpdateChannelInput,
} from "@/features/community/input/community.input";
import {
  Channel,
  Message,
  ChannelInvite,
  DMConversation,
  UserPresence,
} from "@/features/community/types/community.type";

export const communityKeys = {
  all: ["community"] as const,
  channels: () => [...communityKeys.all, "channels"] as const,
  channelList: () => [...communityKeys.channels(), "list"] as const,
  channelDetail: (id: string) =>
    [...communityKeys.channels(), "detail", id] as const,
  channelMessages: (id: string) =>
    [...communityKeys.channelDetail(id), "messages"] as const,
  invites: () => [...communityKeys.all, "invites"] as const,
  inviteList: () => [...communityKeys.invites(), "list"] as const,
  dms: () => [...communityKeys.all, "dms"] as const,
  dmList: () => [...communityKeys.dms(), "list"] as const,
  dmMessages: (id: string) => [...communityKeys.dms(), "messages", id] as const,
  presence: (userId: string) =>
    [...communityKeys.all, "presence", userId] as const,
};

// ─── Canais Queries ──────────────────────────────────────────────────

export function useChannels() {
  return useQuery<{
    private: Channel[];
    public: Channel[];
  }>({
    queryKey: communityKeys.channelList(),
    queryFn: () => fetchChannels(),
    staleTime: 1000 * 60,
  });
}

export function useChannel(id: string) {
  return useQuery<Channel>({
    queryKey: communityKeys.channelDetail(id),
    queryFn: () => fetchChannel(id),
    enabled: !!id,
  });
}

export function useChannelMessages(channelId: string, limit?: number) {
  return useQuery<Message[]>({
    queryKey: communityKeys.channelMessages(channelId),
    queryFn: () => fetchChannelMessages(channelId, limit),
    enabled: !!channelId,
    refetchInterval: 5000, // Polling como fallback se não houver sockets ativos
  });
}

// ─── DMs Queries ─────────────────────────────────────────────────────

export function useDMConversations() {
  return useQuery<DMConversation[]>({
    queryKey: communityKeys.dmList(),
    queryFn: () => fetchDMConversations(),
  });
}

export function useDMMessages(dmId: string, limit?: number) {
  return useQuery<Message[]>({
    queryKey: communityKeys.dmMessages(dmId),
    queryFn: () => fetchDMMessages(dmId, limit),
    enabled: !!dmId,
  });
}

// ─── Convites Queries ────────────────────────────────────────────────

export function useMyInvites() {
  return useQuery<ChannelInvite[]>({
    queryKey: communityKeys.inviteList(),
    queryFn: () => fetchMyInvites(),
  });
}

// ─── Presença Queries ────────────────────────────────────────────────

export function usePresence(userId: string) {
  return useQuery<UserPresence>({
    queryKey: communityKeys.presence(userId),
    queryFn: () => fetchPresence(userId),
    enabled: !!userId,
  });
}

// ─── Canais Mutations ────────────────────────────────────────────────

export function useCreateChannel() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateChannelInput) => fetchCreateChannel(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: communityKeys.channelList() });
    },
  });
}

export function useSendChannelMessage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      channelId,
      input,
    }: {
      channelId: string;
      input: SendMessageInput;
    }) => fetchSendChannelMessage(channelId, input),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: communityKeys.channelMessages(variables.channelId),
      });
    },
  });
}

export function useAddMember() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      channelId,
      input,
    }: {
      channelId: string;
      input: AddMemberInput;
    }) => fetchAddMember(channelId, input),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: communityKeys.channelDetail(variables.channelId),
      });
    },
  });
}

// ─── DM Mutations ────────────────────────────────────────────────────

export function useSendDM() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ dmId, input }: { dmId: string; input: SendDMInput }) =>
      fetchSendDMMessage(dmId, input),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: communityKeys.dmMessages(variables.dmId),
      });
    },
  });
}

export function useCreateOrOpenDM() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => fetchCreateOrOpenDM(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: communityKeys.dmList() });
    },
  });
}

// ─── Convites & Presença Mutations ───────────────────────────────────

export function useAcceptInvite() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (code: string) => fetchAcceptInvite(code),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: communityKeys.channelList() });
      queryClient.invalidateQueries({ queryKey: communityKeys.inviteList() });
    },
  });
}

export function useUpdatePresence() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdatePresenceInput) => fetchUpdatePresence(input),
    onSuccess: (_, variables) => {
      // Nota: userId é necessário para invalidar a chave específica se quisermos
      queryClient.invalidateQueries({ queryKey: communityKeys.all });
    },
  });
}

export function useUpdateChannel() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      channelId,
      input,
    }: {
      channelId: string;
      input: UpdateChannelInput;
    }) => fetchUpdateChannel(channelId, input),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: communityKeys.channelDetail(variables.channelId),
      });
      queryClient.invalidateQueries({ queryKey: communityKeys.channelList() });
    },
  });
}

export function useDeleteChannel() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (channelId: string) => fetchDeleteChannel(channelId),
    onSuccess: () => {
      queryClient.invalidateQueries({ 
        queryKey: communityKeys.channelList() });
    },
  });
}
