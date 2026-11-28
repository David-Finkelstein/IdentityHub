import { ChevronDown, Search } from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState } from 'react';

export type AssigneeOption = {
  accountId: string;
  displayName: string;
  emailAddress?: string;
};

function formatAssignee(user: AssigneeOption) {
  return user.emailAddress ? `${user.displayName} (${user.emailAddress})` : user.displayName;
}

function matchesQuery(user: AssigneeOption, query: string) {
  const haystack = `${user.displayName} ${user.emailAddress ?? ''}`.toLowerCase();
  return haystack.includes(query);
}

type Props = {
  value: string;
  onChange: (accountId: string) => void;
  options: AssigneeOption[];
  disabled?: boolean;
  loading?: boolean;
  emptyProject?: boolean;
};

export function SearchableAssigneeSelect({
  value,
  onChange,
  options,
  disabled,
  loading,
  emptyProject,
}: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const rootRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const listboxId = useId();

  const selected = options.find((u) => u.accountId === value);

  const placeholder = emptyProject
    ? 'Select a project first'
    : loading
      ? 'Loading assignees…'
      : 'Unassigned';

  const triggerLabel = selected ? formatAssignee(selected) : placeholder;

  const normalizedQuery = query.trim().toLowerCase();
  const filtered = useMemo(() => {
    if (!normalizedQuery) return options;
    return options.filter((u) => matchesQuery(u, normalizedQuery));
  }, [options, normalizedQuery]);

  useEffect(() => {
    if (!open) return;
    const frame = requestAnimationFrame(() => searchRef.current?.focus());
    const onPointerDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('mousedown', onPointerDown);
    };
  }, [open]);

  useEffect(() => {
    if (!open) {
      setQuery('');
    }
  }, [open]);

  const inactive = disabled || loading || emptyProject;

  const pick = (accountId: string) => {
    onChange(accountId);
    setOpen(false);
  };

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        id="assignee-select-trigger"
        role="combobox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-haspopup="listbox"
        disabled={inactive}
        className="field-input flex w-full items-center justify-between gap-2 text-left disabled:cursor-not-allowed disabled:opacity-50"
        onClick={() => {
          if (inactive) return;
          setOpen((prev) => !prev);
        }}
      >
        <span className={selected ? 'truncate text-[var(--color-fg)]' : 'truncate text-[var(--color-muted)]'}>
          {triggerLabel}
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-[var(--color-muted)] transition ${open ? 'rotate-180' : ''}`}
          aria-hidden
        />
      </button>

      {open && (
        <div className="absolute z-30 mt-1.5 w-full overflow-hidden rounded-xl border border-white/12 bg-[#0c1018] shadow-[0_16px_40px_rgb(0_0_0/0.45)]">
          <div className="relative border-b border-white/8 p-2">
            <Search
              className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-muted)]"
              aria-hidden
            />
            <input
              ref={searchRef}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  e.preventDefault();
                  setOpen(false);
                }
              }}
              placeholder="Search by name or email…"
              className="field-input w-full py-2 pl-9 text-sm"
              aria-label="Search assignees"
            />
          </div>
          <ul
            id={listboxId}
            role="listbox"
            aria-labelledby="assignee-select-trigger"
            className="max-h-52 overflow-y-auto p-1.5"
          >
            <li role="presentation">
              <button
                type="button"
                role="option"
                aria-selected={value === ''}
                className={`w-full rounded-lg px-3 py-2 text-left text-sm transition hover:bg-white/8 ${
                  value === '' ? 'bg-white/10 text-white' : 'text-[var(--color-muted)]'
                }`}
                onClick={() => pick('')}
              >
                Unassigned
              </button>
            </li>
            {filtered.length === 0 ? (
              <li className="px-3 py-2 text-sm text-[var(--color-muted)]">No matching assignees.</li>
            ) : (
              filtered.map((user) => {
                const active = user.accountId === value;
                return (
                  <li key={user.accountId} role="presentation">
                    <button
                      type="button"
                      role="option"
                      aria-selected={active}
                      className={`w-full rounded-lg px-3 py-2 text-left text-sm transition hover:bg-white/8 ${
                        active ? 'bg-violet-500/15 text-violet-100' : 'text-[var(--color-fg)]'
                      }`}
                      onClick={() => pick(user.accountId)}
                    >
                      <span className="block truncate font-medium">{user.displayName}</span>
                      {user.emailAddress && (
                        <span className="block truncate text-xs text-[var(--color-muted)]">
                          {user.emailAddress}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      )}
    </div>
  );
}