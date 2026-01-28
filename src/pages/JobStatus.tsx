import { useState, useEffect, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowLeft, Copy, Check, RefreshCw, Building2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/components/ui/use-toast";
import Layout from "@/components/Layout";
import StatusCard from "@/components/StatusCard";
import { getJobStatus, createJobFromPrompt, VideoJobStatus } from "@/lib/api";

const POLLING_INTERVAL = 2000;

const JobStatus = () => {
  const { jobId } = useParams<{ jobId: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [job, setJob] = useState<VideoJobStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [promptCopied, setPromptCopied] = useState(false);
  const [customPrompt, setCustomPrompt] = useState("");
  const [isRegenerating, setIsRegenerating] = useState(false);

  const fetchStatus = useCallback(async () => {
    if (!jobId) return false;

    try {
      const data = await getJobStatus(jobId);
      setJob(data);
      return data.status === 'done' || data.status === 'failed';
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch job status');
      return true; // Stop polling on error
    }
  }, [jobId]);

  useEffect(() => {
    let intervalId: NodeJS.Timeout | null = null;
    let mounted = true;

    const startPolling = async () => {
      const shouldStop = await fetchStatus();
      
      if (mounted && !shouldStop) {
        intervalId = setInterval(async () => {
          const stop = await fetchStatus();
          if (stop && intervalId) {
            clearInterval(intervalId);
          }
        }, POLLING_INTERVAL);
      }
    };

    startPolling();

    return () => {
      mounted = false;
      if (intervalId) {
        clearInterval(intervalId);
      }
    };
  }, [fetchStatus]);

  useEffect(() => {
    if (job?.finalPrompt && customPrompt.trim().length === 0) {
      setCustomPrompt(job.finalPrompt);
    }
  }, [job?.finalPrompt, customPrompt]);

  const handleCopyLink = async () => {
    if (job?.videoUrl) {
      try {
        await navigator.clipboard.writeText(job.videoUrl);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      } catch {
        console.error('Failed to copy');
      }
    }
  };

  const handleCopyValue = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      toast({ title: "Copied", description: `${label} copied to clipboard.` });
    } catch {
      toast({ title: "Copy failed", description: "Unable to copy to clipboard.", variant: "destructive" });
    }
  };

  const handleGoBack = () => {
    navigate('/');
  };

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

  return (
    <Layout>
      <div className="container py-12 md:py-20">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="max-w-3xl mx-auto"
        >
          {/* Header */}
          <div className="text-center mb-12">
            <h1 className="text-3xl md:text-4xl font-bold text-foreground mb-4">
              {job?.status === 'done' 
                ? 'Your ad is ready!' 
                : job?.status === 'failed' 
                  ? 'Generation failed'
                  : 'Generating your ad'}
            </h1>
            {(job?.status === 'queued' || job?.status === 'running') && (
              <p className="text-muted-foreground">
                This usually takes about 30-60 seconds
              </p>
            )}
          </div>

          {/* Status Display */}
          {error ? (
            <div className="text-center py-12">
              <p className="text-destructive mb-6">{error}</p>
              <Button variant="outline" onClick={handleGoBack}>
                <ArrowLeft className="w-4 h-4 mr-2" />
                Go back
              </Button>
            </div>
          ) : job ? (
            <StatusCard
              status={job.status}
              message={job.error}
              videoUrl={job.videoUrl}
            />
          ) : (
            <div className="flex justify-center py-12">
              <div className="w-8 h-8 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
            </div>
          )}

          {/* Business Details */}
          {job?.resolvedBusiness?.picked && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              className="mt-8"
            >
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
                      <p className="font-medium">{job.resolvedBusiness.picked.name}</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Domain</p>
                      <p className="font-medium">{job.resolvedBusiness.picked.domain}</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Website</p>
                      <div className="flex items-center gap-2">
                        <a
                          href={job.resolvedBusiness.picked.website}
                          target="_blank"
                          rel="noreferrer"
                          className="font-medium text-primary hover:underline"
                        >
                          {job.resolvedBusiness.picked.website}
                        </a>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            handleCopyValue(job.resolvedBusiness?.picked.website ?? "", "Website")
                          }
                        >
                          <Copy className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                    {job.resolvedBusiness.picked.category && (
                      <div>
                        <p className="text-muted-foreground">Category</p>
                        <p className="font-medium">{job.resolvedBusiness.picked.category}</p>
                      </div>
                    )}
                    {job.resolvedBusiness.picked.rating != null && (
                      <div>
                        <p className="text-muted-foreground">Rating</p>
                        <p className="font-medium">
                          {job.resolvedBusiness.picked.rating}
                          {job.resolvedBusiness.picked.reviews != null
                            ? ` (${job.resolvedBusiness.picked.reviews} reviews)`
                            : ""}
                        </p>
                      </div>
                    )}
                    {job.resolvedBusiness.picked.phone && (
                      <div>
                        <p className="text-muted-foreground">Phone</p>
                        <div className="flex items-center gap-2">
                          <p className="font-medium">{job.resolvedBusiness.picked.phone}</p>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleCopyValue(job.resolvedBusiness?.picked.phone ?? "", "Phone")}
                          >
                            <Copy className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>
                    )}
                    {job.resolvedBusiness.picked.email && (
                      <div>
                        <p className="text-muted-foreground">Email</p>
                        <div className="flex items-center gap-2">
                          <a
                            href={`mailto:${job.resolvedBusiness.picked.email}`}
                            className="font-medium text-primary hover:underline"
                          >
                            {job.resolvedBusiness.picked.email}
                          </a>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleCopyValue(job.resolvedBusiness?.picked.email ?? "", "Email")}
                          >
                            <Copy className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                  {job.resolvedBusiness.picked.description && (
                    <div>
                      <p className="text-muted-foreground">Description</p>
                      <p className="font-medium">{job.resolvedBusiness.picked.description}</p>
                    </div>
                  )}
                  {job.resolvedBusiness.picked.address && (
                    <div>
                      <p className="text-muted-foreground">Address</p>
                      <p className="font-medium">{job.resolvedBusiness.picked.address}</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            </motion.div>
          )}

          {/* Action Buttons */}
          {job?.status === 'done' && job.videoUrl && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
              className="flex flex-col sm:flex-row gap-4 justify-center mt-8"
            >
              <Button
                variant="gradient"
                size="lg"
                onClick={handleCopyLink}
                className="min-w-[180px]"
              >
                {copied ? (
                  <>
                    <Check className="w-5 h-5" />
                    Copied!
                  </>
                ) : (
                  <>
                    <Copy className="w-5 h-5" />
                    Copy video link
                  </>
                )}
              </Button>
              <Button
                variant="outline"
                size="lg"
                onClick={handleGoBack}
              >
                <RefreshCw className="w-5 h-5" />
                Generate another
              </Button>
            </motion.div>
          )}

          {job?.status === 'failed' && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
              className="flex justify-center mt-8"
            >
              <Button
                variant="gradient"
                size="lg"
                onClick={handleGoBack}
              >
                <ArrowLeft className="w-5 h-5" />
                Try again
              </Button>
            </motion.div>
          )}

          {job?.status === "done" && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
              className="mt-10 space-y-6"
            >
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
                      {isRegenerating ? "Regenerating..." : "Regenerate"}
                    </Button>
                    <p className="text-sm text-muted-foreground self-center">Aspect ratio: 16:9</p>
                  </div>
                </CardContent>
              </Card>

              {job.finalPrompt && (
                <Card className="border-border/60 shadow-soft">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-lg">Generated Prompt</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <Textarea value={job.finalPrompt} readOnly className="min-h-[120px]" />
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(job.finalPrompt ?? "");
                          setPromptCopied(true);
                          setTimeout(() => setPromptCopied(false), 2000);
                        } catch {
                          toast({
                            title: "Copy failed",
                            description: "Unable to copy to clipboard.",
                            variant: "destructive",
                          });
                        }
                      }}
                    >
                      {promptCopied ? (
                        <>
                          <Check className="w-5 h-5" />
                          Copied!
                        </>
                      ) : (
                        <>
                          <Copy className="w-5 h-5" />
                          Copy prompt
                        </>
                      )}
                    </Button>
                  </CardContent>
                </Card>
              )}
            </motion.div>
          )}
        </motion.div>
      </div>
    </Layout>
  );
};

export default JobStatus;
