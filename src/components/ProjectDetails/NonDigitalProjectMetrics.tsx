// @ts-nocheck
import React, { useState, useEffect } from "react";
import { Project } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Plus, Edit, Trash2, MoreVertical, X } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { CalendarIcon } from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
interface CustomMetricInput {
  id: string;
  name: string;
  value: string;
}
interface CustomScorecard {
  id: string;
  title: string;
  description?: string;
  test_sessions?: number;
  users_engaged?: number;
  last_tested?: string;
  custom_metrics?: Record<string, string>;
}
interface NonDigitalProjectMetricsProps {
  project: Project;
}
const NonDigitalProjectMetrics: React.FC<NonDigitalProjectMetricsProps> = ({
  project
}) => {
  const [scorecards, setScorecards] = useState<CustomScorecard[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingScorecard, setEditingScorecard] = useState<CustomScorecard | null>(null);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    test_sessions: '',
    users_engaged: '',
    last_tested: undefined as Date | undefined
  });
  const [customMetrics, setCustomMetrics] = useState<CustomMetricInput[]>([{
    id: '1',
    name: '',
    value: ''
  }]);
  useEffect(() => {
    fetchScorecards();
  }, [project.id]);
  const fetchScorecards = async () => {
    try {
      const {
        data,
        error
      } = await supabase.from('scorecards').select('*').eq('project_id', project.id).order('created_at', {
        ascending: false
      });
      if (error) throw error;
      const scorecardData = data?.map(item => ({
        id: item.id,
        title: item.title,
        description: item.description || '',
        test_sessions: item.test_sessions,
        users_engaged: item.users_engaged,
        last_tested: item.last_tested,
        custom_metrics: item.custom_metrics || {}
      })) || [];
      setScorecards(scorecardData);
    } catch (error) {
      console.error('Error fetching scorecards:', error);
      toast.error('Failed to load scorecards');
    }
  };
  const addCustomMetric = () => {
    setCustomMetrics([...customMetrics, {
      id: Date.now().toString(),
      name: '',
      value: ''
    }]);
  };
  const removeCustomMetric = (id: string) => {
    if (customMetrics.length > 1) {
      setCustomMetrics(customMetrics.filter(metric => metric.id !== id));
    }
  };
  const updateCustomMetric = (id: string, field: 'name' | 'value', value: string) => {
    setCustomMetrics(customMetrics.map(metric => metric.id === id ? {
      ...metric,
      [field]: value
    } : metric));
  };
  const resetForm = () => {
    setFormData({
      title: '',
      description: '',
      test_sessions: '',
      users_engaged: '',
      last_tested: undefined
    });
    setCustomMetrics([{
      id: '1',
      name: '',
      value: ''
    }]);
  };
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const customMetricsObject = customMetrics.reduce((acc, metric) => {
        if (metric.name && metric.value) {
          acc[metric.name] = metric.value;
        }
        return acc;
      }, {} as Record<string, string>);
      const scorecardData = {
        title: formData.title,
        description: formData.description,
        test_sessions: formData.test_sessions ? parseInt(formData.test_sessions) : null,
        users_engaged: formData.users_engaged ? parseInt(formData.users_engaged) : null,
        last_tested: formData.last_tested ? formData.last_tested.toISOString() : null,
        custom_metrics: customMetricsObject
      };
      if (editingScorecard) {
        // Update existing scorecard
        const {
          error
        } = await supabase.from('scorecards').update(scorecardData).eq('id', editingScorecard.id);
        if (error) throw error;
        toast.success('Scorecard updated successfully');
      } else {
        // Create new scorecard
        const {
          error
        } = await supabase.from('scorecards').insert({
          project_id: project.id,
          ...scorecardData
        });
        if (error) throw error;
        toast.success('Scorecard added successfully');
      }
      setModalOpen(false);
      setEditingScorecard(null);
      resetForm();
      fetchScorecards();
    } catch (error) {
      console.error('Error saving scorecard:', error);
      toast.error('Failed to save scorecard');
    }
  };
  const handleEdit = (scorecard: CustomScorecard) => {
    setEditingScorecard(scorecard);
    setFormData({
      title: scorecard.title,
      description: scorecard.description || '',
      test_sessions: scorecard.test_sessions?.toString() || '',
      users_engaged: scorecard.users_engaged?.toString() || '',
      last_tested: scorecard.last_tested ? new Date(scorecard.last_tested) : undefined
    });
    const metrics = scorecard.custom_metrics || {};
    const metricsArray = Object.entries(metrics).map(([name, value], index) => ({
      id: index.toString(),
      name,
      value
    }));
    setCustomMetrics(metricsArray.length > 0 ? metricsArray : [{
      id: '1',
      name: '',
      value: ''
    }]);
    setModalOpen(true);
  };
  const handleDelete = async (id: string) => {
    try {
      const {
        error
      } = await supabase.from('scorecards').delete().eq('id', id);
      if (error) throw error;
      toast.success('Scorecard deleted successfully');
      fetchScorecards();
    } catch (error) {
      console.error('Error deleting scorecard:', error);
      toast.error('Failed to delete scorecard');
    }
  };
  const formatDate = (dateString: string | null) => {
    if (!dateString) return "Never";
    const date = new Date(dateString);
    return date.toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric"
    });
  };
  return <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-xl font-semibold text-neutral-900">Custom Scorecards</h2>
        <Button onClick={() => {
        resetForm();
        setModalOpen(true);
      }} className="text-blue-600 font-normal text-sm bg-transparent hover:bg-gray-200">
          <Plus className="h-4 w-4" />
          Add Scorecard
        </Button>
      </div>

      {/* Horizontal Cards Layout */}
      <div className="space-y-4">
        {scorecards.map(scorecard => <div key={scorecard.id} className="bg-white border border-gray-200 rounded-lg p-6">
            <div className="flex justify-between items-start mb-4">
              <div className="flex-1">
                <h3 className="text-lg font-semibold text-neutral-900">{scorecard.title}</h3>
                {scorecard.description && <p className="text-neutral-600 mt-1 text-sm font-medium">{scorecard.description}</p>}
                <p className="text-sm text-gray-500 mt-1">
                  {scorecard.test_sessions !== null && scorecard.test_sessions !== undefined && <span>{scorecard.test_sessions} test session(s) • </span>}
                  {scorecard.users_engaged !== null && scorecard.users_engaged !== undefined && <span>{scorecard.users_engaged} users engaged • </span>}
                  Last tested: {formatDate(scorecard.last_tested)}
                </p>
              </div>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" className="h-8 w-8">
                    <MoreVertical className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={() => handleEdit(scorecard)}>
                    <Edit className="mr-2 h-4 w-4" />
                    Edit
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => handleDelete(scorecard.id)} className="text-red-600">
                    <Trash2 className="mr-2 h-4 w-4" />
                    Delete
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>

            {/* Custom Metrics Grid - Display all metrics with wrapping */}
            {scorecard.custom_metrics && Object.keys(scorecard.custom_metrics).length > 0 && <div className="flex flex-wrap gap-x-8 gap-y-4">
                {Object.entries(scorecard.custom_metrics).map(([name, value]) => <div key={name} className="min-w-0">
                    <p className="text-sm text-gray-500 mb-1">{name}</p>
                    <p className="font-semibold text-lg">{value}</p>
                  </div>)}
              </div>}
          </div>)}

        {scorecards.length === 0 && <div className="text-center py-12 border border-gray-200 rounded-lg bg-white">
            <p className="mb-4 text-gray-600 font-medium text-base">No scorecards added yet</p>
            
          </div>}
      </div>

      {/* Add/Edit Scorecard Modal */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="sm:max-w-[500px] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingScorecard ? 'Edit Scorecard' : 'Add New Scorecard'}
            </DialogTitle>
          </DialogHeader>
          
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="title">Title</Label>
              <Input id="title" value={formData.title} onChange={e => setFormData({
              ...formData,
              title: e.target.value
            })} placeholder="Enter scorecard title" required />
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">Description (Optional)</Label>
              <Textarea id="description" value={formData.description} onChange={e => setFormData({
              ...formData,
              description: e.target.value
            })} placeholder="Enter description" rows={3} />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="test_sessions">Test Sessions</Label>
                <Input id="test_sessions" type="number" value={formData.test_sessions} onChange={e => setFormData({
                ...formData,
                test_sessions: e.target.value
              })} placeholder="Number of sessions" />
              </div>

              <div className="space-y-2">
                <Label htmlFor="users_engaged">Users Engaged</Label>
                <Input id="users_engaged" type="number" value={formData.users_engaged} onChange={e => setFormData({
                ...formData,
                users_engaged: e.target.value
              })} placeholder="Number of users" />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Last Tested On</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" className={cn("w-full justify-start text-left font-normal", !formData.last_tested && "text-muted-foreground")}>
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {formData.last_tested ? format(formData.last_tested, "PPP") : <span>Pick a date</span>}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar mode="single" selected={formData.last_tested} onSelect={date => setFormData({
                  ...formData,
                  last_tested: date
                })} initialFocus className="pointer-events-auto" />
                </PopoverContent>
              </Popover>
            </div>

            <div className="space-y-2">
              <Label>Custom Metrics</Label>
              {customMetrics.map((metric, index) => <div key={metric.id} className="flex gap-2 items-center">
                  <Input placeholder="Metric name" value={metric.name} onChange={e => updateCustomMetric(metric.id, 'name', e.target.value)} />
                  <Input placeholder="Value" value={metric.value} onChange={e => updateCustomMetric(metric.id, 'value', e.target.value)} />
                  {customMetrics.length > 1 && <Button type="button" variant="ghost" size="icon" onClick={() => removeCustomMetric(metric.id)}>
                      <X className="h-4 w-4" />
                    </Button>}
                </div>)}
              <Button type="button" variant="outline" onClick={addCustomMetric} className="w-full  text-blue-600 bg-white font-normal text-sm hover:bg-gray-200 border-blue-600 hover:text-blue-600">
                <Plus className="h-4 w-4 mr-2" />
                Add Custom Metric
              </Button>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">
                {editingScorecard ? 'Update' : 'Add'} Scorecard
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>;
};
export default NonDigitalProjectMetrics;