import { describe, it, expect } from 'vitest';
import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { ComboboxInput, type ComboboxOption } from './ComboboxInput';

const OPTIONS: ComboboxOption[] = [
  { value: 'sub', description: 'Subject identifier' },
  { value: 'email', description: 'Email address' },
  { value: 'groups', description: 'Group memberships' },
];

function Harness({ initial = '' }: { initial?: string }) {
  const [value, setValue] = useState(initial);
  return (
    <>
      <ComboboxInput
        aria-label="Claim"
        value={value}
        onValueChange={setValue}
        options={OPTIONS}
        customValueHint={(typed) => `Custom claim ${typed}`}
      />
      <output data-testid="value">{value}</output>
    </>
  );
}

const input = () => screen.getByRole('combobox', { name: 'Claim' });
const optionLabels = () => screen.queryAllByRole('option').map((option) => option.textContent);

describe('ComboboxInput', () => {
  it('shows every suggestion on focus', () => {
    render(<Harness />);
    fireEvent.focus(input());

    expect(input()).toHaveAttribute('aria-expanded', 'true');
    expect(optionLabels()).toEqual(['subSubject identifier', 'emailEmail address', 'groupsGroup memberships']);
  });

  it('filters suggestions while typing', () => {
    render(<Harness />);
    fireEvent.focus(input());
    fireEvent.change(input(), { target: { value: 'grou' } });

    expect(optionLabels()).toEqual(['groupsGroup memberships']);
  });

  it('fills the input when a suggestion is clicked', () => {
    render(<Harness />);
    fireEvent.focus(input());
    fireEvent.click(screen.getByRole('option', { name: /email/ }));

    expect(screen.getByTestId('value')).toHaveTextContent('email');
    expect(input()).toHaveAttribute('aria-expanded', 'false');
  });

  it('selects with the keyboard', () => {
    render(<Harness />);
    fireEvent.focus(input());
    fireEvent.keyDown(input(), { key: 'ArrowDown' });
    fireEvent.keyDown(input(), { key: 'ArrowDown' });

    expect(input()).toHaveAttribute('aria-activedescendant', screen.getByRole('option', { name: /email/ }).id);

    fireEvent.keyDown(input(), { key: 'Enter' });
    expect(screen.getByTestId('value')).toHaveTextContent('email');
  });

  it('keeps a custom value that matches no suggestion', () => {
    render(<Harness />);
    fireEvent.focus(input());
    fireEvent.change(input(), { target: { value: 'tenant_id' } });

    expect(optionLabels()).toEqual([]);
    expect(screen.getByText('Custom claim tenant_id')).toBeInTheDocument();

    fireEvent.keyDown(input(), { key: 'Enter' });
    expect(screen.getByTestId('value')).toHaveTextContent('tenant_id');
  });

  it('closes on Escape without changing the value', () => {
    render(<Harness initial="sub" />);
    fireEvent.focus(input());
    fireEvent.keyDown(input(), { key: 'Escape' });

    expect(input()).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByTestId('value')).toHaveTextContent('sub');
  });
});
