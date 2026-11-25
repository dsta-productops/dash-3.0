// @ts-nocheck
import React, { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Upload, X, CheckCircle2 } from "lucide-react";

const CATEGORIES = [
  "I found a bug",
  "I have a suggestion or feature idea",
  "I have a general feedback or question",
  "Others",
];

const MAX_FILES = 10;
const MAX_FILE_SIZE_MB = 10;

const SubmitFeedback: React.FC = () => {
  const { supabaseUser } = useAuth();
  const [category, setCategory] = useState("");
  const [description, setDescription] = useState("");
  const [bugContext, setBugContext] = useState("");
  
  const [files, setFiles] = useState<File[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files || []);
    const valid = selected.filter(f => f.size <= MAX_FILE_SIZE_MB * 1024 * 1024);
    if (valid.length !== selected.length) {
      toast.error(`Some files exceeded ${MAX_FILE_SIZE_MB}MB and were skipped.`);
    }
    setFiles(prev => [...prev, ...valid].slice(0, MAX_FILES));
    e.target.value = "";
  };

  const removeFile = (index: number) => {
    setFiles(prev => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!category || !description.trim()) {
      toast.error("Please fill in all required fields.");
      return;
    }

    setIsSubmitting(true);
    try {
      // Upload screenshots
      const screenshotUrls: string[] = [];
      for (const file of files) {
        const fileName = `${Date.now()}-${file.name}`;
        const { data, error } = await supabase.storage
          .from("feedback-screenshots")
          .upload(fileName, file);
        if (error) {
          console.error("Upload error:", error);
          continue;
        }
        const { data: urlData } = supabase.storage
          .from("feedback-screenshots")
          .getPublicUrl(fileName);
        if (urlData?.publicUrl) screenshotUrls.push(urlData.publicUrl);
      }

      // Insert feedback
      const { error: insertError } = await supabase
        .from("feedback_submissions")
        .insert({
          category,
          description: description.trim(),
          bug_context: bugContext.trim() || null,
          screenshot_urls: screenshotUrls,
          contact_info: "",
          submitted_by: supabaseUser?.id || null,
        });

      if (insertError) throw insertError;

      // Trigger email notification
      try {
        await supabase.functions.invoke("notify-feedback", {
          body: {
            category,
            description: description.trim(),
            userId: supabaseUser?.id || null,
          },
        });
      } catch (emailErr) {
        console.error("Email notification failed:", emailErr);
      }

      setSubmitted(true);
    } catch (err) {
      console.error("Submit error:", err);
      toast.error("Failed to submit feedback. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className="container max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-12 animate-fade-in">
        <div className="text-center space-y-4">
          <CheckCircle2 className="h-16 w-16 text-green-500 mx-auto" />
          <h1 className="text-2xl font-semibold text-foreground">Thank you for your feedback!</h1>
          <p className="text-muted-foreground">
            Your feedback has been submitted successfully. We'll review it and follow up if needed.
          </p>
          <Button onClick={() => {
            setSubmitted(false);
            setCategory("");
            setDescription("");
            setBugContext("");
            setFiles([]);
          }} variant="outline">
            Submit another feedback
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="container max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-fade-in">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-foreground">DASH Feedback Form</h1>
        <p className="text-muted-foreground mt-2">
          Got a bug to report, a suggestion to share, or something about DASH you think we should know? 
          Use this form to get in touch – we'll review your message and follow up if needed.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-8">
        {/* Category */}
        <div className="space-y-3">
          <Label className="text-base font-semibold text-foreground">
            What would you like to share with us?<span className="text-destructive">*</span>
          </Label>
          <RadioGroup value={category} onValueChange={setCategory} className="space-y-2">
            {CATEGORIES.map((cat) => (
              <div key={cat} className="flex items-center space-x-3">
                <RadioGroupItem value={cat} id={cat} />
                <Label htmlFor={cat} className="text-sm font-normal text-foreground cursor-pointer">
                  {cat}
                </Label>
              </div>
            ))}
          </RadioGroup>
        </div>

        {/* Description */}
        <div className="space-y-2">
          <Label htmlFor="description" className="text-base font-semibold text-foreground">
            Please describe the issue, idea, or feedback.<span className="text-destructive">*</span>
          </Label>
          <Textarea
            id="description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Your answer"
            rows={4}
            className="resize-none"
          />
        </div>

        {/* Bug Context */}
        <div className="space-y-2">
          <Label htmlFor="bugContext" className="text-base font-semibold text-foreground">
            If you're reporting a bug, what were you trying to do when the issue occurred?
          </Label>
          <Textarea
            id="bugContext"
            value={bugContext}
            onChange={(e) => setBugContext(e.target.value)}
            placeholder="Your answer"
            rows={4}
            className="resize-none"
          />
        </div>

        {/* Screenshots */}
        <div className="space-y-2">
          <Label className="text-base font-semibold text-foreground">
            Attach a screenshot
          </Label>
          <div className="flex items-center gap-3">
            <label className="inline-flex items-center gap-2 px-4 py-2 border border-input rounded-md text-sm cursor-pointer hover:bg-accent transition-colors">
              <Upload className="h-4 w-4" />
              Upload
              <input
                type="file"
                accept="image/*"
                multiple
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
            <span className="text-sm text-muted-foreground">
              Size limit: {MAX_FILE_SIZE_MB} MB. File limit: {MAX_FILES}.
            </span>
          </div>
          {files.length > 0 && (
            <div className="flex flex-wrap gap-2 mt-2">
              {files.map((file, i) => (
                <div key={i} className="flex items-center gap-1 bg-muted px-2 py-1 rounded text-sm">
                  <span className="truncate max-w-[150px]">{file.name}</span>
                  <button type="button" onClick={() => removeFile(i)} className="hover:text-destructive">
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <Button type="submit" disabled={isSubmitting} className="bg-foreground text-background hover:bg-foreground/90">
          {isSubmitting ? "Submitting..." : "Submit"}
        </Button>
      </form>
    </div>
  );
};

export default SubmitFeedback;
