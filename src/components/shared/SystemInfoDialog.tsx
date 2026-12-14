'use client';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger, pageTabsListClass, pageTabsTriggerClass } from '@/components/ui/tabs';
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
          action={
            <Badge className="border-header-foreground/20 bg-header-foreground/5 font-mono text-header-foreground">
              v{versionInfo.version}
            </Badge>
          }
        />
        <Tabs defaultValue="version" className="gap-0 min-h-0">
          <TabsList className={`${pageTabsListClass} border-b px-1`}>
            <TabsTrigger value="version" className={pageTabsTriggerClass}>Version Info</TabsTrigger>
            <TabsTrigger value="backend" className={pageTabsTriggerClass}>Backend Services</TabsTrigger>
          </TabsList>
          <div className="overflow-y-auto">
            <TabsContent value="version" className="mt-0">
              <div className="px-5 pt-4">
                <Badge variant={versionInfo.isDirty ? 'warning' : 'success'} dot>
                  {versionInfo.isDirty ? 'Dirty' : 'Clean'}
                </Badge>
              </div>
              <VersionInfoContent versionInfo={versionInfo} />
            </TabsContent>
            <TabsContent value="backend" className="mt-0">
              <BackendStatusContent />
            </TabsContent>
          </div>
        </Tabs>
        <div className="border-t bg-muted/20 px-5 py-3 flex items-center justify-between">
          <span className="text-xs text-muted-foreground/60 font-mono">lamassu-pki · {versionInfo.shortCommit}</span>
          <DialogClose asChild><Button variant="secondary" size="sm">Close</Button></DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}
