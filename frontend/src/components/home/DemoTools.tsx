'use client';

/**
 * Demo only: the "Try it for" bar (eight kinds of business) and a Customise panel that changes
 * everything live. It appears only when the site runs under /demo/ or with ?demo= in the address.
 */
import { PrivacyLink } from '@/components/layout/PrivacyLink';
import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { SITE, type Site } from '@/data/site';
import { DEMOS, PRESETS } from '@/data/demos';
import { FONTS, type FontKey } from '@/data/fonts';
import { BASE } from '@/lib/asset';

type Props = { site: Site; setSite: Dispatch<SetStateAction<Site>> };
const textOf = (q: Site['questions'][number]) => (typeof q === 'string' ? q : q.text);

export function DemoTools({ site, setSite }: Props) {
  const [on, setOn] = useState(false);
  const [demo, setDemo] = useState('agency');
  const [open, setOpen] = useState(false);
  const [tour, setTour] = useState(false);
  const row = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const r = row.current,
      b = r?.querySelector<HTMLElement>('[aria-pressed=true]');
    if (r && b)
      r.scrollTo({ left: b.offsetLeft - (r.clientWidth - b.offsetWidth) / 2, behavior: 'smooth' });
  }, [demo, on]);

  const use = (id: string) => {
    const d = DEMOS.find((x) => x.id === id) ?? DEMOS[0];
    setDemo(d.id);
    setSite({ ...SITE, ...d.site, logo: '' });
    const u = new URL(window.location.href);
    u.searchParams.set('demo', d.id);
    u.searchParams.delete('tour');
    window.history.replaceState(null, '', u.pathname + u.search);
  };

  useEffect(() => {
    const asked = new URLSearchParams(window.location.search).get('demo');
    const show = BASE.startsWith('/demo/') || asked !== null;
    setOn(show);
    const t = new URLSearchParams(window.location.search).get('tour');
    if (asked && asked !== 'agency' && DEMOS.some((d) => d.id === asked)) use(asked);
    if (t === null) return;
    setTour(true);
    let i = Math.max(
      0,
      DEMOS.findIndex((d) => d.id === asked),
    );
    const id = setInterval(() => {
      i = (i + 1) % DEMOS.length;
      use(DEMOS[i].id);
    }, +t || 3400);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!on) return null;
  const set = (p: Partial<Site>) => setSite((s) => ({ ...s, ...p }));
  const setColor = (k: keyof Site['colors'], v: string) =>
    setSite((s) => ({ ...s, colors: { ...s.colors, [k]: v } }));

  return (
    <>
      <nav className="demos" aria-label="Try it for">
        <span>Try it for</span>
        <div ref={row}>
          {DEMOS.map((d) => (
            <button
              key={d.id}
              type="button"
              aria-pressed={d.id === demo}
              onClick={() => use(d.id)}
              style={{ '--chip': d.site.colors?.bg ?? SITE.colors.bg } as React.CSSProperties}
            >
              {d.name}
            </button>
          ))}
        </div>
      </nav>

      {tour ? null : (
        <button
          className="edit-toggle"
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path d="M2 4h7M12 4h2M2 12h3M8 12h6" />
            <circle cx="10.5" cy="4" r="1.6" />
            <circle cx="6.5" cy="12" r="1.6" />
          </svg>
          Customise
        </button>
      )}
      {open ? (
        <aside className="edit" aria-label="Customise">
          <header>
            <b>Customise</b>
            <button type="button" aria-label="Close" onClick={() => setOpen(false)}>
              ×
            </button>
          </header>
          <div className="edit-body">
            <fieldset>
              <legend>Brand</legend>
              <label>
                Name{' '}
                <input
                  value={site.brand}
                  maxLength={24}
                  onChange={(e) => set({ brand: e.target.value })}
                />
              </label>
              <label>
                Second word{' '}
                <input
                  value={site.brandSub}
                  maxLength={24}
                  onChange={(e) => set({ brandSub: e.target.value })}
                />
              </label>
              <label>
                Logo on the tile
                <span className="logo-row">
                  <input
                    value={site.letters}
                    maxLength={3}
                    placeholder="Letters"
                    aria-label="Letters on the tile"
                    onChange={(e) => set({ letters: e.target.value })}
                  />
                  <label className="upload">
                    Upload
                    <input
                      type="file"
                      accept="image/*"
                      hidden
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        const r = new FileReader();
                        r.onload = () => set({ logo: String(r.result) });
                        r.readAsDataURL(f);
                      }}
                    />
                  </label>
                  <button
                    type="button"
                    className="mini"
                    onClick={() => set({ logo: '', letters: '' })}
                  >
                    Default mark
                  </button>
                </span>
              </label>
            </fieldset>
            <fieldset>
              <legend>Words</legend>
              <label>
                Answer{' '}
                <input
                  value={site.answer}
                  maxLength={32}
                  onChange={(e) => set({ answer: e.target.value })}
                />
              </label>
              <label>
                Questions <small>one per line</small>
                <textarea
                  rows={5}
                  defaultValue={site.questions.map(textOf).join('\n')}
                  key={demo}
                  onChange={(e) =>
                    set({
                      questions: e.target.value
                        .split('\n')
                        .filter((t) => t.trim())
                        .map((text) => ({ text: text.trim(), link: '#' })),
                    })
                  }
                />
              </label>
              <label>
                Tagline{' '}
                <input
                  value={site.tagline}
                  maxLength={60}
                  onChange={(e) => set({ tagline: e.target.value })}
                />
              </label>
              <label>
                Website{' '}
                <input
                  value={site.link.label}
                  maxLength={40}
                  onChange={(e) => set({ link: { ...site.link, label: e.target.value } })}
                />
              </label>
              <label>
                Button{' '}
                <input
                  value={site.cta.label}
                  maxLength={24}
                  onChange={(e) => set({ cta: { ...site.cta, label: e.target.value } })}
                />
              </label>
            </fieldset>
            <fieldset>
              <legend>Look</legend>
              <div className="swatches" aria-label="Colour presets">
                {PRESETS.map((p, i) => (
                  <button
                    key={i}
                    type="button"
                    title="Use these colours"
                    onClick={() => set({ colors: p })}
                    style={{
                      background: `linear-gradient(135deg, ${p.bg} 0 55%, ${p.ink} 55% 78%, ${p.paper} 78%)`,
                    }}
                  />
                ))}
              </div>
              {(
                [
                  ['bg', 'Background'],
                  ['ink', 'Question text'],
                  ['paper', 'Answer text'],
                  ['tile', 'Tile'],
                ] as const
              ).map(([k, name]) => (
                <label className="colour" key={k}>
                  {name}{' '}
                  <input
                    type="color"
                    value={site.colors[k]}
                    onChange={(e) => setColor(k, e.target.value)}
                  />
                </label>
              ))}
              <label className="check">
                <input
                  type="checkbox"
                  checked={!!site.wipe}
                  onChange={(e) => set({ wipe: e.target.checked })}
                />{' '}
                Colour wipe <small>the cord flips the background too</small>
              </label>
              <label className="colour">
                Second colour{' '}
                <input
                  type="color"
                  value={site.colors.bg2}
                  onChange={(e) => setColor('bg2', e.target.value)}
                />
              </label>
              <label>
                Font
                <select
                  value={site.font}
                  onChange={(e) => set({ font: e.target.value as FontKey })}
                >
                  {(Object.keys(FONTS) as FontKey[]).map((k) => (
                    <option key={k} value={k}>
                      {FONTS[k].name}
                    </option>
                  ))}
                </select>
              </label>
            </fieldset>
            <fieldset>
              <legend>Motion</legend>
              <label>
                Swing speed{' '}
                <input
                  type="range"
                  min={0.5}
                  max={1.8}
                  step={0.05}
                  value={site.speed}
                  onChange={(e) => set({ speed: +e.target.value })}
                />
              </label>
              <label>
                Tile size{' '}
                <input
                  type="range"
                  min={0.7}
                  max={1.5}
                  step={0.05}
                  value={site.tileScale}
                  onChange={(e) => set({ tileScale: +e.target.value })}
                />
              </label>
            </fieldset>
            <PrivacyLink />
            <button type="button" className="reset" onClick={() => use(demo)}>
              Reset to default
            </button>
          </div>
        </aside>
      ) : null}
    </>
  );
}
