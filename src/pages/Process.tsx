import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import { CheckCircle2, Loader2 } from "lucide-react";

import Layout from "@/components/Layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/components/ui/use-toast";
import {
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

type Mode = "new" | "regenerate" | "refine-one" | "refine-all";

type FlowStep = "idle" | "resolving" | "creating" | "generating" | "rendering" | "done" | "failed";

const loadingPhrases = [
  "Rendering pixels, crafting vibes.",
  "Summoning cinematic magic.",
  "Polishing frames one by one.",
  "Good ads take time. Great ads take this time.",
  "Tuning lighting, motion, and story beats.",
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

  const [phraseIndex, setPhraseIndex] = useState(0);

  const job = useJob(generateJobId, true);
  const renderJob = useJob(renderJobId, true);

  const query = searchParams.get("query") || "";
  const duration = Number(searchParams.get("duration") || 30);
  const mode = (searchParams.get("mode") || "new") as Mode;
  const projectIdParam = searchParams.get("projectId");
  const segmentIndexParam = searchParams.get("segmentIndex");
  const delta = searchParams.get("delta") || "";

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
    if (job.data?.status === "done") {
      setFlowStep("rendering");
      setFlowMessage("Rendering final video...");
      if (!projectIdParam && project?.id) {
        renderProject(project.id, {
          banner_headline: project.offer_headline ?? undefined,
          banner_cta: project.offer_cta ?? undefined,
          crossfade_sec: 0.4,
          keep_generated_audio: true,
        }).then((data) => {
          if (data && typeof data === "object" && "jobId" in data && data.jobId) {
            setRenderJobId(String(data.jobId));
          }
        });
      } else if (projectIdParam) {
        renderProject(projectIdParam, {
          banner_headline: project?.offer_headline ?? undefined,
          banner_cta: project?.offer_cta ?? undefined,
          crossfade_sec: 0.4,
          keep_generated_audio: true,
        }).then((data) => {
          if (data && typeof data === "object" && "jobId" in data && data.jobId) {
            setRenderJobId(String(data.jobId));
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
      if (resp && typeof resp === "object" && "jobId" in resp && resp.jobId) {
        await pollJobUntilDone(String(resp.jobId));
      }
    }
  };

  const runRefineOne = async (projectId: string, index: number, promptDelta: string) => {
    const resp = await refineSegment(projectId, index, { prompt_delta: promptDelta });
    if (resp && typeof resp === "object" && "jobId" in resp && resp.jobId) {
      await pollJobUntilDone(String(resp.jobId));
    }
  };

  const startFlow = async () => {
    if (startedRef.current) return;
    startedRef.current = true;

    try {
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
        if (generateResponse && typeof generateResponse === "object" && "jobId" in generateResponse && generateResponse.jobId) {
          setGenerateJobId(String(generateResponse.jobId));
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
        if (generateResponse && typeof generateResponse === "object" && "jobId" in generateResponse && generateResponse.jobId) {
          setGenerateJobId(String(generateResponse.jobId));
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
        });
        if (renderResponse && typeof renderResponse === "object" && "jobId" in renderResponse && renderResponse.jobId) {
          setRenderJobId(String(renderResponse.jobId));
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
        });
        if (renderResponse && typeof renderResponse === "object" && "jobId" in renderResponse && renderResponse.jobId) {
          setRenderJobId(String(renderResponse.jobId));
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
              <p className="text-sm text-muted-foreground">{flowMessage || "Starting up..."}</p>
              {flowStep !== "done" && flowStep !== "failed" && (
                <p className="text-xs text-muted-foreground">Estimated time remaining: ~{stepEstimate}s</p>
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
              <div className="rounded-lg bg-muted/40 p-4 text-sm text-muted-foreground">
                {loadingPhrases[phraseIndex]}
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </Layout>
  );
};

export default Process;
