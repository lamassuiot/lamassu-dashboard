/** Colour helpers shared by the ASN.1 structure tree, hex dump and colour legend. */

const NEUTRAL = 'text-foreground';

export interface TagDecomposition {
  binary: string;
  class: string;
  constructed: boolean;
  tagNumber: number;
  classColor: string;
  constructedColor: string;
  tagColor: string;
}

/** Splits an identifier octet (hex) into class, constructed bit and tag number. */
export function decomposeTagByte(hexValue: string): TagDecomposition {
  const decimal = Number.parseInt(hexValue, 16);
  const classBits = (decimal >> 6) & 0x03;
  const constructedBit = (decimal >> 5) & 0x01;
  const classNames = ['Universal', 'Application', 'Context', 'Private'];
  const classColors = [
    'text-green-600 dark:text-green-400',
    'text-blue-600 dark:text-blue-400',
    'text-purple-600 dark:text-purple-400',
    'text-red-600 dark:text-red-400',
  ];

  return {
    binary: decimal.toString(2).padStart(8, '0'),
    class: classNames[classBits],
    constructed: constructedBit === 1,
    tagNumber: decimal & 0x1f,
    classColor: classColors[classBits],
    constructedColor: constructedBit === 1 ? 'text-orange-600 dark:text-orange-400' : 'text-muted-foreground',
    tagColor: 'text-indigo-600 dark:text-indigo-400',
  };
}

/** Text colour for an ASN.1 type name in the structure tree. */
export function getTypeColor(type: string, colorsEnabled: boolean): string {
  if (!colorsEnabled) return NEUTRAL;

  switch (type) {
    case 'SEQUENCE':
    case 'SET':
      return 'text-blue-600 dark:text-blue-400';
    case 'OBJECT IDENTIFIER':
      return 'text-green-600 dark:text-green-400';
    case 'INTEGER':
    case 'BIT STRING':
    case 'OCTET STRING':
      return 'text-orange-600 dark:text-orange-400';
    case 'UTF8String':
    case 'PrintableString':
    case 'IA5String':
    case 'VisibleString':
      return 'text-pink-600 dark:text-pink-400';
    case 'UTCTime':
    case 'GeneralizedTime':
      return 'text-cyan-600 dark:text-cyan-400';
    case 'NULL':
    case 'BOOLEAN':
      return 'text-red-600 dark:text-red-400';
    default:
      return 'text-indigo-600 dark:text-indigo-400';
  }
}

/** Highlight classes for a tag byte in the hex dump; '' for bytes that are not a known universal tag. */
export function getHexTagColor(hex: string, colorsEnabled: boolean): string {
  if (!colorsEnabled) return NEUTRAL;

  switch (hex.toUpperCase()) {
    case '30': // SEQUENCE
    case '31': // SET
      return 'text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950 font-semibold';
    case '06': // OBJECT IDENTIFIER
      return 'text-green-600 dark:text-green-400 bg-green-50 dark:bg-green-950 font-semibold';
    case '02': // INTEGER
      return 'text-orange-600 dark:text-orange-400 bg-orange-50 dark:bg-orange-950 font-semibold';
    case '03': // BIT STRING
      return 'text-orange-500 dark:text-orange-300 bg-orange-50 dark:bg-orange-950 font-semibold';
    case '04': // OCTET STRING
      return 'text-orange-700 dark:text-orange-500 bg-orange-50 dark:bg-orange-950 font-semibold';
    case '0C': // UTF8String
    case '13': // PrintableString
    case '16': // IA5String
    case '1A': // VisibleString
    case '1B': // GeneralString
    case '1C': // UniversalString
      return 'text-pink-600 dark:text-pink-400 bg-pink-50 dark:bg-pink-950 font-semibold';
    case '17': // UTCTime
    case '18': // GeneralizedTime
      return 'text-cyan-600 dark:text-cyan-400 bg-cyan-50 dark:bg-cyan-950 font-semibold';
    case '05': // NULL
      return 'text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950 font-semibold';
    case '01': // BOOLEAN
      return 'text-red-500 dark:text-red-300 bg-red-50 dark:bg-red-950 font-semibold';
    case '0A': // ENUMERATED
      return 'text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950 font-semibold';
    default:
      return '';
  }
}
