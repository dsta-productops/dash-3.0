// @ts-nocheck
import React, { useState } from "react";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { ChevronDown, ChevronRight, Mail, Users, FileText } from "lucide-react";

interface SendHistoryEntry {
  id: string;
  config_id: string;
  sent_at: string;
  sent_by: string | null;
  recipients_count: number;
  status: string;
  details: any;
  recipient_list: string[] | null;
  email_content: string | null;
  config_title?: string;
}

interface SendHistoryTableProps {
  history: SendHistoryEntry[];
  configMap: Record<string, string>;
}

const statusColors: Record<string, string> = {
  success: "bg-green-100 text-green-800",
  partial: "bg-yellow-100 text-yellow-800",
  failed: "bg-red-100 text-red-800",
};

const SendHistoryTable: React.FC<SendHistoryTableProps> = ({ history, configMap }) => {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  if (history.length === 0) {
    return (
      <div className="text-center py-8 text-muted-foreground text-sm">
        No emails have been sent yet.
      </div>
    );
  }

  const toggleExpand = (id: string) => {
    setExpandedId(expandedId === id ? null : id);
  };

  return (
    <div className="border rounded-lg overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-8"></TableHead>
            <TableHead>Date</TableHead>
            <TableHead>Email Config</TableHead>
            <TableHead>Recipients</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Triggered By</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {history.map((entry) => {
            const isExpanded = expandedId === entry.id;
            const recipients = entry.recipient_list || [];
            const details = entry.details || {};

            return (
              <React.Fragment key={entry.id}>
                <TableRow
                  className="cursor-pointer hover:bg-muted/50 transition-colors"
                  onClick={() => toggleExpand(entry.id)}
                >
                  <TableCell className="w-8 px-2">
                    {isExpanded ? (
                      <ChevronDown className="h-4 w-4 text-muted-foreground" />
                    ) : (
                      <ChevronRight className="h-4 w-4 text-muted-foreground" />
                    )}
                  </TableCell>
                  <TableCell className="text-sm">
                    {format(new Date(entry.sent_at), "dd MMM yyyy, HH:mm")}
                  </TableCell>
                  <TableCell className="text-sm font-medium">
                    {configMap[entry.config_id] || "Unknown"}
                  </TableCell>
                  <TableCell className="text-sm">{entry.recipients_count}</TableCell>
                  <TableCell>
                    <Badge className={`${statusColors[entry.status] || ""} border-0`}>
                      {entry.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {entry.sent_by ? "Manual" : "Automated"}
                  </TableCell>
                </TableRow>

                {isExpanded && (
                  <TableRow className="bg-muted/30 hover:bg-muted/30">
                    <TableCell colSpan={6} className="p-4">
                      <div className="space-y-4">
                        {/* Recipients Section */}
                        <div>
                          <div className="flex items-center gap-1.5 mb-2">
                            <Users className="h-4 w-4 text-primary" />
                            <span className="text-sm font-semibold text-foreground">
                              Recipients ({recipients.length || entry.recipients_count})
                            </span>
                          </div>
                          {recipients.length > 0 ? (
                            <div className="flex flex-wrap gap-1.5">
                              {recipients.map((email, i) => (
                                <Badge key={i} variant="outline" className="text-xs font-normal">
                                  {email}
                                </Badge>
                              ))}
                            </div>
                          ) : (
                            <p className="text-xs text-muted-foreground">No recipient list recorded.</p>
                          )}
                        </div>

                        {/* Email Content Section */}
                        <div>
                          <div className="flex items-center gap-1.5 mb-2">
                            <FileText className="h-4 w-4 text-primary" />
                            <span className="text-sm font-semibold text-foreground">
                              Email Content
                            </span>
                          </div>
                          {entry.email_content ? (
                            <div className="border rounded-md bg-white overflow-auto max-h-[500px]">
                              <iframe
                                srcDoc={entry.email_content}
                                className="w-full min-h-[420px] border-0"
                                title={`Email content ${entry.id}`}
                                sandbox=""
                              />
                            </div>
                          ) : (
                            <div className="rounded-md border border-dashed p-3 text-xs text-muted-foreground">
                              No stored email snapshot is available for this run. New previews and sends will be saved here.
                            </div>
                          )}
                        </div>

                        {/* Details Section */}
                        <div>
                          <div className="flex items-center gap-1.5 mb-2">
                            <Mail className="h-4 w-4 text-primary" />
                            <span className="text-sm font-semibold text-foreground">
                              Response Details
                            </span>
                          </div>
                          {details.error ? (
                            <div className="bg-destructive/10 text-destructive text-xs rounded-md p-3">
                              <strong>Error:</strong> {details.error}
                            </div>
                          ) : details.message ? (
                            <div className="text-xs text-muted-foreground space-y-1">
                              <p><strong>Message:</strong> {details.message}</p>
                              {details.total_sent !== undefined && (
                                <p><strong>Total sent:</strong> {details.total_sent}</p>
                              )}
                              {details.recipients_count !== undefined && (
                                <p><strong>Recipients count:</strong> {details.recipients_count}</p>
                              )}
                              {details.chapters_count !== undefined && (
                                <p><strong>Chapters covered:</strong> {details.chapters_count}</p>
                              )}
                            </div>
                          ) : details.raw_response ? (
                            <pre className="text-xs bg-muted rounded-md p-3 overflow-x-auto whitespace-pre-wrap">
                              {details.raw_response}
                            </pre>
                          ) : Object.keys(details).length > 0 ? (
                            <pre className="text-xs bg-muted rounded-md p-3 overflow-x-auto whitespace-pre-wrap">
                              {JSON.stringify(details, null, 2)}
                            </pre>
                          ) : (
                            <p className="text-xs text-muted-foreground">No details recorded.</p>
                          )}
                        </div>
                      </div>
                    </TableCell>
                  </TableRow>
                )}
              </React.Fragment>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
};

export default SendHistoryTable;
