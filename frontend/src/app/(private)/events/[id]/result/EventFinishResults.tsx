"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Header } from "@/components/header";
import {
  Trophy,
  Share2,
  ArrowLeft,
  ChevronUp,
  Star,
  Users,
  Loader2,
  RotateCcw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/lib/i18n";
import { useUser } from "@/hooks/use-user";
import { toast } from "sonner";
import { MedalType } from "@/lib/api/endpoints/events/event.type";
import { useEvent } from "@/features/events/hooks/use-event";
import { useEventRanking } from "@/features/events/hooks/use-event-ranking";
import { TypingEvent } from "@/features/events/types";

const labelsByLocale = {
  pt: {
    back: "Voltar aos Eventos",
    fullRanking: "Ranking Completo",
    officialResults: "Resultados Oficiais",
    arenaStats: "Estatísticas Arena",
    overview: "Contexto Geral",
    rank: "Rank",
    programmer: "Programador",
    score: "Score",
    time: "Tempo",
    xp: "XP",
    restartEvent: "Reiniciar Evento",
    featureInProgress: "Funcionalidade em desenvolvimento",
    featureInProgressDescription:
      "A funcionalidade de reiniciar evento estará disponível brevemente.",
    syncingRankings: "Sincronizando rankings...",
    eventNotFound: "Erro: Dados do evento não encontrados.",
    backSimple: "Voltar",
    yourPerformance: "O Teu Desempenho",
    statusLabel: "Estado",
    statusFinished: "Finalizado",
    statusUnranked: "Não classificado",
    totalScore: "Score Total",
    medal: "Medalha",
    medalNone: "Nenhuma",
    shareArena: "Partilhar Arena",
    userLabel: "Utilizador",
    place: "Lugar",
    pointsShort: "pts",
    you: "Tu",
  },
  en: {
    back: "Back to Events",
    fullRanking: "Full Ranking",
    officialResults: "Official Results",
    arenaStats: "Arena Stats",
    overview: "Overview",
    rank: "Rank",
    programmer: "Programmer",
    score: "Score",
    time: "Time",
    xp: "XP",
    restartEvent: "Restart Event",
    featureInProgress: "Feature in progress",
    featureInProgressDescription:
      "Restarting the event will be available soon.",
    syncingRankings: "Syncing rankings...",
    eventNotFound: "Error: Event data not found.",
    backSimple: "Back",
    yourPerformance: "Your Performance",
    statusLabel: "Status",
    statusFinished: "Finished",
    statusUnranked: "Unranked",
    totalScore: "Total Score",
    medal: "Medal",
    medalNone: "None",
    shareArena: "Share Arena",
    userLabel: "User",
    place: "Place",
    pointsShort: "pts",
    you: "You",
  },
  fr: {
    back: "Retour aux événements",
    fullRanking: "Classement complet",
    officialResults: "Résultats officiels",
    arenaStats: "Stats d'arène",
    overview: "Aperçu",
    rank: "Rang",
    programmer: "Programmeur",
    score: "Score",
    time: "Temps",
    xp: "XP",
    restartEvent: "Relancer l'événement",
    featureInProgress: "Fonctionnalité en cours",
    featureInProgressDescription:
      "Le redémarrage de l'événement sera bientôt disponible.",
    syncingRankings: "Synchronisation des classements...",
    eventNotFound: "Erreur : données de l'événement introuvables.",
    backSimple: "Retour",
    yourPerformance: "Votre performance",
    statusLabel: "Statut",
    statusFinished: "Terminé",
    statusUnranked: "Non classé",
    totalScore: "Score total",
    medal: "Médaille",
    medalNone: "Aucune",
    shareArena: "Partager l'arène",
    userLabel: "Utilisateur",
    place: "Place",
    pointsShort: "pts",
    you: "Vous",
  },
};

interface EventFinishResultsProps {
  eventId: string;
}

export default function EventFinishResults({
  eventId,
}: EventFinishResultsProps) {
  const { locale } = useTranslation();
  const labels =
    labelsByLocale[locale as keyof typeof labelsByLocale] || labelsByLocale.en;
  const router = useRouter();
  const { data: currentUser } = useUser();
  const { data: result, isLoading: isLoadingEvent } = useEvent(eventId);
  const { data: resultRanking, isLoading: isLoadingRanking } =
    useEventRanking(eventId);

  const event = result?.data;
  const rankingData = resultRanking?.data;
  const [showPodium, setShowPodium] = useState(false);
  const [showRewards, setShowRewards] = useState(false);

  useEffect(() => {
    if (!isLoadingRanking && rankingData) {
      const podiumTimer = window.setTimeout(() => setShowPodium(true), 500);
      const rewardsTimer = window.setTimeout(() => setShowRewards(true), 2500);
      return () => {
        window.clearTimeout(podiumTimer);
        window.clearTimeout(rewardsTimer);
      };
    }
  }, [isLoadingRanking, rankingData]);

  if (isLoadingEvent || isLoadingRanking) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center font-mono">
        <Loader2 className="w-8 h-8 text-primary animate-spin mb-4" />
        <span className="text-xs uppercase tracking-widest opacity-50">
          {labels.syncingRankings}
        </span>
      </div>
    );
  }

  if (!event || !rankingData) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center font-mono">
        <span className="text-red-500 text-xs uppercase">
          {labels.eventNotFound}
        </span>
        <Button
          variant="link"
          onClick={() => router.push("/events")}
          className="mt-4"
        >
          {labels.backSimple}
        </Button>
      </div>
    );
  }

  const ranking = rankingData.ranking;
  const userRank = ranking.find((r) => r.userId === currentUser?.id);

  const handleRestart = () => {
    toast.info(labels.featureInProgress, {
      description: labels.featureInProgressDescription,
      icon: <RotateCcw className="w-4 h-4 text-primary" />,
    });
  };

  return (
    <div className="min-h-screen bg-background flex flex-col overflow-x-hidden scanlines">
      <Header />

      <main className="flex-1 pt-24 pb-24 px-4 md:px-8 max-w-6xl mx-auto w-full">
        {/* Podium Section */}
        <section className="mb-20">
          <div className="text-center mb-12">
            <h1 className="text-xs font-mono font-bold uppercase tracking-[0.3em] text-primary mb-2">
              {labels.officialResults}
            </h1>
            <h2 className="text-2xl font-mono font-bold uppercase tracking-tighter">
              {event.name}
            </h2>
          </div>

          <div className="flex justify-center items-end gap-2 md:gap-8 h-[320px] pt-12">
            {/* 3rd Place */}
            {ranking[2] && (
              <PodiumPosition
                participant={getParticipant(event, ranking[2].userId)}
                rank={3}
                height="h-[140px]"
                delay={1}
                show={showPodium}
              />
            )}
            {/* 1st Place */}
            {ranking[0] && (
              <PodiumPosition
                participant={getParticipant(event, ranking[0].userId)}
                rank={1}
                height="h-[180px]"
                delay={1.8}
                show={showPodium}
                isWinner
              />
            )}
            {/* 2nd Place */}
            {ranking[1] && (
              <PodiumPosition
                participant={getParticipant(event, ranking[1].userId)}
                rank={2}
                height="h-[160px]"
                delay={1.4}
                show={showPodium}
              />
            )}
          </div>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
          {/* USER PERFORMANCE (Left) */}
          <div className="lg:col-span-1 space-y-6">
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 2.2 }}
              className="p-6 rounded-sm border border-primary/20 bg-primary/5 glass relative overflow-hidden"
            >
              <div className="absolute top-0 right-0 p-3 opacity-20">
                <Star className="h-12 w-12 text-primary fill-primary" />
              </div>

              <div className="text-[10px] font-mono font-bold text-primary uppercase tracking-widest mb-6">
                {labels.yourPerformance}
              </div>

              <div className="flex items-center gap-4 mb-8">
                <div className="w-16 h-16 rounded-sm border border-primary/30 bg-primary/10 flex items-center justify-center text-xl font-mono font-bold text-primary">
                  #{userRank?.rank || "-"}
                </div>
                <div>
                  <h3 className="font-mono font-bold text-lg leading-none mb-1">
                    {currentUser?.name || labels.you}
                  </h3>
                  <p className="text-[10px] text-muted-foreground uppercase font-mono tracking-tighter">
                    {labels.statusLabel}: {userRank ? labels.statusFinished : labels.statusUnranked}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 mb-8">
                <div className="space-y-1">
                  <span className="text-[9px] font-mono text-muted-foreground uppercase">
                    {labels.totalScore}
                  </span>
                  <div className="text-xl font-mono font-bold">
                    {userRank?.totalScore.toFixed(1) || "0"}
                  </div>
                </div>
                <div className="space-y-1">
                  <span className="text-[10px] font-mono text-muted-foreground uppercase">
                    {labels.medal}
                  </span>
                  <div className="text-xl font-mono font-bold uppercase text-amber-500">
                    {userRank?.medal || labels.medalNone}
                  </div>
                </div>
              </div>

              <div className="mt-8 pt-6 border-t border-border/10 flex flex-col gap-3">
                <Button className="w-full h-11 font-mono font-bold bg-primary text-primary-foreground group">
                  <Share2 className="h-4 w-4 mr-2" /> {labels.shareArena}
                </Button>
                <Button
                  variant="outline"
                  className="w-full h-11 font-mono text-xs border-primary/30 text-primary hover:bg-primary/5 uppercase font-black tracking-widest"
                  onClick={handleRestart}
                >
                  <RotateCcw className="h-3.5 w-3.5 mr-2" />{" "}
                  {labels.restartEvent}
                </Button>
                <Button
                  variant="ghost"
                  className="w-full h-11 font-mono text-xs opacity-50 hover:opacity-100"
                  onClick={() => router.push("/events")}
                >
                  <ArrowLeft className="h-3.5 w-3.5 mr-2" /> {labels.back}
                </Button>
              </div>
            </motion.div>
          </div>

          {/* FULL RANKING (Right) */}
          <div className="lg:col-span-2 space-y-6">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 2.5 }}
              className="rounded-sm border border-border bg-card/20 overflow-hidden glass"
            >
              <div className="px-6 py-4 border-b border-border bg-muted/10 font-mono text-[10px] font-bold uppercase tracking-widest text-muted-foreground flex items-center justify-between">
                {labels.fullRanking}
                <Users className="h-3.5 w-3.5" />
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead>
                    <tr className="border-b border-border/50 text-[10px] font-mono text-muted-foreground uppercase tracking-wider">
                      <th className="px-6 py-4 font-bold">{labels.rank}</th>
                      <th className="px-6 py-4 font-bold">{labels.userLabel}</th>
                      <th className="px-6 py-4 font-bold text-right">
                        {labels.score}
                      </th>
                      <th className="px-6 py-4 font-bold text-right">
                        {labels.medal}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="font-mono text-[11px]">
                    {ranking.map((p, i) => (
                      <tr
                        key={p.userId}
                        className={cn(
                          "border-b border-border/20 last:border-0 hover:bg-muted/5 transition-colors",
                          p.userId === currentUser?.id &&
                            "bg-primary/5 border-primary/20",
                        )}
                      >
                        <td className="px-6 py-4 font-bold">
                          <div className="flex items-center gap-2">
                            {i === 0
                              ? "🥇"
                              : i === 1
                                ? "🥈"
                                : i === 2
                                  ? "🥉"
                                  : `#${p.rank}`}
                            {p.userId === currentUser?.id && (
                              <ChevronUp className="h-3 w-3 text-green-500" />
                            )}
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <span className="font-bold text-foreground">
                            {event.participants
                              .find((u) => u.userId === p.userId)
                              ?.user.name.substring(0, 42)}
                            ...
                          </span>
                        </td>
                        <td className="px-6 py-4 text-right font-bold text-foreground">
                          {p.totalScore.toFixed(1)}
                        </td>
                        <td className="px-6 py-4 text-right">
                          <span
                            className={cn(
                              "font-bold uppercase text-[10px]",
                              p.medal === MedalType.GOLD
                                ? "text-amber-500"
                                : p.medal === MedalType.SILVER
                                  ? "text-slate-400"
                                  : p.medal === MedalType.BRONZE
                                    ? "text-amber-700"
                                    : "text-muted-foreground/30",
                            )}
                          >
                            {p.medal || "-"}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </motion.div>
          </div>
        </div>
      </main>
    </div>
  );
}


const getParticipant = (event: TypingEvent, userId: string) => {
  const participant = event.participants.find((p) => p.userId === userId);
  return participant || null;
}

function PodiumPosition({
  participant,
  rank,
  height,
  delay,
  show,
  isWinner = false,
}: {
  participant: any;
  rank: number;
  height: string;
  delay: number;
  show: boolean;
  isWinner?: boolean;
}) {
  if(!participant) return null;
  return (
    <div className="flex flex-col items-center group w-24 md:w-40 relative">
      <AnimatePresence>
        {show && (
          <>
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay }}
              className="absolute -top-16 flex flex-col items-center gap-2"
            >
              <div
                className={cn(
                  "w-12 h-12 md:w-16 md:h-16 rounded-full border-2 bg-card flex items-center justify-center shadow-xl mb-3",
                  isWinner
                    ? "border-amber-500"
                    : rank === 2
                      ? "border-slate-400"
                      : "border-amber-700",
                )}
              >
                <span className="text-[10px] font-mono font-bold">
                  {participant.user.name.substring(0, 2).toUpperCase()}
                </span>
              </div>
              <span className="text-[10px] font-mono font-bold mb-10 truncate max-w-full">
                {participant.user.name.substring(0, 8)}...
              </span>
              <span className="text-[9px] font-mono text-muted-foreground uppercase">
                {participant.totalScore.toFixed(1)} {labels.pointsShort}
              </span>
            </motion.div>

            <motion.div
              initial={{ height: 0 }}
              animate={{ height }}
              transition={{ delay, duration: 1, ease: "easeOut" }}
              className={cn(
                "w-full bg-card border-x border-t border-border flex flex-col items-center pt-4 relative",
                isWinner
                  ? "z-20 border-amber-500/30 bg-amber-500/5 shadow-[0_-20px_40px_rgba(245,158,11,0.05)]"
                  : "z-10",
              )}
            >
              {isWinner && (
                <div className="absolute inset-0 bg-linear-to-b from-amber-500/10 to-transparent pointer-events-none" />
              )}
              <span
                className={cn(
                  "text-4xl md:text-6xl font-mono font-black italic",
                  isWinner
                    ? "text-amber-500"
                    : "text-muted-foreground opacity-20",
                )}
              >
                {rank}
              </span>
              <span className="text-[10px] font-mono font-bold uppercase tracking-widest mt-2 opacity-50">
                {labels.place}
              </span>
              {isWinner && (
                <motion.div
                  initial={{ opacity: 0, scale: 0 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: delay + 1.2 }}
                  className="absolute -top-4"
                >
                  <Trophy className="h-8 w-8 text-amber-500 fill-amber-500 drop-shadow-glow" />
                </motion.div>
              )}
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
