import { FriendshipEntity } from "@modules/user/domain/entities/friendship.entity";

export abstract class FriendshipRepository {
  abstract findById(id: string): Promise<FriendshipEntity | null>;
  abstract findBySenderAndReceiver(
    senderId: string,
    receiverId: string,
  ): Promise<FriendshipEntity | null>;
  abstract findFriends(userId: string): Promise<FriendshipEntity[]>;
  abstract findPendingRequests(userId: string): Promise<FriendshipEntity[]>;
  abstract findSentRequests(userId: string): Promise<FriendshipEntity[]>;
  abstract save(friendship: FriendshipEntity): Promise<void>;
  abstract delete(id: string): Promise<void>;
}
