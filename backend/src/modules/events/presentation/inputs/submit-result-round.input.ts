import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Type } from "class-transformer";
import { IsNumber, IsString } from "class-validator";

export class SubmitResultRoundInput {
  @ApiProperty()
  @IsString()
  eventId: string;

  @ApiProperty()
  @Type(() => Number)
  @IsNumber()
  roundNumber: number;

  @ApiProperty()
  @Type(() => Number)
  @IsNumber()
  typedChars: number;

  @ApiProperty()
  @Type(() => Number)
  @IsNumber()
  correctChars: number;

  @ApiProperty()
  @Type(() => Number)
  @IsNumber()
  incorrectChars: number;

  @ApiProperty()
  @Type(() => Number)
  @IsNumber()
  completionTime: number;

  @ApiProperty()
  @Type(() => Number)
  @IsNumber()
  wordCount: number;

  @ApiProperty()
  @Type(() => Number)
  @IsNumber()
  timeLimit: number;
}
