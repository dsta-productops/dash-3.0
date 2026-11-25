// @ts-nocheck
import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { MoreVertical, Loader2 } from 'lucide-react';

const PREDEFINED_REASONS = [
  'PMT deferred or declined testing',
  'No access to target users',
  'Workflow or process does not support testing at the moment',
  'Project not ready for testing',
];

interface RemarkDropdownProps {
  currentReason: string | null;
  remarkBy?: string | null;
  onSave: (reason: string) => Promise<void>;
  onClear: () => Promise<void>;
  saving?: boolean;
}

const RemarkDropdown: React.FC<RemarkDropdownProps> = ({ currentReason, remarkBy, onSave, onClear, saving = false }) => {
  const [popoverOpen, setPopoverOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedReason, setSelectedReason] = useState<string>('');
  const [otherInput, setOtherInput] = useState('');

  const isOnHold = currentReason && currentReason.trim() !== '';

  const handleAddOrEdit = () => {
    setPopoverOpen(false);
    // Pre-select current reason if editing
    if (isOnHold) {
      if (currentReason.startsWith('Others: ')) {
        setSelectedReason('others');
        setOtherInput(currentReason.replace('Others: ', ''));
      } else if (PREDEFINED_REASONS.includes(currentReason)) {
        setSelectedReason(currentReason);
        setOtherInput('');
      } else {
        setSelectedReason('others');
        setOtherInput(currentReason);
      }
    } else {
      setSelectedReason('');
      setOtherInput('');
    }
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!selectedReason) return;
    const reason = selectedReason === 'others' ? `Others: ${otherInput.trim()}` : selectedReason;
    if (selectedReason === 'others' && !otherInput.trim()) return;
    setModalOpen(false);
    await onSave(reason);
  };

  const handleClear = async () => {
    setPopoverOpen(false);
    await onClear();
  };

  const canSave = selectedReason && (selectedReason !== 'others' || otherInput.trim());

  return (
    <div className="flex items-start gap-2">
      <div className="flex-1 min-w-0">
        {isOnHold ? (
          <div>
            <span className="text-sm text-muted-foreground whitespace-normal break-words">{currentReason}</span>
            {remarkBy && (
              <div className="mt-1">
                <span className="inline-block text-[10px] leading-tight bg-muted text-muted-foreground rounded-full px-1.5 py-px">{remarkBy}</span>
              </div>
            )}
          </div>
        ) : (
          <span className="text-sm text-muted-foreground">-</span>
        )}
      </div>
      <Popover open={popoverOpen} onOpenChange={setPopoverOpen}>
        <PopoverTrigger asChild>
          <Button size="sm" variant="ghost" className="h-6 w-6 p-0">
            <MoreVertical className="h-4 w-4" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-44 p-2" align="end">
          <div className="flex flex-col gap-1">
            {isOnHold ? (
              <>
                <Button size="sm" variant="ghost" className="justify-start text-sm h-8 px-2 whitespace-nowrap" onClick={handleAddOrEdit}>
                  Edit remarks
                </Button>
                <Button size="sm" variant="ghost" className="justify-start text-sm h-8 px-2 text-red-600 hover:text-red-700 whitespace-nowrap" onClick={handleClear}>
                  Remove remarks
                </Button>
              </>
            ) : (
              <Button size="sm" variant="ghost" className="justify-start text-sm h-8 px-2 whitespace-nowrap" onClick={handleAddOrEdit}>
                Add remarks
              </Button>
            )}
          </div>
        </PopoverContent>
      </Popover>

      <Dialog open={modalOpen} onOpenChange={(open) => {
        setModalOpen(open);
        if (!open) {
          setSelectedReason('');
          setOtherInput('');
        }
      }}>
        <DialogContent className="sm:max-w-md min-h-[300px] flex flex-col">
          <DialogHeader>
            <DialogTitle>{isOnHold ? 'Edit Remarks' : 'Add Remarks'}</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-4 mt-2">
            <Select value={selectedReason} onValueChange={(val) => {
              setSelectedReason(val);
              if (val !== 'others') setOtherInput('');
            }}>
              <SelectTrigger>
                <SelectValue placeholder="Select a reason" />
              </SelectTrigger>
              <SelectContent>
                {PREDEFINED_REASONS.map((reason, idx) => (
                  <SelectItem key={idx} value={reason}>
                    {reason}
                  </SelectItem>
                ))}
                <SelectItem value="others">Others (specify)</SelectItem>
              </SelectContent>
            </Select>

            {selectedReason === 'others' && (
              <Input
                value={otherInput}
                onChange={(e) => setOtherInput(e.target.value)}
                placeholder="Specify reason..."
                autoFocus
              />
            )}
          </div>
          <DialogFooter className="mt-auto">
            <Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button onClick={handleSave} disabled={saving || !canSave}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : null}
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default RemarkDropdown;
