import React from 'react';
import { ForumBoard, PageHeader } from '@ulms/shared-ui';

export default function ForumPage() {
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Community" title="Campus forum" description="Campus-wide discussion. Course discussions live in each section's Forum tab." />
      <ForumBoard title="All campus posts" />
    </div>
  );
}
