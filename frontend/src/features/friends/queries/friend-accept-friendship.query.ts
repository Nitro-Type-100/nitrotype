import { apiClient } from "@/features/apiClient";
import { friendRequestResponse } from "../type";

export async function acceptFriendship(requestId: string): Promise<friendRequestResponse> {
  const response = await apiClient<friendRequestResponse>(
    `/users/friends/requests/${requestId}/accept`,
    { method: "PATCH" }
  );
  return response;
}
