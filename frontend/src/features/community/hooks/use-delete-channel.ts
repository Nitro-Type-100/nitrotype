import { useMutation, useQueryClient } from "@tanstack/react-query";
import { fetchDeleteChannel } from "../services/channel.service";
import { communityKeys } from "@/features/community/hooks/use-community";

export function useDeleteChannel() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (channelId: string) => fetchDeleteChannel(channelId),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: communityKeys.channelList(),
      });
    },
  });
}
