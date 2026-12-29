import { useState } from 'react';
import type { JobRecord } from '@/types/app';
import type { RoleWizardModalProps } from '../wizard/types';
import { InterviewCreatedModal } from './InterviewCreatedModal';
import { StudioModal } from './StudioFrame';

export function RoleWizardModal(props: RoleWizardModalProps) {
  if (!props.open) return null;
  return <PromptInterview {...props} />;
}
function PromptInterview({
  initialPreset,
  editingJob,
  onSaved,
  onClose,
  showCreatedSummary = true,
}: RoleWizardModalProps) {
  const [created, setCreated] = useState<JobRecord | null>(null);
  if (created)
    return (
      <InterviewCreatedModal
        job={created}
        onClose={() => {
          onClose();
          onSaved(created);
        }}
      />
    );
  return (
    <StudioModal
      mode="builder"
      preset={initialPreset}
      job={editingJob}
      onClose={onClose}
      onSaved={(job) => {
        if (!editingJob && showCreatedSummary) setCreated(job);
        else {
          onClose();
          onSaved(job);
        }
      }}
    />
  );
}
