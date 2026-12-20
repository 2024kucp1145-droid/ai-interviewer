import { useId } from 'react';

/** Original vector characters. All movement is decorative and stays inside the illustration. */
function Recruiter({ busy = false }: { busy?: boolean }) {
  return (
    <g>
      <g className="fh-nod">
        <circle cx="58" cy="45" r="31" fill="#181640" />
        <path d="M36 158C12 76 41 37 95 37c54 0 70 51 52 104l-38 22z" fill="#252054" />
        <path
          d="M48 67Q74 21 128 56M38 44Q41 24 61 23"
          stroke="#504884"
          strokeWidth="6"
          strokeLinecap="round"
          fill="none"
        />
        <path d="M50 63Q65 49 69 47" stroke="#ff95b0" strokeWidth="8" strokeLinecap="round" />
        <path d="M80 122v35l31 6v-43" fill="#c66c59" />
        <path
          d="M65 84c5 0 22-6 34-26 12 19 43 14 44 37 3 27-12 49-40 49-21 0-34-11-38-26-24 0-22-33-3-22z"
          fill="#ffb582"
        />
        <path
          d="M62 110q0-6-6-6M110 96l5 12-7 2"
          fill="none"
          stroke="#c96a52"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <circle cx="58" cy="118" r="5" fill="#ffde83" />
        <path
          d={
            busy
              ? 'M79 83l14-5m28 0 12 5M96 128q8-9 20-4'
              : 'M79 80q7-5 14-1m27 1q8-4 14 1M96 119q8 12 20 1'
          }
          fill="none"
          stroke="#6a3647"
          strokeWidth="3.7"
          strokeLinecap="round"
        />
        <g fill="#261b4e" className="fh-blink">
          <ellipse cx="91" cy="97" rx="3.5" ry="5" />
          <ellipse cx="129" cy="97" rx="3.5" ry="5" />
        </g>
        <g stroke="#2a2052" strokeWidth="3.8" fill="none">
          <rect x="72" y="86" width="32" height="24" rx="10" />
          <rect x="116" y="86" width="29" height="24" rx="10" />
          <path d="M104 94q6-4 12 0M72 92l-14-1" />
        </g>
      </g>
      <path d="M20 208q5-59 56-62 23 32 38 0 41 8 59 62" fill="#988fff" />
      <path d="M75 141l21 20-13 11-18-24ZM114 141l-18 20 16 12 10-24Z" fill="#fbf6ff" />
      <path d="M22 208q4-48 32-53l15 53" fill="#7163d1" />
      <path d="M32 205q28-6 47-4" stroke="#ffb582" strokeWidth="13" strokeLinecap="round" />
      <g transform="translate(70 159)">
        <rect x="-7" y="45" width="125" height="7" rx="3.5" fill="#7776da" />
        <g transform="skewX(-13) translate(24)">
          <rect width="100" height="48" rx="6" fill="#e1e4ff" />
          <rect x="3" y="3" width="97" height="45" rx="4" fill="#b7c3ff" />
          <path d="M53 13l3 8 8 3-8 3-3 9-3-9-9-3 9-3Z" fill="white" />
        </g>
      </g>
      {busy && (
        <g stroke="#ffdd92" strokeWidth="5" strokeLinecap="round" className="fh-alert-rays">
          <path d="M142 47l13-15m-4 26 19-4m-42-16 3-18" />
        </g>
      )}
    </g>
  );
}

function Interviewer() {
  const id = useId();
  return (
    <g className="fh-bot">
      <defs>
        <linearGradient id={id} x2=".45" y2="1">
          <stop stopColor="#fff" />
          <stop offset=".55" stopColor="#eceaff" />
          <stop offset="1" stopColor="#9896ec" />
        </linearGradient>
      </defs>
      <path d="M94 63V32" stroke="#d3ddff" strokeWidth="6" />
      <circle cx="94" cy="27" r="9" fill="#83f9e5" className="fh-beacon" />
      <rect x="15" y="83" width="158" height="46" rx="19" fill="#6666db" />
      <path d="M53 156q40-36 83 0-5 46-41 46t-42-46" fill={`url(#${id})`} />
      <rect
        x="26"
        y="47"
        width="136"
        height="103"
        rx="43"
        fill={`url(#${id})`}
        stroke="#eeeaff"
        strokeWidth="3"
      />
      <rect x="37" y="61" width="109" height="72" rx="31" fill="#171747" />
      <path
        d="M50 87Q57 68 80 69"
        strokeWidth="4"
        stroke="#464784"
        strokeLinecap="round"
        fill="none"
      />
      <g className="fh-blink" fill="#81ffec">
        <rect x="61" y="84" width="12" height="22" rx="6" />
        <rect x="109" y="84" width="12" height="22" rx="6" />
      </g>
      <path
        className="fh-talk"
        d="M82 110q9 10 18 0"
        fill="none"
        stroke="#91ffee"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <path d="M94 155l3 8 9 3-9 3-3 9-3-9-9-3 9-3Z" fill="#7167e1" />
      <g fill={`url(#${id})`}>
        <rect className="fh-wave" x="21" y="139" width="23" height="42" rx="12" />
        <rect x="146" y="152" width="22" height="41" rx="11" transform="rotate(-21 157 172)" />
      </g>
    </g>
  );
}

export function InterviewArt({ scene = 'together' }: { scene?: 'together' | 'busy' | 'ai' }) {
  const duo = scene === 'together';
  return (
    <svg
      className={'fh-illustration fh-art-' + scene}
      viewBox={duo ? '0 0 460 248' : '0 0 190 222'}
      aria-hidden="true"
      focusable="false"
    >
      {duo && (
        <>
          <ellipse cx="226" cy="219" rx="211" ry="7" fill="#101654" opacity=".42" />
          <path
            d="M157 112C224 66 237 66 299 112"
            strokeDasharray="3 8"
            strokeLinecap="round"
            stroke="#ccdfff"
            strokeWidth="2.5"
            fill="none"
          />
          <g className="fh-envelope">
            <rect x="201" y="58" rx="8" width="51" height="38" fill="#cbfdf9" />
            <path d="M204 64l22 16 23-16" fill="none" stroke="#258598" strokeWidth="3" />
          </g>
          <g className="fh-speech" fill="#a2fbee">
            {[12, 24, 34, 16, 30, 20, 10].map((h, i) => (
              <rect
                key={i}
                x={201 + i * 8}
                y={78 - h / 2}
                rx="2.5"
                height={h}
                width="5"
                style={{ animationDelay: i * 0.09 + 's' }}
              />
            ))}
          </g>
          <g className="fh-done">
            <circle cx="226" cy="78" r="21" fill="#86f6d6" />
            <path
              d="M216 78l7 7 13-15"
              fill="none"
              stroke="#184c71"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="5"
            />
          </g>
          <g fill="#fce7b6">
            <path d="M17 90l3 8 8 3-8 3-3 8-3-8-8-3 8-3ZM432 32l3 9 9 3-9 3-3 9-3-9-9-3 9-3Z" />
          </g>
        </>
      )}
      {scene !== 'ai' && (
        <g transform={duo ? 'translate(7 7)' : undefined}>
          <Recruiter busy={!duo} />
        </g>
      )}
      {scene !== 'busy' && (
        <g transform={duo ? 'translate(268 4)' : undefined}>
          <Interviewer />
        </g>
      )}
    </svg>
  );
}
