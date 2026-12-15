import type { JSX } from 'react';
import { Info } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';
import { decomposeTagByte, getHexTagColor } from './asn1-colors';

interface ASN1ColorLegendProps {
  advancedMode: boolean;
  onAdvancedModeChange: (value: boolean) => void;
}

const TAG_GROUPS: { title: string; tags: [hex: string, name: string][] }[] = [
  { title: 'Structural types', tags: [['30', 'SEQUENCE'], ['31', 'SET']] },
  { title: 'Data types', tags: [['02', 'INTEGER'], ['03', 'BIT STRING'], ['04', 'OCTET STRING'], ['06', 'OID'], ['0A', 'ENUMERATED']] },
  { title: 'String types', tags: [['0C', 'UTF8String'], ['13', 'PrintableString'], ['16', 'IA5String']] },
  { title: 'Time types', tags: [['17', 'UTCTime'], ['18', 'GeneralizedTime']] },
  { title: 'Simple types', tags: [['01', 'BOOLEAN'], ['05', 'NULL']] },
];

const BIT_LEGEND = [
  { swatch: 'bg-green-200 dark:bg-green-800', label: 'Class (bits 7-6)' },
  { swatch: 'bg-orange-200 dark:bg-orange-800', label: 'Constructed (bit 5)' },
  { swatch: 'bg-indigo-200 dark:bg-indigo-800', label: 'Tag number (bits 4-0)' },
];

function TagEntry({ hex, name, advanced }: Readonly<{ hex: string; name: string; advanced: boolean }>): JSX.Element {
  const colorClass = getHexTagColor(hex, true);

  if (!advanced) {
    return <span className={cn('inline-flex items-center rounded px-1 font-mono', colorClass)}>{hex} {name}</span>;
  }

  const decomposed = decomposeTagByte(hex);
  return (
    <div className="rounded-md border bg-muted/40 p-2">
      <div className={cn('mb-1 inline-flex rounded px-1 font-mono', colorClass)}>{hex} {name}</div>
      <div className="space-y-1 font-mono">
        <div>Binary: <span className="font-semibold">{decomposed.binary}</span></div>
        <div className="grid grid-cols-3 gap-2">
          <div className={decomposed.classColor}>Class: {decomposed.class}</div>
          <div className={decomposed.constructedColor}>{decomposed.constructed ? 'Constructed' : 'Primitive'}</div>
          <div className={decomposed.tagColor}>Tag: {decomposed.tagNumber}</div>
        </div>
      </div>
    </div>
  );
}

/** "Legend" button that opens the ASN.1 colour legend; also hosts the advanced (bit decomposition) toggle. */
export function ASN1ColorLegend({ advancedMode, onAdvancedModeChange }: Readonly<ASN1ColorLegendProps>): JSX.Element {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm">
          <Info className="h-4 w-4" />
          Legend
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="max-h-[70vh] w-[28rem] max-w-[90vw] overflow-y-auto">
        <div className="space-y-3 text-xs">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-semibold">Color legend</p>
            <div className="flex items-center gap-2">
              <Switch id="asn1-advanced-mode" checked={advancedMode} onCheckedChange={onAdvancedModeChange} />
              <Label htmlFor="asn1-advanced-mode" className="text-xs">Advanced</Label>
            </div>
          </div>

          {advancedMode && (
            <div className="rounded-md bg-muted/40 p-2">
              <p className="mb-1.5 font-medium text-muted-foreground">Bit decomposition</p>
              <div className="flex flex-wrap gap-3">
                {BIT_LEGEND.map(({ swatch, label }) => (
                  <div key={label} className="flex items-center gap-1.5">
                    <span className={cn('h-3 w-3 rounded', swatch)} />
                    <span>{label}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {TAG_GROUPS.map(group => (
            <div key={group.title}>
              <p className="mb-1 font-medium text-muted-foreground">{group.title}</p>
              <div className={advancedMode ? 'space-y-2' : 'flex flex-wrap gap-1'}>
                {group.tags.map(([hex, name]) => (
                  <TagEntry key={hex} hex={hex} name={name} advanced={advancedMode} />
                ))}
              </div>
            </div>
          ))}

          <p className="text-muted-foreground">Only identifier (tag) bytes are coloured. Hover a byte or a tree row to highlight its whole element.</p>
        </div>
      </PopoverContent>
    </Popover>
  );
}
