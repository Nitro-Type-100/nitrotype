import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { FriendshipStatus } from "@modules/user/domain/entities/enums/friendship-status.enum";

export class FriendshipResponse {
  @ApiProperty({ title: "ID", description: "ID da amizade" })
  id: string;

  @ApiProperty({ title: "Sender ID", description: "ID de quem enviou o pedido" })
  senderId: string;

  @ApiProperty({ title: "Receiver ID", description: "ID de quem recebeu o pedido" })
  receiverId: string;

  @ApiProperty({
    title: "Status",
    description: "Status da amizade",
    enum: FriendshipStatus,
  })
  status: FriendshipStatus;

  @ApiProperty({ title: "Created At", description: "Data de criação" })
  createdAt: Date;

  @ApiProperty({ title: "Updated At", description: "Data de atualização" })
  updatedAt: Date;
}

export class FriendListResponse {
  @ApiProperty({
    title: "Friends",
    description: "Lista de amizades aceites",
    type: () => [FriendshipResponse],
  })
  friends: FriendshipResponse[];
}

export class FriendRequestListResponse {
  @ApiProperty({
    title: "Received",
    description: "Pedidos recebidos (pendentes)",
    type: () => [FriendshipResponse],
  })
  received: FriendshipResponse[];

  @ApiProperty({
    title: "Sent",
    description: "Pedidos enviados (pendentes)",
    type: () => [FriendshipResponse],
  })
  sent: FriendshipResponse[];
}
