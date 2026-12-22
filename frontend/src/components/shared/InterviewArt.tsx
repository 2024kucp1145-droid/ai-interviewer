export function InterviewArt({ scene = 'together' }: { scene?: 'together' | 'busy' | 'ai' }) {
  const duo = scene === 'together';

  return (
    <figure className={`fh-illustration fh-art-${scene}`} aria-hidden="true">
      <svg viewBox={duo ? '0 0 460 220' : '0 0 260 184'} fill="none">
        {duo ? (
          <g>
            {/* Left frame: Structured interview brief */}
            <rect
              x="12"
              y="18"
              width="184"
              height="184"
              rx="10"
              fill="var(--surface)"
              stroke="var(--border-strong)"
              strokeWidth="1.25"
            />
            <rect x="26" y="34" width="62" height="16" rx="4" fill="var(--surface-subtle)" />
            <text
              x="34"
              y="45"
              fill="var(--muted)"
              fontSize="8.5"
              fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
              letterSpacing="0.06em"
            >
              01 · BRIEF
            </text>
            <rect x="26" y="64" width="142" height="8" rx="3" fill="var(--text)" opacity="0.82" />
            <rect x="26" y="79" width="112" height="6" rx="3" fill="var(--border-strong)" />
            <line x1="26" y1="98" x2="182" y2="98" stroke="var(--border)" strokeWidth="1" />

            {/* Competency bars */}
            <rect x="26" y="112" width="70" height="5" rx="2.5" fill="var(--muted)" opacity="0.6" />
            <rect x="26" y="122" width="148" height="7" rx="3.5" fill="var(--surface-subtle)" />
            <rect x="26" y="122" width="118" height="7" rx="3.5" fill="var(--accent)" />

            <rect x="26" y="140" width="84" height="5" rx="2.5" fill="var(--muted)" opacity="0.6" />
            <rect x="26" y="150" width="148" height="7" rx="3.5" fill="var(--surface-subtle)" />
            <rect x="26" y="150" width="96" height="7" rx="3.5" fill="var(--text)" opacity="0.65" />

            <rect x="26" y="168" width="58" height="5" rx="2.5" fill="var(--muted)" opacity="0.6" />
            <rect x="26" y="178" width="148" height="7" rx="3.5" fill="var(--surface-subtle)" />
            <rect
              x="26"
              y="178"
              width="132"
              height="7"
              rx="3.5"
              fill="var(--accent)"
              opacity="0.72"
            />

            {/* Flow connector */}
            <line
              x1="204"
              y1="110"
              x2="256"
              y2="110"
              stroke="var(--border-strong)"
              strokeWidth="1.25"
              strokeDasharray="4 4"
            />
            <polygon points="256,106 264,110 256,114" fill="var(--accent)" />

            {/* Right frame: Ranked evidence dossier */}
            <rect
              x="266"
              y="18"
              width="182"
              height="184"
              rx="10"
              fill="var(--surface)"
              stroke="var(--border-strong)"
              strokeWidth="1.25"
            />
            <rect x="280" y="34" width="76" height="16" rx="4" fill="var(--surface-subtle)" />
            <text
              x="288"
              y="45"
              fill="var(--accent)"
              fontSize="8.5"
              fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
              letterSpacing="0.06em"
            >
              02 · DOSSIER
            </text>

            {/* Row 1 (Top match) */}
            <rect
              x="280"
              y="62"
              width="154"
              height="38"
              rx="6"
              fill="var(--surface-subtle)"
              stroke="var(--accent)"
              strokeOpacity="0.45"
              strokeWidth="1"
            />
            <rect x="290" y="73" width="78" height="6" rx="3" fill="var(--text)" opacity="0.88" />
            <rect x="290" y="84" width="52" height="5" rx="2.5" fill="var(--muted)" opacity="0.7" />
            <text
              x="404"
              y="85"
              fill="var(--accent)"
              fontSize="12"
              fontWeight="700"
              fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
            >
              91
            </text>

            {/* Row 2 */}
            <rect
              x="280"
              y="108"
              width="154"
              height="38"
              rx="6"
              fill="var(--surface)"
              stroke="var(--border)"
              strokeWidth="1"
            />
            <rect x="290" y="119" width="68" height="6" rx="3" fill="var(--text)" opacity="0.7" />
            <rect
              x="290"
              y="130"
              width="44"
              height="5"
              rx="2.5"
              fill="var(--muted)"
              opacity="0.55"
            />
            <text
              x="404"
              y="131"
              fill="var(--text)"
              fontSize="12"
              fontWeight="600"
              fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
            >
              84
            </text>

            {/* Row 3 */}
            <rect
              x="280"
              y="154"
              width="154"
              height="34"
              rx="6"
              fill="var(--surface)"
              stroke="var(--border)"
              strokeWidth="1"
            />
            <rect x="290" y="164" width="62" height="6" rx="3" fill="var(--muted)" opacity="0.7" />
            <rect x="290" y="174" width="38" height="4.5" rx="2" fill="var(--border-strong)" />
            <text
              x="404"
              y="175"
              fill="var(--muted)"
              fontSize="11.5"
              fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
            >
              68
            </text>
          </g>
        ) : scene === 'busy' ? (
          <g>
            {/* Async slot ledger schematic */}
            <rect
              x="16"
              y="14"
              width="228"
              height="156"
              rx="10"
              fill="var(--surface)"
              stroke="var(--border-strong)"
              strokeWidth="1.25"
            />
            <rect x="30" y="28" width="96" height="6" rx="3" fill="var(--text)" opacity="0.82" />
            <rect x="180" y="26" width="50" height="14" rx="4" fill="var(--surface-subtle)" />
            <text
              x="189"
              y="36"
              fill="var(--accent)"
              fontSize="8"
              fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
            >
              ASYNC
            </text>
            <line x1="30" y1="48" x2="230" y2="48" stroke="var(--border)" strokeWidth="1" />

            {[
              { y: 60, w: 94, bar: 112, active: true },
              { y: 92, w: 78, bar: 88, active: false },
              { y: 124, w: 102, bar: 66, active: false },
            ].map((row, idx) => (
              <g key={idx}>
                <rect
                  x="30"
                  y={row.y}
                  width="200"
                  height="24"
                  rx="5"
                  fill={row.active ? 'var(--surface-subtle)' : 'var(--surface)'}
                  stroke={row.active ? 'var(--accent)' : 'var(--border)'}
                  strokeOpacity={row.active ? 0.45 : 1}
                />
                <circle
                  cx="42"
                  cy={row.y + 12}
                  r="4"
                  fill={row.active ? 'var(--accent)' : 'var(--border-strong)'}
                />
                <rect
                  x="54"
                  y={row.y + 9}
                  width={row.w}
                  height="6"
                  rx="3"
                  fill="var(--text)"
                  opacity={row.active ? 0.84 : 0.45}
                />
                <rect
                  x="188"
                  y={row.y + 9}
                  width="30"
                  height="6"
                  rx="3"
                  fill={row.active ? 'var(--accent)' : 'var(--border-strong)'}
                  opacity={row.active ? 0.9 : 0.65}
                />
              </g>
            ))}
          </g>
        ) : (
          <g>
            {/* Single structured voice + evidence panel */}
            <rect
              x="16"
              y="14"
              width="228"
              height="156"
              rx="10"
              fill="var(--surface)"
              stroke="var(--border-strong)"
              strokeWidth="1.25"
            />
            <rect x="30" y="28" width="76" height="14" rx="4" fill="var(--surface-subtle)" />
            <text
              x="38"
              y="38"
              fill="var(--accent)"
              fontSize="8"
              fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
              letterSpacing="0.05em"
            >
              TRANSCRIPT
            </text>
            <text
              x="186"
              y="38"
              fill="var(--text)"
              fontSize="10"
              fontWeight="700"
              fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
            >
              88/100
            </text>

            {/* Acoustic bars */}
            <rect x="30" y="54" width="200" height="32" rx="6" fill="var(--surface-subtle)" />
            {[10, 18, 12, 22, 16, 24, 14, 20, 11, 17, 23, 13, 19, 15, 21, 12, 16, 10].map(
              (h, idx) => (
                <rect
                  key={idx}
                  x={42 + idx * 10}
                  y={70 - h / 2}
                  width="3"
                  height={h}
                  rx="1.5"
                  fill={idx % 3 === 0 ? 'var(--accent)' : 'var(--border-strong)'}
                />
              ),
            )}

            {/* Verbatim evidence excerpt */}
            <line x1="30" y1="98" x2="30" y2="146" stroke="var(--accent)" strokeWidth="2.5" />
            <rect x="42" y="102" width="174" height="6" rx="3" fill="var(--text)" opacity="0.82" />
            <rect x="42" y="116" width="152" height="6" rx="3" fill="var(--border-strong)" />
            <rect
              x="42"
              y="130"
              width="128"
              height="6"
              rx="3"
              fill="var(--border-strong)"
              opacity="0.7"
            />
          </g>
        )}
      </svg>
    </figure>
  );
}
