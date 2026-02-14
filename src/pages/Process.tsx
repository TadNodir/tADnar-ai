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
  "Directing your ad like a commercial film.",
  "Cutting together shots with a clean storyline.",
  "Lighting, motion, and momentum - tuned.",
  "Every frame is getting sharper.",
  "We're building the punchline and the payoff.",
  "Color, rhythm, and timing - dialed in.",
];

const estimateSeconds = (segments: number, step: FlowStep) => {
  if (step === "resolving") return 3;
  if (step === "creating") return 2;
  if (step === "generating") return Math.max(12, segments * 12);
  if (step === "rendering") return Math.max(10, segments * 6);
  return 0;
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
    }, 4000);
    return () => clearInterval(interval);
  }, []);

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
      setFlowMessage("Rendering final video...");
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
      setFlowMessage(job.data.error || "Segment generation failed.");
    }
  }, [job.data?.status]);

  useEffect(() => {
    if (renderJob.data?.status === "done") {
      setFlowStep("done");
      setFlowMessage("Final video ready.");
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
        setFlowMessage("Resolving company information...");
        const resolvedBusiness = await resolveBusiness(query);

        setFlowStep("creating");
        setFlowMessage("Creating project...");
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
        setFlowMessage("Generating segments with a consistent storyline...");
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
        setFlowMessage("Regenerating segments with the same storyline...");
        const generateResponse = await generateProject(projectIdParam, { force: true });
        if (generateResponse && typeof generateResponse === "object" && "job_id" in generateResponse && generateResponse.job_id) {
          setGenerateJobId(String(generateResponse.job_id));
        }
      }

      if (mode === "refine-all" && projectIdParam) {
        setFlowStep("generating");
        setFlowMessage("Applying your changes to all segments...");
        await runRefineAll(projectIdParam, delta);
        setFlowStep("rendering");
        setFlowMessage("Rendering final video...");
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
        setFlowMessage("Regenerating selected segment...");
        await runRefineOne(projectIdParam, Number(segmentIndexParam), delta);
        setFlowStep("rendering");
        setFlowMessage("Rendering final video...");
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
        setFlowMessage("Regenerating voiceover...");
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
      setFlowMessage("Retrying render...");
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
      setFlowMessage("Render cancelled.");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Cancel failed.";
      toast({ title: "Error", description: message, variant: "destructive" });
    }
  };

  const stepEstimate = useMemo(() => {
    const segments = project?.segments.length || Math.ceil(duration / 7);
    return estimateSeconds(segments, flowStep);
  }, [project?.segments.length, flowStep, duration]);

  const stepLabel = useMemo(() => {
    if (flowStep === "resolving") return "Resolving company";
    if (flowStep === "creating") return "Creating project";
    if (flowStep === "generating") return "Generating segments";
    if (flowStep === "rendering") return "Rendering final video";
    if (flowStep === "done") return "Complete";
    if (flowStep === "failed") return "Failed";
    return "Preparing";
  }, [flowStep]);

  const modeLabel = useMemo(() => {
    if (mode === "regenerate") return "Regenerating your ad";
    if (mode === "refine-all") return "Regenerating with your changes";
    if (mode === "refine-one") return "Regenerating selected segment";
    if (mode === "voiceover-only") return "Updating your voiceover";
    return "Generating your ad";
  }, [mode]);

  const steps = [
    { id: "resolving", label: "Resolve company" },
    { id: "creating", label: "Create project" },
    { id: "generating", label: "Generate segments" },
    { id: "rendering", label: "Render final video" },
  ] as const;

  const flowOrder: Record<FlowStep, number> = {
    idle: 0,
    resolving: 1,
    creating: 2,
    generating: 3,
    rendering: 4,
    done: 5,
    failed: 5,
  };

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
                <CardTitle>Generation status</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
              <div className="flex items-center gap-2 text-sm">
                {flowStep === "done" ? (
                  <CheckCircle2 className="w-4 h-4 text-primary" />
                ) : (
                  <Loader2 className="w-4 h-4 animate-spin" />
                )}
                <span className="font-medium">{stepLabel}</span>
              </div>
              <p className="text-xs text-muted-foreground">{modeLabel}</p>
              <p className="text-sm text-muted-foreground">{flowMessage || "Starting up..."}</p>
              {flowStep !== "done" && flowStep !== "failed" && (
                <p className="text-xs text-muted-foreground">Estimated time remaining: ~{stepEstimate}s</p>
              )}
              {renderTimedOut && flowStep === "rendering" && (
                <p className="text-xs text-muted-foreground">
                  Still running after 10 minutes. You can retry or refresh to check status.
                </p>
              )}
              {renderJobId && (
                <div className="text-xs text-muted-foreground space-y-1">
                  <p>Render job: {renderJobId}</p>
                  {typeof renderJob.data?.progress === "number" && (
                    <div className="space-y-1">
                      <p>Progress: {renderJob.data.progress}%</p>
                      <div className="h-2 w-full rounded-full bg-muted">
                        <div
                          className="h-full rounded-full bg-primary transition-all"
                          style={{ width: `${Math.min(100, Math.max(0, renderJob.data.progress))}%` }}
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}
              <div className="grid gap-2 text-xs text-muted-foreground">
                {steps.map((step, index) => {
                  const stepIndex = index + 1;
                  const active = flowOrder[flowStep] === stepIndex;
                  const complete = flowOrder[flowStep] > stepIndex;
                  return (
                    <div key={step.id} className="flex items-center gap-2">
                      {complete ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-primary" />
                      ) : (
                        <span className={`h-2 w-2 rounded-full ${active ? "bg-primary" : "bg-border"}`} />
                      )}
                      <span className={active ? "text-foreground" : ""}>{step.label}</span>
                    </div>
                  );
                })}
              </div>
              <motion.div
                key={phraseIndex}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4 }}
                className="rounded-lg bg-gradient-to-r from-primary/10 via-background to-accent/10 p-5 text-lg md:text-xl font-semibold text-foreground text-center"
              >
                {loadingPhrases[phraseIndex]}
              </motion.div>
              {(flowStep === "failed" || renderTimedOut) && (
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" onClick={handleRetryRender}>
                    Retry render
                  </Button>
                </div>
              )}
              {flowStep === "rendering" && (
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" onClick={handleCancelRender}>
                    Cancel render
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>

          {null}
        </motion.div>
      </div>
    </Layout>
  );
};

export default Process;
