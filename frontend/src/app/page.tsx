"use client";
import { motion } from "framer-motion";
import {
  Terminal,
  Keyboard,
  Users,
  Trophy,
  ArrowRight,
  Zap,
} from "lucide-react";
import Link from "next/link";
import { Header } from "@/components/header";
import { Footer } from "@/components/footer";
import { CursorGlow } from "@/components/cursor-glow";
import { useTranslation } from "@/lib/i18n";
import {
  generateWebsiteStructuredData,
  generatePersonStructuredData,
} from "@/lib/structured-data";

const contentByLocale = {
  pt: {
    heroKicker: "PLATAFORMA DE DIGITAÇÃO PARA PROGRAMADORES",
    heroLine1: "DIGITA",
    heroLine2: "MAIS RÁPIDO.",
    heroLine3: "CÓDIGO",
    heroLine4: "MELHOR.",
    heroDescription:
      "Uma plataforma competitiva de digitação para programadores. Código real. Velocidade real. Rankings reais.",
    ctaPrimary: "COMEÇAR A DIGITAR",
    ctaSecondary: "ENTRAR",
    rankTitle: "SISTEMA DE RANKING",
    rankSubtitle: "10 RANKS · 100 NÍVEIS · POSSIBILIDADES INFINITAS",
    ctaTitle: "PRONTO PARA\nCOMPETIR?",
    ctaAction: "CRIAR CONTA",
    features: [
      {
        icon: Keyboard,
        title: "PRÁTICA DE DIGITAÇÃO",
        desc: "Domina a velocidade de código com trechos reais em várias linguagens.",
      },
      {
        icon: Users,
        title: "COMUNIDADE",
        desc: "Junta-te a grupos, cria canais privados e desafia os teus amigos.",
      },
      {
        icon: Trophy,
        title: "EVENTOS & RANKS",
        desc: "Compete em eventos, ganha XP, medalhas e sobe no ranking global.",
      },
      {
        icon: Zap,
        title: "ESTATÍSTICAS EM TEMPO REAL",
        desc: "Acompanha cada tecla. Analisa o teu mapa de precisão por tecla.",
      },
    ],
    ranks: [
      "Novato",
      "Explorador",
      "Aprendiz",
      "Programador",
      "Desafiador",
      "Estrategista",
      "Competidor",
      "Especialista",
      "Mestre",
      "Arquiteto Supremo",
    ],
  },
  en: {
    heroKicker: "TYPING PLATFORM FOR DEVELOPERS",
    heroLine1: "TYPE",
    heroLine2: "FASTER.",
    heroLine3: "CODE",
    heroLine4: "BETTER.",
    heroDescription:
      "A competitive typing platform built for programmers. Real code. Real speed. Real rankings.",
    ctaPrimary: "START TYPING",
    ctaSecondary: "LOGIN",
    rankTitle: "RANKING SYSTEM",
    rankSubtitle: "10 RANKS · 100 LEVELS · INFINITE POSSIBILITIES",
    ctaTitle: "READY TO\nCOMPETE?",
    ctaAction: "CREATE ACCOUNT",
    features: [
      {
        icon: Keyboard,
        title: "TYPING PRACTICE",
        desc: "Master your coding speed with real code snippets in multiple languages.",
      },
      {
        icon: Users,
        title: "COMMUNITY",
        desc: "Join groups, create private channels, and challenge your friends.",
      },
      {
        icon: Trophy,
        title: "EVENTS & RANKS",
        desc: "Compete in events, earn XP, medals, and climb the global ranking.",
      },
      {
        icon: Zap,
        title: "REAL-TIME STATS",
        desc: "Track every keystroke. Analyze your accuracy roadmap per key.",
      },
    ],
    ranks: [
      "Novice",
      "Explorer",
      "Apprentice",
      "Programmer",
      "Challenger",
      "Strategist",
      "Competitor",
      "Specialist",
      "Master",
      "Supreme Architect",
    ],
  },
  fr: {
    heroKicker: "PLATEFORME DE FRAPPE POUR DÉVELOPPEURS",
    heroLine1: "TAPE",
    heroLine2: "PLUS VITE.",
    heroLine3: "CODE",
    heroLine4: "MIEUX.",
    heroDescription:
      "Une plateforme de dactylographie compétitive pour les programmeurs. Du code réel. Vitesse réelle. Classements réels.",
    ctaPrimary: "COMMENCER À TAPER",
    ctaSecondary: "CONNEXION",
    rankTitle: "SYSTÈME DE CLASSEMENT",
    rankSubtitle: "10 RANGS · 100 NIVEAUX · POSSIBILITÉS INFINIES",
    ctaTitle: "PRÊT À\nCOMPÉTIR ?",
    ctaAction: "CRÉER UN COMPTE",
    features: [
      {
        icon: Keyboard,
        title: "PRATIQUE DE FRAPPE",
        desc: "Maîtrisez votre vitesse de code avec de vrais extraits dans plusieurs langages.",
      },
      {
        icon: Users,
        title: "COMMUNAUTÉ",
        desc: "Rejoignez des groupes, créez des canaux privés et défiez vos amis.",
      },
      {
        icon: Trophy,
        title: "ÉVÉNEMENTS & RANGS",
        desc: "Participez aux événements, gagnez de l'XP, des médailles et grimpez au classement global.",
      },
      {
        icon: Zap,
        title: "STATS EN TEMPS RÉEL",
        desc: "Suivez chaque frappe. Analysez votre carte de précision par touche.",
      },
    ],
    ranks: [
      "Novice",
      "Explorateur",
      "Apprenti",
      "Programmeur",
      "Challenger",
      "Stratège",
      "Compétiteur",
      "Spécialiste",
      "Maître",
      "Architecte suprême",
    ],
  },
};

