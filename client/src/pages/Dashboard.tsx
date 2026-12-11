import { useEffect, useState } from 'react';
import {
  CalendarDays,
  Coffee,
  Droplet,
  LogOut,
  Moon,
  Pencil,
  Plus,
  Sun,
  Sunrise,
  Trash2,
} from 'lucide-react';
import { Brand } from '../components/Brand';
import { Modal } from '../components/Modal';
import { ReadingForm } from '../components/ReadingForm';
import { useAuth } from '../context/auth';
import {
  displayDate,
  slots,
  type DailyReport,
  type Period,
  type Reading,
  type ReadingInput,
  type Report,
  type Slot,
  type User,
} from '../model';
import { api, errorMessage } from '../services/api';

const slotIcons = [Sunrise, Coffee, Sun, Moon];
const periods: { key: Period; label: string }[] = [
  { key: 'daily', label: 'Daily' },
  { key: 'month-to-date', label: 'Month-to-date' },
  { key: 'monthly', label: 'Previous month' },
];

type Journal = {
  daily: DailyReport;
  todayCount: number;
  latest: Reading | undefined;
};
type Editor = { slot?: Slot; reading?: Reading };

function Stat({
  label,
  value,
  unit = 'mg/dl',
}: {
  label: string;
  value: string | number | null | undefined;
  unit?: string;
}) {
  return (
    <div className="stat">
      <dt>{label}</dt>
      <dd>
        {value ?? '—'}
        {value != null && unit && <small>{unit}</small>}
      </dd>
    </div>
  );
}

function DeleteForm({
  reading,
  onDelete,
  onCancel,
}: {
  reading: Reading;
  onDelete: () => Promise<void>;
  onCancel: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const label = slots.find(({ key }) => key === reading.slot)?.label;
  return (
    <>
      <p className="muted mt-2">
        Delete your {label} reading of {reading.value} mg/dl for{' '}
        {displayDate(reading.date)}?
      </p>
      {error && (
        <p role="alert" className="error-banner mt-4">
          {error}
        </p>
      )}
      <div className="dialog-actions mt-6">
        <button
          data-dismiss
          className="secondary"
          onClick={onCancel}
          disabled={busy}
        >
          Cancel
        </button>
        <button
          className="danger"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            setError('');
            try {
              await onDelete();
            } catch (failure) {
              setError(errorMessage(failure));
            } finally {
              setBusy(false);
            }
          }}
        >
          {busy ? 'Deleting…' : 'Delete reading'}
        </button>
      </div>
    </>
  );
}

