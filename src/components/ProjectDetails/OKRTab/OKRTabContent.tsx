// @ts-nocheck
import React, { useState } from "react";
import { Objective, OkrStatus, ConfidenceLevel } from "@/services/okrService";
import { useOkr } from "../hooks/useOkr";
import { ChevronDown, ChevronRight, MoreVertical, Plus, Edit, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { OKRStatusBadge } from "./OKRStatusBadge";
import { OKRModal } from "./OKRModal";
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from "@/components/ui/table";
import DeleteConfirmationModal from "@/components/ManageDatabase/DeleteConfirmationModal";
import { format } from "date-fns";
import SortIcon from "@/components/ui/SortIcon";
interface OKRTabContentProps {
  projectId: string;
}
const OKRTabContent: React.FC<OKRTabContentProps> = ({
  projectId
}) => {
  const {
    objectives,
    teamMembers,
    isLoading,
    isProcessing,
    modalOpen,
    setModalOpen,
    formValues,
    editingObjective,
    expandedObjectives,
    handleOpenModal,
    handleFormChange,
    handleKeyResultChange,
    addKeyResult,
    removeKeyResult,
    handleSubmit,
    handleDelete,
    toggleExpand,
    sortObjectives
  } = useOkr(projectId);
  const [deleteModal, setDeleteModal] = useState<{
    isOpen: boolean;
    objectiveId: string | null;
  }>({
    isOpen: false,
    objectiveId: null
  });
  const [sortConfig, setSortConfig] = useState<{
    key: 'due_date';
    direction: 'asc' | 'desc' | null;
  }>({
    key: 'due_date',
    direction: null
  });
  const handleSort = () => {
    const direction = sortConfig.direction === 'asc' ? 'desc' : sortConfig.direction === 'desc' ? null : 'asc';
    setSortConfig({
      key: 'due_date',
      direction
    });
    if (direction) {
      sortObjectives('due_date', direction);
    }
  };
  const formatDueDate = (dueDate: string | null) => {
    if (!dueDate) return "Not set";
    return format(new Date(dueDate), "dd MMM yyyy");
  };
  const confirmDelete = (objectiveId: string) => {
    setDeleteModal({
      isOpen: true,
      objectiveId
    });
  };
  const handleConfirmDelete = async () => {
    if (deleteModal.objectiveId) {
      await handleDelete(deleteModal.objectiveId);
      setDeleteModal({
        isOpen: false,
        objectiveId: null
      });
    }
  };
  if (isLoading) {
    return <div className="space-y-4 p-4">
        {Array(3).fill(null).map((_, i) => <div key={i} className="bg-white rounded-lg border border-gray-200 p-4">
            <Skeleton className="h-6 w-3/4 mb-2" />
            <Skeleton className="h-4 w-1/4 mb-4" />
            <div className="space-y-2">
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-full" />
            </div>
          </div>)}
      </div>;
  }
  return <div className="space-y-6">
      {/* Header with "Add Objective" button */}
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold">Objective and Key Results</h2>
        <Button onClick={() => handleOpenModal()} variant="link" scrollToTop={false} className="flex items-center gap-1 text-blue-600 font-normal text-sm bg-transparent hover:bg-gray-200">
          <Plus className="h-4 w-4" /> Add Objective
        </Button>
      </div>

      {/* Objectives list */}
      {objectives.length === 0 ? <div className="bg-white rounded-lg border border-gray-200 p-8 text-center">
          <h3 className="text-lg font-medium text-gray-600 mb-4">No objectives yet</h3>
          <p className="text-gray-500 mb-6">Create your first objective to track your progress</p>
          
        </div> : <div className="bg-white rounded-lg border border-gray-200">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[35%] bg-gray-200 font-semibold">OKRs</TableHead>
                  <TableHead onClick={handleSort} className="w-28 cursor-pointer bg-gray-200">
                    <div className="flex items-center font-semibold">
                      Due
                      <SortIcon active={sortConfig.direction !== null} />
                    </div>
                  </TableHead>
                  <TableHead className="w-32 bg-gray-200 font-semibold">Status</TableHead>
                  <TableHead className="w-24 bg-gray-200 font-semibold">Confidence</TableHead>
                  <TableHead className="w-44 bg-gray-200 font-semibold">Owner</TableHead>
                  <TableHead className="w-[5%] bg-gray-200"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {objectives.map(objective => <React.Fragment key={objective.id}>
                    <TableRow className="hover:bg-gray-50 cursor-pointer">
                      <TableCell className="py-3" onClick={() => toggleExpand(objective.id)}>
                        <div className="flex items-center">
                          {expandedObjectives.includes(objective.id) ? <ChevronDown className="h-5 w-5 text-gray-500 mr-2" /> : <ChevronRight className="h-5 w-5 text-gray-500 mr-2" />}
                          <span className="font-medium text-left">{objective.title}</span>
                        </div>
                      </TableCell>
                      <TableCell onClick={() => toggleExpand(objective.id)} className="text-left">
                        {formatDueDate(objective.due_date)}
                      </TableCell>
                      <TableCell onClick={() => toggleExpand(objective.id)} className="text-left">
                        <OKRStatusBadge status={objective.status} />
                      </TableCell>
                      <TableCell onClick={() => toggleExpand(objective.id)} className="text-left">
                        <span className="capitalize">{objective.confidence}</span>
                      </TableCell>
                      <TableCell onClick={() => toggleExpand(objective.id)} className="text-left text-s w-60">
                        {objective.owner ? objective.owner.name : '-'}
                      </TableCell>
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="sm" className="h-8 w-8 p-0" scrollToTop={false}>
                              <MoreVertical className="h-4 w-4" />
                              <span className="sr-only">Open menu</span>
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => handleOpenModal(objective)}>
                              <Edit className="h-4 w-4 mr-2" /> Edit
                            </DropdownMenuItem>
                            <DropdownMenuItem className="text-red-600" onClick={() => confirmDelete(objective.id)}>
                              <Trash2 className="h-4 w-4 mr-2" /> Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                    
                    {/* Key Results */}
                    {expandedObjectives.includes(objective.id) && objective.key_results && objective.key_results.map(kr => <TableRow key={kr.id} className="bg-gray-50">
                          <TableCell className="py-2 pl-16 text-left bg-gray-50">
                            <span className="text-gray-700 text-left text-sm">{kr.title}</span>
                          </TableCell>
                          <TableCell className="text-left bg-gray-50">
                            {formatDueDate(kr.due_date)}
                          </TableCell>
                          <TableCell className="text-left bg-gray-50">
                            <OKRStatusBadge status={kr.status} />
                          </TableCell>
                          <TableCell className="text-left bg-gray-50">
                            <span className="capitalize">{kr.confidence}</span>
                          </TableCell>
                          <TableCell className="text-left bg-gray-50 text-s">
                            {kr.owner ? kr.owner.name : '-'}
                          </TableCell>
                          <TableCell className="bg-gray-50"></TableCell>
                        </TableRow>)}
                  </React.Fragment>)}
              </TableBody>
            </Table>
          </div>}

      {/* OKR Modal */}
      <OKRModal open={modalOpen} onOpenChange={setModalOpen} teamMembers={teamMembers} formValues={formValues} isEditing={!!editingObjective} isProcessing={isProcessing} onSubmit={handleSubmit} onFormChange={handleFormChange} onKeyResultChange={handleKeyResultChange} onAddKeyResult={addKeyResult} onRemoveKeyResult={removeKeyResult} />
      
      {/* Delete Confirmation Modal */}
      <DeleteConfirmationModal isOpen={deleteModal.isOpen} onClose={() => setDeleteModal({
      isOpen: false,
      objectiveId: null
    })} onConfirm={handleConfirmDelete} isLoading={isProcessing} itemType="objective" />
    </div>;
};
export default OKRTabContent;