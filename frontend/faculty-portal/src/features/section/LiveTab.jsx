import React, { useState } from 'react';
import { Button, EntityFormModal, LiveSessionsList, useAction, useAuth } from '@ulms/shared-ui';
import { content } from '../../api/faculty';

export default function LiveTab({ sectionId }) {
  const { user } = useAuth();
  const [creating, setCreating] = useState(false);
  const invalidate = [['content', 'live', sectionId]];
  const schedule = useAction(content.scheduleLive, { invalidate, success: 'Live session scheduled', onSuccess: () => setCreating(false) });
  const end = useAction(content.endLive, { invalidate, success: 'Session ended' });
  return (
    <div className="space-y-4">
      <div className="flex justify-end"><Button onClick={() => setCreating(true)}>Schedule live session</Button></div>
      <LiveSessionsList sectionId={sectionId} canEnd={(s) => s.hostId === user?.id} onEnd={(s) => end.mutate(s._id)} />
      <EntityFormModal
        open={creating}
        onClose={() => setCreating(false)}
        title="Schedule a live session"
        loading={schedule.isPending}
        submitLabel="Schedule"
        fields={[
          { name: 'title', label: 'Title', required: true, full: true },
          { name: 'startTime', label: 'Starts', type: 'datetime', required: true },
          { name: 'endTime', label: 'Ends', type: 'datetime', required: true, validate: (v, all) => (v && all.startTime && new Date(v) <= new Date(all.startTime) ? 'Must be after the start' : null) },
          { name: 'meetingLink', label: 'Meeting link', full: true, placeholder: 'https://…', hint: 'Leave empty to generate one automatically.', validate: (v) => (v && !/^https?:\/\//.test(v) ? 'Enter a full https:// link' : null) },
          { name: 'description', label: 'Description', type: 'textarea' },
        ]}
        onSubmit={(v) => schedule.mutate({ sectionId, ...v, startTime: new Date(v.startTime).toISOString(), endTime: new Date(v.endTime).toISOString() })}
      />
    </div>
  );
}
