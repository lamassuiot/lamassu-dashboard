import React, { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { TagInput } from './TagInput';

function Controlled({ initial, onChange }: { initial: string[]; onChange?: (tags: string[]) => void }) {
  const [tags, setTags] = useState(initial);
  return <TagInput id="tags" value={tags} onChange={next => { setTags(next); onChange?.(next); }} />;
}

const badges = () => screen.queryAllByLabelText(/Press Backspace or Delete to remove it/).map(b => b.textContent);

describe('TagInput', () => {
  it('adds the typed value on Enter, once', () => {
    render(<Controlled initial={['a']} />);
    const input = screen.getByRole('textbox');
    fireEvent.change(input, { target: { value: ' b ' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    fireEvent.change(input, { target: { value: 'a' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(badges()).toEqual(['a', 'b']);
    expect(input).toHaveValue('');
  });

  it('removes the last badge with Backspace or Delete on an empty field, but not while typing', () => {
    render(<Controlled initial={['a', 'b', 'c']} />);
    const input = screen.getByRole('textbox');
    fireEvent.keyDown(input, { key: 'Backspace' });
    fireEvent.keyDown(input, { key: 'Delete' });
    expect(badges()).toEqual(['a']);

    fireEvent.change(input, { target: { value: 'x' } });
    fireEvent.keyDown(input, { key: 'Backspace' });
    expect(badges()).toEqual(['a']);
  });

  it('removes a focused badge with Delete, and a hovered one with its button', () => {
    const onChange = vi.fn();
    render(<Controlled initial={['a', 'b', 'c']} onChange={onChange} />);
    fireEvent.keyDown(screen.getByLabelText(/^b\. Press/), { key: 'Delete' });
    expect(badges()).toEqual(['a', 'c']);

    fireEvent.click(screen.getByRole('button', { name: 'Remove a' }));
    expect(badges()).toEqual(['c']);
    expect(onChange).toHaveBeenLastCalledWith(['c']);
  });
});
