import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import Layout from "@/components/Layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/components/ui/use-toast";

const durationOptions = [15, 30, 45, 60];

const Index = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [query, setQuery] = useState("");
  const [durationSeconds, setDurationSeconds] = useState(30);
  const isReady = useMemo(() => query.trim().length > 1, [query]);

  const handleGenerate = () => {
    const trimmed = query.trim();
    if (!trimmed) {
      toast({ title: "Enter a company or website", variant: "destructive" });
      return;
    }

    const params = new URLSearchParams({
      query: trimmed,
      duration: String(durationSeconds),
      mode: "new",
    });
    navigate(`/process?${params.toString()}`);
  };

  return (
    <Layout>
      <div className="relative overflow-hidden bg-slate-50/70">
        <div className="pointer-events-none absolute inset-0">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_15%,rgba(56,189,248,0.18),transparent_30%),radial-gradient(circle_at_80%_10%,rgba(20,184,166,0.14),transparent_32%),radial-gradient(circle_at_75%_75%,rgba(249,115,22,0.10),transparent_35%)]" />
          <div className="absolute -top-28 left-1/2 h-80 w-[48rem] -translate-x-1/2 rounded-full bg-cyan-300/20 blur-3xl" />
          <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(255,255,255,0.88),rgba(248,250,252,0.76))]" />
        </div>

        <div className="container relative py-16 md:py-24 lg:py-28">
          <div className="mx-auto max-w-5xl grid gap-10 lg:grid-cols-[1.2fr,1fr] lg:items-center">
            <div className="space-y-7">
              <div className="inline-flex items-center gap-2 rounded-full border border-slate-200/80 bg-white/80 px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.22em] text-slate-600 shadow-soft">
                tADnar AI Ad Engine
              </div>
              <h1 className="max-w-2xl text-4xl md:text-6xl font-semibold tracking-tight text-slate-900 leading-[1.02]">
                AI-powered video ads
                <span className="block text-transparent bg-clip-text bg-gradient-to-r from-cyan-600 via-teal-500 to-orange-500">
                  built to perform
                </span>
              </h1>
              <p className="max-w-xl text-base md:text-lg leading-relaxed text-slate-600">
                Turn a company or website into a polished 16:9 ad with a complete narrative, refined visuals, and production-ready output.
              </p>
              <div className="grid max-w-xl gap-3 text-sm text-slate-600 sm:grid-cols-3">
                <div className="rounded-xl border border-slate-200/70 bg-white/70 px-4 py-3">Structured ad flow</div>
                <div className="rounded-xl border border-slate-200/70 bg-white/70 px-4 py-3">Automatic voiceover</div>
                <div className="rounded-xl border border-slate-200/70 bg-white/70 px-4 py-3">Instant share URL</div>
              </div>
            </div>

            <Card className="border-slate-200/80 bg-white/90 shadow-large backdrop-blur-sm">
              <CardContent className="grid gap-5 p-6 md:p-7">
                <div className="space-y-1">
                  <h2 className="text-lg font-semibold text-slate-900">Start a new ad</h2>
                  <p className="text-sm text-slate-500">Enter your company and choose a runtime.</p>
                </div>

                <div>
                  <label className="text-sm font-medium text-slate-700">Business or website</label>
                  <Input
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="nike.com or Coca Cola"
                    className="mt-2 h-12 border-slate-200 bg-white text-slate-900 placeholder:text-slate-400"
                  />
                </div>

                <div>
                  <label className="text-sm font-medium text-slate-700">Video length</label>
                  <Select value={String(durationSeconds)} onValueChange={(value) => setDurationSeconds(Number(value))}>
                    <SelectTrigger className="mt-2 h-12 border-slate-200 bg-white">
                      <SelectValue placeholder="Select duration" />
                    </SelectTrigger>
                    <SelectContent>
                      {durationOptions.map((opt) => (
                        <SelectItem key={opt} value={String(opt)}>
                          {opt} seconds
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <Button className="h-12 w-full" variant="gradient" onClick={handleGenerate} disabled={!isReady}>
                  Generate Ad
                </Button>

                <p className="text-xs text-slate-500">Average generation time: 5-8 minutes depending on duration and queue load.</p>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </Layout>
  );
};

export default Index;
