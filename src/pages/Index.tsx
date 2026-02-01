import { useState } from "react";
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
      <div className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0">
          <div className="absolute -top-24 left-1/2 h-96 w-[42rem] -translate-x-1/2 rounded-full bg-primary/15 blur-3xl" />
          <div className="absolute top-40 -left-20 h-64 w-64 rounded-full bg-emerald-400/10 blur-3xl" />
          <div className="absolute bottom-0 right-0 h-72 w-72 rounded-full bg-orange-400/10 blur-3xl" />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(255,255,255,0.4),_transparent_45%)]" />
        </div>

        <div className="container relative py-16 md:py-24">
          <div className="mx-auto max-w-3xl text-center space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-border/60 bg-background/70 px-4 py-2 text-xs uppercase tracking-[0.2em] text-muted-foreground shadow-soft">
              tADnar AI Studio
            </div>
            <h1 className="text-4xl md:text-6xl font-semibold text-foreground">
              AI-powered video ads that feel
              <span className="block text-transparent bg-clip-text bg-gradient-to-r from-primary via-emerald-400 to-orange-400">
                cinematic, fast, and premium
              </span>
            </h1>
            <p className="text-base md:text-lg text-muted-foreground">
              Enter a business or website and get a full-length commercial with a consistent storyline, ready to watch.
            </p>
          </div>

          <Card className="mx-auto mt-10 max-w-2xl border-border/60 bg-background/70 shadow-large backdrop-blur">
            <CardContent className="grid gap-4 p-6 md:p-8">
              <div>
                <label className="text-sm font-medium">Business / Website (Recommended)</label>
                <Input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="apple.com or Acme Inc"
                  className="mt-2"
                />
              </div>

              <div>
                <label className="text-sm font-medium">Video length</label>
                <Select value={String(durationSeconds)} onValueChange={(value) => setDurationSeconds(Number(value))}>
                  <SelectTrigger className="mt-2">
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

              <div className="flex flex-col md:flex-row items-center gap-3">
                <Button className="w-full md:w-auto" variant="gradient" onClick={handleGenerate}>
                  Generate
                </Button>
                <span className="text-xs text-muted-foreground">
                  16:9 output only · optimized for ads
                </span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </Layout>
  );
};

export default Index;
