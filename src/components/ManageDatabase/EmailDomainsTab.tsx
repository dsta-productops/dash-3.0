// @ts-nocheck
import React, { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Trash2, Plus, Globe, Pencil } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';

interface EmailDomain {
  id: string;
  domain: string;
  description: string | null;
  created_at: string;
  allowed_roles: string[];
}

const ALL_ROLES = [
  { value: 'user_di', label: 'User (DI)', description: 'Regular DI user view — can see assigned projects, test results, and notifications for their projects, for both DSTA and DSTA-IWF in DI & UX Team' },
  { value: 'uxsc', label: 'UXSC', description: 'UX Steering Committee — can manage projects, chapters, nominal roll, create surveys, and access all project data.' },
  { value: 'superadmin', label: 'Super Admin', description: 'Full administrative access — includes all UXSC permissions plus managing notifications, email domains, and user roles.' },
  { value: 'dsta_user', label: 'DSTA User', description: 'DSTA user view — same permissions as User but with the green-themed Non-DI UI and DSTA User badge, for DSTA staff who are not in DI & UX.' },
  { value: 'user_non_di', label: 'User (non-DI)', description: 'Non-DI user view — same permissions as User but with a distinct green-themed UI and Non-DI badge, for DSTA staff who are not in DI & UX Team' },
  { value: 'user_vendor', label: 'User (Vendor)', description: 'Vendor user view — same permissions as User but with a distinct teal-themed UI, for non-DSTA vendors who are not in DI & UX Team' },
];

