import {
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from "@nestjs/common";
import { MessageRepository } from "../../domain/repository/message.repo";
import { EditMessageInput } from "../../presentation/inputs/edit-message.input";

@Injectable()
export class EditMessageUseCase {
  private readonly logger = new Logger(EditMessageUseCase.name);

  constructor(private readonly messageRepo: MessageRepository) {}

  async execute(input: EditMessageInput, userId: string) {
    const message = await this.messageRepo.findById(input.messageId);
    if (!message) {
      throw new NotFoundException("Mensagem não encontrada");
    }

    if (message.authorId !== userId) {
      throw new ForbiddenException("Não podes editar mensagens de outros");
    }

    message.edit(input.content);
    await this.messageRepo.save(message);

    this.logger.log(`Message edited: ${message.id} by ${userId}`);
    return message.publicData();
  }
}
