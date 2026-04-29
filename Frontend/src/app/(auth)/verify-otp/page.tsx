"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { CursorGlow } from "@/components/cursor-glow";
import { TerminalAuth } from "@/components/terminal-auth";
import {
  ShieldCheck,
  ArrowRight,
  RefreshCw,
  Terminal as TerminalIcon,
  Eye,
  ChevronLeft,
} from "lucide-react";
import { cn } from "@/lib/utils";

export default function VerifyOtpPage() {
  const [viewMode, setViewMode] = useState<"visual" | "terminal">("visual");
  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const [timer, setTimer] = useState(60);

  useEffect(() => {
    if (timer > 0) {
      const t = setTimeout(() => setTimer(timer - 1), 1000);
      return () => clearTimeout(t);
    }
  }, [timer]);

  const handleOtpChange = (index: number, value: string) => {
    if (value.length > 1) value = value[0];
    if (!/^\d*$/.test(value)) return;

    const newOtp = [...otp];
    newOtp[index] = value;
    setOtp(newOtp);

    if (value && index < 5) {
      const nextInput = document.getElementById(`otp-${index + 1}`);
      nextInput?.focus();
    }
  };

  return (
    <main className="relative min-h-screen overflow-hidden scanlines flex flex-col bg-background">
      <CursorGlow />

      <div className="absolute top-6 left-6 z-20">
        <Link
          href="/login"
          className="group flex items-center gap-2 font-mono text-xs text-muted-foreground hover:text-primary transition-all"
        >
          <ChevronLeft className="h-4 w-4 transition-transform group-hover:-translate-x-1" />
          VOLTAR AO LOGIN
        </Link>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center px-4 relative z-10">
        <div className="w-full max-w-md space-y-8 animate-fade-in-up">
          <div className="text-center space-y-2">
            <div className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 border border-primary/20 mb-4 mx-auto">
              <ShieldCheck className="h-6 w-6 text-primary" />
            </div>
            <h1 className="text-3xl font-bold tracking-tight text-gradient">
              Verificar Código
            </h1>
            <p className="text-xs text-muted-foreground font-mono max-w-xs mx-auto text-center">
              Inserir o código de 6 dígitos enviado para o seu dispositivo.
            </p>
          </div>

          <div className="flex justify-center gap-4">
            <button
              onClick={() => setViewMode("visual")}
              className={cn(
                "px-4 py-2 rounded-lg border font-mono text-[10px] uppercase transition-all",
                viewMode === "visual"
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-border bg-card/40 text-muted-foreground",
              )}
            >
              <Eye className="h-3 w-3 inline mr-2" /> Visual
            </button>
            <button
              onClick={() => setViewMode("terminal")}
              className={cn(
                "px-4 py-2 rounded-lg border font-mono text-[10px] uppercase transition-all",
                viewMode === "terminal"
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-border bg-card/40 text-muted-foreground",
              )}
            >
              <TerminalIcon className="h-3 w-3 inline mr-2" /> Terminal
            </button>
          </div>

          {viewMode === "visual" ? (
            <div className="space-y-8">
              <div className="flex justify-between gap-2">
                {otp.map((digit, i) => (
                  <input
                    key={i}
                    id={`otp-${i}`}
                    type="text"
                    maxLength={1}
                    value={digit}
                    onChange={(e) => handleOtpChange(i, e.target.value)}
                    className="w-12 h-14 sm:w-14 sm:h-16 text-center text-xl font-bold bg-card/40 border border-border rounded-xl focus:border-primary/50 outline-none transition-all font-mono"
                  />
                ))}
              </div>

              <div className="space-y-4">
                <button
                  onClick={() => (window.location.href = "/")}
                  className="w-full rounded-xl bg-primary py-4 font-mono text-sm font-bold uppercase tracking-widest text-primary-foreground hover:opacity-90 transition-all flex items-center justify-center gap-3"
                >
                  AUTENTICAR <ArrowRight className="h-4 w-4" />
                </button>

                <div className="text-center">
                  {timer > 0 ? (
                    <p className="text-[10px] font-mono text-muted-foreground">
                      Reenviar em <span className="text-primary">{timer}s</span>
                    </p>
                  ) : (
                    <button className="text-[10px] font-mono text-primary hover:underline flex items-center gap-2 mx-auto">
                      <RefreshCw className="h-3 w-3" /> Reenviar código
                    </button>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <TerminalAuth mode="verify-otp" onSwitchMode={setViewMode} />
          )}
        </div>
      </div>
    </main>
  );
}
