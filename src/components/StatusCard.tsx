import { motion } from 'framer-motion';
import { CheckCircle2, XCircle, Loader2 } from 'lucide-react';

interface StatusCardProps {
  status: 'queued' | 'running' | 'done' | 'failed';
  message?: string;
  videoUrl?: string;
}

const StatusCard = ({ status, message, videoUrl }: StatusCardProps) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className="w-full max-w-2xl mx-auto"
    >
      {(status === 'queued' || status === 'running') && (
        <div className="flex flex-col items-center gap-6 py-12">
          <div className="relative">
            <div className="absolute inset-0 gradient-bg rounded-full blur-xl opacity-30 animate-pulse-glow" />
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ duration: 2, repeat: Infinity, ease: 'linear' }}
              className="relative"
            >
              <Loader2 className="w-16 h-16 text-primary" />
            </motion.div>
          </div>
          <div className="text-center">
            <h3 className="text-xl font-semibold text-foreground mb-2">
              {status === 'queued' ? 'Preparing your video...' : 'Creating your masterpiece...'}
            </h3>
            <p className="text-muted-foreground">
              {status === 'queued' 
                ? 'Your request is in the queue' 
                : 'AI is generating your 8-second ad video'}
            </p>
          </div>
          <div className="flex gap-2">
            {[0, 1, 2].map((i) => (
              <motion.div
                key={i}
                className="w-2 h-2 rounded-full gradient-bg"
                animate={{ scale: [1, 1.5, 1], opacity: [0.5, 1, 0.5] }}
                transition={{
                  duration: 1,
                  repeat: Infinity,
                  delay: i * 0.2,
                }}
              />
            ))}
          </div>
        </div>
      )}

      {status === 'done' && videoUrl && (
        <div className="flex flex-col items-center gap-6">
          <div className="flex items-center gap-3 text-green-500">
            <CheckCircle2 className="w-8 h-8" />
            <span className="text-xl font-semibold">Your video is ready!</span>
          </div>
          <div className="w-full rounded-xl overflow-hidden shadow-large bg-card">
            <video
              controls
              className="w-full aspect-video"
              src={videoUrl}
              playsInline
            >
              Your browser does not support the video tag.
            </video>
          </div>
        </div>
      )}

      {status === 'failed' && (
        <div className="flex flex-col items-center gap-6 py-12">
          <div className="flex items-center gap-3 text-destructive">
            <XCircle className="w-12 h-12" />
          </div>
          <div className="text-center">
            <h3 className="text-xl font-semibold text-foreground mb-2">
              Generation failed
            </h3>
            <p className="text-muted-foreground max-w-md">
              {message || 'Something went wrong while generating your video. Please try again.'}
            </p>
          </div>
        </div>
      )}
    </motion.div>
  );
};

export default StatusCard;
