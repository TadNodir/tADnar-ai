import { useState, useEffect, useCallback, useMemo } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import Layout from "@/components/Layout";
import StatusCard from "@/components/StatusCard";
import { getJobStatus, VideoJobStatus } from "@/lib/api";

const POLLING_INTERVAL = 2000;

const JobStatus = () => {
  const { jobId } = useParams<{ jobId: string }>();
  const navigate = useNavigate();
  const [job, setJob] = useState<VideoJobStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const loadingMessages = useMemo(
    () => [
      "Rendering pixels, crafting vibes.",
      "If this was a microwave, it would still be beeping.",
      "Summoning cinematic magic. Hold tight.",
      "Crunching creativity in the background.",
      "Good ads take time. Great ads take this time.",
    ],
    [],
  );
  const [messageIndex, setMessageIndex] = useState(0);

  const fetchStatus = useCallback(async () => {
    if (!jobId) return false;

    try {
      const data = await getJobStatus(jobId);
      setJob(data);
      return data.status === "done" || data.status === "failed";
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to fetch job status");
      return true;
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
    if (job?.status === "done" && jobId) {
      navigate(`/jobs/${jobId}/result`);
    }
  }, [job?.status, jobId, navigate]);

  useEffect(() => {
    const interval = setInterval(() => {
      setMessageIndex((index) => (index + 1) % loadingMessages.length);
    }, 4000);
    return () => clearInterval(interval);
  }, [loadingMessages.length]);

  const handleGoBack = () => {
    navigate("/");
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
          <div className="text-center mb-12">
            <h1 className="text-3xl md:text-4xl font-bold text-foreground mb-4">
              {job?.status === "failed" ? "Generation failed" : "Generating your ad"}
            </h1>
            {(job?.status === "queued" || job?.status === "running") && (
              <p className="text-muted-foreground">This usually takes about 30-60 seconds</p>
            )}
          </div>

          {error ? (
            <div className="text-center py-12">
              <p className="text-destructive mb-6">{error}</p>
              <Button variant="outline" onClick={handleGoBack}>
                <ArrowLeft className="w-4 h-4 mr-2" />
                Go back
              </Button>
            </div>
          ) : job ? (
            <StatusCard status={job.status} message={job.error} videoUrl={job.videoUrl} />
          ) : (
            <div className="flex justify-center py-12">
              <div className="w-8 h-8 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
            </div>
          )}

          {(job?.status === "queued" || job?.status === "running") && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              className="text-center mt-8"
            >
              <p className="text-muted-foreground">{loadingMessages[messageIndex]}</p>
            </motion.div>
          )}

          {job?.status === "failed" && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              className="flex justify-center mt-8"
            >
              <Button variant="gradient" size="lg" onClick={handleGoBack}>
                <ArrowLeft className="w-5 h-5" />
                Try again
              </Button>
            </motion.div>
          )}
        </motion.div>
      </div>
    </Layout>
  );
};

export default JobStatus;
