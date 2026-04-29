"use client";

import { cn } from "@/lib/utils";
import { Zap, Clock } from "lucide-react";
import { EventStatus } from "@/lib/api/endpoints/events/event.type";

interface BadgeProps {
  value: EventStatus;
  className?: string;
}

export function EventBadge({ value, className }: BadgeProps) {
  // Status Badge
  const statusConfig = {
    WAITING: {
      label: "Aguardando",
      color: "text-gray-400 border-gray-400/30 bg-gray-400/5",
      icon: Clock,
    },
    SCHEDULED: {
      label: "Agendado",
      color: "text-blue-400 border-blue-400/30 bg-blue-400/5",
      icon: Clock,
    },
    BETWEEN_ROUNDS: {
      label: "Entre Rodadas",
      color: "text-blue-400 border-blue-400/30 bg-blue-400/5",
      icon: Clock,
    },
    ACTIVE: {
      label: "Ativo",
      color: "text-green-400 border-green-400/30 bg-green-400/5 pulse",
      icon: Zap,
    },
    FINISHED: {
      label: "Finalizado",
      color: "text-muted-foreground border-border bg-muted/5",
      icon: Clock,
    },
  };

  const config = statusConfig[value] || statusConfig.FINISHED;

  return (
    <div
      className={cn(
        "flex items-center gap-1.5 py-0.5 px-2 rounded-sm border text-[10px] font-mono font-bold uppercase tracking-wider",
        config.color,
        className,
      )}
    >
      {value === "ACTIVE" && (
        <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />
      )}
      {config.label}
    </div>
  );
}
