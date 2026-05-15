import { useMutation, useQueryClient } from "@tanstack/react-query";
import { rejectFriendship } from "../queries/friend-reject-friendship.query";

export const friendRejectFriendshipHook = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (requestId: string) => rejectFriendship(requestId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["friends", "pendents"] });
    },
  });
};