export default function Home() {
  const { locale } = useTranslation();
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://eindev.ir";
  const websiteStructuredData = generateWebsiteStructuredData(baseUrl);
  const personStructuredData = generatePersonStructuredData();
  const content = contentByLocale[locale] ?? contentByLocale.en;

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(websiteStructuredData),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(personStructuredData),
        }}
      />
      <main className="relative min-h-screen overflow-hidden scanlines">
        <CursorGlow />
        <div className="relative z-10">
          <Header />

          <div className="pt-16">
            {/* Hero */}
            <section className="relative min-h-[90vh] flex items-center border-b border-border">
              <div className="container relative z-10 px-4 md:px-6">
                <motion.div
                  initial={{ opacity: 0, y: 40 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.8 }}
                  className="max-w-3xl"
                >
                  <div className="flex items-center gap-3 mb-6">
                    <span className="text-xs tracking-[0.3em] text-muted-foreground">
                      {content.heroKicker}
                    </span>
                  </div>

                  <h1 className="text-4xl sm:text-5xl md:text-7xl lg:text-8xl font-bold mb-6 tracking-[0.12em] sm:tracking-widest leading-tight">
                    {content.heroLine1}
                    <br />
                    <span className="text-primary">{content.heroLine2}</span>
                    <br />
                    {content.heroLine3}
                    <br />
                    <span className="text-primary">{content.heroLine4}</span>
                  </h1>

                  <p className="text-muted-foreground text-base sm:text-lg max-w-xl mb-10 leading-relaxed">
                    {content.heroDescription}
                  </p>

                  <div className="flex flex-wrap gap-4">
                    <Link
                      href="/practice"
                      className="rounded-lg group flex items-center gap-3 border-2 border-primary bg-primary text-primary-foreground px-8 py-4 font-display text-sm tracking-wider transition-all hover:bg-transparent hover:text-primary"
                    >
                      {content.ctaPrimary}
                      <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                    </Link>
                    <Link
                      href="/login"
                      className="rounded-lg flex items-center gap-3 border border-border px-8 py-4 font-display text-sm tracking-wider transition-colors hover:border-primary hover:text-primary"
                    >
                      {content.ctaSecondary}
                    </Link>
                  </div>
                </motion.div>

                {/* Decorative grid */}
                <div className="absolute top-0 right-0 hidden lg:grid grid-cols-5 gap-px opacity-10">
                  {Array.from({ length: 25 }).map((_, i) => (
                    <motion.div
                      key={i}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: i * 0.05 }}
                      className="w-12 h-12 border border-primary"
                    />
                  ))}
                </div>
              </div>
            </section>

            {/* Features */}
            <section className="py-24 border-b border-border">
              <div className="container px-4 md:px-6">
                <motion.div
                  initial={{ opacity: 0 }}
                  whileInView={{ opacity: 1 }}
                  viewport={{ once: true }}
                  className="grid md:grid-cols-2 lg:grid-cols-4 gap-px bg-border"
                >
                  {content.features.map((feat, i) => (
                    <motion.div
                      key={feat.title}
                      initial={{ opacity: 0, y: 30 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true }}
                      transition={{ delay: i * 0.1 }}
                      className="bg-background p-8 group hover:bg-primary hover:text-primary-foreground transition-colors duration-300"
                    >
                      <feat.icon className="h-8 w-8 mb-6 text-primary group-hover:text-primary-foreground" />
                      <h3 className="font-bold text-sm tracking-wider mb-3">
                        {feat.title}
                      </h3>
                      <p className="text-sm opacity-60 leading-relaxed">
                        {feat.desc}
                      </p>
                    </motion.div>
                  ))}
                </motion.div>
              </div>
            </section>

            {/* Rank System Preview */}
            <section className="py-24 border-b border-border">
              <div className="container px-4 md:px-6">
                <motion.div
                  initial={{ opacity: 0 }}
                  whileInView={{ opacity: 1 }}
                  viewport={{ once: true }}
                >
                  <h2 className="font-display text-4xl font-bold mb-2">
                    {content.rankTitle}
                  </h2>
                  <p className="text-muted-foreground mb-12 text-sm tracking-wider">
                    {content.rankSubtitle}
                  </p>

                  <div className="grid grid-cols-2 md:grid-cols-5 gap-px bg-border">
                    {content.ranks.map((rank, i) => (
                      <motion.div
                        key={rank}
                        initial={{ opacity: 0, scale: 0.9 }}
                        whileInView={{ opacity: 1, scale: 1 }}
                        viewport={{ once: true }}
                        transition={{ delay: i * 0.05 }}
                        whileHover={{ scale: 1.02 }}
                        className="bg-background p-6 text-center border border-transparent hover:border-primary transition-all group"
                      >
                        <div className="font-display text-3xl font-bold mb-2 opacity-20 group-hover:opacity-100 group-hover:text-primary">
                          {10 - i}
                        </div>
                        <div className="text-xs tracking-wider font-bold">
                          {rank.toUpperCase()}
                        </div>
                        <div className="text-xs text-muted-foreground mt-1">
                          LVL {(10 - i - 1) * 10 + 1}-{(10 - i) * 10}
                        </div>
                      </motion.div>
                    ))}
                  </div>
                </motion.div>
              </div>
            </section>

            {/* CTA */}
            <section className="py-24">
              <div className="container text-center px-4 md:px-6">
                <motion.div
                  initial={{ opacity: 0, y: 30 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  className=""
                >
                  <h2 className="font-display text-5xl font-bold mb-6 whitespace-pre-line">
                    {content.ctaTitle}
                  </h2>
                  <Link
                    href="/login"
                    className="rounded-lg inline-flex items-center gap-3 border-2 border-primary bg-primary text-primary-foreground px-10 py-5 font-display text-sm tracking-wider transition-all hover:bg-transparent hover:text-primary"
                  >
                    {content.ctaAction}
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </motion.div>
              </div>
            </section>
          </div>

          <Footer />
        </div>
      </main>
    </>
  );
}
