import { Injectable, NotFoundException } from "@nestjs/common";
import { UserRepository } from "@modules/user/domain/repository/user.repo";
import { UserProgressResponse } from "@modules/user/presentation/dtos/user-progress.dto";

@Injectable()
export class GetUserProgressUseCase {
  constructor(private readonly userRepo: UserRepository) {}

  async execute(userId: string): Promise<UserProgressResponse> {
    const user = await this.userRepo.findById(userId);
    if (!user) {
      throw new NotFoundException("Utilizador não encontrado");
    }

    if (!user.progress) {
      throw new NotFoundException("Progresso do utilizador não encontrado");
    }

    const data = user.progress.publicData();
    return {
      id: data.id,
      totalXp: data.totalXp,
      level: data.level,
      rank: data.rank,
      rankTitle: data.rankTitle,
      lastActivityAt: data.lastActivityAt ?? undefined,
      createdAt: data.createdAt,
      updatedAt: data.updatedAt,
    };
  }
}
