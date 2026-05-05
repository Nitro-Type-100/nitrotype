import { useMutation, useQueryClient } from "@tanstack/react-query";
import { fetchDeleteChannel } from "../api/community.service";
import { communityKeys } from "@/hooks/use-community";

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
