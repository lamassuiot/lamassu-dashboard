'use client';

import { Dialog, DialogContent } from '@/components/ui/dialog';
import { BackendStatusContent } from '@/components/shared/BackendStatusDialog';
import { DialogBrandHeader } from '@/components/shared/DialogBrandHeader';
import { VersionInfoContent } from '@/components/shared/VersionInfoDialog';
import type { VersionInfo } from '@/lib/version';

interface SystemInfoDialogProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  versionInfo: VersionInfo;
}

export function SystemInfoDialog({ isOpen, onOpenChange, versionInfo }: SystemInfoDialogProps) {
  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl max-h-[90vh] overflow-hidden p-0 gap-0 flex flex-col" showCloseButton={false}>
        <DialogBrandHeader
          title={versionInfo.appName}
          subtitle="System Information"
        />
        <div className="min-h-0 overflow-y-auto">
          <VersionInfoContent versionInfo={versionInfo} />
          <BackendStatusContent />
        </div>
      </DialogContent>
    </Dialog>
  );
}
