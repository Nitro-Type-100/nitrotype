import { Injectable, Logger } from "@nestjs/common";
import { DMConversationRepository } from "../../domain/repository/dm-conversation.repo";

@Injectable()
export class GetDMConversationsUseCase {
  private readonly logger = new Logger(GetDMConversationsUseCase.name);

  constructor(private readonly dmRepo: DMConversationRepository) {}

  async execute(userId: string) {
    const dms = await this.dmRepo.findByUserId(userId);
    return dms.map((d) => d.publicData());
  }
}
