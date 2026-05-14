import { useMutation, useQueryClient } from "@tanstack/react-query";
import { fetchUpdateChannel } from "../services/channel.service";
import { UpdateChannelInput } from "../input/community.input";
import { communityKeys } from "@/features/community/hooks/use-community";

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
