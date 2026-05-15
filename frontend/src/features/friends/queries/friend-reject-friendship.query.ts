import { apiClient } from "@/features/apiClient";
import { friendRequestResponse } from "../type";

export async function rejectFriendship(requestId: string): Promise<friendRequestResponse> {
  const response = await apiClient<friendRequestResponse>(
    `/users/friends/requests/${requestId}/reject`,
    { method: "PATCH" }
  );
  return response;
}
