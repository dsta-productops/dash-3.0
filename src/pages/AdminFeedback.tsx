// @ts-nocheck
import React, { useState, useEffect } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { format } from "date-fns";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ExternalLink } from "lucide-react";

interface FeedbackEntry {
  id: string;
  category: string;
  description: string;
  bug_context: string | null;
  screenshot_urls: string[];
  contact_info: string;
  created_at: string;
  submitted_by: string | null;
  submitter_name?: string;
  submitter_email?: string;
}

const categoryColor = (cat: string) => {
  if (cat.includes("bug")) return "destructive";
  if (cat.includes("suggestion")) return "default";
  if (cat.includes("general")) return "secondary";
  return "outline";
};

const AdminFeedback: React.FC = () => {
  const { isSuperAdmin } = useAuth();
  const [feedback, setFeedback] = useState<FeedbackEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<FeedbackEntry | null>(null);

  useEffect(() => {
    const fetchFeedback = async () => {
      const { data, error } = await supabase
        .from("feedback_submissions")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) {
        console.error("Error fetching feedback:", error);
        setLoading(false);
        return;
      }
      if (data && data.length > 0) {
        // Fetch submitter profiles
        const userIds = [...new Set(data.filter(d => d.submitted_by).map(d => d.submitted_by))];
        let profilesMap: Record<string, { display_name: string | null; work_email: string | null }> = {};
        if (userIds.length > 0) {
          const { data: profiles } = await supabase
            .from("profiles")
            .select("id, display_name, work_email")
            .in("id", userIds);
          if (profiles) {
            profiles.forEach(p => {
              profilesMap[p.id] = { display_name: p.display_name, work_email: p.work_email };
            });
          }
        }
        const enriched = data.map(item => ({
          ...item,
          submitter_name: item.submitted_by ? profilesMap[item.submitted_by]?.display_name || "Unknown" : "Anonymous",
          submitter_email: item.submitted_by ? profilesMap[item.submitted_by]?.work_email || null : null,
        }));
        setFeedback(enriched);
      }
      setLoading(false);
    };
    fetchFeedback();
  }, []);

  if (!isSuperAdmin) return <Navigate to="/" replace />;

  return (
    <div className="container max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-fade-in">
      <div className="mb-8">
        <h1 className="text-3xl font-semibold text-foreground">Feedback</h1>
        <p className="text-muted-foreground">View all user-submitted feedback</p>
      </div>

      {loading ? (
        <div className="text-center py-12 text-muted-foreground">Loading...</div>
      ) : feedback.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground">No feedback submissions yet.</div>
      ) : (
        <div className="rounded-lg border bg-card overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[180px]">Date</TableHead>
                <TableHead className="w-[220px]">Category</TableHead>
                <TableHead>Description</TableHead>
                <TableHead className="w-[200px]">Submitted By</TableHead>
                <TableHead className="w-[100px]">Files</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {feedback.map((item) => (
                <TableRow
                  key={item.id}
                  className="cursor-pointer hover:bg-muted/50"
                  onClick={() => setSelected(item)}
                >
                  <TableCell className="text-sm">
                    {format(new Date(item.created_at), "dd MMM yyyy, HH:mm")}
                  </TableCell>
                  <TableCell>
                    <Badge variant={categoryColor(item.category)}>{item.category}</Badge>
                  </TableCell>
                  <TableCell className="max-w-[300px] truncate text-sm">{item.description}</TableCell>
                  <TableCell className="text-sm">
                    <div>{item.submitter_name}</div>
                    {item.submitter_email && (
                      <div className="text-xs text-muted-foreground">{item.submitter_email}</div>
                    )}
                  </TableCell>
                  <TableCell className="text-sm">{item.screenshot_urls?.length || 0}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Detail Dialog */}
      <Dialog open={!!selected} onOpenChange={() => setSelected(null)}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Feedback Details</DialogTitle>
          </DialogHeader>
          {selected && (
            <div className="space-y-4">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Date</p>
                <p className="text-sm">{format(new Date(selected.created_at), "dd MMM yyyy, HH:mm")}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground">Category</p>
                <Badge variant={categoryColor(selected.category)}>{selected.category}</Badge>
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground">Description</p>
                <p className="text-sm whitespace-pre-wrap">{selected.description}</p>
              </div>
              {selected.bug_context && (
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Bug Context</p>
                  <p className="text-sm whitespace-pre-wrap">{selected.bug_context}</p>
                </div>
              )}
              <div>
                <p className="text-sm font-medium text-muted-foreground">Submitted By</p>
                <p className="text-sm">{selected.submitter_name}</p>
                {selected.submitter_email && (
                  <p className="text-sm text-muted-foreground">{selected.submitter_email}</p>
                )}
              </div>
              {selected.screenshot_urls?.length > 0 && (
                <div>
                  <p className="text-sm font-medium text-muted-foreground mb-2">Screenshots</p>
                  <div className="grid grid-cols-2 gap-2">
                    {selected.screenshot_urls.map((url, i) => (
                      <a key={i} href={url} target="_blank" rel="noopener noreferrer" className="block relative group">
                        <img src={url} alt={`Screenshot ${i + 1}`} className="rounded border w-full h-32 object-cover" />
                        <ExternalLink className="absolute top-1 right-1 h-4 w-4 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AdminFeedback;
