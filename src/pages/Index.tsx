import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Sparkles, Wand2, Monitor, Smartphone } from 'lucide-react';
import { Button } from '@/components/ui/button';
import Layout from '@/components/Layout';
import { createJob } from '@/lib/api';

const Index = () => {
  const navigate = useNavigate();
  const [prompt, setPrompt] = useState('');
  const [aspectRatio, setAspectRatio] = useState<'16:9' | '9:16'>('16:9');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isValidPrompt = prompt.trim().length >= 10;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!isValidPrompt) {
      setError('Please enter at least 10 characters');
      return;
    }

    setError(null);
    setIsLoading(true);

    try {
      const job = await createJob({ prompt: prompt.trim(), aspect_ratio: aspectRatio });
      navigate(`/jobs/${job.jobId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create job');
      setIsLoading(false);
    }
  };

  return (
    <Layout>
      <div className="relative overflow-hidden">
        {/* Background gradient effect */}
        <div className="absolute inset-0 -z-10">
          <div className="absolute top-0 left-1/4 w-96 h-96 bg-primary/10 rounded-full blur-3xl" />
          <div className="absolute top-20 right-1/4 w-80 h-80 bg-accent/10 rounded-full blur-3xl" />
        </div>

        <div className="container py-16 md:py-24">
          {/* Hero Section */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="text-center mb-12 md:mb-16"
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.1, duration: 0.5 }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 text-primary text-sm font-medium mb-6"
            >
              <Sparkles className="w-4 h-4" />
              AI-Powered Video Generation
            </motion.div>

            <h1 className="text-4xl md:text-6xl font-bold tracking-tight text-foreground mb-6">
              Create stunning ads{' '}
              <span className="gradient-text">in seconds</span>
            </h1>

            <p className="text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto">
              Transform your ideas into professional 8-second video ads with the power of AI. 
              No editing skills required.
            </p>
          </motion.div>

          {/* Form Card */}
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2, duration: 0.6 }}
            className="max-w-2xl mx-auto"
          >
            <div className="card-gradient rounded-2xl border border-border/50 shadow-large p-6 md:p-8">
              <form onSubmit={handleSubmit} className="space-y-6">
                {/* Prompt Input */}
                <div className="space-y-2">
                  <label 
                    htmlFor="prompt" 
                    className="block text-sm font-medium text-foreground"
                  >
                    Describe your ad
                  </label>
                  <div className="relative">
                    <textarea
                      id="prompt"
                      rows={4}
                      value={prompt}
                      onChange={(e) => setPrompt(e.target.value)}
                      placeholder="8-second commercial for a coffee shop, cinematic, modern, upbeat…"
                      className="w-full px-4 py-3 rounded-xl border border-border bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all resize-none"
                    />
                    <div className="absolute bottom-3 right-3 text-xs text-muted-foreground">
                      {prompt.length} characters
                    </div>
                  </div>
                  {error && (
                    <p className="text-sm text-destructive">{error}</p>
                  )}
                </div>

                {/* Aspect Ratio Selector */}
                <div className="space-y-3">
                  <label className="block text-sm font-medium text-foreground">
                    Aspect Ratio
                  </label>
                  <div className="flex gap-3">
                    <button
                      type="button"
                      onClick={() => setAspectRatio('16:9')}
                      className={`flex-1 flex items-center justify-center gap-3 p-4 rounded-xl border-2 transition-all ${
                        aspectRatio === '16:9'
                          ? 'border-primary bg-primary/5 text-foreground'
                          : 'border-border bg-background text-muted-foreground hover:border-primary/50'
                      }`}
                    >
                      <Monitor className="w-5 h-5" />
                      <div className="text-left">
                        <div className="font-medium">16:9</div>
                        <div className="text-xs text-muted-foreground">Landscape</div>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setAspectRatio('9:16')}
                      className={`flex-1 flex items-center justify-center gap-3 p-4 rounded-xl border-2 transition-all ${
                        aspectRatio === '9:16'
                          ? 'border-primary bg-primary/5 text-foreground'
                          : 'border-border bg-background text-muted-foreground hover:border-primary/50'
                      }`}
                    >
                      <Smartphone className="w-5 h-5" />
                      <div className="text-left">
                        <div className="font-medium">9:16</div>
                        <div className="text-xs text-muted-foreground">Portrait</div>
                      </div>
                    </button>
                  </div>
                </div>

                {/* Submit Button */}
                <Button
                  type="submit"
                  variant="gradient"
                  size="xl"
                  className="w-full"
                  disabled={isLoading || !isValidPrompt}
                >
                  {isLoading ? (
                    <>
                      <div className="w-5 h-5 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin" />
                      Creating...
                    </>
                  ) : (
                    <>
                      <Wand2 className="w-5 h-5" />
                      Generate 8s video
                    </>
                  )}
                </Button>

                {!isValidPrompt && prompt.length > 0 && (
                  <p className="text-center text-sm text-muted-foreground">
                    Enter at least 10 characters to continue
                  </p>
                )}
              </form>
            </div>
          </motion.div>
        </div>
      </div>
    </Layout>
  );
};

export default Index;
