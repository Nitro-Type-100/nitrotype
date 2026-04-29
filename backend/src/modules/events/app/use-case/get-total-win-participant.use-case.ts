import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { EventRepository } from "@modules/events/domain/repository/event.repo";
import { UserRepository } from "@modules/user/domain/repository/user.repo";

@Injectable()
export class GetTotalWinParticipantUseCase {
  constructor(
    private readonly eventRepository: EventRepository,
    private readonly userRepo: UserRepository,
  ) {}

  async execute(userId: string, eventId: string) {
    const user = await this.userRepo.findById(userId);
    if (!user) throw new NotFoundException("Usuário não encontrado");

    const event = await this.eventRepository.findById(eventId);
    if (!event) throw new NotFoundException("Evento não encontrado");

    const participant = event.getParticipant(userId);
    if (!participant)
      throw new ForbiddenException("Usuário não está participando do evento");

    const totalWin = await this.eventRepository.findTotalWinParticipant(
      eventId,
      userId,
    );
    return { totalWin };
  }
}
