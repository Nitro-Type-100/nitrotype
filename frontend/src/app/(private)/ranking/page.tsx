"use client";

import { useGetRankingGlobal } from "@/features/users/hooks/user-get-ranking-global.hook";
import { Header } from "@/components/header";
import { Footer } from "@/components/footer";
import { CursorGlow } from "@/components/cursor-glow";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Trophy, Medal, Crown, Star, ArrowUp, Zap, Target } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/lib/i18n";

export default function RankingPage() {
  const { data, isLoading, isError } = useGetRankingGlobal();
  const { t, locale } = useTranslation();
  
  const ranking = data?.data || [];
  const topThree = ranking.slice(0, 3);
  const remaining = ranking.slice(3);

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.1
      }
    }
  };

  const itemVariants = {
    hidden: { y: 20, opacity: 0 },
    visible: {
      y: 0,
      opacity: 1
    }
  };

  return (
    <div className="min-h-screen bg-background flex flex-col font-mono text-foreground overflow-x-hidden scanlines">
      <Header />
      <CursorGlow />
      
      <main className="flex-1 pt-24 pb-12 px-4 md:px-8 max-w-6xl mx-auto w-full">
        {/* Hero Section */}
        <div className="text-center mb-16 relative">
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.5 }}
            className="inline-block"
          >
            <Badge variant="outline" className="mb-4 border-primary/30 text-primary uppercase tracking-[0.2em] px-4 py-1">
              Hall of Fame
            </Badge>
          </motion.div>
          
          <motion.h1 
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.2 }}
            className="text-4xl md:text-6xl font-black tracking-tighter uppercase mb-4"
          >
            Ranking <span className="text-primary italic">Global</span>
          </motion.h1>
          
          <motion.p
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.3 }}
            className="text-muted-foreground max-w-xl mx-auto text-sm md:text-base"
          >
            A elite do 42 NHC. Os programadores que dominam o ecossistema e lideram o progresso técnico.
          </motion.p>
          
          {/* Decorative elements */}
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[150%] h-[150%] pointer-events-none opacity-10 bg-[radial-gradient(circle,var(--primary)_0%,transparent_70%)] blur-3xl -z-10" />
        </div>

        {isLoading ? (
          <div className="space-y-12">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 items-end">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className={cn("h-64 rounded-xl", i === 1 ? "md:h-80" : "md:h-72")} />
              ))}
            </div>
            <div className="space-y-2">
              {[1, 2, 3, 4, 5].map((i) => (
                <Skeleton key={i} className="h-16 w-full rounded-lg" />
              ))}
            </div>
          </div>
        ) : isError ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <div className="w-16 h-16 rounded-full bg-destructive/10 flex items-center justify-center text-destructive mb-4">
              <Star className="w-8 h-8" />
            </div>
            <h2 className="text-xl font-bold mb-2">Falha ao carregar ranking</h2>
            <p className="text-muted-foreground">Não foi possível recuperar os dados da elite.</p>
          </div>
        ) : (
          <motion.div
            variants={containerVariants}
            initial="hidden"
            animate="visible"
            className="space-y-12"
          >
            {/* Podium */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 items-end mb-12">
              {/* Silver - 2nd Place */}
              {topThree[1] && (
                <motion.div variants={itemVariants} className="order-2 md:order-1">
                  <PodiumCard user={topThree[1]} position={2} />
                </motion.div>
              )}
              
              {/* Gold - 1st Place */}
              {topThree[0] && (
                <motion.div variants={itemVariants} className="order-1 md:order-2 scale-105 md:scale-110 z-10">
                  <PodiumCard user={topThree[0]} position={1} />
                </motion.div>
              )}
              
              {/* Bronze - 3rd Place */}
              {topThree[2] && (
                <motion.div variants={itemVariants} className="order-3 md:order-3">
                  <PodiumCard user={topThree[2]} position={3} />
                </motion.div>
              )}
            </div>

            {/* List Table */}
            <div className="space-y-3">
              <div className="grid grid-cols-12 px-6 py-2 text-[10px] uppercase tracking-widest text-muted-foreground font-bold">
                <div className="col-span-1">#</div>
                <div className="col-span-5 md:col-span-6">Programador</div>
                <div className="col-span-3 md:col-span-2 text-right">Level</div>
                <div className="col-span-3 text-right">XP Total</div>
              </div>
              
              <div className="space-y-2">
                {remaining.map((user) => (
                  <motion.div
                    key={user.id}
                    variants={itemVariants}
                    whileHover={{ x: 4 }}
                    className="grid grid-cols-12 items-center px-6 py-4 rounded-xl border border-border/50 bg-card/20 hover:bg-card/40 transition-all group"
                  >
                    <div className="col-span-1 font-mono text-xs font-bold text-muted-foreground">
                      {user.rankGlobal}
                    </div>
                    
                    <div className="col-span-5 md:col-span-6 flex items-center gap-4">
                      <Avatar className="h-10 w-10 border border-border group-hover:border-primary/50 transition-colors">
                        <AvatarImage src={user.avatarUrl || ""} alt={user.name} />
                        <AvatarFallback className="bg-muted text-[10px]">{user.name.slice(0, 2).toUpperCase()}</AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <h3 className="text-sm font-bold truncate group-hover:text-primary transition-colors">{user.name}</h3>
                        <p className="text-[10px] text-muted-foreground uppercase">{user.progress?.rankTitle || "Novato"}</p>
                      </div>
                    </div>
                    
                    <div className="col-span-3 md:col-span-2 text-right">
                      <Badge variant="secondary" className="bg-primary/10 text-primary border-none font-mono text-[10px]">
                        LVL {user.progress?.level || 1}
                      </Badge>
                    </div>
                    
                    <div className="col-span-3 text-right flex flex-col items-end">
                      <span className="text-sm font-bold tabular-nums">
                        {user.progress?.totalXp.toLocaleString()}
                      </span>
                      <span className="text-[9px] text-muted-foreground tracking-widest">XP</span>
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </main>
      
      <Footer />
    </div>
  );
}

function PodiumCard({ user, position }: { user: any, position: number }) {
  const configs = {
    1: {
      color: "from-yellow-400 to-yellow-600",
      icon: Crown,
      shadow: "shadow-yellow-500/20",
      border: "border-yellow-500/50",
      bg: "bg-yellow-500/5"
    },
    2: {
      color: "from-slate-300 to-slate-500",
      icon: Medal,
      shadow: "shadow-slate-400/20",
      border: "border-slate-400/50",
      bg: "bg-slate-400/5"
    },
    3: {
      color: "from-amber-600 to-amber-800",
      icon: Trophy,
      shadow: "shadow-amber-700/20",
      border: "border-amber-700/50",
      bg: "bg-amber-700/5"
    }
  }[position as 1|2|3];

  const Icon = configs.icon;

  return (
    <Card className={cn(
      "border-2 transition-all duration-500 hover:scale-[1.02]",
      configs.border,
      configs.shadow,
      configs.bg,
      "overflow-hidden relative group"
    )}>
      <div className={cn("h-1.5 w-full bg-gradient-to-r", configs.color)} />
      
      <CardContent className="pt-8 pb-6 text-center">
        <div className="absolute top-4 right-4 opacity-10 group-hover:opacity-20 transition-opacity">
          <Icon className="w-16 h-16" />
        </div>
        
        <div className="relative inline-block mb-4">
          <div className={cn(
            "absolute -top-2 -right-2 w-8 h-8 rounded-full flex items-center justify-center text-white font-black text-xs z-10 shadow-lg",
            configs.color === "from-yellow-400 to-yellow-600" ? "bg-yellow-500" : 
            configs.color === "from-slate-300 to-slate-500" ? "bg-slate-400" : "bg-amber-600"
          )}>
            {position}
          </div>
          <Avatar className={cn(
            "h-24 w-24 border-2 transition-transform duration-500 group-hover:rotate-3",
            configs.border
          )}>
            <AvatarImage src={user.avatarUrl || ""} alt={user.name} />
            <AvatarFallback className="bg-muted text-lg">{user.name.slice(0, 2).toUpperCase()}</AvatarFallback>
          </Avatar>
        </div>

        <h3 className="text-lg font-black tracking-tighter truncate px-2 mb-1 group-hover:text-primary transition-colors">
          {user.name}
        </h3>
        
        <p className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold mb-4">
          {user.progress?.rankTitle || "Novato"}
        </p>

        <div className="grid grid-cols-2 gap-2 mt-4 pt-4 border-t border-border/50">
          <div className="text-left">
            <p className="text-[8px] uppercase text-muted-foreground font-bold">Level</p>
            <p className="text-sm font-black text-primary">LVL {user.progress?.level || 1}</p>
          </div>
          <div className="text-right">
            <p className="text-[8px] uppercase text-muted-foreground font-bold">XP Total</p>
            <p className="text-sm font-black tabular-nums">{user.progress?.totalXp.toLocaleString()}</p>
          </div>
        </div>

        <div className="mt-6 flex gap-2 justify-center">
          <div className="flex flex-col items-center gap-1">
             <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
                <Target className="w-4 h-4" />
             </div>
             <span className="text-[8px] uppercase font-bold text-muted-foreground">{user.progress?.totalEvents || 0} Eventos</span>
          </div>
          <div className="flex flex-col items-center gap-1">
             <div className="w-8 h-8 rounded-lg bg-yellow-500/10 flex items-center justify-center text-yellow-500">
                <Trophy className="w-4 h-4" />
             </div>
             <span className="text-[8px] uppercase font-bold text-muted-foreground">{user.progress?.eventsWon || 0} Vitórias</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
