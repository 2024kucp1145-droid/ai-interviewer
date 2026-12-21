// Standalone HTML pages do not load the React app's base/tokens.css.
export const pageTheme = /* css */ `
  :root {
    color-scheme: dark;
    --bg: #142720;
    --surface: #1a3228;
    --subtle: #284137;
    --border: #354e42;
    --text: #fcf6df;
    --muted: #c0cdbf;
    --accent: #b2e3bc;
    --btn-ink: #172f23;
  }
  @media (prefers-color-scheme: light) {
    :root {
      color-scheme: light;
      --bg: #fcf9f0;
      --surface: #fffdf7;
      --subtle: #eef0e2;
      --border: #dcded0;
      --text: #192f29;
      --muted: #505e55;
      --accent: #146047;
      --btn-ink: #fffdf6;
    }
  }
  body {
    background: var(--bg);
    color: var(--text);
  }
  :focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }
  a {
    color: var(--accent);
  }
  ::selection {
    color: var(--btn-ink);
    background: var(--accent);
  }
`;
