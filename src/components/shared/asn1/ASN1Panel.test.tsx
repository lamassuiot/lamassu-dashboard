import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { FileText } from 'lucide-react';
import { ASN1Panel } from './ASN1Panel';

describe('ASN1Panel', () => {
  it('renders title, description, actions and children', () => {
    render(
      <ASN1Panel icon={FileText} title="ASN.1 data" description="Paste data" actions={<button>Upload</button>}>
        body
      </ASN1Panel>,
    );
    expect(screen.getByText('ASN.1 data')).toBeInTheDocument();
    expect(screen.getByText('Paste data')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Upload' })).toBeInTheDocument();
    expect(screen.getByText('body')).toBeInTheDocument();
  });
});
