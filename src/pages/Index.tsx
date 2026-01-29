import { useState } from "react";
import { useNavigate } from "react-router-dom";
import Layout from "@/components/Layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/components/ui/use-toast";

const durationOptions = [15, 30, 45, 60];

const Index = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [query, setQuery] = useState("");
  const [durationSeconds, setDurationSeconds] = useState(30);

  const handleGenerate = () => {
    const trimmed = query.trim();
    if (!trimmed) {
      toast({ title: "Enter a company or website", variant: "destructive" });
      return;
    }

    const params = new URLSearchParams({
      query: trimmed,
      duration: String(durationSeconds),
      mode: "new",
    });
    navigate(`/process?${params.toString()}`);
  };

  return (
    <Layout>
      <div className="container py-16 md:py-24">
        <Card className="mx-auto max-w-xl border-border/60 shadow-soft">
          <CardContent className="space-y-4 p-6 md:p-8">
            <div>
              <label className="text-sm font-medium">Business / Website (Recommended)</label>
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="apple.com or Acme Inc"
              />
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

            <Button variant="gradient" onClick={handleGenerate}>
              Generate
            </Button>
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
};

export default Index;
