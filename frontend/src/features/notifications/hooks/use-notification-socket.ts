'use client";';
import { use, useEffect } from "react";
import { io, Socket } from "socket.io-client";
import { useQueryClient } from "@tanstack/react-query";
import { useUser } from "@/hooks/use-user";
import { notificationKeys } from "./use-notifications";
import { Notification, NotificationType } from "../type";

const SOCKET_URL =
  process.env.NEXT_PUBLIC_SOCKET_URL || "http://localhost:5000";

let socket: Socket | null = null;

export function useNotificationSocket() {
  const { data: user } = useUser();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!user?.id) return;

    if (!socket || !socket.connected) {
      socket = io(`${SOCKET_URL}/notifications`, {
        auth: { userId: user.id },
        transports: ["websocket"],
      });

      socket.on("connect", () => {
        console.log("[NotificationSocket] Connected");
      });

      socket.on("disconnect", () => {
        console.log("[NotificationSocket] Disconnected");
      });

      socket.on("notification", (notification: Notification) => {
        console.log(
          "[NotificationSocket] New notification received:",
          notification,
        );
        queryClient.invalidateQueries({ queryKey: notificationKeys.all });
        if (notification.type === NotificationType.EVENT) {
          if (user.id == notification.metadata.receiverId) {
            queryClient.invalidateQueries({
              queryKey: [
                "events",
                "events-public",
                notification.metadata.eventId,
              ],
            });
            queryClient.refetchQueries({
              queryKey: [
                "events",
                "events-public",
                notification.metadata.eventId,
              ],
            });
          } else {
            queryClient.invalidateQueries({
              queryKey: ["events-public"],
            });
          }
        }
      });
    }

    return () => {
      if (socket) {
        socket.disconnect();
        socket = null;
      }
    };
  }, [user?.id, queryClient]);

  return socket;
}

export function disconnectNotifications(): void {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}
