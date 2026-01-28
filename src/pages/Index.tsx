import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Sparkles, Building2, Copy, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/components/ui/use-toast";
import Layout from "@/components/Layout";
import { createJobFromQuery, resolveBusiness, Job, ResolvedBusiness } from "@/lib/api";

const Index = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [queryInput, setQueryInput] = useState("");
  const [resolvedBusiness, setResolvedBusiness] = useState<ResolvedBusiness | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [isPreviewing, setIsPreviewing] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [jobResult, setJobResult] = useState<Job | null>(null);
  const [promptCopied, setPromptCopied] = useState(false);

  const handleCopy = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      toast({ title: "Copied", description: `${label} copied to clipboard.` });
    } catch {
      toast({ title: "Copy failed", description: "Unable to copy to clipboard.", variant: "destructive" });
    }
  };

  const handlePreview = async () => {
    const trimmed = queryInput.trim();
    if (!trimmed) {
      setPreviewError("Please enter a business name or website.");
      return;
    }

    setPreviewError(null);
    setIsPreviewing(true);
    setResolvedBusiness(null);
    setJobResult(null);

    try {
      const resolved = await resolveBusiness(trimmed);
      setResolvedBusiness(resolved);
    } catch (error) {
      const status = error instanceof Error && "status" in error ? (error as { status?: number }).status : undefined;
      if (status === 404) {
        setPreviewError("No results found. Try a different name or website.");
      } else {
        toast({
          title: "Network error",
          description: "We couldn't fetch business details. Please try again.",
          variant: "destructive",
        });
      }
    } finally {
      setIsPreviewing(false);
    }
  };

  const handleGenerate = async () => {
    const trimmed = queryInput.trim();
    if (!trimmed || !resolvedBusiness) {
      setPreviewError("Preview details first to continue.");
      return;
    }

    setIsGenerating(true);
    try {
      const job = await createJobFromQuery(trimmed);
      setPromptCopied(false);
      if (job?.id) {
        navigate(`/jobs/${job.id}`);
        return;
      }
      setJobResult(job);
    } catch (error) {
      toast({
        title: "Network error",
        description: error instanceof Error ? error.message : "Failed to generate the ad.",
        variant: "destructive",
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const renderBusinessDetails = (data: ResolvedBusiness | null) => {
    if (!data) return null;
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
                <Button variant="ghost" size="sm" onClick={() => handleCopy(picked.website, "Website")}>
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
                  <Button variant="ghost" size="sm" onClick={() => handleCopy(picked.phone ?? "", "Phone")}>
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
                  <Button variant="ghost" size="sm" onClick={() => handleCopy(picked.email ?? "", "Email")}>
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

  const renderPromptResult = (job: Job | null, fallbackResolved?: ResolvedBusiness | null) => {
    if (!job) return null;
    const resolved = job.resolvedBusiness ?? fallbackResolved;

    return (
      <Card className="border-border/60 shadow-soft">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg">Generated Prompt</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Textarea value={job.finalPrompt} readOnly className="min-h-[140px] text-sm" />
            <Button
              variant="outline"
              size="sm"
              onClick={async () => {
                await handleCopy(job.finalPrompt, "Prompt");
                setPromptCopied(true);
                setTimeout(() => setPromptCopied(false), 1500);
              }}
            >
              {promptCopied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              {promptCopied ? "Copied" : "Copy prompt"}
            </Button>
          </div>
          {resolved && renderBusinessDetails(resolved)}
          <p className="text-sm text-muted-foreground">Aspect ratio: 16:9</p>
        </CardContent>
      </Card>
    );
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
              Create stunning ads <span className="gradient-text">in seconds</span>
            </h1>

            <p className="text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto">
              Transform your ideas into professional video ads with the power of AI. No editing skills required.
            </p>
          </motion.div>

          {/* Generator Card */}
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2, duration: 0.6 }}
            className="max-w-2xl mx-auto"
          >
            <div className="card-gradient rounded-2xl border border-border/50 shadow-large p-6 md:p-8 space-y-6">
              <div className="space-y-2 text-center">
                <h2 className="text-2xl font-semibold text-foreground">Business / Website (Recommended)</h2>
                <p className="text-muted-foreground">
                  Preview business details, then generate a 16:9 ad prompt in seconds.
                </p>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground" htmlFor="business-input">
                  Enter business name or website
                </label>
                <Input
                  id="business-input"
                  value={queryInput}
                  onChange={(event) => {
                    setQueryInput(event.target.value);
                    setPreviewError(null);
                    setResolvedBusiness(null);
                    setJobResult(null);
                  }}
                  placeholder="Origin USA or apple.com"
                />
                {previewError && <p className="text-sm text-destructive">{previewError}</p>}
              </div>
              <div className="flex flex-col sm:flex-row gap-3">
                <Button variant="outline" onClick={handlePreview} disabled={isPreviewing}>
                  {isPreviewing ? "Previewing..." : "Preview details"}
                </Button>
                <Button
                  variant="gradient"
                  onClick={handleGenerate}
                  disabled={isGenerating || !resolvedBusiness}
                >
                  {isGenerating ? "Generating..." : "Generate Ad"}
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                Preview first to confirm details, then generate your ad.
              </p>
              <div className="space-y-6">
                {renderBusinessDetails(resolvedBusiness)}
                {renderPromptResult(jobResult, resolvedBusiness)}
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </Layout>
  );
};

export default Index;
