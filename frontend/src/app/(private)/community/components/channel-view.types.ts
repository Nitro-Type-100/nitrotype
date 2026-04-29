import type { CommunityMessage } from "@/data/community-mock";

export interface MentionCandidate {
  id: string;
  name: string;
  username: string;
}

export interface MentionTarget {
  start: number;
  end: number;
  query: string;
}

export interface MessageAttachment {
  id: string;
  name: string;
  size: number;
  type: string;
}

export type RenderMessage = CommunityMessage & {
  attachments?: MessageAttachment[];
};
