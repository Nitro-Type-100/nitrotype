import {
    UserPresenceStatus,
    type UserPresence,
} from "@/lib/api/endpoints/community/community.type";

import type { OnlineStatus } from "../types/user.types";

export function mapPresenceToOnlineStatus(
    status: UserPresence["status"],
): OnlineStatus {
    if (status === UserPresenceStatus.ONLINE) return "online";
    if (status === UserPresenceStatus.IDLE) return "away";
    return "offline";
}