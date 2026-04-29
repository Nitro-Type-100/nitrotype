import { DomainEvent } from "@shared/entities/domain-event.base";

export class UserRegisteredEvent extends DomainEvent {
  constructor(
    public readonly userId: string,
    public readonly email: string,
    public readonly name: string,
  ) {
    super("AUTH.USER_REGISTERED");
  }
}
