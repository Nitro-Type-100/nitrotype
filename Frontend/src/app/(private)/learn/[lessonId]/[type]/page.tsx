"use client";

import { useParams } from "next/navigation";
import { STAGES } from "@/app/(private)/utils/learn/stages";
// import { KeyLessonPage } from "./views/key-lesson"; 
import { ReviewLessonPage } from "./views/review-lesson";
import { PracticeLessonPage } from "./views/practice-lesson";
import { GameLessonPage } from "./views/game-lesson";
import { KeyLessonPage } from "./views/key-lesson";


export default function LessonPage() {
  const params = useParams();
  const lessonId = params?.lessonId as string;
  const type = params?.type as string;

  // Buscar lição nos stages
  const lesson = STAGES.flatMap((stage) => stage.lessons).find(
    (l) => l.id === lessonId
  );

  if (!lesson) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <p className="text-lg text-slate-400">Lição não encontrada</p>
      </div>
    );
  }

  // Renderizar conforme tipo
  switch (lesson.type) {
    case "keys":
      return <KeyLessonPage lesson={lesson} />;
    case "review":
      return <ReviewLessonPage lesson={lesson} />;
    case "practice":
      return <PracticeLessonPage lesson={lesson} />;
    case "game":
      return <GameLessonPage lesson={lesson} />;
    default:
      return (
        <div className="flex items-center justify-center min-h-screen">
          <p className="text-lg text-slate-400">Tipo de lição não suportado</p>
        </div>
      );
  }
}
