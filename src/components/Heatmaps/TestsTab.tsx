// @ts-nocheck
import React, { useState } from "react";
import { Check, Copy, FlaskConical, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDuration, type TestSummary } from "@/heatmap/api";
import { testLink } from "./TestDialogs";

type Props = {
  tests: TestSummary[] | null;
  isManager: boolean;
  onNewTest: () => void;
  onOpen: (test: TestSummary) => void;
  onDelete: (test: TestSummary) => void;
  onEdit: (test: TestSummary) => void;
};

/** Usability tests of the project: send participants a link; they get a task, you get their heatmap and task results. */
export function TestsTab({ tests, isManager, onNewTest, onOpen, onDelete, onEdit }: Props) {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  async function copy(id: string) {
    try {
      await navigator.clipboard.writeText(testLink(id));
      setCopiedId(id); setTimeout(() => setCopiedId((c) => (c === id ? null : c)), 2000);
    } catch { toast.error("Couldn't copy the link."); }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">Send participants a link. They get a task, and you get their heatmap.</p>
        {isManager && tests && tests.length > 0 && <Button onClick={onNewTest}>New test</Button>}
      </div>

      {tests === null && <Skeleton className="h-40" aria-busy="true" />}

      {tests?.length === 0 && (
        <Card><CardContent className="space-y-3 p-8 text-center">
          <FlaskConical className="mx-auto h-6 w-6 text-muted-foreground" />
          <p className="font-medium">No tests yet</p>
          <p className="text-sm text-muted-foreground">
            {isManager ? "Create a test to get a link you can send to participants, with a task and a consent note." : "No usability tests have been set up for this project."}
          </p>
          {isManager && <Button onClick={onNewTest}>New test</Button>}
        </CardContent></Card>
      )}

      {tests && tests.length > 0 && (
        <Card><CardContent className="p-0">
          <Table>
            <TableHeader><TableRow>
              <TableHead>Test</TableHead><TableHead>Participants</TableHead><TableHead>Success</TableHead><TableHead>Median time</TableHead><TableHead>Gave up</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow></TableHeader>
            <TableBody>
              {tests.map((t) => (
                <TableRow key={t.id}>
                  <TableCell>
                    <button className="font-medium hover:underline" onClick={() => onOpen(t)}>{t.name}</button>
                    <div className="max-w-md truncate text-xs text-muted-foreground">{t.task}</div>
                  </TableCell>
                  <TableCell>{t.participants}</TableCell>
                  <TableCell>
                    {t.attempted === 0 ? <span className="text-muted-foreground">–</span> : (
                      <>{t.succeeded} of {t.attempted} <span className="text-muted-foreground">({Math.round((t.succeeded / t.attempted) * 100)}%)</span>
                        {!t.goal && !t.goalComponent && <div className="text-xs text-muted-foreground">said they finished</div>}</>
                    )}
                  </TableCell>
                  <TableCell>{formatDuration(t.medianMs)}</TableCell>
                  <TableCell>{t.gaveUp}</TableCell>
                  <TableCell>
                    <div className="flex flex-wrap justify-end gap-2">
                      {isManager && (
                        <Button size="sm" variant="outline" onClick={() => copy(t.id)} aria-live="polite">
                          {copiedId === t.id ? <Check className="mr-1 h-3.5 w-3.5" /> : <Copy className="mr-1 h-3.5 w-3.5" />}{copiedId === t.id ? "Copied" : "Copy link"}
                        </Button>
                      )}
                      <Button size="sm" variant="outline" onClick={() => onOpen(t)}
                        title={t.participants === 0 ? "Nothing to show yet; results appear once someone starts the task" : undefined}>View results</Button>
                      {isManager && (
                        <Button size="sm" variant="outline" onClick={() => onEdit(t)} aria-label={`Edit success for ${t.name}`}><Pencil className="mr-1 h-3.5 w-3.5" />Edit success</Button>
                      )}
                      {isManager && (
                        <Button size="sm" variant="ghost" onClick={() => onDelete(t)} aria-label={`Delete test ${t.name}`}><Trash2 className="mr-1 h-3.5 w-3.5" />Delete</Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent></Card>
      )}
    </div>
  );
}
