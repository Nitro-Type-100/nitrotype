"use client";

import { motion } from "framer-motion";
import { useTranslation } from "@/lib/i18n";
import { BellOff } from "lucide-react";

export function NotificationEmpty() {
  const { t } = useTranslation();

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="flex flex-col items-center justify-center py-20 px-4 text-center"
    >
      <div className="w-16 h-16 rounded-full bg-muted/20 flex items-center justify-center mb-4 border border-dashed border-border">
        <BellOff className="w-8 h-8 text-muted-foreground opacity-50" />
      </div>
      <h3 className="text-lg font-mono font-bold text-foreground mb-2">
        {t("notifications.empty.title").toUpperCase()}
      </h3>
      <p className="text-sm text-muted-foreground max-w-xs mx-auto">
        {t("notifications.empty.subtitle")}
      </p>
    </motion.div>
  );
}
