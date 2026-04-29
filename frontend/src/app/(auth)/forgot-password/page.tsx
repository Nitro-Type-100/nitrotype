"use client";

import { useState } from "react";
import Link from "next/link";
import { CursorGlow } from "@/components/cursor-glow";
import { TerminalAuth } from "@/components/terminal-auth";
import {
  Mail,
  ArrowRight,
  ChevronLeft,
  Terminal as TerminalIcon,
  Eye,
} from "lucide-react";
import { cn } from "@/lib/utils";

export default function ForgotPasswordPage() {
  const [viewMode, setViewMode] = useState<"visual" | "terminal">("visual");
  const [submitted, setSubmitted] = useState(false);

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
            <h1 className="text-3xl font-bold tracking-tight text-gradient">
              Recuperação
            </h1>
            <p className="text-sm text-muted-foreground font-mono italic">
              Redefine o acesso ao terminal central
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
            <div className="space-y-6">
              {!submitted ? (
                <form
                  className="space-y-6"
                  onSubmit={(e) => {
                    e.preventDefault();
                    setSubmitted(true);
                  }}
                >
                  <div className="space-y-2">
                    <label className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground pl-1">
                      Email Registado
                    </label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <input
                        type="email"
                        required
                        placeholder="coder@nhc.io"
                        className="w-full bg-card/40 border border-border rounded-xl py-4 pl-10 pr-4 outline-none focus:border-primary/50 transition-all font-mono text-sm"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    className="w-full rounded-xl bg-primary py-4 font-mono text-sm font-bold uppercase tracking-widest text-primary-foreground hover:opacity-90 transition-all flex items-center justify-center gap-3"
                  >
                    SOLICITAR OTP <ArrowRight className="h-4 w-4" />
                  </button>
                </form>
              ) : (
                <div className="space-y-6 text-center">
                  <div className="p-8 rounded-xl border border-primary/20 bg-primary/5 glass">
                    <Mail className="h-10 w-10 text-primary mx-auto mb-4 animate-bounce" />
                    <p className="text-sm text-muted-foreground font-mono leading-relaxed">
                      Instruções enviadas. Verifique o seu inbox.
                    </p>
                  </div>
                  <button
                    onClick={() => (window.location.href = "/verify-otp")}
                    className="w-full rounded-xl bg-primary py-4 font-mono text-sm font-bold uppercase tracking-widest text-primary-foreground hover:opacity-90 transition-all flex items-center justify-center gap-3"
                  >
                    CONTINUAR <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>
          ) : (
            <TerminalAuth mode="forgot-password" onSwitchMode={setViewMode} />
          )}
        </div>
      </div>
    </main>
  );
}
