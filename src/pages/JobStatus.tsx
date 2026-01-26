import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, Copy, Check, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import Layout from '@/components/Layout';
import StatusCard from '@/components/StatusCard';
import { getJobStatus, Job } from '@/lib/api';

const POLLING_INTERVAL = 2000;

const JobStatus = () => {
  const { jobId } = useParams<{ jobId: string }>();
  const navigate = useNavigate();
  const [job, setJob] = useState<Job | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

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

  const handleGoBack = () => {
    navigate('/');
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
        </motion.div>
      </div>
    </Layout>
  );
};

export default JobStatus;