const EmailDomainsTab: React.FC = () => {
  const [domains, setDomains] = useState<EmailDomain[]>([]);
  const [newDomain, setNewDomain] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newRoles, setNewRoles] = useState<string[]>(['user_di']);
  const [loading, setLoading] = useState(false);

  // Modal state
  const [editingDomain, setEditingDomain] = useState<EmailDomain | null>(null);
  const [editRoles, setEditRoles] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  const fetchDomains = async () => {
    const { data } = await supabase
      .from('allowed_email_domains')
      .select('*')
      .order('created_at', { ascending: true });
    if (data) setDomains(data);
  };

  useEffect(() => { fetchDomains(); }, []);

  const handleAdd = async () => {
    const domain = newDomain.trim().toLowerCase();
    if (!domain) { toast.error('Domain is required'); return; }
    if (!domain.includes('.')) {
      toast.error('Please enter a valid domain (e.g., example.com)');
      return;
    }
    if (newRoles.length === 0) {
      toast.error('Select at least one allowed role');
      return;
    }

    setLoading(true);
    const { error } = await supabase
      .from('allowed_email_domains')
      .insert({ domain, description: newDescription.trim() || null, allowed_roles: newRoles });

    if (error) {
      toast.error(error.message.includes('duplicate') ? 'Domain already exists' : error.message);
    } else {
      toast.success(`Added @${domain}`);
      setNewDomain('');
      setNewDescription('');
      setNewRoles(['user_di']);
      fetchDomains();
    }
    setLoading(false);
  };

  const handleDelete = async (id: string, domain: string) => {
    if (!confirm(`Remove @${domain} from allowed domains?`)) return;
    const { error } = await supabase.from('allowed_email_domains').delete().eq('id', id);
    if (error) {
      toast.error('Failed to delete domain');
    } else {
      toast.success(`Removed @${domain}`);
      fetchDomains();
    }
  };

  const openEditModal = (domain: EmailDomain) => {
    setEditingDomain(domain);
    setEditRoles([...(domain.allowed_roles || ['user_di'])]);
  };

  const handleSaveRoles = async () => {
    if (!editingDomain) return;
    if (editRoles.length === 0) {
      toast.error('At least one role must be selected');
      return;
    }

    setSaving(true);
    const { error } = await supabase
      .from('allowed_email_domains')
      .update({ allowed_roles: editRoles })
      .eq('id', editingDomain.id);

    if (error) {
      toast.error('Failed to update roles');
    } else {
      toast.success(`Updated roles for @${editingDomain.domain}`);
      setDomains(prev => prev.map(d => d.id === editingDomain.id ? { ...d, allowed_roles: editRoles } : d));
      setEditingDomain(null);
    }
    setSaving(false);
  };

  const toggleNewRole = (role: string) => {
    setNewRoles(prev =>
      prev.includes(role) ? prev.filter(r => r !== role) : [...prev, role]
    );
  };

  const toggleEditRole = (role: string) => {
    setEditRoles(prev =>
      prev.includes(role) ? prev.filter(r => r !== role) : [...prev, role]
    );
  };

  const getRoleLabel = (role: string) => {
    return ALL_ROLES.find(r => r.value === role)?.label || role;
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-foreground">Allowed Email Domains</h2>
        <p className="text-sm text-muted-foreground">
          Users can only verify secondary emails from these domains. Control which roles each domain can access.
        </p>
      </div>

      <div className="flex gap-3 items-end flex-wrap">
        <div className="flex-1 min-w-[180px]">
          <label className="text-sm font-medium mb-1 block">Domain</label>
          <Input
            placeholder="example.gov.sg"
            value={newDomain}
            onChange={(e) => setNewDomain(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
          />
        </div>
        <div className="flex-1 min-w-[180px]">
          <label className="text-sm font-medium mb-1 block">Description (optional)</label>
          <Input
            placeholder="Organisation name"
            value={newDescription}
            onChange={(e) => setNewDescription(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
          />
        </div>
        <div className="min-w-[200px]">
          <label className="text-sm font-medium mb-1 block">Allowed Roles</label>
          <div className="flex flex-wrap gap-3">
            {ALL_ROLES.map(role => (
              <label key={role.value} className="flex items-center gap-1.5 text-sm cursor-pointer">
                <Checkbox
                  checked={newRoles.includes(role.value)}
                  onCheckedChange={() => toggleNewRole(role.value)}
                />
                {role.label}
              </label>
            ))}
          </div>
        </div>
        <Button onClick={handleAdd} disabled={loading} className="shrink-0">
          <Plus className="w-4 h-4 mr-1" /> Add
        </Button>
      </div>

      <div className="border rounded-lg overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Domain</TableHead>
              <TableHead>Description</TableHead>
              <TableHead>Allowed Roles</TableHead>
              <TableHead>Added</TableHead>
              <TableHead className="w-24">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {domains.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center text-muted-foreground py-8">
                  <Globe className="w-8 h-8 mx-auto mb-2 opacity-40" />
                  No domains configured
                </TableCell>
              </TableRow>
            ) : (
              domains.map((d) => (
                <TableRow key={d.id}>
                  <TableCell className="font-medium">@{d.domain}</TableCell>
                  <TableCell className="text-muted-foreground">{d.description || '—'}</TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1.5">
                      {(d.allowed_roles || []).map(role => (
                        <Badge key={role} variant="secondary" className="text-xs font-normal">
                          {getRoleLabel(role)}
                        </Badge>
                      ))}
                    </div>
                  </TableCell>
                  <TableCell className="text-muted-foreground text-sm">
                    {new Date(d.created_at).toLocaleDateString()}
                  </TableCell>
                  <TableCell>
                    <div className="flex gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => openEditModal(d)}
                        className="text-muted-foreground hover:text-foreground"
                      >
                        <Pencil className="w-4 h-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleDelete(d.id, d.domain)}
                        className="text-destructive hover:text-destructive"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Edit Roles Modal */}
      <Dialog open={!!editingDomain} onOpenChange={(open) => !open && setEditingDomain(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Allowed Roles for @{editingDomain?.domain}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <p className="text-sm text-muted-foreground">
              Select which roles users from this domain can be assigned:
            </p>
            {ALL_ROLES.map(role => (
              <label key={role.value} className="flex items-start gap-3 cursor-pointer p-3 rounded-lg border hover:bg-muted/50 transition-colors">
                <Checkbox
                  checked={editRoles.includes(role.value)}
                  onCheckedChange={() => toggleEditRole(role.value)}
                  className="mt-0.5"
                />
                <div>
                  <span className="text-sm font-medium">{role.label}</span>
                  <p className="text-xs text-muted-foreground mt-0.5">{role.description}</p>
                </div>
              </label>
            ))}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingDomain(null)}>Cancel</Button>
            <Button onClick={handleSaveRoles} disabled={saving || editRoles.length === 0}>
              {saving ? 'Saving...' : 'Save Changes'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default EmailDomainsTab;
