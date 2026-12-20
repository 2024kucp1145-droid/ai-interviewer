import { useRef, useState } from 'react';
import { Popover } from 'radix-ui';
import { Check, ChevronDown, Search } from 'lucide-react';
import { ROLE_CATEGORIES, ROLE_PRESETS } from '@/data/roleCatalog';

export function RoleLibrary({
  category,
  title,
  onSelect,
  onPreset,
}: {
  category: string;
  title: string;
  onSelect: (role: string, industry: string) => void;
  onPreset?: (key: string) => void;
}) {
  const trigger = useRef<HTMLButtonElement>(null);
  const [container, setContainer] = useState<HTMLDialogElement | null>(null);
  const [search, setSearch] = useState('');
  const query = search.trim().toLowerCase();
  const groups = ROLE_CATEGORIES.map((group) => ({
    category: group.category,
    roles: group.roles.filter((role) =>
      (role + ' ' + group.category).toLowerCase().includes(query),
    ),
  }))
    .filter((group) => group.roles.length)
    .sort((a, b) => Number(b.category === category) - Number(a.category === category));
  const selected = ROLE_CATEGORIES.some(
    (group) => group.category === category && group.roles.includes(title),
  );
  const presets = onPreset
    ? Object.entries(ROLE_PRESETS).filter(([, preset]) =>
        (preset.label + ' ' + preset.title).toLowerCase().includes(query),
      )
    : [];

  return (
    <div className="min-w-0">
      <p className="text-sm font-medium">Role library</p>
      <Popover.Root
        open={Boolean(container)}
        onOpenChange={(open) => {
          // Keep the popup inside the native modal, outside the stepper's scroll area.
          setContainer(open ? (trigger.current?.closest('dialog') ?? null) : null);
          setSearch('');
        }}
      >
        <Popover.Trigger asChild>
          <button
            ref={trigger}
            type="button"
            className="mt-1.5 flex h-10 w-full items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 text-left text-sm hover:border-[var(--accent)] data-[state=open]:border-[var(--accent)]"
          >
            <Search size={15} className="shrink-0 text-[var(--muted)]" />
            <span className="flex-1 truncate">{selected ? title : 'Select from library'}</span>
            <ChevronDown size={16} className="shrink-0 text-[var(--muted)]" />
          </button>
        </Popover.Trigger>
        {container && (
          <Popover.Portal container={container}>
            <Popover.Content
              align="start"
              sideOffset={5}
              collisionPadding={12}
              aria-label="Role library"
              className="z-50 flex flex-col overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] shadow-xl"
              style={{
                width: 'max(var(--radix-popover-trigger-width), 340px)',
                maxWidth: 'var(--radix-popover-content-available-width)',
                maxHeight: 'min(360px, var(--radix-popover-content-available-height))',
              }}
              onKeyDown={(event) => {
                const root = event.currentTarget;
                const buttons = Array.from(
                  root.querySelectorAll<HTMLButtonElement>('button[data-role]'),
                );
                const index = buttons.indexOf(event.target as HTMLButtonElement);
                if (event.key === 'Enter' && index === -1) {
                  event.preventDefault();
                  buttons[0]?.click();
                }
                if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                  event.preventDefault();
                  if (event.key === 'ArrowUp' && index === 0) root.querySelector('input')?.focus();
                  else
                    buttons[
                      event.key === 'ArrowDown'
                        ? index + 1
                        : index < 0
                          ? buttons.length - 1
                          : index - 1
                    ]?.focus();
                }
              }}
            >
              <label className="flex shrink-0 items-center gap-2 border-b border-[var(--border)] px-3">
                <Search size={16} className="text-[var(--muted)]" />
                <input
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  aria-label="Search roles or industries"
                  placeholder="Search roles or industries"
                  className="h-11 min-w-0 flex-1 bg-transparent text-sm outline-none"
                />
              </label>
              <div key={query} className="min-h-0 overflow-y-auto overscroll-contain p-1.5">
                {groups.map((group) => (
                  <div key={group.category} role="group" aria-label={group.category}>
                    <p className="sticky top-0 bg-[var(--surface)] px-2.5 py-2 font-mono text-[11px] uppercase text-[var(--muted)]">
                      {group.category}
                    </p>
                    {group.roles.map((role) => (
                      <Popover.Close key={role} asChild>
                        <button
                          type="button"
                          data-role=""
                          onClick={() => onSelect(role, group.category)}
                          className="flex w-full scroll-mt-9 items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left text-sm hover:bg-[var(--accent-tint)] focus:bg-[var(--accent-tint)]"
                        >
                          {role}
                          {role === title && group.category === category && (
                            <Check size={15} className="text-[var(--accent)]" />
                          )}
                        </button>
                      </Popover.Close>
                    ))}
                  </div>
                ))}
                {presets.length > 0 && (
                  <p className="px-2.5 py-2 font-mono text-[11px] uppercase text-[var(--muted)]">
                    Quick presets
                  </p>
                )}
                {presets.map(([key, preset]) => (
                  <Popover.Close key={key} asChild>
                    <button
                      type="button"
                      data-role=""
                      onClick={() => onPreset?.(key)}
                      className="block w-full rounded-md px-2.5 py-2 text-left text-sm hover:bg-[var(--accent-tint)] focus:bg-[var(--accent-tint)]"
                    >
                      {preset.label}
                    </button>
                  </Popover.Close>
                ))}
                {!groups.length && !presets.length && (
                  <p role="status" className="p-3 text-sm text-[var(--muted)]">
                    No matches. Try another search or enter your own role title.
                  </p>
                )}
              </div>
            </Popover.Content>
          </Popover.Portal>
        )}
      </Popover.Root>
    </div>
  );
}
