"use client";

import { Lesson } from "../../../../utils/learn/stages";
import { Header } from "@/components/header";
import { Footer } from "@/components/footer";

export const GameLessonPage = ({ lesson }: { lesson: Lesson }) => {
  return (
    <main className="relative min-h-screen overflow-hidden scanlines">
      <div className="relative z-10 w-full">
        <Header />
        <div className="pt-28 sm:pt-36 min-h-screen px-6 lg:px-24">
          <div className="max-w-2xl mx-auto text-center py-20">
            <h1 className="text-4xl font-bold mb-6">{lesson.title}</h1>
            <p className="text-lg text-slate-400">
              Página de jogo será implementada em breve
            </p>
          </div>
        </div>
        <Footer />
      </div>
    </main>
  );
};
