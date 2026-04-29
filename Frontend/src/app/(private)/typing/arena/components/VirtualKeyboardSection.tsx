import { AlertCircle } from "lucide-react";
import { VirtualKeyboard } from "@/components/typing/VirtualKeyboard";

interface VirtualKeyboardSectionProps {
  currentText: string;
  input: string;
  hasSubmitted: boolean;
  onFinish: () => void;
}

/**
 * VirtualKeyboardSection - Componente responsável pela seção do teclado virtual
 * Contém o teclado virtual que mostra a próxima tecla a ser pressionada
 * e o botão para abandonar a arena (que também serve como botão de finalizar)
 */
export function VirtualKeyboardSection({
  currentText,
  input,
  hasSubmitted,
  onFinish
}: VirtualKeyboardSectionProps) {
  return (
    <div className="w-full max-w-3xl flex flex-col items-center gap-12">
      <div className="w-full transform scale-110">
        <VirtualKeyboard activeKey={currentText[input.length] || ""} />
      </div>

      <button
        onClick={onFinish}
        disabled={hasSubmitted}
        className="px-8 py-3 rounded-lg border border-border/40 bg-card/40 text-[10px] font-mono font-bold uppercase tracking-widest hover:border-destructive/40 hover:text-destructive transition-all flex items-center gap-2 group disabled:opacity-50 disabled:cursor-not-allowed"
      >
        Abandonar Arena{" "}
        <AlertCircle className="h-4 w-4 group-hover:animate-pulse" />
      </button>
    </div>
  );
}