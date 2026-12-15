import { useRef, useState, type ChangeEvent, type DragEvent, type JSX } from 'react';
import { AlertTriangle, Code2, Loader2, Upload } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { ASN1Panel } from './ASN1Panel';

const ACCEPTED_FILES = '.pem,.der,.cer,.crt,.p7m,.p7s,.b64';

export interface ASN1InputTabProps {
  value: string;
  onValueChange: (value: string) => void;
  onDecodeText: () => void;
  onDecodeFile: (file: File) => void;
  isLoading: boolean;
  error: string;
  wantHex: boolean;
  onWantHexChange: (value: boolean) => void;
  wantDef: boolean;
  onWantDefChange: (value: boolean) => void;
}

const hasFiles = (event: DragEvent) => Array.from(event.dataTransfer?.types ?? []).includes('Files');

export function ASN1InputTab({
  value,
  onValueChange,
  onDecodeText,
  onDecodeFile,
  isLoading,
  error,
  wantHex,
  onWantHexChange,
  wantDef,
  onWantDefChange,
}: Readonly<ASN1InputTabProps>): JSX.Element {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // Reset so picking the same file again still fires a change event.
    event.target.value = '';
    if (file && !isLoading) onDecodeFile(file);
  };

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    if (!hasFiles(event)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
    setIsDragging(true);
  };

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setIsDragging(false);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    setIsDragging(false);
    const file = event.dataTransfer?.files?.[0];
    if (!file) return;
    // Taken even while a file is being read, so the browser does not open it; that drop is just ignored.
    event.preventDefault();
    if (!isLoading) onDecodeFile(file);
  };

  return (
    <div className="space-y-6 py-6">
      <div onDragOver={handleDragOver} onDragLeave={handleDragLeave} onDrop={handleDrop}>
        <ASN1Panel
          icon={Code2}
          title="ASN.1 data"
          description="Paste PEM, hex or Base64, or drop a file."
          className={cn('transition-shadow', isDragging && 'ring-2 ring-primary/40')}
          actions={
            <>
              {isLoading && (
                <span className="inline-flex h-6 items-center gap-1.5 px-2 text-xs text-muted-foreground">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Decoding...
                </span>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept={ACCEPTED_FILES}
                onChange={handleFileChange}
                className="hidden"
                aria-label="Upload file"
              />
              <Button variant="outline" size="sm" onClick={() => fileInputRef.current?.click()} disabled={isLoading}>
                <Upload className="h-4 w-4" />
                Upload file
              </Button>
            </>
          }
        >
          <Textarea
            value={value}
            onChange={event => onValueChange(event.target.value)}
            placeholder="-----BEGIN CERTIFICATE-----..."
            aria-label="ASN.1 data"
            spellCheck={false}
            className="h-[22rem] resize-none rounded-none border-0 bg-muted/10 font-mono text-xs leading-relaxed focus-visible:ring-0 focus-visible:ring-offset-0"
          />
        </ASN1Panel>
      </div>

      <div className="grid grid-cols-1 gap-10 lg:grid-cols-3">
        <div>
          <p className="font-semibold">Options</p>
          <p className="mt-1 text-sm text-muted-foreground">Configure how the data is decoded and displayed.</p>
        </div>
        <div className="space-y-4 lg:col-span-2">
          <div className="flex items-center gap-2">
            <Switch id="asn1-want-hex" checked={wantHex} onCheckedChange={onWantHexChange} />
            <Label htmlFor="asn1-want-hex">Show hex dump</Label>
          </div>
          <div className="flex items-center gap-2">
            <Switch id="asn1-want-def" checked={wantDef} onCheckedChange={onWantDefChange} />
            <Label htmlFor="asn1-want-def">Detect the type and name its fields</Label>
          </div>

          <Button onClick={onDecodeText} disabled={isLoading || !value.trim()}>
            {isLoading && <Loader2 className="h-4 w-4 animate-spin" />}
            Decode
          </Button>
        </div>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>Decoding error</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
    </div>
  );
}
