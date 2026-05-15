import { Injectable } from "@nestjs/common";
import { FriendshipRepository } from "@modules/user/domain/repository/friendship.repo";

@Injectable()
export class ListFriendRequestsUseCase {
  constructor(private readonly friendshipRepo: FriendshipRepository) {}

  async execute(userId: string) {
    const [received, sent] = await Promise.all([
      this.friendshipRepo.findPendingRequestsWithUsers(userId),
      this.friendshipRepo.findSentRequestsWithUsers(userId),
    ]);

    return {
      received: received,
      sent: sent,
    };
  }
}
