import { Injectable, Logger } from "@nestjs/common";
import { UserPresenceRepository } from "../../domain/repository/user-presence.repo";
import { UserPresenceEntity } from "../../domain/entities/user-presence.entity";

@Injectable()
export class UpdatePresenceUseCase {
  private readonly logger = new Logger(UpdatePresenceUseCase.name);

  constructor(private readonly presenceRepo: UserPresenceRepository) {}

  async execute(userId: string, status: string) {
    let presence = await this.presenceRepo.findByUserId(userId);

    if (!presence) {
      presence = UserPresenceEntity.create(userId);
    }

    presence.setStatus(status as any);
    await this.presenceRepo.save(presence);

    this.logger.log(`Presence updated for ${userId} to ${status}`);
    return presence.publicData();
  }
}
