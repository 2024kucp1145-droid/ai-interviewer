type Moment = 'questions' | 'invite' | 'review';

// A small illustration of the document being worked on, never a real candidate score.
export function InterviewNote({ moment }: { moment: Moment }) {
  return (
    <svg
      key={moment}
      aria-hidden="true"
      className="fh-note"
      data-moment={moment}
      viewBox="0 0 260 144"
      fill="none"
      stroke="#203e32"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <ellipse cx="133" cy="132" rx="92" ry="5" fill="#709977" opacity=".19" stroke="none" />
      <path d="M29 125h204" stroke="var(--border-strong)" />
      <g className="fh-note-pages">
        <path fill="#d7e7ce" d="m75 122-17-93 119-16 11 97z" />
        <path fill="#ffdb8e" d="M91 109 100 7l108 12-10 103z" />
        <rect x="78" y="19" width="111" height="106" rx="5" fill="#fffdf6" />
        <path d="M94 39h42" strokeWidth="5" />
        <path d="M92 48h82" stroke="#b9c8b7" />
        {[61, 83, 105].map((y, i) => (
          <g key={y} transform={`translate(94 ${y})`}>
            <rect width="10" height="10" y="-4" rx="2" fill="#e4eddf" />
            <path d="M21 -2h49 M21 5h34" stroke="#759382" strokeWidth="2.6" />
            {moment === 'review' && (
              <path
                className="fh-note-check"
                style={{ animationDelay: `${300 + i * 150}ms` }}
                pathLength="1"
                d="m1 0 4 4 8-10"
                strokeWidth="2.8"
                stroke="#146047"
              />
            )}
          </g>
        ))}
      </g>
      {moment === 'invite' ? (
        <>
          <path
            d="M21 96c25 15 55-2 42-14-14-12-28 39 51 7"
            strokeDasharray="3 5"
            stroke="var(--accent)"
          />
          <g className="fh-note-flight">
            <path fill="#ff8c49" d="M48 57 186 33l-62 73-24-28z" />
            <path fill="#ffde85" d="m100 78-1 27 14-14 73-58Z" />
            <path fill="#fff9e6" d="m113 91-13-13 86-45z" />
            <path d="m59 33-8-11m21 13-1-18m-25 26-15-6" stroke="#e66d32" strokeWidth="3" />
          </g>
        </>
      ) : moment === 'review' ? (
        <g className="fh-note-wave">
          <path
            d="M158 18h67a9 9 0 0 1 9 9v23a9 9 0 0 1-9 9h-44l-14 10 1-10h-10a9 9 0 0 1-9-9V27a9 9 0 0 1 9-9Z"
            fill="#146047"
          />
          {[4, 11, 18, 10, 22, 8, 16, 23, 13, 6, 12, 7, 4].map((h, i) => (
            <path
              key={i}
              d={`M${162 + 5 * i} ${38 - h / 2}v${h}`}
              stroke={i < 8 ? '#fffdf6' : '#ffcc77'}
              strokeWidth="2.7"
              style={{ animationDelay: `${200 + i * 55}ms` }}
            />
          ))}
        </g>
      ) : (
        <g className="fh-note-pencil">
          <path d="M158 85 216 22q3-3 6 0l6 6q3 3 0 6l-59 62-19 7Z" fill="#ff954c" />
          <path d="m158 85 11 11-19 7Z" fill="#ffeecc" />
          <path d="m150 103 4-8 4 5Z" fill="#203e32" />
          <path d="m209 30 12 11m-57 49 48-51" />
        </g>
      )}
    </svg>
  );
}
