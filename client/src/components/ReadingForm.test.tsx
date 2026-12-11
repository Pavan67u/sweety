// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ReadingForm } from './ReadingForm';

afterEach(cleanup);
const date = '2026-10-15';

function setup(onSave = vi.fn(async () => {})) {
  const user = userEvent.setup();
  render(
    <ReadingForm
      initial={{ date }}
      today={date}
      onSave={onSave}
      onCancel={vi.fn()}
    />,
  );
  return { user, onSave, input: screen.getByRole('spinbutton') };
}

describe('ReadingForm', () => {
  it('shows required and whole-number errors without submitting', async () => {
    const { user, onSave, input } = setup();
    const button = screen.getByRole('button', { name: 'Save reading' });
    await user.click(button);
    expect(screen.getByRole('alert').textContent).toBe(
      'Please enter a glucose value.',
    );
    await user.type(input, '100.5');
    await user.click(button);
    expect(screen.getByRole('alert').textContent).toContain('whole number');
    expect(onSave).not.toHaveBeenCalled();
  });

  it('submits a numeric value, date and selected slot', async () => {
    const { user, onSave, input } = setup();
    await user.type(input, '124');
    await user.selectOptions(screen.getByRole('combobox'), 'AFTER_LUNCH');
    await user.click(screen.getByRole('button', { name: 'Save reading' }));
    expect(onSave).toHaveBeenCalledWith({
      date,
      slot: 'AFTER_LUNCH',
      value: 124,
    });
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('shows a loading state and blocks another submit while saving', async () => {
    let finish!: () => void;
    const onSave = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
    );
    const { user, input } = setup(onSave);
    await user.type(input, '110');
    await user.click(screen.getByRole('button', { name: 'Save reading' }));
    const loading = screen.getByRole<HTMLButtonElement>('button', {
      name: 'Saving…',
    });
    expect(loading.disabled).toBe(true);
    await user.click(loading);
    expect(onSave).toHaveBeenCalledTimes(1);
    finish();
    expect(
      await screen.findByRole('button', { name: 'Save reading' }),
    ).toBeTruthy();
  });
});
