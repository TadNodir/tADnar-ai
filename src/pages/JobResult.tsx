import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { motion } from "framer-motion";
import { Download, Building2, Copy } from "lucide-react";
import Layout from "@/components/Layout";
import StatusCard from "@/components/StatusCard";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/use-toast";
import { createJobFromPrompt, getJobStatus, VideoJobStatus, ResolvedBusiness } from "@/lib/api";

const JobResult = () => {
  const { jobId } = useParams<{ jobId: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [job, setJob] = useState<VideoJobStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [customPrompt, setCustomPrompt] = useState("");
  const [isRegenerating, setIsRegenerating] = useState(false);

  const renderBusinessDetails = (data: ResolvedBusiness | null | undefined) => {
    if (!data?.picked) return null;
    const { picked } = data;

    return (
      <Card className="border-border/60 shadow-soft">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg flex items-center gap-2">
            <Building2 className="w-5 h-5 text-primary" />
            Business Details
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <p className="text-muted-foreground">Name</p>
              <p className="font-medium">{picked.name}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Domain</p>
              <p className="font-medium">{picked.domain}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Website</p>
              <div className="flex items-center gap-2">
                <a
                  href={picked.website}
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium text-primary hover:underline"
                >
                  {picked.website}
                </a>
                <Button variant="ghost" size="sm" onClick={() => handleCopyValue(picked.website, "Website")}>
                  <Copy className="w-4 h-4" />
                </Button>
              </div>
            </div>
            {picked.category && (
              <div>
                <p className="text-muted-foreground">Category</p>
                <p className="font-medium">{picked.category}</p>
              </div>
            )}
            {picked.rating != null && (
              <div>
                <p className="text-muted-foreground">Rating</p>
                <p className="font-medium">
                  {picked.rating}
                  {picked.reviews != null ? ` (${picked.reviews} reviews)` : ""}
                </p>
              </div>
            )}
            {picked.phone && (
              <div>
                <p className="text-muted-foreground">Phone</p>
                <div className="flex items-center gap-2">
                  <p className="font-medium">{picked.phone}</p>
                  <Button variant="ghost" size="sm" onClick={() => handleCopyValue(picked.phone ?? "", "Phone")}>
                    <Copy className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            )}
            {picked.email && (
              <div>
                <p className="text-muted-foreground">Email</p>
                <div className="flex items-center gap-2">
                  <a href={`mailto:${picked.email}`} className="font-medium text-primary hover:underline">
                    {picked.email}
                  </a>
                  <Button variant="ghost" size="sm" onClick={() => handleCopyValue(picked.email ?? "", "Email")}>
                    <Copy className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            )}
          </div>
          {picked.description && (
            <div>
              <p className="text-muted-foreground">Description</p>
              <p className="font-medium">{picked.description}</p>
            </div>
          )}
          {picked.address && (
            <div>
              <p className="text-muted-foreground">Address</p>
              <p className="font-medium">{picked.address}</p>
            </div>
          )}
        </CardContent>
      </Card>
    );
  };

  const handleCopyValue = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      toast({ title: "Copied", description: `${label} copied to clipboard.` });
    } catch {
      toast({ title: "Copy failed", description: "Unable to copy to clipboard.", variant: "destructive" });
    }
  };

  const fetchJob = useCallback(async () => {
    if (!jobId) return;
    try {
      const data = await getJobStatus(jobId);
      setJob(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to fetch job status");
    }
  }, [jobId]);

  useEffect(() => {
    fetchJob();
  }, [fetchJob]);

  useEffect(() => {
    if (job?.finalPrompt && customPrompt.trim().length === 0) {
      setCustomPrompt(job.finalPrompt);
    }
  }, [job?.finalPrompt, customPrompt]);

  const handleRegenerate = async () => {
    const trimmed = customPrompt.trim();
    if (!trimmed) {
      toast({ title: "Add a prompt", description: "Enter a prompt to generate another ad." });
      return;
    }

    setIsRegenerating(true);
    try {
      const newJob = await createJobFromPrompt(trimmed);
      if (newJob?.id) {
        navigate(`/jobs/${newJob.id}`);
      } else {
        toast({
          title: "Generation started",
          description: "A new job was created, but no job id was returned.",
        });
      }
    } catch (err) {
      toast({
        title: "Network error",
        description: err instanceof Error ? err.message : "Failed to create a new job.",
        variant: "destructive",
      });
    } finally {
      setIsRegenerating(false);
    }
  };

  if (error) {
    return (
      <Layout>
        <div className="container py-12 md:py-20 text-center">
          <p className="text-destructive mb-6">{error}</p>
          <Button variant="outline" onClick={() => navigate("/")}>
            Go back
          </Button>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="container py-12 md:py-20">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="max-w-3xl mx-auto space-y-8"
        >
          <div className="text-center space-y-3">
            <h1 className="text-3xl md:text-4xl font-bold text-foreground">Your ad is ready</h1>
            <p className="text-muted-foreground">Watch, download, or tweak the prompt to generate again.</p>
          </div>

          {!job ? (
            <div className="flex justify-center py-12">
              <div className="w-8 h-8 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
            </div>
          ) : job.status === "done" && job.videoUrl ? (
            <StatusCard status="done" videoUrl={job.videoUrl} />
          ) : (
            <StatusCard status={job?.status ?? "queued"} message={job?.error} />
          )}

          {job?.status === "done" && job.videoUrl && (
            <div className="flex flex-col sm:flex-row justify-center gap-3">
              <Button asChild variant="outline">
                <a href={job.videoUrl} download>
                  <Download className="w-4 h-4" />
                  Download video
                </a>
              </Button>
            </div>
          )}

          {renderBusinessDetails(job?.resolvedBusiness)}

          <Card className="border-border/60 shadow-soft">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg">Custom Prompt</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <Textarea
                value={customPrompt}
                onChange={(event) => setCustomPrompt(event.target.value)}
                placeholder="Refine your prompt to generate another version..."
                className="min-h-[140px]"
              />
              <div className="flex flex-col sm:flex-row gap-3">
                <Button variant="gradient" onClick={handleRegenerate} disabled={isRegenerating}>
                  {isRegenerating ? "Regenerating..." : "Generate again"}
                </Button>
                <p className="text-sm text-muted-foreground self-center">Aspect ratio: 16:9</p>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </Layout>
  );
};

export default JobResult;
