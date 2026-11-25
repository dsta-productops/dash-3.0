// @ts-nocheck
import React, { useState, useMemo } from "react";
import { getRoleLabel } from "@/lib/utils/roleLabel";
import { useNavigate } from "react-router-dom";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArrowUp, ArrowDown, MoreVertical, Plus } from "lucide-react";
import { NominalRollEntry } from "./useNominalRoll";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import EditNominalRollModal from "./EditNominalRollModal";
import AddNominalRollModal from "./AddNominalRollModal";
import { archiveNominalRollEntry, deleteNominalRollEntry } from "@/services/nominalRollService";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
interface NominalRollTableProps {
  data: NominalRollEntry[];
  isLoading: boolean;
  onRefetch: () => void;
}
type SortField = 'name' | null;
type SortOrder = 'asc' | 'desc';
const NominalRollTable: React.FC<NominalRollTableProps> = ({
  data,
  isLoading,
  onRefetch
}) => {
  const navigate = useNavigate();
  const { isSuperAdmin, canEdit } = useAuth();
  const [sortField, setSortField] = useState<SortField>('name');
  const [sortOrder, setSortOrder] = useState<SortOrder>('asc');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [appointmentFilter, setAppointmentFilter] = useState<string>('all');
  const [chapterFilter, setChapterFilter] = useState<string>('all');
  const [staffTypeFilter, setStaffTypeFilter] = useState<string>('all');
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [archiveDialogOpen, setArchiveDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedEntry, setSelectedEntry] = useState<NominalRollEntry | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const uniqueRoles = useMemo(() => {
    const roles = [...new Set(data.map(item => item.role))];
    return roles.sort();
  }, [data]);
  const uniqueChapters = useMemo(() => {
    const chapters = [...new Set(data.map(item => item.chapter))];
    return chapters.sort();
  }, [data]);
  const fixedAppointments = ['UXA', 'Senior UXA', 'Principal UXA', 'UXD', 'Senior UXD', 'UX Design Lead', 'Senior UX Design Manager', 'Head'];
  const handleSort = () => {
    setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
  };
  const filterByAppointment = (entry: NominalRollEntry, filter: string): boolean => {
    if (filter === 'all') return true;
    const appointment = entry.appointment.toLowerCase();
    switch (filter) {
      case 'Head':
        return appointment.includes('head');
      case 'Principal UXA':
        return appointment.includes('principal uxa');
      case 'Senior UX Design Manager':
        return appointment.includes('senior ux design manager');
      default:
        return entry.appointment === filter;
    }
  };
  const handleNameClick = (entry: NominalRollEntry) => {
    // Don't navigate if the person is from core chapter
    if (entry.chapter.toLowerCase() === 'core') {
      return;
    }
    navigate(`/staff/${entry.id}`);
  };
  const isClickable = (entry: NominalRollEntry) => {
    return entry.chapter.toLowerCase() !== 'core';
  };
  const handleEdit = (entry: NominalRollEntry) => {
    setSelectedEntry(entry);
    setEditModalOpen(true);
  };
  const handleArchiveClick = (entry: NominalRollEntry) => {
    setSelectedEntry(entry);
    setArchiveDialogOpen(true);
  };
  const handleDeleteClick = (entry: NominalRollEntry) => {
    setSelectedEntry(entry);
    setDeleteDialogOpen(true);
  };
  const handleArchive = async () => {
    if (!selectedEntry) return;
    setIsProcessing(true);
    try {
      const success = await archiveNominalRollEntry(selectedEntry.id);
      if (success) {
        toast.success("Entry archived successfully");
        onRefetch();
        setArchiveDialogOpen(false);
      } else {
        toast.error("Failed to archive entry");
      }
    } catch (error) {
      console.error("Archive error:", error);
      toast.error("Failed to archive entry");
    } finally {
      setIsProcessing(false);
    }
  };
  const handleDelete = async () => {
    if (!selectedEntry) return;
    setIsProcessing(true);
    try {
      await deleteNominalRollEntry(selectedEntry.id);
      toast.success("Member permanently deleted");
      onRefetch();
      setDeleteDialogOpen(false);
    } catch (error) {
      console.error("Delete error:", error);
      toast.error(error instanceof Error ? error.message : "Failed to delete member");
    } finally {
      setIsProcessing(false);
    }
  };
  const filteredAndSortedData = useMemo(() => {
    let filtered = [...data];
    if (staffTypeFilter !== 'all') {
      filtered = filtered.filter(item => item.staff_type === staffTypeFilter);
    }
    if (roleFilter !== 'all') {
      filtered = filtered.filter(item => item.role === roleFilter);
    }
    if (appointmentFilter !== 'all') {
      filtered = filtered.filter(item => filterByAppointment(item, appointmentFilter));
    }
    if (chapterFilter !== 'all') {
      filtered = filtered.filter(item => item.chapter === chapterFilter);
    }
    if (sortField === 'name') {
      filtered.sort((a, b) => {
        const comparison = a.name.localeCompare(b.name);
        return sortOrder === 'asc' ? comparison : -comparison;
      });
    }
    return filtered;
  }, [data, staffTypeFilter, roleFilter, appointmentFilter, chapterFilter, sortField, sortOrder]);
  return <div className="space-y-4">
      <div className="flex flex-wrap gap-4 mb-4 items-end">
         <div className="flex-1 flex flex-wrap gap-4">
          <div className="w-48">
             <label className="block text-sm font-medium mb-1 text-left text-gray-400">Staff Type</label>
            <Select value={staffTypeFilter} onValueChange={setStaffTypeFilter}>
              <SelectTrigger>
                <SelectValue placeholder="All Staff Types" />
              </SelectTrigger>
              <SelectContent className="bg-white">
                <SelectItem value="all">All Staff Types</SelectItem>
                <SelectItem value="dsta">DSTA</SelectItem>
                <SelectItem value="dsta_iwf">DSTA-IWF</SelectItem>
                {isSuperAdmin && (
                  <SelectItem value="dsta_iwf_non_di">DSTA-IWF (non-DI)</SelectItem>
                )}
              </SelectContent>
            </Select>
          </div>

          <div className="w-48">
            <label className="block text-sm font-medium mb-1 text-left text-gray-400">Role</label>
            <Select value={roleFilter} onValueChange={setRoleFilter}>
              <SelectTrigger>
                <SelectValue placeholder="All Roles" />
              </SelectTrigger>
              <SelectContent className="bg-white">
                <SelectItem value="all">All Roles</SelectItem>
                {uniqueRoles.map(role => <SelectItem key={role} value={role}>{role}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          <div className="w-48">
            <label className="block text-sm font-medium mb-1 text-left text-gray-400">Appointment</label>
            <Select value={appointmentFilter} onValueChange={setAppointmentFilter}>
              <SelectTrigger>
                <SelectValue placeholder="All Appointments" />
              </SelectTrigger>
              <SelectContent className="bg-white">
                <SelectItem value="all">All Appointments</SelectItem>
                {fixedAppointments.map(appointment => <SelectItem key={appointment} value={appointment}>{appointment}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          <div className="w-48">
            <label className="block text-sm font-medium mb-1 text-left text-gray-400">Chapter</label>
            <Select value={chapterFilter} onValueChange={setChapterFilter}>
              <SelectTrigger>
                <SelectValue placeholder="All Chapters" />
              </SelectTrigger>
              <SelectContent className="bg-white">
                <SelectItem value="all">All Chapters</SelectItem>
                {uniqueChapters.map(chapter => <SelectItem key={chapter} value={chapter}>{chapter}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>

        {canEdit && (
          <Button onClick={() => setAddModalOpen(true)} className="text-blue-600 font-normal text-sm hover:bg-gray-200 bg-transparent border-none hover:text-blue-800">
            <Plus className="h-4 w-4" />
            Add Member
          </Button>
        )}
      </div>

      <div className="bg-white rounded-md border overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead onClick={handleSort} className="cursor-pointer bg-gray-200">
                <div className="flex items-center gap-2 font-semibold">
                  Name
                  <span className="flex items-center justify-center w-6 h-6 rounded-full bg-blue-600 text-white text-sm">
                    {filteredAndSortedData.length}
                  </span>
                  {sortOrder === 'asc' ? <ArrowUp className="ml-1 h-4 w-4" /> : <ArrowDown className="ml-1 h-4 w-4" />}
                </div>
              </TableHead>
              <TableHead className="bg-gray-200 font-semibold min-w-[140px] whitespace-nowrap">Staff Type</TableHead>
              <TableHead className="bg-gray-200 font-semibold">Role</TableHead>
              <TableHead className="bg-gray-200 font-semibold">Appointment</TableHead>
              <TableHead className="bg-gray-200 font-semibold">Chapter</TableHead>
              <TableHead className="bg-gray-200 font-semibold">Active Projects Assigned</TableHead>
              <TableHead className="bg-gray-200 font-semibold w-[50px]"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? <TableRow>
                <TableCell colSpan={7} className="text-center py-10">
                  Loading nominal roll data...
                </TableCell>
              </TableRow> : filteredAndSortedData.length > 0 ? filteredAndSortedData.map(entry => <TableRow key={entry.id}>
                  <TableCell className="text-left">
                    {isClickable(entry) ? <button onClick={() => handleNameClick(entry)} className="text-blue-600 hover:text-blue-800 hover:underline cursor-pointer text-left">
                        {entry.name}
                      </button> : <span>{entry.name}</span>}
                  </TableCell>
                  <TableCell className="text-left">
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium whitespace-nowrap ${
                      entry.staff_type === 'dsta_iwf' ? 'bg-purple-100 text-purple-800' : 
                      entry.staff_type === 'dsta_iwf_non_di' ? 'bg-orange-100 text-orange-800' : 
                      'bg-blue-100 text-blue-800'
                    }`}>
                      {entry.staff_type === 'dsta_iwf' ? 'DSTA-IWF' : 
                       entry.staff_type === 'dsta_iwf_non_di' ? 'DSTA-IWF (non-DI)' : 'DSTA'}
                    </span>
                  </TableCell>
                  <TableCell className="text-left">{getRoleLabel(entry.role, entry.staff_type, entry.appointment)}</TableCell>
                  <TableCell className="text-left">{entry.appointment}</TableCell>
                  <TableCell className="text-left">{entry.chapter}</TableCell>
                  <TableCell className="text-left">
                    {entry.assignedProjects && entry.assignedProjects.length > 0 ? entry.assignedProjects.join(', ') : '-'}
                  </TableCell>
                  <TableCell className="text-right">
                    {canEdit && (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                            <MoreVertical className="h-4 w-4 text-gray-600" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="bg-white z-50">
                          <DropdownMenuItem onClick={() => handleEdit(entry)}>
                            Edit
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleArchiveClick(entry)} className="text-red-600">
                            Archive
                          </DropdownMenuItem>
                          {isSuperAdmin && (
                            <DropdownMenuItem onClick={() => handleDeleteClick(entry)} className="text-red-600 font-semibold">
                              Delete Permanently
                            </DropdownMenuItem>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                  </TableCell>
              </TableRow>) : <TableRow>
                <TableCell colSpan={7} className="text-center py-10">
                  No nominal roll entries found.
                </TableCell>
              </TableRow>}
          </TableBody>
        </Table>
      </div>

      {data.length > 0 && filteredAndSortedData.length === 0 && <div className="text-center py-4 text-gray-500">
          No results match your filter criteria. Try adjusting your filters.
        </div>}

      <EditNominalRollModal open={editModalOpen} onOpenChange={setEditModalOpen} onEntryUpdated={onRefetch} entry={selectedEntry} />

      <AddNominalRollModal open={addModalOpen} onOpenChange={setAddModalOpen} onEntryAdded={onRefetch} />

      <AlertDialog open={archiveDialogOpen} onOpenChange={setArchiveDialogOpen}>
        <AlertDialogContent className="bg-white">
          <AlertDialogHeader>
            <AlertDialogTitle>Archive Entry</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to archive {selectedEntry?.name}? This entry will be removed from the list.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isProcessing}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleArchive} disabled={isProcessing} className="bg-red-600 hover:bg-red-700">
              {isProcessing ? "Archiving..." : "Archive"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent className="bg-white">
          <AlertDialogHeader>
            <AlertDialogTitle>Permanently Delete Member</AlertDialogTitle>
            <AlertDialogDescription className="space-y-2">
              <p>Are you sure you want to permanently delete <strong>{selectedEntry?.name}</strong>?</p>
              <p className="text-red-600 font-medium">This action cannot be undone. The following will be removed:</p>
              <ul className="list-disc list-inside text-sm text-muted-foreground">
                <li>Nominal roll entry</li>
                <li>All project assignments</li>
                <li>User account, profile, and roles (if linked)</li>
              </ul>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isProcessing}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} disabled={isProcessing} className="bg-red-600 hover:bg-red-700">
              {isProcessing ? "Deleting..." : "Delete Permanently"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>;
};
export default NominalRollTable;