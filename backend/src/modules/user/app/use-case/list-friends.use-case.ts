import { Injectable } from "@nestjs/common";
import { FriendshipRepository } from "@modules/user/domain/repository/friendship.repo";

@Injectable()
export class ListFriendsUseCase {
  constructor(private readonly friendshipRepo: FriendshipRepository) {}

  async execute(userId: string) {
    const friendships = await this.friendshipRepo.findFriends(userId);
    return friendships.map((f) => f.publicData());
  }
}
