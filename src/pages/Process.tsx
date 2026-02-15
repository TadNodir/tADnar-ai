import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import { CheckCircle2, Loader2 } from "lucide-react";

import Layout from "@/components/Layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";
import {
  cancelJob,
  createProject,
  generateProject,
  getJob,
  getProject,
  refineSegment,
  renderProject,
  resolveBusiness,
} from "@/api/client";
import type { Project } from "@/types/api";
import { useJob } from "@/hooks/useJob";

const LOCAL_STORAGE_KEY = "tadnar.projectId";
const renderJobKey = (projectId: string) => `tadnar.renderJobId.${projectId}`;
const RENDER_TIMEOUT_MS = 10 * 60 * 1000;

type Mode = "new" | "regenerate" | "refine-one" | "refine-all" | "voiceover-only";
type FlowStep = "idle" | "resolving" | "creating" | "generating" | "rendering" | "done" | "failed";

const loadingPhrases = [
  "Good ads take time. Great ads use this time well.",
  "Balancing visuals, rhythm, and story for stronger retention.",
  "Refining scene transitions for a premium commercial feel.",
  "Optimizing pacing so your message lands in seconds.",
  "Polishing every frame before final delivery.",
  "Calibrating timing for a clean, high-conversion ad flow.",
  "Finishing touches in progress. Quality over speed.",
];

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

const formatEta = (seconds: number) => {
  const safe = Math.max(0, Math.round(seconds));
  if (safe < 60) return `${safe}s`;
  const minutes = Math.floor(safe / 60);
  const rest = safe % 60;
  if (!rest) return `${minutes}m`;
  return `${minutes}m ${rest}s`;
};

const totalEstimateByDuration = (durationSec: number) => {
  // Targets from product requirements:
  // 15s => ~4-5m, 30s => ~6-7m, 45s => ~8-9m, 60s => ~10m
  if (durationSec <= 15) return 285; // 4m45s
  if (durationSec <= 30) return 405; // 6m45s
  if (durationSec <= 45) return 525; // 8m45s
  return 600; // 10m
};

const phaseTargetSeconds = (mode: Mode, step: FlowStep, durationSec: number) => {
  const baseTotal = totalEstimateByDuration(durationSec);

  // Non-full-generation flows are intentionally shorter.
  const modeMultiplier =
    mode === "voiceover-only" ? 0.42 :
    mode === "refine-one" ? 0.58 :
    mode === "refine-all" ? 0.84 :
    mode === "regenerate" ? 0.92 :
    1;

  const total = Math.round(baseTotal * modeMultiplier);
  const resolving = 14;
  const creating = 12;
  const remaining = Math.max(40, total - resolving - creating);
  const generating = Math.round(remaining * 0.78);
  const rendering = Math.max(24, remaining - generating);

  if (step === "resolving") return resolving;
  if (step === "creating") return creating;
  if (step === "generating") return generating;
  if (step === "rendering") return rendering;
  return 0;
};

const progressRange = (step: FlowStep) => {
  if (step === "resolving") return [4, 10] as const;
  if (step === "creating") return [10, 16] as const;
  if (step === "generating") return [16, 82] as const;
  if (step === "rendering") return [82, 97] as const;
  if (step === "done") return [100, 100] as const;
  return [2, 4] as const;
};

