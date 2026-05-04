import { BadRequestException, Injectable, Logger } from "@nestjs/common";
import { EventRepository } from "@modules/events/domain/repository/event.repo";
import { EventRoundResultEntity } from "../../domain/entities/event-round-result.entity";
import { SubmitResultRoundInput } from "../../presentation/inputs/submit-result-round.input";
import { EventRoundResultRepository } from "../repo/event-round-result.repo";
import { EventBusPort } from "@shared/adapters/event-bus/event-bus.port";
import { ParticipantResultSubmittedEvent } from "@modules/events/domain/events/participant-result-submitted.event";
import { EventStatus } from "@modules/events/domain/entities/enums/event-status";
import { UserRepository } from "@modules/user/domain/repository/user.repo";
import { FinishEventUseCase } from "./finish-event.use-case";
import { CloseRoundUseCase } from "./close-round.use-case";

@Injectable()
export class SubmitRoundResultsUseCase {
  private readonly logger = new Logger(SubmitRoundResultsUseCase.name);

  constructor(
    private readonly eventRepo: EventRepository,
    private readonly eventBus: EventBusPort,
    private readonly eventRoundResultRepo: EventRoundResultRepository,
    private readonly finishEvent: FinishEventUseCase,
    private readonly userRepo: UserRepository,
    private readonly closeRoundUseCase: CloseRoundUseCase,
  ) {}

  async execute(input: SubmitResultRoundInput, userId: string) {
    this.logger.log(
      `Recording results for event ${input.eventId}, round ${input.roundNumber}`,
    );

    const user = await this.userRepo.findById(userId);
    if (!user) {
      this.logger.error(`User ${userId} not found`);
      throw new BadRequestException("User not found");
    }

    const event = await this.eventRepo.findById(input.eventId);
    if (!event) {
      this.logger.error(`Event ${input.eventId} not found`);
      throw new BadRequestException("Event not found");
    }

    const participant = event.getParticipant(userId);
    if (!participant) {
      this.logger.error(
        `Participant ${userId} not found in event ${input.eventId}`,
      );
      throw new BadRequestException("Participant not found in event");
    }

    let sucessResult: EventRoundResultEntity | null = null;
    try {
      const result = EventRoundResultEntity.create({
        userId: userId,
        eventId: input.eventId,
        roundNumber: event.currentRound,
        typedChars: input.typedChars,
        correctChars: input.correctChars,
        incorrectChars: input.incorrectChars,
        completionTime: input.completionTime,
        wordCount: input.wordCount,
        timeLimit: input.timeLimit,
      });

      this.logger.log("Result: ", result);
      participant.addScore(result.score);

      this.logger.log(
        `User ${userId}: WPM=${result.wpm.toFixed(2)}, Acc=${result.accuracy.toFixed(2)}%, Score=${result.score}`,
      );

      await this.eventRoundResultRepo.save(result);
      await this.eventRepo.save(event);
      sucessResult = result;
    } catch (error) {
      this.logger.error(
        `Erro ao gravar resultado do evento ${input.eventId}, round ${input.roundNumber}`,
      );
      this.logger.error(error);
    }

    if (event.status == EventStatus.ACTIVE) {
      this.eventBus.publish([
        new ParticipantResultSubmittedEvent(
          event.id,
          userId,
          event.currentRound,
          sucessResult?.score ?? 0,
          sucessResult?.wpm ?? 0,
          sucessResult?.accuracy ?? 0,
          sucessResult?.completionRate ?? 0,
          sucessResult?.errorRate ?? 0,
          sucessResult?.completionTime ?? 0,
        ),
      ]);

      const results = await this.eventRoundResultRepo.findByRoundNumber(
        event.currentRound,
        event.id,
      );
      console.log("Results: ", results);
      console.log("Active participants: ", event.getActiveParticipants());
      const activeParticipants = event.getActiveParticipants();

      if (results.length >= activeParticipants.length) {
        this.logger.log(
          `All participants submitted for round ${input.roundNumber}. Closing round early.`,
        );
        await this.closeRoundUseCase.execute(input.eventId, input.roundNumber);
      }
    }
    this.logger.log(`Results recorded and event ${input.eventId} saved.`);
    return sucessResult?.publicData() ?? null;
  }
}
