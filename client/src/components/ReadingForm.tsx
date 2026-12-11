import { useState, type FormEvent } from 'react';
import { slots, type ReadingInput, type Slot } from '../model';
import { errorMessage } from '../services/api';

export function ReadingForm({
  initial,
  today,
  occupied = [],
  onSave,
  onCancel,
}: {
  initial: { date: string; slot?: Slot; value?: number };
  today: string;
  occupied?: Slot[];
  onSave: (input: ReadingInput) => Promise<void>;
  onCancel: () => void;
}) {
  const [date, setDate] = useState(initial.date);
  const [slot, setSlot] = useState<Slot>(
    initial.slot ??
      slots.find(({ key }) => !occupied.includes(key))?.key ??
      slots[0].key,
  );
  const [value, setValue] = useState(initial.value?.toString() ?? '');
  const [error, setError] = useState('');
  const [field, setField] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const number = Number(value);
    const validation =
      !/^\d{4}-\d{2}-\d{2}$/.test(date) || date < '0002-01-01'
        ? ['date', 'Please enter a valid date.']
        : date > today
          ? ['date', 'Date cannot be in the future.']
          : !value.trim()
            ? ['value', 'Please enter a glucose value.']
            : !Number.isInteger(number)
              ? [
                  'value',
                  'Value must be a whole number between 40 and 600 mg/dl.',
                ]
              : number < 40 || number > 600
                ? ['value', 'Value must be between 40 and 600 mg/dl.']
                : null;

    if (validation) {
      setField(validation[0]);
      setError(validation[1]);
      return;
    }
    setField('');
    setError('');
    setBusy(true);
    try {
      await onSave({ date, slot, value: number });
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="form-stack" onSubmit={submit} noValidate>
      <label>
        Date
        <input
          type="date"
          value={date}
          min="0002-01-01"
          max={today}
          onChange={(event) => setDate(event.target.value)}
          required
          aria-invalid={field === 'date'}
          aria-describedby={field === 'date' ? 'reading-error' : undefined}
        />
      </label>
      <label>
        Time slot
        <select
          value={slot}
          onChange={(event) => setSlot(event.target.value as Slot)}
        >
          {slots.map(({ key, label }) => (
            <option key={key} value={key}>
              {label}
              {date === initial.date && occupied.includes(key)
                ? ' · already logged'
                : ''}
            </option>
          ))}
        </select>
      </label>
      <label>
        Glucose value (mg/dl)
        <input
          type="number"
          inputMode="numeric"
          min="40"
          max="600"
          step="1"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder="40–600"
          required
          aria-invalid={field === 'value'}
          aria-describedby={field === 'value' ? 'reading-error' : undefined}
        />
      </label>
      {error && (
        <p id="reading-error" className="error-banner" role="alert">
          {error}
        </p>
      )}
      <div className="dialog-actions">
        <button
          type="button"
          data-dismiss
          className="secondary"
          onClick={onCancel}
          disabled={busy}
        >
          Cancel
        </button>
        <button type="submit" className="primary" disabled={busy}>
          {busy ? 'Saving…' : 'Save reading'}
        </button>
      </div>
    </form>
  );
}
