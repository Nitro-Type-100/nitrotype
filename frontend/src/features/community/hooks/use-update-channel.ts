import { useMutation, useQueryClient } from "@tanstack/react-query";
import { fetchUpdateChannel } from "../api/community.service";
import { UpdateChannelInput } from "../model/community.input";
import { communityKeys } from "@/hooks/use-community";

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
      queryClient.invalidateQueries({
        queryKey: communityKeys.channelList(),
      });
    },
  });
}
