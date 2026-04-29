import {
  Body,
  Controller,
  Get,
  Logger,
  Param,
  Post,
  UseGuards,
} from "@nestjs/common";
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from "@nestjs/swagger";
import { JwtAuthGuard } from "@common/guards/jwt-auth.guard";
import {
  AuthUser,
  CurrentUser,
} from "@common/decorators/current-user.decorator";
import { CommunityService } from "../../app/services/community.service";
import { CreateChannelInput } from "../inputs/create-channel.input";

@ApiTags("Community — Channels")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller("community/channels")
export class ChannelsController {
  private readonly logger = new Logger(ChannelsController.name);

  constructor(private readonly communityService: CommunityService) {}

  @Post()
  @ApiOperation({ summary: "Criar novo canal" })
  @ApiResponse({ status: 201, description: "Canal criado com sucesso" })
  @ApiResponse({ status: 400, description: "Dados inválidos" })
  async createChannel(
    @Body() input: CreateChannelInput,
    @CurrentUser() user: AuthUser,
  ) {
    this.logger.log(`[POST] /community/channels — user: ${user.sub}`);
    return this.communityService.createChannel(input, user.sub);
  }

  @Get()
  @ApiOperation({ summary: "Listar canais públicos e privados" })
  @ApiResponse({ status: 200, description: "Lista de canais" })
  async getChannels(@CurrentUser() user: AuthUser) {
    this.logger.log(`[GET] /community/channels — user: ${user.sub}`);
    return this.communityService.getChannels(user.sub);
  }

  @Get(":channelId")
  @ApiOperation({ summary: "Obter detalhes de um canal" })
  @ApiParam({ name: "channelId", description: "ID do canal" })
  @ApiResponse({ status: 200, description: "Detalhes do canal" })
  @ApiResponse({ status: 404, description: "Canal não encontrado" })
  async getChannel(@Param("channelId") channelId: string) {
    this.logger.log(`[GET] /community/channels/${channelId}`);
    return this.communityService.getChannelById(channelId);
  }
}
