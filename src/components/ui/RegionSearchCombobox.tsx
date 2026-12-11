import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import type { RegionRecord } from '../../types/telemetry';

export interface RegionSearchComboboxProps {
  value: string;
  onChange: (bpsCode: string) => void;
  regions: readonly RegionRecord[];
  excludeCode?: string;
  placeholder?: string;
  ariaLabel?: string;
  id?: string;
  className?: string;
  testId?: string;
}

const MAX_VISIBLE_RESULTS = 60;

export function RegionSearchCombobox({
  value,
  onChange,
  regions,
  excludeCode,
  placeholder = 'Cari kab/kota, provinsi, atau kode BPS...',
  ariaLabel = 'Pilih wilayah',
  id,
  className = '',
  testId,
}: RegionSearchComboboxProps) {
  const generatedId = useId();
  const listboxId = `${id ?? generatedId}-listbox`;

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLUListElement | null>(null);

  const selectedRegion = useMemo(
    () => regions.find((r) => r.bpsCode === value) ?? null,
    [regions, value],
  );

  const availableRegions = useMemo(() => {
    if (!excludeCode) return regions;
    return regions.filter((r) => r.bpsCode !== excludeCode);
  }, [regions, excludeCode]);

  const filtered = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) {
      return {
        items: availableRegions.slice(0, MAX_VISIBLE_RESULTS),
        totalMatches: availableRegions.length,
      };
    }

    const tokens = trimmed.split(/\s+/).filter(Boolean);
    const scored: { region: RegionRecord; score: number }[] = [];

    for (const r of availableRegions) {
      const nameLower = r.name.toLowerCase();
      const provLower = r.provinceName.toLowerCase();
      const islandLower = r.islandGroup.toLowerCase();
      const codeLower = r.bpsCode.toLowerCase();
      const haystack = `${nameLower} ${provLower} ${islandLower} ${codeLower}`;

      if (!tokens.every((t) => haystack.includes(t))) continue;

      let score = 100;
      if (codeLower === trimmed) score = 0;
      else if (codeLower.startsWith(trimmed)) score = 10;
      else if (nameLower.startsWith(trimmed)) score = 20;
      else if (nameLower.includes(trimmed)) score = 35;
      else if (provLower.startsWith(trimmed)) score = 50;
      else score = 70;

      if (r.level === 'province') score -= 2;

      scored.push({ region: r, score });
    }

    scored.sort((a, b) => {
      if (a.score !== b.score) return a.score - b.score;
      return a.region.name.localeCompare(b.region.name, 'id');
    });

    return {
      items: scored.slice(0, MAX_VISIBLE_RESULTS).map((s) => s.region),
      totalMatches: scored.length,
    };
  }, [availableRegions, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, open]);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 10);

    const handlePointerDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('mousedown', handlePointerDown);
    };
  }, [open]);

  useEffect(() => {
    if (!open || !listRef.current) return;
    const activeEl = listRef.current.children[activeIndex] as HTMLElement | undefined;
    activeEl?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex, open]);

  const handleSelect = (bpsCode: string) => {
    onChange(bpsCode);
    setOpen(false);
    setQuery('');
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) =>
        filtered.items.length === 0 ? 0 : Math.min(filtered.items.length - 1, prev + 1),
      );
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => Math.max(0, prev - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const chosen = filtered.items[activeIndex];
      if (chosen) handleSelect(chosen.bpsCode);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
    }
  };

  return (
    <div ref={rootRef} className={`relative w-full max-w-full ${className}`}>
      <button
        id={id}
        type="button"
        data-testid={testId}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        onClick={() => setOpen((prev) => !prev)}
        className={`flex w-full max-w-full items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-left text-[12.5px] transition-colors ${
          open
            ? 'border-[#111111] bg-[#FFFFFF] ring-2 ring-[#111111]/10'
            : 'border-[#E5E4DF] bg-[#FFFFFF] hover:border-[#111111]/40'
        }`}
      >
        <span className="min-w-0 flex-1 truncate font-medium text-[#111111]">
          {selectedRegion ? (
            <>
              <span>{selectedRegion.name}</span>
              <span className="ml-1.5 text-[11px] font-normal text-[#6E6D68]">
                {selectedRegion.level === 'province'
                  ? `Prov. · ${selectedRegion.bpsCode}`
                  : selectedRegion.provinceName}
              </span>
            </>
          ) : (
            <span className="text-[#6E6D68]">{placeholder}</span>
          )}
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-[#6E6D68] transition-transform ${
            open ? 'rotate-180 text-[#111111]' : ''
          }`}
        />
      </button>

      {open && (
        <div className="absolute left-0 right-0 z-50 mt-1.5 min-w-[260px] overflow-hidden rounded-xl border border-[#E5E4DF] bg-[#FFFFFF] shadow-[0_14px_34px_rgba(17,17,17,0.12)]">
          <div className="flex items-center gap-2 border-b border-[#ECEBE6] bg-[#FAF9F7] px-2.5 py-2">
            <Search className="h-3.5 w-3.5 shrink-0 text-[#6E6D68]" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={placeholder}
              aria-label={placeholder}
              data-testid={testId ? `${testId}-input` : undefined}
              className="w-full min-w-0 bg-transparent text-[12.5px] text-[#111111] placeholder:text-[#9A9891] focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  inputRef.current?.focus();
                }}
                aria-label="Hapus pencarian"
                className="shrink-0 rounded p-0.5 text-[#6E6D68] hover:bg-[#ECEBE6] hover:text-[#111111]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <ul
            ref={listRef}
            id={listboxId}
            role="listbox"
            aria-label={ariaLabel}
            className="max-h-64 overflow-y-auto py-1"
          >
            {filtered.items.length === 0 ? (
              <li className="px-3 py-4 text-center text-[12px] text-[#6E6D68]">
                Tidak ada wilayah yang cocok dengan “{query}”.
              </li>
            ) : (
              filtered.items.map((r, idx) => {
                const isSelected = r.bpsCode === value;
                const isHighlighted = idx === activeIndex;
                return (
                  <li
                    key={r.bpsCode}
                    role="option"
                    aria-selected={isSelected}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      handleSelect(r.bpsCode);
                    }}
                    className={`flex cursor-pointer items-center justify-between gap-2 px-3 py-2 text-[12px] transition-colors ${
                      isHighlighted
                        ? 'bg-[#F4F3EF] text-[#111111]'
                        : 'text-[#111111]'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate font-medium">{r.name}</span>
                        {r.level === 'province' && (
                          <span className="shrink-0 rounded bg-[#F0EFEA] px-1.5 py-0.5 text-[9.5px] font-semibold uppercase tracking-wide text-[#575652]">
                            Prov
                          </span>
                        )}
                      </div>
                      <p className="truncate text-[11px] text-[#6E6D68]">
                        {r.provinceName} · {r.islandGroup}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <span className="font-mono text-[10.5px] tabular-nums text-[#8A8882]">
                        {r.bpsCode}
                      </span>
                      {isSelected && (
                        <Check className="h-3.5 w-3.5 text-[#B8652B]" />
                      )}
                    </div>
                  </li>
                );
              })
            )}
          </ul>

          <div className="flex items-center justify-between border-t border-[#ECEBE6] bg-[#FAF9F7] px-3 py-1.5 text-[10.5px] text-[#6E6D68]">
            <span className="tabular-nums">
              {filtered.totalMatches > MAX_VISIBLE_RESULTS
                ? `Menampilkan ${MAX_VISIBLE_RESULTS} dari ${filtered.totalMatches} wilayah`
                : `${filtered.totalMatches} wilayah`}
            </span>
            <span>↑↓ pilih · Enter konfirmasi</span>
          </div>
        </div>
      )}
    </div>
  );
}
