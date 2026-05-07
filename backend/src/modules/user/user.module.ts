import { DynamicModule, Module } from "@nestjs/common";
import { UserController } from "@modules/user/presentation/controllers/user.controller";
import { SeedService } from "@modules/user/app/services/seed.service";
import { HashPort } from "@shared/adapters/hash/hash.port";
import { HashAdapter } from "@shared/adapters/hash/hash.adapter";
import { EventBusPort } from "@shared/adapters/event-bus/event-bus.port";
import { EventBusAdapter } from "@shared/adapters/event-bus/event-bus.adapter";
import { UserRepository } from "./domain/repository/user.repo";
import { PrismaUserRepository } from "./infra/repo/prisma-user.repo";
import { FakeUserRepository } from "./infra/repo/fake-user.repo";
import { UserClientService } from "./app/services/user-client.service";
import { UserEmailRegisterUseCase } from "./app/use-case/user-email-register.use-case";
import { UserSearchUseCase } from "./app/use-case/user-search.use-case";
import { UserUpdateUseCase } from "./app/use-case/user-update.use-case";
import { UserGetAllUseCase } from "./app/use-case/admin/user-getAll.use-case";
import { GetUserUseCase } from "./app/use-case/get-user.use-case";
import { GetUserProgressUseCase } from "./app/use-case/get-user-progress.use-case";
import { UpdateUserProgressUseCase } from "./app/use-case/update-user-progress.use-case";
import { DeleteUserUseCase } from "./app/use-case/delete-user.use-case";
import { BlockUserUseCase } from "./app/use-case/block-user.use-case";
import { SuspendUserUseCase } from "./app/use-case/suspend-user.use-case";
import { UserSecurityListener } from "./app/listeners/user-security.listener";
import { UserNotificationGateway } from "./presentation/gateways/user-notification.gateway";
import { GetRecentXpUseCase } from "./app/use-case/get-recent-xp.use-case";
import { GetRankingGlobalUseCase } from "./app/use-case/get-rankingGlobal.use-case";

const USE_CASES = [
  UserEmailRegisterUseCase,
  UserSearchUseCase,
  UserUpdateUseCase,
  UserGetAllUseCase,
  GetUserUseCase,
  GetUserProgressUseCase,
  UpdateUserProgressUseCase,
  DeleteUserUseCase,
  BlockUserUseCase,
  SuspendUserUseCase,
  GetRecentXpUseCase,
  GetRankingGlobalUseCase,
];

@Module({})
export class UserModule {
  static register(): DynamicModule {
    return {
      module: UserModule,
      controllers: [UserController],
      providers: [
        SeedService,
        UserClientService,
        ...USE_CASES,
        UserSecurityListener,
        UserNotificationGateway,
        { provide: HashPort, useClass: HashAdapter },
        { provide: EventBusPort, useClass: EventBusAdapter },
        { provide: UserRepository, useClass: PrismaUserRepository },
      ],
      exports: [UserRepository, SeedService, UserClientService],
    };
  }

  static onTesting(): DynamicModule {
    return {
      module: UserModule,
      controllers: [UserController],
      providers: [
        { provide: HashPort, useClass: HashAdapter },
        { provide: EventBusPort, useClass: EventBusAdapter },
        SeedService,
        UserClientService,
        ...USE_CASES,
        { provide: UserRepository, useClass: FakeUserRepository },
      ],
      exports: [
        UserRepository,
        SeedService,
        UserEmailRegisterUseCase,
        UserClientService,
      ],
    };
  }
}
