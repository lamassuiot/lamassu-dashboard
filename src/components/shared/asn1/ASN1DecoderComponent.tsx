import { useState } from 'react';
import { Braces, Code2, Layers } from 'lucide-react';
import { BreadcrumbPage } from '@/components/shared/BreadcrumbPage';
import { Tabs, TabsContent, TabsList, TabsTrigger, pageTabsListClass, pageTabsTriggerClass } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';
import { useASN1Decoder } from './useASN1Decoder';
import { ASN1_TYPE_AUTO, ASN1_TYPE_NONE } from './asn1-decode';
import { ASN1InputTab } from './ASN1InputTab';
import { Asn1Viewer } from './Asn1Viewer';

type DecoderTab = 'input' | 'decoded';

/** /tools/asn1: paste or drop ASN.1 data on the Input tab, inspect it on the Decoded tab. */
const ASN1DecoderComponent: React.FC = () => {
  const { isLoading, error, bytes, wantHex, wantDef, setWantHex, setWantDef, decodeText, decodeFile } = useASN1Decoder();
  const [textAreaValue, setTextAreaValue] = useState('');
  const [activeTab, setActiveTab] = useState<DecoderTab>('input');
  // Bumped on every successful decode so the viewer starts fresh (auto-detected type, everything expanded).
  const [decodeCount, setDecodeCount] = useState(0);

  // Failures keep the user on Input, where the hook's `error` is shown.
  const runDecode = async (decode: () => Uint8Array | null | Promise<Uint8Array | null>): Promise<void> => {
    if (!(await decode())) return;
    setDecodeCount(count => count + 1);
    setActiveTab('decoded');
  };

  return (
    <BreadcrumbPage items={[{ label: 'Home', href: '/' }, { label: 'Tools' }, { label: 'ASN.1 Decoder' }]} className="space-y-5 pb-8">
      <div className="w-full space-y-6 pb-8">
        <div className="flex items-start gap-3">
          <div className="shrink-0 rounded-md bg-primary/10 p-1.5">
            <Braces className="h-8 w-8 text-primary" />
          </div>
          <div>
            <h1 className="font-headline text-2xl font-semibold">ASN.1 Decoder</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Decode and inspect ASN.1 structures from PEM, DER, hex or Base64 data: certificates, CSRs, CRLs, CMS and CMP messages.
            </p>
          </div>
        </div>

        <Tabs value={activeTab} onValueChange={value => setActiveTab(value as DecoderTab)} className="w-full">
          <div className="overflow-x-auto overflow-y-hidden border-b">
            <TabsList className={cn(pageTabsListClass, 'min-w-max')}>
              <TabsTrigger value="input" className={pageTabsTriggerClass}>
                <Code2 className="h-4 w-4" />
                Input
              </TabsTrigger>
              <TabsTrigger value="decoded" className={pageTabsTriggerClass} disabled={!bytes}>
                <Layers className="h-4 w-4" />
                Decoded
              </TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="input" className="mt-0">
            <ASN1InputTab
              value={textAreaValue}
              onValueChange={setTextAreaValue}
              onDecodeText={() => {
                if (textAreaValue.trim()) void runDecode(() => decodeText(textAreaValue));
              }}
              onDecodeFile={file => void runDecode(() => decodeFile(file))}
              isLoading={isLoading}
              error={error}
              wantHex={wantHex}
              onWantHexChange={setWantHex}
              wantDef={wantDef}
              onWantDefChange={setWantDef}
            />
          </TabsContent>

          <TabsContent value="decoded" className="mt-0">
            {bytes && (
              <Asn1Viewer
                key={decodeCount}
                data={bytes}
                defaultType={wantDef ? ASN1_TYPE_AUTO : ASN1_TYPE_NONE}
                showHexDump={wantHex}
                showBase64
                className="py-6"
              />
            )}
          </TabsContent>
        </Tabs>
      </div>
    </BreadcrumbPage>
  );
};

export default ASN1DecoderComponent;