const Process = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [searchParams] = useSearchParams();
  const startedRef = useRef(false);

  const [flowStep, setFlowStep] = useState<FlowStep>("idle");
  const [flowMessage, setFlowMessage] = useState<string>("");
  const [project, setProject] = useState<Project | null>(null);

  const [generateJobId, setGenerateJobId] = useState<string | null>(null);
  const [renderJobId, setRenderJobId] = useState<string | null>(null);
  const [renderTimedOut, setRenderTimedOut] = useState(false);
  const [phraseIndex, setPhraseIndex] = useState(0);
  const [phaseStartedAt, setPhaseStartedAt] = useState(Date.now());
  const [nowMs, setNowMs] = useState(Date.now());

  const job = useJob(generateJobId, true);
  const renderJob = useJob(renderJobId, true);

  const query = searchParams.get("query") || "";
  const duration = Number(searchParams.get("duration") || 30);
  const mode = (searchParams.get("mode") || "new") as Mode;
  const projectIdParam = searchParams.get("projectId");
  const segmentIndexParam = searchParams.get("segmentIndex");
  const delta = searchParams.get("delta") || "";
  const voiceoverText = searchParams.get("voiceoverText") || "";

  useEffect(() => {
    const interval = setInterval(() => {
      setPhraseIndex((index) => (index + 1) % loadingPhrases.length);
    }, 3000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    setPhaseStartedAt(Date.now());
  }, [flowStep]);

  useEffect(() => {
    if (!projectIdParam) return;
    getProject(projectIdParam)
      .then((data) => setProject(data))
      .catch(() => undefined);
  }, [projectIdParam]);

  useEffect(() => {
    const projectId = project?.id || projectIdParam;
    if (!projectId) return;
    if (mode !== "new") return;
    const stored = localStorage.getItem(renderJobKey(projectId));
    if (stored && !renderJobId) {
      setRenderJobId(stored);
    }
  }, [renderJobId, project?.id, projectIdParam, mode]);

  useEffect(() => {
    if (job.data?.status === "done") {
      setFlowStep("rendering");
      setFlowMessage("Composing and exporting your final ad...");
      if (!projectIdParam && project?.id) {
        renderProject(project.id, {
          banner_headline: project.offer_headline ?? undefined,
          banner_cta: project.offer_cta ?? undefined,
          crossfade_sec: 0.4,
          keep_generated_audio: true,
          voiceover_text: voiceoverText.trim() || undefined,
        }).then((data) => {
          if (data && typeof data === "object" && "job_id" in data && data.job_id) {
            const id = String(data.job_id);
            setRenderJobId(id);
            const projectId = project?.id || projectIdParam;
            if (projectId) {
              localStorage.setItem(renderJobKey(projectId), id);
            }
          }
        });
      } else if (projectIdParam) {
        renderProject(projectIdParam, {
          banner_headline: project?.offer_headline ?? undefined,
          banner_cta: project?.offer_cta ?? undefined,
          crossfade_sec: 0.4,
          keep_generated_audio: true,
          voiceover_text: voiceoverText.trim() || undefined,
        }).then((data) => {
          if (data && typeof data === "object" && "job_id" in data && data.job_id) {
            const id = String(data.job_id);
            setRenderJobId(id);
            localStorage.setItem(renderJobKey(projectIdParam), id);
          }
        });
      }
    }
    if (job.data?.status === "failed") {
      setFlowStep("failed");
      setFlowMessage(job.data.error || "Generation failed.");
    }
  }, [job.data?.status]);

  useEffect(() => {
    if (renderJob.data?.status === "done") {
      setFlowStep("done");
      setFlowMessage("Ad ready.");
      const targetProjectId = project?.id || projectIdParam;
      if (targetProjectId) {
        const params = new URLSearchParams({
          projectId: targetProjectId,
          jobId: renderJobId || "",
          query,
          duration: String(duration),
        });
        navigate(`/result?${params.toString()}`);
      }
    }
    if (renderJob.data?.status === "failed") {
      setFlowStep("failed");
      setFlowMessage(renderJob.data.error || "Render failed.");
    }
  }, [renderJob.data?.status]);

  useEffect(() => {
    if (!renderJobId) return;
    setRenderTimedOut(false);
    const timeout = setTimeout(() => {
      setRenderTimedOut(true);
    }, RENDER_TIMEOUT_MS);
    return () => clearTimeout(timeout);
  }, [renderJobId]);

  const pollJobUntilDone = async (jobId: string) => {
    for (;;) {
      const status = await getJob(jobId);
      if (status.status === "done" || status.status === "failed") {
        return status;
      }
      await new Promise((resolve) => setTimeout(resolve, 2000));
    }
  };

  const runRefineAll = async (projectId: string, promptDelta: string) => {
    const proj = await getProject(projectId);
    for (const segment of proj.segments) {
      const resp = await refineSegment(projectId, segment.index, { prompt_delta: promptDelta });
      if (resp && typeof resp === "object" && "job_id" in resp && resp.job_id) {
        await pollJobUntilDone(String(resp.job_id));
      }
    }
  };

  const runRefineOne = async (projectId: string, index: number, promptDelta: string) => {
    const resp = await refineSegment(projectId, index, { prompt_delta: promptDelta });
    if (resp && typeof resp === "object" && "job_id" in resp && resp.job_id) {
      await pollJobUntilDone(String(resp.job_id));
    }
  };

  const startFlow = async () => {
    if (startedRef.current) return;
    startedRef.current = true;

    try {
      if (mode !== "new" && projectIdParam) {
        localStorage.removeItem(renderJobKey(projectIdParam));
      }
      if (mode === "new") {
        if (!query) {
          navigate("/");
          return;
        }
        setFlowStep("resolving");
        setFlowMessage("Researching your business profile...");
        const resolvedBusiness = await resolveBusiness(query);

        setFlowStep("creating");
        setFlowMessage("Preparing your campaign workspace...");
        const name = resolvedBusiness.picked.name || query;
        const website = resolvedBusiness.picked.website || query;
        const address = resolvedBusiness.picked.address ?? null;

        const createResponse = await createProject({
          name: `${name} Ad`,
          duration_seconds: duration,
          company_name: name,
          website,
          phone: resolvedBusiness.picked.phone ?? null,
          email: resolvedBusiness.picked.email ?? null,
          address,
          address_source: address ? "knowledge_graph" : null,
          offer_headline: name,
          offer_benefits: resolvedBusiness.picked.description ?? null,
          offer_cta: website,
          visual_style: "cinematic",
        });

        localStorage.setItem(LOCAL_STORAGE_KEY, createResponse.project_id);
        const projectData = await getProject(createResponse.project_id);
        setProject(projectData);

        setFlowStep("generating");
        setFlowMessage("Designing and generating your ad...");
        const generateResponse = await generateProject(createResponse.project_id, { force: false });
        if (generateResponse && typeof generateResponse === "object" && "job_id" in generateResponse && generateResponse.job_id) {
          setGenerateJobId(String(generateResponse.job_id));
        }
      }

      if (mode !== "new" && !projectIdParam) {
        navigate("/");
        return;
      }

      if (mode === "regenerate" && projectIdParam) {
        setFlowStep("generating");
        setFlowMessage("Generating your updated ad concept...");
        const generateResponse = await generateProject(projectIdParam, { force: true });
        if (generateResponse && typeof generateResponse === "object" && "job_id" in generateResponse && generateResponse.job_id) {
          setGenerateJobId(String(generateResponse.job_id));
        }
      }

      if (mode === "refine-all" && projectIdParam) {
        setFlowStep("generating");
        setFlowMessage("Applying your changes across the ad...");
        await runRefineAll(projectIdParam, delta);
        setFlowStep("rendering");
        setFlowMessage("Composing and exporting your final ad...");
        const renderResponse = await renderProject(projectIdParam, {
          banner_headline: project?.offer_headline ?? undefined,
          banner_cta: project?.offer_cta ?? undefined,
          crossfade_sec: 0.4,
          keep_generated_audio: true,
          voiceover_text: voiceoverText.trim() || undefined,
        });
        if (renderResponse && typeof renderResponse === "object" && "job_id" in renderResponse && renderResponse.job_id) {
          const id = String(renderResponse.job_id);
          setRenderJobId(id);
          localStorage.setItem(renderJobKey(projectIdParam), id);
        }
      }

      if (mode === "refine-one" && projectIdParam && segmentIndexParam) {
        setFlowStep("generating");
        setFlowMessage("Applying your selected update...");
        await runRefineOne(projectIdParam, Number(segmentIndexParam), delta);
        setFlowStep("rendering");
        setFlowMessage("Composing and exporting your final ad...");
        const renderResponse = await renderProject(projectIdParam, {
          banner_headline: project?.offer_headline ?? undefined,
          banner_cta: project?.offer_cta ?? undefined,
          crossfade_sec: 0.4,
          keep_generated_audio: true,
          voiceover_text: voiceoverText.trim() || undefined,
        });
        if (renderResponse && typeof renderResponse === "object" && "job_id" in renderResponse && renderResponse.job_id) {
          const id = String(renderResponse.job_id);
          setRenderJobId(id);
          localStorage.setItem(renderJobKey(projectIdParam), id);
        }
      }

      if (mode === "voiceover-only" && projectIdParam) {
        setFlowStep("rendering");
        setFlowMessage("Updating your voiceover mix...");
        const renderResponse = await renderProject(projectIdParam, {
          banner_headline: project?.offer_headline ?? undefined,
          banner_cta: project?.offer_cta ?? undefined,
          crossfade_sec: 0.4,
          keep_generated_audio: true,
          voiceover_text: voiceoverText.trim() || undefined,
        });
        if (renderResponse && typeof renderResponse === "object" && "job_id" in renderResponse && renderResponse.job_id) {
          const id = String(renderResponse.job_id);
          setRenderJobId(id);
          localStorage.setItem(renderJobKey(projectIdParam), id);
        }
      }
    } catch (error) {
      setFlowStep("failed");
      const message = error instanceof Error ? error.message : "Something went wrong.";
      setFlowMessage(message);
      toast({ title: "Error", description: message, variant: "destructive" });
    }
  };

  useEffect(() => {
    startFlow();
  }, []);

  const handleRetryRender = async () => {
    const targetProjectId = project?.id || projectIdParam;
    if (!targetProjectId) return;
    try {
      setFlowStep("rendering");
      setFlowMessage("Retrying export...");
      setRenderTimedOut(false);
      const renderResponse = await renderProject(targetProjectId, {
        banner_headline: project?.offer_headline ?? undefined,
        banner_cta: project?.offer_cta ?? undefined,
        crossfade_sec: 0.4,
        keep_generated_audio: true,
        voiceover_text: voiceoverText.trim() || undefined,
      });
      if (renderResponse && typeof renderResponse === "object" && "job_id" in renderResponse && renderResponse.job_id) {
        const id = String(renderResponse.job_id);
        setRenderJobId(id);
        const projectId = project?.id || projectIdParam;
        if (projectId) {
          localStorage.setItem(renderJobKey(projectId), id);
        }
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Render request failed.";
      setFlowStep("failed");
      setFlowMessage(message);
      toast({ title: "Error", description: message, variant: "destructive" });
    }
  };

  const handleCancelRender = async () => {
    if (!renderJobId) return;
    try {
      await cancelJob(renderJobId);
      setFlowStep("failed");
      setFlowMessage("Processing cancelled.");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Cancel failed.";
      toast({ title: "Error", description: message, variant: "destructive" });
    }
  };

  const stepLabel = useMemo(() => {
    if (flowStep === "resolving") return "Researching business profile";
    if (flowStep === "creating") return "Preparing campaign context";
    if (flowStep === "generating") return "Designing your ad";
    if (flowStep === "rendering") return "Final export in progress";
    if (flowStep === "done") return "Ad ready";
    if (flowStep === "failed") return "Processing stopped";
    return "Preparing";
  }, [flowStep]);

  const modeLabel = useMemo(() => {
    if (mode === "regenerate") return "Regenerating your ad";
    if (mode === "refine-all") return "Applying your requested changes";
    if (mode === "refine-one") return "Applying selected update";
    if (mode === "voiceover-only") return "Refreshing voiceover";
    return "Generating your ad";
  }, [mode]);

  const phaseElapsedSec = Math.max(0, Math.floor((nowMs - phaseStartedAt) / 1000));
  const currentPhaseTarget = phaseTargetSeconds(mode, flowStep, duration);

  const estimatedRemainingSec = useMemo(() => {
    if (flowStep === "done" || flowStep === "failed") return 0;

    const remainingCurrent = Math.max(0, currentPhaseTarget - phaseElapsedSec);
    if (flowStep === "resolving") {
      return remainingCurrent + phaseTargetSeconds(mode, "creating", duration) + phaseTargetSeconds(mode, "generating", duration) + phaseTargetSeconds(mode, "rendering", duration);
    }
    if (flowStep === "creating") {
      return remainingCurrent + phaseTargetSeconds(mode, "generating", duration) + phaseTargetSeconds(mode, "rendering", duration);
    }
    if (flowStep === "generating") {
      return remainingCurrent + phaseTargetSeconds(mode, "rendering", duration);
    }
    if (flowStep === "rendering") {
      return remainingCurrent;
    }
    return Math.max(0, phaseTargetSeconds(mode, "generating", duration) + phaseTargetSeconds(mode, "rendering", duration));
  }, [flowStep, currentPhaseTarget, phaseElapsedSec, mode, duration]);

  const progressPercent = useMemo(() => {
    if (flowStep === "done") return 100;
    const [start, end] = progressRange(flowStep);
    if (flowStep === "failed") return clamp(start, 0, 100);
    const ratio = currentPhaseTarget > 0 ? phaseElapsedSec / currentPhaseTarget : 0;
    const phaseProgress = start + (end - start) * clamp(ratio, 0, 1);
    return Math.round(clamp(phaseProgress, 2, 99));
  }, [flowStep, currentPhaseTarget, phaseElapsedSec]);

  return (
    <Layout>
      <div className="container py-12 md:py-20">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="max-w-3xl mx-auto space-y-6"
        >
          <Card className="border-border/60 shadow-soft">
            <CardHeader>
              <CardTitle>Generation in progress</CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="flex items-center gap-2 text-sm">
                {flowStep === "done" ? (
                  <CheckCircle2 className="w-4 h-4 text-primary" />
                ) : (
                  <Loader2 className="w-4 h-4 animate-spin" />
                )}
                <span className="font-medium">{stepLabel}</span>
              </div>

              <p className="text-xs uppercase tracking-wide text-muted-foreground">{modeLabel}</p>
              <p className="text-sm text-muted-foreground">{flowMessage || "Starting up..."}</p>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Estimated wait</span>
                  <span>{formatEta(estimatedRemainingSec)}</span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-muted">
                  <div className="h-full rounded-full bg-primary transition-all duration-700" style={{ width: `${progressPercent}%` }} />
                </div>
                <p className="text-xs text-muted-foreground">{progressPercent}% complete</p>
              </div>

              {renderTimedOut && flowStep === "rendering" && (
                <p className="text-xs text-muted-foreground">
                  This run is taking longer than expected. Keep this tab open and retry if needed.
                </p>
              )}

              <motion.div
                key={phraseIndex}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35 }}
                className="rounded-lg bg-gradient-to-r from-primary/10 via-background to-accent/10 p-5 text-lg md:text-xl font-semibold text-foreground text-center"
              >
                {loadingPhrases[phraseIndex]}
              </motion.div>

              {(flowStep === "failed" || renderTimedOut) && (
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" onClick={handleRetryRender}>
                    Retry export
                  </Button>
                </div>
              )}

              {flowStep === "rendering" && (
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" onClick={handleCancelRender}>
                    Cancel
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </Layout>
  );
};

export default Process;
