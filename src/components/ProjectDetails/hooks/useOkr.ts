
// @ts-nocheck

import { useState, useEffect } from 'react';
import { Objective, ObjectiveFormData, fetchObjectives, createObjective, updateObjective, deleteObjective, OkrStatus, ConfidenceLevel, fetchTeamMembers, TeamMember } from '@/services/okrService';
import { toast } from 'sonner';

export const useOkr = (projectId: string) => {
  const [objectives, setObjectives] = useState<Objective[]>([]);
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isProcessing, setIsProcessing] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingObjective, setEditingObjective] = useState<Objective | null>(null);
  const [expandedObjectives, setExpandedObjectives] = useState<string[]>([]);
  const [formValues, setFormValues] = useState<ObjectiveFormData>({
    title: '',
    dueDate: null,
    status: 'on track',
    confidence: 'medium',
    ownerId: null,
    key_results: []
  });

  const loadObjectives = async () => {
    setIsLoading(true);
    try {
      const data = await fetchObjectives(projectId);
      setObjectives(data);
      
      // Load team members
      const members = await fetchTeamMembers();
      setTeamMembers(members);
    } catch (error) {
      console.error('Error loading objectives:', error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadObjectives();
  }, [projectId]);

  const handleOpenModal = (objective?: Objective) => {
    if (objective) {
      setEditingObjective(objective);
      setFormValues({
        title: objective.title,
        dueDate: objective.due_date ? new Date(objective.due_date) : null,
        status: objective.status,
        confidence: objective.confidence,
        ownerId: objective.owner_id,
        key_results: objective.key_results?.map(kr => ({
          id: kr.id,
          title: kr.title,
          dueDate: kr.due_date ? new Date(kr.due_date) : null,
          status: kr.status,
          confidence: kr.confidence,
          ownerId: kr.owner_id
        })) || []
      });
    } else {
      setEditingObjective(null);
      setFormValues({
        title: '',
        dueDate: null,
        status: 'on track',
        confidence: 'medium',
        ownerId: null,
        key_results: []
      });
    }
    setModalOpen(true);
  };

  const handleFormChange = (field: keyof ObjectiveFormData, value: any) => {
    setFormValues(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const handleKeyResultChange = (index: number, field: string, value: any) => {
    setFormValues(prev => ({
      ...prev,
      key_results: prev.key_results.map((kr, i) => 
        i === index ? { ...kr, [field]: value } : kr
      )
    }));
  };

  const addKeyResult = () => {
    setFormValues(prev => ({
      ...prev,
      key_results: [
        ...prev.key_results,
        {
          title: '',
          dueDate: null,
          status: 'on track' as OkrStatus,
          confidence: 'medium' as ConfidenceLevel,
          ownerId: null
        }
      ]
    }));
  };

  const removeKeyResult = (index: number) => {
    setFormValues(prev => ({
      ...prev,
      key_results: prev.key_results.filter((_, i) => i !== index)
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Validate required fields
    if (!formValues.title.trim()) {
      toast.error('Please enter an objective title');
      return;
    }
    
    if (!formValues.dueDate) {
      toast.error('Please select a due date for the objective');
      return;
    }
    
    if (!formValues.ownerId) {
      toast.error('Please select an owner for the objective');
      return;
    }
    
    // Validate key results if any exist
    for (let i = 0; i < formValues.key_results.length; i++) {
      const kr = formValues.key_results[i];
      if (!kr.title.trim()) {
        toast.error(`Please enter a title for Key Result ${i + 1}`);
        return;
      }
      if (!kr.dueDate) {
        toast.error(`Please select a due date for Key Result ${i + 1}`);
        return;
      }
      if (!kr.ownerId) {
        toast.error(`Please select an owner for Key Result ${i + 1}`);
        return;
      }
    }
    
    setIsProcessing(true);

    try {
      let success = false;
      if (editingObjective) {
        success = await updateObjective(editingObjective.id, formValues);
      } else {
        success = await createObjective(projectId, formValues);
      }

      if (success) {
        setModalOpen(false);
        setEditingObjective(null);
        await loadObjectives();
      }
    } catch (error) {
      console.error('Error submitting objective:', error);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDelete = async (objectiveId: string) => {
    setIsProcessing(true);
    try {
      const success = await deleteObjective(objectiveId);
      if (success) {
        await loadObjectives();
      }
    } catch (error) {
      console.error('Error deleting objective:', error);
    } finally {
      setIsProcessing(false);
    }
  };

  const toggleExpand = (objectiveId: string) => {
    setExpandedObjectives(prev => 
      prev.includes(objectiveId)
        ? prev.filter(id => id !== objectiveId)
        : [...prev, objectiveId]
    );
  };

  const sortObjectives = (key: 'due_date', direction: 'asc' | 'desc') => {
    const sorted = [...objectives].sort((a, b) => {
      const aValue = a[key];
      const bValue = b[key];
      
      if (!aValue && !bValue) return 0;
      if (!aValue) return direction === 'asc' ? 1 : -1;
      if (!bValue) return direction === 'asc' ? -1 : 1;
      
      const comparison = new Date(aValue).getTime() - new Date(bValue).getTime();
      return direction === 'asc' ? comparison : -comparison;
    });
    
    setObjectives(sorted);
  };

  return {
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
  };
};
