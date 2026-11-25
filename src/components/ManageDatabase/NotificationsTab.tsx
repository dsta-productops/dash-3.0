// @ts-nocheck
import React, { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";
import CreateNotificationModal from "@/components/Notifications/CreateNotificationModal";
import DeleteConfirmationModal from "@/components/ManageDatabase/DeleteConfirmationModal";

const NotificationsTab = () => {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingNotification, setEditingNotification] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const fetchNotifications = async () => {
    setLoading(true);
    const { data, error } = await supabase.from("announcements").select("*").neq("category", "project").order("created_at", { ascending: false });
    if (!error && data) setNotifications(data);
    setLoading(false);
  };

  useEffect(() => { fetchNotifications(); }, []);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    const { error } = await supabase.from("announcements").delete().eq("id", deleteTarget.id);
    if (error) { toast.error("Failed to delete notification"); }
    else { toast.success("Notification deleted"); fetchNotifications(); }
    setDeleteTarget(null);
  };

  return (
    <div>
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-lg font-semibold">Notifications</h2>
        <Button onClick={() => { setEditingNotification(null); setModalOpen(true); }} className="flex items-center gap-2 text-blue-600 bg-transparent hover:bg-gray-200 hover:text-blue-800">
          <Plus className="h-4" /> New Notification
        </Button>
      </div>

      {loading ? (
        <p className="text-sm text-muted-foreground">Loading...</p>
      ) : notifications.length === 0 ? (
        <p className="text-sm text-muted-foreground">No notifications yet.</p>
      ) : (
        <div className="border rounded-lg overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Title</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Date</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {notifications.map((a) => (
                <TableRow key={a.id}>
                  <TableCell className="font-medium">{a.title}</TableCell>
                  <TableCell>
                    <Badge variant={a.is_published ? "default" : "secondary"} className={a.is_published ? "bg-green-100 text-green-800 border-green-200" : ""}>
                      {a.is_published ? "Published" : "Draft"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">{format(new Date(a.created_at), "dd MMM yyyy")}</TableCell>
                  <TableCell className="text-right">
                    <Button variant="ghost" size="sm" onClick={() => { setEditingNotification(a); setModalOpen(true); }}><Pencil className="h-4 w-4" /></Button>
                    <Button variant="ghost" size="sm" onClick={() => setDeleteTarget(a)} className="text-destructive hover:text-destructive"><Trash2 className="h-4 w-4" /></Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <CreateNotificationModal open={modalOpen} onOpenChange={setModalOpen} announcement={editingNotification} onSaved={fetchNotifications} />
      <DeleteConfirmationModal isOpen={!!deleteTarget} onClose={() => setDeleteTarget(null)} onConfirm={handleDelete} title="Delete Notification" description={`Are you sure you want to delete "${deleteTarget?.title}"? This action cannot be undone.`} />
    </div>
  );
};

export default NotificationsTab;
