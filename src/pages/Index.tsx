import { useCallback, useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { CheckCircle2, Copy, Download, Loader2, Sparkles } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import Layout from "@/components/Layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/use-toast";

import type { Project, Segment } from "@/types/api";
import { useJob } from "@/hooks/useJob";
import {
  createProject,
  generateProject,
  getProject,
  newVariation,
  refineSegment,
  renderProject,
  resolveBusiness,
  uploadAsset,
  toMediaUrl,
} from "@/api/client";

const LOCAL_STORAGE_KEY = "tadnar.projectId";

type FlowStep = "idle" | "resolving" | "creating" | "generating" | "rendering" | "done" | "failed";

type ResolvedBusiness = Awaited<ReturnType<typeof resolveBusiness>>;

const durationOptions = [15, 30, 45, 60];

const estimateSeconds = (segments: number, step: FlowStep) => {
  if (step === "resolving") return 3;
  if (step === "creating") return 2;
  if (step === "generating") return Math.max(12, segments * 12);
  if (step === "rendering") return Math.max(10, segments * 6);
  return 0;
};

const Index = () => {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [query, setQuery] = useState("");
  const [durationSeconds, setDurationSeconds] = useState(30);
  const [currentProjectId, setCurrentProjectId] = useState<string | null>(null);
  const [resolved, setResolved] = useState<ResolvedBusiness | null>(null);
  const [project, setProject] = useState<Project | null>(null);
  const [flowStep, setFlowStep] = useState<FlowStep>("idle");
  const [flowMessage, setFlowMessage] = useState<string>("");

  const [generateJobId, setGenerateJobId] = useState<string | null>(null);
  const [renderJobId, setRenderJobId] = useState<string | null>(null);
  const [variationJobId, setVariationJobId] = useState<string | null>(null);
  const [refineJobId, setRefineJobId] = useState<string | null>(null);

  const [refineTarget, setRefineTarget] = useState<Segment | null>(null);
  const [refineText, setRefineText] = useState("");

  const [logoPath, setLogoPath] = useState<string | null>(null);
  const [musicPath, setMusicPath] = useState<string | null>(null);
  const [voicePath, setVoicePath] = useState<string | null>(null);
  const [showLogo, setShowLogo] = useState(false);
  const [showQr, setShowQr] = useState(true);
  const [keepGeneratedAudio, setKeepGeneratedAudio] = useState(true);

  const generateJob = useJob(generateJobId, true);
  const renderJob = useJob(renderJobId, true);
  const variationJob = useJob(variationJobId, true);
  const refineJob = useJob(refineJobId, true);

  useEffect(() => {
    const stored = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (stored) {
      setCurrentProjectId(stored);
    }
  }, []);

  useEffect(() => {
    if (currentProjectId) {
      localStorage.setItem(LOCAL_STORAGE_KEY, currentProjectId);
      getProject(currentProjectId)
        .then((data) => setProject(data))
        .catch(() => undefined);
    }
  }, [currentProjectId]);

  useEffect(() => {
    if (generateJob.data?.status === "done") {
      if (!currentProjectId) return;
      getProject(currentProjectId).then((data) => setProject(data));
      setFlowStep("rendering");
      renderMutation.mutate({
        projectId: currentProjectId,
        payload: {
          banner_headline: project?.offer_headline ?? resolved?.picked?.name ?? undefined,
          banner_cta: resolved?.picked?.website ?? undefined,
          crossfade_sec: 0.4,
          keep_generated_audio: true,
        },
      });
    }
    if (generateJob.data?.status === "failed") {
      setFlowStep("failed");
      setFlowMessage(generateJob.data?.error || "Segment generation failed.");
    }
  }, [generateJob.data?.status]);

  useEffect(() => {
    if (renderJob.data?.status === "done") {
      setFlowStep("done");
      setFlowMessage("Final video ready.");
    }
    if (renderJob.data?.status === "failed") {
      setFlowStep("failed");
      setFlowMessage(renderJob.data?.error || "Render failed.");
    }
  }, [renderJob.data?.status]);

  useEffect(() => {
    if (variationJob.data?.status === "done" && currentProjectId) {
      getProject(currentProjectId).then((data) => setProject(data));
    }
  }, [variationJob.data?.status, currentProjectId]);

  useEffect(() => {
    if (refineJob.data?.status === "done" && currentProjectId) {
      getProject(currentProjectId).then((data) => setProject(data));
    }
  }, [refineJob.data?.status, currentProjectId]);

  const resolveMutation = useMutation({
    mutationFn: resolveBusiness,
  });

  const createProjectMutation = useMutation({
    mutationFn: createProject,
  });

  const generateMutation = useMutation({
    mutationFn: (projectId: string) => generateProject(projectId, { force: false }),
  });

  const renderMutation = useMutation({
    mutationFn: (payload: { projectId: string; payload: Parameters<typeof renderProject>[1] }) =>
      renderProject(payload.projectId, payload.payload),
  });

  const variationMutation = useMutation({
    mutationFn: (projectId: string) => newVariation(projectId, {}),
  });

  const refineMutation = useMutation({
    mutationFn: (payload: { projectId: string; segmentIndex: number; delta: string }) =>
      refineSegment(payload.projectId, payload.segmentIndex, { prompt_delta: payload.delta }),
  });

  const handleGenerate = async () => {
    const trimmed = query.trim();
    if (!trimmed) {
      toast({ title: "Enter a company or website", variant: "destructive" });
      return;
    }

    setFlowStep("resolving");
    setFlowMessage("Resolving company information...");

    try {
      const resolvedBusiness = await resolveMutation.mutateAsync(trimmed);
      setResolved(resolvedBusiness);

      setFlowStep("creating");
      setFlowMessage("Creating project...");

      const name = resolvedBusiness.picked.name || trimmed;
      const website = resolvedBusiness.picked.website || trimmed;
      const address = resolvedBusiness.picked.address ?? null;

      const createResponse = await createProjectMutation.mutateAsync({
        name: `${name} Ad`,
        duration_seconds: durationSeconds,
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

      setCurrentProjectId(createResponse.project_id);
      const projectData = await getProject(createResponse.project_id);
      setProject(projectData);

      setFlowStep("generating");
      setFlowMessage("Generating segments with a consistent storyline...");

      const generateResponse = await generateMutation.mutateAsync(createResponse.project_id);
      if (generateResponse && typeof generateResponse === "object" && "jobId" in generateResponse && generateResponse.jobId) {
        setGenerateJobId(String(generateResponse.jobId));
      }
    } catch (error) {
      setFlowStep("failed");
      setFlowMessage(error instanceof Error ? error.message : "Failed to start generation.");
      toast({ title: "Error", description: flowMessage, variant: "destructive" });
    }
  };

  const handleUpload = async (kind: "logo" | "music" | "voiceover", file?: File) => {
    if (!file) return;
    try {
      const uploaded = await uploadAsset(kind, file);
      if (kind === "logo") setLogoPath(uploaded.path);
      if (kind === "music") setMusicPath(uploaded.path);
      if (kind === "voiceover") setVoicePath(uploaded.path);
      toast({ title: "Uploaded", description: `${kind} uploaded successfully.` });
    } catch (error) {
      toast({
        title: "Upload failed",
        description: error instanceof Error ? error.message : "Unable to upload asset",
        variant: "destructive",
      });
    }
  };

  const handleCopy = (value: string, label: string) => {
    navigator.clipboard
      .writeText(value)
      .then(() => toast({ title: "Copied", description: `${label} copied.` }))
      .catch(() => toast({ title: "Copy failed", variant: "destructive" }));
  };

  const handleRefine = async () => {
    if (!refineTarget || !currentProjectId) return;
    const delta = refineText.trim();
    if (!delta) return;

    const response = await refineMutation.mutateAsync({
      projectId: currentProjectId,
      segmentIndex: refineTarget.index,
      delta,
    });

    if (response && typeof response === "object" && "jobId" in response && response.jobId) {
      setRefineJobId(String(response.jobId));
    }
    setRefineTarget(null);
    setRefineText("");
  };

  const finalVideoUrl = useMemo(() => {
    if (renderJob.data?.outputPath) return toMediaUrl(renderJob.data.outputPath);
    return "";
  }, [renderJob.data?.outputPath]);

  const stepEstimate = useMemo(() => {
    const segments = project?.segments.length || 1;
    return estimateSeconds(segments, flowStep);
  }, [project?.segments.length, flowStep]);

  const stepLabel = useMemo(() => {
    if (flowStep === "idle") return "Ready to generate";
    if (flowStep === "resolving") return "Resolving company";
    if (flowStep === "creating") return "Creating project";
    if (flowStep === "generating") return "Generating segments";
    if (flowStep === "rendering") return "Rendering final video";
    if (flowStep === "done") return "Complete";
    if (flowStep === "failed") return "Failed";
    return "";
  }, [flowStep]);

  const showSegments = Boolean(project?.segments?.length);

  return (
    <Layout>
      <div className="relative overflow-hidden">
        <div className="absolute inset-0 -z-10">
          <div className="absolute top-0 left-1/4 w-96 h-96 bg-primary/10 rounded-full blur-3xl" />
          <div className="absolute top-20 right-1/4 w-80 h-80 bg-accent/10 rounded-full blur-3xl" />
        </div>

        <div className="container py-12 md:py-20">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="max-w-6xl mx-auto"
          >
            <div className="text-center mb-10">
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 text-primary text-sm font-medium mb-4">
                <Sparkles className="w-4 h-4" />
                AI-Powered Video Generation
              </div>
              <h1 className="text-3xl md:text-4xl font-bold text-foreground">Create stunning <span className="gradient-text">ads</span> in seconds</h1>
              <p className="text-muted-foreground">Transform your ideas into professional video ads with the power of AI. No editing skills required.</p>
            </div>

            <Card className="border-border/60 shadow-large card-gradient mb-8">
              <CardHeader>
                <CardTitle>Business / Website (Recommended)</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-4 md:grid-cols-[2fr,1fr]">
                  <div>
                    <label className="text-sm font-medium">Business or website</label>
                    <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="apple.com or Origin USA" />
                  </div>
                  <div>
                    <label className="text-sm font-medium">Video length</label>
                    <Select value={String(durationSeconds)} onValueChange={(value) => setDurationSeconds(Number(value))}>
                      <SelectTrigger>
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
                </div>
                <div className="flex flex-wrap gap-3">
                  <Button variant="gradient" onClick={handleGenerate} disabled={flowStep === "resolving" || flowStep === "creating" || flowStep === "generating" || flowStep === "rendering"}>
                    {flowStep === "idle" ? "Generate" : "Processing..."}
                  </Button>
                  {currentProjectId && (
                    <Button variant="outline" onClick={() => handleCopy(currentProjectId, "Project ID")}>Copy project id</Button>
                  )}
                </div>
              </CardContent>
            </Card>

            {flowStep !== "idle" && (
              <Card className="border-border/60 shadow-large card-gradient mb-8">
                <CardHeader>
                  <CardTitle>Generation status</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex items-center gap-2 text-sm">
                    {flowStep === "done" ? <CheckCircle2 className="w-4 h-4 text-primary" /> : <Loader2 className="w-4 h-4 animate-spin" />}
                    <span className="font-medium">{stepLabel}</span>
                  </div>
                  <p className="text-sm text-muted-foreground">{flowMessage || "Awaiting action."}</p>
                  {flowStep !== "done" && flowStep !== "failed" && (
                    <p className="text-xs text-muted-foreground">Estimated time remaining: ~{stepEstimate}s</p>
                  )}
                </CardContent>
              </Card>
            )}

            {resolved && (
              <Card className="border-border/60 shadow-large card-gradient mb-8">
                <CardHeader>
                  <CardTitle>Resolved company</CardTitle>
                </CardHeader>
                <CardContent className="grid gap-4 md:grid-cols-2 text-sm">
                  <div>
                    <p className="text-muted-foreground">Name</p>
                    <p className="font-medium">{resolved.picked.name}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Website</p>
                    <p className="font-medium">{resolved.picked.website}</p>
                  </div>
                  {resolved.picked.phone && (
                    <div>
                      <p className="text-muted-foreground">Phone</p>
                      <p className="font-medium">{resolved.picked.phone}</p>
                    </div>
                  )}
                  {resolved.picked.email && (
                    <div>
                      <p className="text-muted-foreground">Email</p>
                      <p className="font-medium">{resolved.picked.email}</p>
                    </div>
                  )}
                  {resolved.picked.address && (
                    <div>
                      <p className="text-muted-foreground">Address (verified)</p>
                      <p className="font-medium">{resolved.picked.address}</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

            {showSegments && (
              <Card className="border-border/60 shadow-large card-gradient mb-8">
                <CardHeader className="flex flex-row items-center justify-between">
                  <CardTitle>Segments</CardTitle>
                  <Button
                    variant="outline"
                    onClick={() => {
                      if (!currentProjectId) return;
                      const confirmed = window.confirm("Generate a new variation with a new base seed?");
                      if (confirmed) {
                        newVariation(currentProjectId).then((data) => {
                          if (data && typeof data === "object" && "jobId" in data && data.jobId) {
                            setVariationJobId(String(data.jobId));
                          }
                        });
                      }
                    }}
                  >
                    New variation
                  </Button>
                </CardHeader>
                <CardContent className="grid gap-4">
                  {variationJob.data?.status && (
                    <p className="text-xs text-muted-foreground">Variation status: {variationJob.data.status}</p>
                  )}
                  {project?.segments.map((segment) => (
                    <Card key={segment.index} className="border-border/50">
                      <CardContent className="py-4 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <p className="font-medium">Segment {segment.index + 1}</p>
                            <p className="text-xs text-muted-foreground">Beat: {segment.beat.toUpperCase()}</p>
                            <p className="text-xs text-muted-foreground">Seed: {segment.seed}</p>
                            <p className="text-xs text-muted-foreground">Status: {segment.status}</p>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {segment.prompt && (
                              <Button variant="ghost" size="sm" onClick={() => handleCopy(segment.prompt, "Prompt")}>Copy prompt</Button>
                            )}
                            <Button variant="outline" size="sm" onClick={() => setRefineTarget(segment)}>
                              Refine segment
                            </Button>
                          </div>
                        </div>
                        {segment.clip_path && (
                          <video className="w-full rounded-lg border border-border/50" controls src={toMediaUrl(segment.clip_path)} />
                        )}
                      </CardContent>
                    </Card>
                  ))}
                </CardContent>
              </Card>
            )}

            {flowStep === "done" && finalVideoUrl && (
              <Card className="border-border/60 shadow-soft">
                <CardHeader>
                  <CardTitle>Final Video</CardTitle>
                </CardHeader>
                <CardContent className="space-y-6">
                  <video className="w-full rounded-lg border border-border/50" controls src={finalVideoUrl} />
                  <Button asChild variant="outline">
                    <a href={finalVideoUrl} download>
                      <Download className="w-4 h-4" />
                      Download
                    </a>
                  </Button>

                  <Card className="border-border/50">
                    <CardHeader>
                      <CardTitle>Adjustments</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="grid gap-4 md:grid-cols-2">
                        <div>
                          <label className="text-sm font-medium">Banner headline</label>
                          <Input value={project?.offer_headline ?? resolved?.picked?.name ?? ""} disabled />
                        </div>
                        <div>
                          <label className="text-sm font-medium">CTA</label>
                          <Input value={project?.offer_cta ?? resolved?.picked?.website ?? ""} disabled />
                        </div>
                      </div>
                      <div className="grid gap-4 md:grid-cols-2">
                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-sm font-medium">Show logo</span>
                            <Switch checked={showLogo} onCheckedChange={setShowLogo} />
                          </div>
                          {showLogo && (
                            <Input type="file" accept="image/png,image/jpeg" onChange={(e) => handleUpload("logo", e.target.files?.[0])} />
                          )}
                          {logoPath && <p className="text-xs text-muted-foreground">Logo: {logoPath}</p>}
                        </div>
                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-sm font-medium">Show QR</span>
                            <Switch checked={showQr} onCheckedChange={setShowQr} />
                          </div>
                          <p className="text-xs text-muted-foreground">QR uses the company website.</p>
                        </div>
                      </div>
                      <div className="grid gap-4 md:grid-cols-2">
                        <div>
                          <label className="text-sm font-medium">Upload music</label>
                          <Input type="file" accept="audio/*" onChange={(e) => handleUpload("music", e.target.files?.[0])} />
                          {musicPath && <p className="text-xs text-muted-foreground">Music: {musicPath}</p>}
                        </div>
                        <div>
                          <label className="text-sm font-medium">Upload voiceover</label>
                          <Input type="file" accept="audio/*" onChange={(e) => handleUpload("voiceover", e.target.files?.[0])} />
                          {voicePath && <p className="text-xs text-muted-foreground">Voiceover: {voicePath}</p>}
                        </div>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium">Keep generated audio</span>
                        <Switch checked={keepGeneratedAudio} onCheckedChange={setKeepGeneratedAudio} />
                      </div>
                      <Button
                        variant="gradient"
                        onClick={() => {
                          if (!currentProjectId) return;
                          renderProject(currentProjectId, {
                            banner_headline: project?.offer_headline ?? resolved?.picked?.name ?? undefined,
                            banner_cta: project?.offer_cta ?? resolved?.picked?.website ?? undefined,
                            logo_path: showLogo ? logoPath ?? undefined : undefined,
                            crossfade_sec: 0.4,
                            keep_generated_audio: keepGeneratedAudio,
                            music_path: musicPath ?? undefined,
                            voiceover_path: voicePath ?? undefined,
                          }).then((data) => {
                            if (data && typeof data === "object" && "jobId" in data && data.jobId) {
                              setRenderJobId(String(data.jobId));
                              setFlowStep("rendering");
                              setFlowMessage("Rendering adjustments...");
                            }
                          });
                        }}
                      >
                        Re-render with adjustments
                      </Button>
                    </CardContent>
                  </Card>
                </CardContent>
              </Card>
            )}
          </motion.div>
        </div>
      </div>

      <Dialog open={Boolean(refineTarget)} onOpenChange={(open) => !open && setRefineTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Refine segment</DialogTitle>
          </DialogHeader>
          <Textarea
            placeholder="What should change?"
            value={refineText}
            onChange={(event) => setRefineText(event.target.value)}
          />
          <p className="text-xs text-muted-foreground">Same seed, same segment. This keeps the core video intact.</p>
          <DialogFooter>
            <Button variant="gradient" onClick={handleRefine} disabled={!refineText.trim()}>
              Regenerate
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Layout>
  );
};

export default Index;
