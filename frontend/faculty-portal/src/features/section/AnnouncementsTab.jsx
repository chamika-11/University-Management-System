import React, { useState } from 'react';
import { AnnouncementsFeed, Button, ConfirmDialog, EntityFormModal, useAction, useAuth } from '@ulms/shared-ui';
import { content } from '../../api/faculty';

export default function AnnouncementsTab({ sectionId, courseId }) {
  const { user } = useAuth();
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState(null);
  const invalidate = [['content', 'announcements', sectionId]];
  const create = useAction(content.createAnnouncement, { invalidate, success: 'Announcement posted. Students are notified.', onSuccess: () => setCreating(false) });
  const remove = useAction(content.deleteAnnouncement, { invalidate, success: 'Announcement deleted', onSuccess: () => setDeleting(null) });
  return (
    <div className="space-y-4">
      <div className="flex justify-end"><Button onClick={() => setCreating(true)}>New announcement</Button></div>
      <AnnouncementsFeed sectionId={sectionId} canDelete={(a) => a.authorId === user?.id} onDelete={setDeleting} />
      <EntityFormModal
        open={creating}
        onClose={() => setCreating(false)}
        title="New announcement"
        size="lg"
        submitLabel="Post"
        loading={create.isPending}
        fields={[
          { name: 'title', label: 'Title', required: true, full: true },
          { name: 'body', label: 'Message (Markdown)', type: 'textarea', required: true, rows: 8 },
          { name: 'isPinned', label: 'Pin to the top', type: 'checkbox' },
        ]}
        onSubmit={(v) => create.mutate({ sectionId, courseId, title: v.title, body: v.body, isPinned: !!v.isPinned })}
      />
      <ConfirmDialog open={!!deleting} title="Delete announcement?" message={deleting?.title} danger confirmLabel="Delete" loading={remove.isPending} onConfirm={() => remove.mutate(deleting._id)} onCancel={() => setDeleting(null)} />
    </div>
  );
}
