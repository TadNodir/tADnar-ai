import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, Copy, Download, Wand2 } from "lucide-react";

import Layout from "@/components/Layout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/use-toast";
import { getProject, toMediaUrl } from "@/api/client";
import type { Project } from "@/types/api";
import { useJob } from "@/hooks/useJob";

const Result = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { toast } = useToast();

  const storedProjectId = localStorage.getItem("tadnar.projectId") || "";
  const projectId = searchParams.get("projectId") || storedProjectId;
  const storedJobId = projectId ? localStorage.getItem(`tadnar.renderJobId.${projectId}`) || "" : "";
  const jobId = searchParams.get("jobId") || storedJobId;
  const query = searchParams.get("query") || "";
  const duration = searchParams.get("duration") || "30";

  const [project, setProject] = useState<Project | null>(null);
  const [regenerateDelta, setRegenerateDelta] = useState("");
  const [voiceoverText, setVoiceoverText] = useState("");

  const job = useJob(jobId, true);

  useEffect(() => {
    if (!projectId) return;
    getProject(projectId)
      .then((data) => setProject(data))
      .catch(() => undefined);
  }, [projectId]);

  const videoUrl = useMemo(() => {
    if (job.data?.video_url) return toMediaUrl(job.data.video_url);
    return "";
  }, [job.data?.video_url]);

  const isMp4 = useMemo(() => {
    if (!videoUrl) return false;
    return videoUrl.toLowerCase().includes(".mp4");
  }, [videoUrl]);

  const handleCopyUrl = async () => {
    if (!videoUrl) return;
    try {
      await navigator.clipboard.writeText(videoUrl);
      toast({
        title: "Copied",
        description: "Video URL copied to clipboard.",
      });
    } catch {
      toast({
        title: "Copy failed",
        description: "Could not copy the URL. Try again.",
        variant: "destructive",
      });
    }
  };

  const handleDownload = async () => {
    if (!videoUrl) return;
    const triggerDirectDownload = () => {
      const urlParts = videoUrl.split("?")[0].split("/");
      const fallbackName = `tadnar-ad-${Date.now()}.mp4`;
      const fileName = urlParts[urlParts.length - 1] || fallbackName;
      const link = document.createElement("a");
      link.href = videoUrl;
      link.download = fileName.endsWith(".mp4") ? fileName : `${fileName}.mp4`;
      link.rel = "noopener noreferrer";
      link.target = "_blank";
      document.body.appendChild(link);
      link.click();
      link.remove();
    };

    try {
      const response = await fetch(videoUrl);
      if (!response.ok) {
        throw new Error(`Download failed with status ${response.status}`);
      }
      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const fallbackName = `tadnar-ad-${Date.now()}.mp4`;
      const urlParts = videoUrl.split("?")[0].split("/");
      const fileName = urlParts[urlParts.length - 1] || fallbackName;

      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = fileName.endsWith(".mp4") ? fileName : `${fileName}.mp4`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(objectUrl);
      toast({
        title: "Download started",
        description: "Your video download has started.",
      });
    } catch {
      // Storage URLs can block fetch() when CORS is not configured; fallback to direct browser download/open.
      triggerDirectDownload();
      toast({
        title: "Download opened",
        description: "Direct download opened in a new tab because storage blocked CORS fetch.",
      });
    }
  };

  const handleGenerateAgain = () => {
    if (!projectId) {
      toast({
        title: "Missing project",
        description: "Project id not found. Please generate again from the start.",
        variant: "destructive",
      });
      return;
    }
    const deltaValue = regenerateDelta.trim();
    const voiceValue = voiceoverText.trim();
    if (!deltaValue && !voiceValue) {
      return;
    }
    localStorage.removeItem(`tadnar.renderJobId.${projectId}`);
    const params = new URLSearchParams({
      mode: deltaValue ? "refine-all" : "voiceover-only",
      projectId,
      query,
      duration,
    });
    if (deltaValue) {
      params.set("delta", deltaValue);
    }
    if (voiceValue) {
      params.set("voiceoverText", voiceValue);
    }
    const target = `/process?${params.toString()}`;
    window.location.assign(target);
  };

  if (job.data?.status === "failed") {
    return (
      <Layout>
        <div className="container py-12 md:py-20 text-center">
          <p className="text-destructive mb-6">{job.data.error || "Generation failed."}</p>
          <Button variant="outline" onClick={() => navigate("/")}>Go back</Button>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="container py-12 md:py-20">
        <div className="max-w-4xl mx-auto space-y-6">
          <Card className="border-border/60 shadow-soft">
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <CardTitle>Your ad is ready</CardTitle>
                <Button variant="outline" onClick={() => navigate("/")}>
                  <ArrowLeft className="w-4 h-4" />
                  New video
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {videoUrl ? (
                isMp4 ? (
                  <video className="w-full rounded-lg border border-border/50" controls playsInline src={videoUrl} />
                ) : (
                  <div className="text-sm text-muted-foreground">
                    Video ready, but the URL does not look like an MP4. Try downloading it.
                  </div>
                )
              ) : (
                <div className="text-sm text-muted-foreground">Loading video...</div>
              )}
              {videoUrl && (
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" onClick={handleDownload}>
                    <Download className="w-4 h-4" />
                    Download
                  </Button>
                  <Button variant="outline" onClick={handleCopyUrl}>
                    <Copy className="w-4 h-4" />
                    Copy video URL
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="border-border/60 shadow-soft">
            <CardHeader>
              <CardTitle>Generate again</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <Input
                value={regenerateDelta}
                onChange={(e) => setRegenerateDelta(e.target.value)}
                placeholder="Optional: describe what should change"
              />
              <Textarea
                value={voiceoverText}
                onChange={(e) => setVoiceoverText(e.target.value)}
                placeholder="Voiceover text (optional)"
                rows={3}
                className="resize-y"
              />
              <Button
                variant="gradient"
                onClick={handleGenerateAgain}
                disabled={!regenerateDelta.trim() && !voiceoverText.trim()}
              >
                <Wand2 className="w-4 h-4" />
                Generate again
              </Button>
            </CardContent>
          </Card>

          {project && (
            <div className="text-xs text-muted-foreground">
              Segments: {project.segments.length} · Duration: {project.duration_seconds}s · Base seed: {project.base_seed}
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
};

export default Result;