export function Dashboard({ user }: { user: User }) {
  const { signOut } = useAuth();
  const [today, setToday] = useState('');
  const [timezone, setTimezone] = useState('');
  const [date, setDate] = useState('');
  const [period, setPeriod] = useState<Period>('daily');
  const [journal, setJournal] = useState<Journal>();
  const [periodReport, setPeriodReport] = useState<Report>();
  const [error, setError] = useState('');
  const [reportError, setReportError] = useState('');
  const [revision, setRevision] = useState(0);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [deleting, setDeleting] = useState<Reading | null>(null);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    const refresh = () => {
      api
        .meta(controller.signal)
        .then((result) => {
          setToday(result.today);
          setTimezone(result.timezone);
          setDate((current) =>
            current && current <= result.today ? current : result.today,
          );
        })
        .catch((failure) => {
          if (!controller.signal.aborted)
            setError((current) => current || errorMessage(failure));
        });
    };
    refresh();
    const timer = window.setInterval(refresh, 60_000);
    return () => {
      controller.abort();
      window.clearInterval(timer);
    };
  }, [revision]);

  useEffect(() => {
    if (!date || !today) return;
    const controller = new AbortController();
    const signal = controller.signal;
    const selected = api.daily(date, signal);
    void Promise.all([
      selected,
      date === today ? selected : api.daily(today, signal),
      api.readings(signal),
    ])
      .then(([daily, current, all]) => {
        if (!signal.aborted) {
          const latestDate = all[0]?.date;
          const latest = all
            .filter((reading) => reading.date === latestDate)
            .at(-1);
          setJournal({ daily, todayCount: current.count, latest });
          setError('');
        }
      })
      .catch((failure) => {
        if (!signal.aborted) setError(errorMessage(failure));
      });
    return () => controller.abort();
  }, [date, today, revision]);

  useEffect(() => {
    if (period === 'daily' || !date) return;
    const controller = new AbortController();
    api
      .report(period, date, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setPeriodReport(result);
      })
      .catch((failure) => {
        if (!controller.signal.aborted) setReportError(errorMessage(failure));
      });
    return () => controller.abort();
  }, [date, period, revision]);

  const daily = journal?.daily.from === date ? journal.daily : undefined;
  const report = period === 'daily' ? daily : periodReport;
  const average = daily?.average?.toFixed(1);
  const dailyReadings = daily?.readings ?? [];

  function reload(message = '') {
    setNotice(message);
    setError('');
    setReportError('');
    setJournal(undefined);
    setPeriodReport(undefined);
    setRevision((current) => current + 1);
  }

  async function save(input: ReadingInput) {
    await api.save(input, editor?.reading?.id);
    setDate(input.date);
    setEditor(null);
    reload(editor?.reading ? 'Reading updated.' : 'Reading saved.');
  }

  return (
    <div className="workspace">
      <header className="topbar">
        <div className="page-width topbar-inner">
          <Brand />
          <button className="quiet signout" onClick={signOut}>
            <LogOut aria-hidden /> Log out
          </button>
        </div>
      </header>
      <main className="page-width dashboard">
        <div className="heading-row">
          <div>
            <p className="muted">Welcome back, {user.name.split(/\s+/)[0]}</p>
            <h1>Glucose journal</h1>
          </div>
          <button
            type="button"
            className="primary"
            disabled={!date}
            onClick={() => {
              setNotice('');
              setEditor({});
            }}
          >
            <Plus aria-hidden /> Add reading
          </button>
        </div>
        <div aria-live="polite">
          {notice && <p className="notice">{notice}</p>}
        </div>
        {error && (
          <div className="error-banner" role="alert">
            {error}{' '}
            <button className="text-action" onClick={() => reload()}>
              Retry
            </button>
          </div>
        )}
        <section className="summary-layout" aria-label="Glucose overview">
          <div className="feature-card">
            <div className="feature-label">
              <Droplet aria-hidden /> Latest reading
            </div>
            <div className="feature-value">
              {journal?.latest?.value ?? '—'}
              {journal?.latest && <small>mg/dl</small>}
            </div>
            <p>
              {journal?.latest
                ? displayDate(journal.latest.date) +
                  ' · ' +
                  slots.find(({ key }) => key === journal.latest?.slot)?.label
                : journal
                  ? 'No readings logged yet'
                  : 'Your most recent entry'}
            </p>
          </div>
          <div className="summary-card surface">
            <div className="summary-title">
              <h2>Daily overview</h2>
              <span className="muted">{date ? displayDate(date) : '—'}</span>
            </div>
            <dl className="summary-stats">
              <Stat
                label="Today’s readings"
                value={journal ? journal.todayCount + ' / 4' : null}
                unit=""
              />
              <Stat label="Daily average" value={average} />
              <Stat label="Highest" value={daily?.highest} />
              <Stat label="Lowest" value={daily?.lowest} />
            </dl>
          </div>
        </section>

        <section
          className="surface journal-card"
          aria-labelledby="readings-title"
        >
          <div className="section-top">
            <div>
              <h2 id="readings-title">Daily readings</h2>
              <p className="muted">
                {date ? displayDate(date, true) : 'Select a date'}
              </p>
            </div>
            <label className="date-control">
              <CalendarDays aria-hidden />
              <span className="sr-only">Selected date</span>
              <input
                type="date"
                value={date}
                min="0002-01-01"
                max={today}
                disabled={!today}
                onChange={(event) => {
                  const next = event.target.value;
                  if (
                    /^\d{4}-\d{2}-\d{2}$/.test(next) &&
                    next >= '0002-01-01' &&
                    next <= today &&
                    next !== date
                  ) {
                    setDate(next);
                    setPeriodReport(undefined);
                    setReportError('');
                    setNotice('');
                  }
                }}
              />
            </label>
          </div>
          {!daily && !error && (
            <p className="muted section-message" role="status">
              Loading readings…
            </p>
          )}
          {daily && (
            <>
              {daily.count === 0 && (
                <p className="muted section-message">
                  No readings yet for this date.
                </p>
              )}
              <ol className="reading-list">
                {slots.map(({ key, label }, index) => {
                  const reading = dailyReadings.find(
                    (item) => item.slot === key,
                  );
                  const Icon = slotIcons[index];
                  return (
                    <li className="reading-row" key={key}>
                      <span className="slot-icon">
                        <Icon aria-hidden />
                      </span>
                      <span className="slot-name">{label}</span>
                      <span className="reading-value">
                        {reading ? (
                          <>
                            {reading.value} <small>mg/dl</small>
                          </>
                        ) : (
                          <span className="muted text-sm">Not logged</span>
                        )}
                      </span>
                      <span className="row-actions">
                        {reading ? (
                          <>
                            <button
                              className="icon-button"
                              aria-label={'Edit ' + label}
                              onClick={() => {
                                setNotice('');
                                setEditor({ reading });
                              }}
                            >
                              <Pencil aria-hidden />
                            </button>
                            <button
                              className="icon-button delete-icon"
                              aria-label={'Delete ' + label}
                              onClick={() => {
                                setNotice('');
                                setDeleting(reading);
                              }}
                            >
                              <Trash2 aria-hidden />
                            </button>
                          </>
                        ) : (
                          <button
                            className="icon-button"
                            aria-label={'Add ' + label}
                            onClick={() => {
                              setNotice('');
                              setEditor({ slot: key });
                            }}
                          >
                            <Plus aria-hidden />
                          </button>
                        )}
                      </span>
                    </li>
                  );
                })}
              </ol>
            </>
          )}
        </section>

        <section
          className="surface report-card"
          aria-labelledby="reports-title"
        >
          <div className="section-top">
            <div>
              <h2 id="reports-title">Reports</h2>
              <p className="muted">Review readings for the selected period</p>
            </div>
          </div>
          <div className="periods" role="tablist" aria-label="Report period">
            {periods.map(({ key, label }, index) => (
              <button
                key={key}
                type="button"
                role="tab"
                id={'tab-' + key}
                aria-selected={period === key}
                aria-controls="report-panel"
                tabIndex={period === key ? 0 : -1}
                onClick={() => {
                  if (period !== key) {
                    setPeriod(key);
                    setPeriodReport(undefined);
                    setReportError('');
                  }
                }}
                onKeyDown={(event) => {
                  const direction =
                    event.key === 'ArrowRight'
                      ? 1
                      : event.key === 'ArrowLeft'
                        ? -1
                        : 0;
                  if (
                    direction ||
                    event.key === 'Home' ||
                    event.key === 'End'
                  ) {
                    event.preventDefault();
                    const next =
                      event.key === 'Home'
                        ? 0
                        : event.key === 'End'
                          ? periods.length - 1
                          : (index + direction + periods.length) %
                            periods.length;
                    const tab = document.getElementById(
                      'tab-' + periods[next].key,
                    );
                    tab?.focus();
                    tab?.click();
                  }
                }}
              >
                {label}
              </button>
            ))}
          </div>
          <div
            id="report-panel"
            className="report-panel"
            role="tabpanel"
            tabIndex={0}
            aria-labelledby={'tab-' + period}
          >
            {(period === 'daily' ? error : reportError) ? (
              <p className="error-banner" role="alert">
                {period === 'daily' ? error : reportError}{' '}
                <button className="text-action" onClick={() => reload()}>
                  Retry
                </button>
              </p>
            ) : !report ? (
              <p className="muted" role="status">
                Loading report…
              </p>
            ) : (
              <>
                <p className="muted">
                  {displayDate(report.from)}
                  {report.to !== report.from && ' – ' + displayDate(report.to)}
                </p>
                {report.count === 0 ? (
                  <p className="empty-state">
                    No glucose readings found for this period.
                  </p>
                ) : (
                  <>
                    <dl className="report-stats">
                      <Stat label="Highest" value={report.highest} />
                      <Stat label="Lowest" value={report.lowest} />
                      <Stat
                        label="Average"
                        value={report.average?.toFixed(1)}
                      />
                      <Stat
                        label="Total readings"
                        value={report.count}
                        unit=""
                      />
                    </dl>
                    {period === 'daily' && (
                      <ul className="report-list">
                        {dailyReadings.map((reading) => (
                          <li key={reading.id}>
                            <span>
                              {
                                slots.find(({ key }) => key === reading.slot)
                                  ?.label
                              }
                            </span>
                            <span>
                              {reading.value} <small>mg/dl</small>
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </>
                )}
              </>
            )}
          </div>
        </section>
        <footer className="page-footer">
          <span>Sweety · Blood glucose log</span>
          {timezone && <span>Dates in {timezone}</span>}
        </footer>
      </main>
      {editor && (
        <Modal title={editor.reading ? 'Edit reading' : 'Add reading'}>
          <ReadingForm
            initial={editor.reading ?? { date, slot: editor.slot }}
            today={today}
            occupied={dailyReadings
              .filter((reading) => reading.id !== editor.reading?.id)
              .map((reading) => reading.slot)}
            onSave={save}
            onCancel={() => setEditor(null)}
          />
        </Modal>
      )}
      {deleting && (
        <Modal title="Delete reading?">
          <DeleteForm
            reading={deleting}
            onCancel={() => setDeleting(null)}
            onDelete={async () => {
              await api.delete(deleting.id);
              setDeleting(null);
              reload('Reading deleted.');
            }}
          />
        </Modal>
      )}
    </div>
  );
}
