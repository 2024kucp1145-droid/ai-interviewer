export default [
  // ═══════════════════════════════════════════════════════════════════════════
  // 1. FRONTEND & WEB DEVELOPMENT (React, JavaScript, Web Performance)
  // ═══════════════════════════════════════════════════════════════════════════
  // Google (3 Qs)
  {
    id: 'q_fe_goog_1',
    company: 'Google',
    field: 'frontend',
    topic: 'Virtual DOM & Fiber Reconciliation',
    difficulty: 'Medium',
    question:
      'How does React Fiber reconciliation algorithm work under the hood, and how does it prioritize high-priority user interactions over background re-renders?',
    context: 'Asked in Google L4/L5 Frontend Engineer round for Chrome / Docs Web Apps.',
    expectedSignals:
      'Fiber node linked list, render phase (interruptible) vs commit phase (synchronous), requestIdleCallback/MessageChannel, concurrency lanes.',
  },
  {
    id: 'q_fe_goog_2',
    company: 'Google',
    field: 'frontend',
    topic: 'JavaScript Event Loop & Microtasks',
    difficulty: 'Medium',
    question:
      'Explain the exact execution order between Promise.then, setTimeout(..., 0), requestAnimationFrame, and process.nextTick / MutationObserver in modern browser engines.',
    context: 'Core JavaScript evaluation in Google Search Web UX rounds.',
    expectedSignals:
      'Call stack, Task queue (macrotasks) vs Microtask queue draining, event loop tick boundaries, rendering frame budget (16.6ms).',
  },
  {
    id: 'q_fe_goog_3',
    company: 'Google',
    field: 'frontend',
    topic: 'Core Web Vitals & Real-World Performance',
    difficulty: 'Hard',
    question:
      'If an e-commerce page experiences a poor Interaction to Next Paint (INP) of 450ms and high Cumulative Layout Shift (CLS), what step-by-step diagnostic strategy and code refactoring would you implement?',
    context: 'Google Web Performance & Shopping Engine technical screening.',
    expectedSignals:
      'Long task decomposition, scheduler.yield(), offloading CPU heavy tasks to Web Workers, reserved aspect-ratio sizing for dynamic elements.',
  },

  // Meta (3 Qs)
  {
    id: 'q_fe_meta_1',
    company: 'Meta',
    field: 'frontend',
    topic: 'State Management & Immutability',
    difficulty: 'Medium',
    question:
      'Why does React require state to be immutable? How do structural sharing and shallow comparisons impact memoization with useMemo, useCallback, and React.memo?',
    context:
      'Frequently asked in Meta E4/E5 Frontend Product Engineer rounds (Facebook/Instagram Web).',
    expectedSignals:
      'Object references in JS, side-effects prevention, referential equality checks, avoiding excessive memory clones via structural sharing.',
  },
  {
    id: 'q_fe_meta_2',
    company: 'Meta',
    field: 'frontend',
    topic: 'Infinite Scroll Virtualization',
    difficulty: 'Hard',
    question:
      'Design an infinite scrolling feed component (like Facebook Feed) capable of rendering 100,000 items without DOM bloat or memory leaks. Explain windowing and scroll estimation.',
    context: 'Meta Newsfeed & Marketplace UI Architecture Technical Screen.',
    expectedSignals:
      'Virtual windowing (react-window/react-virtualized), DOM element recycling, IntersectionObserver, dynamic row height measurement cache, image memory recycling.',
  },
  {
    id: 'q_fe_meta_3',
    company: 'Meta',
    field: 'frontend',
    topic: 'Custom React Hook & Race Conditions',
    difficulty: 'Medium',
    question:
      'Write or describe a custom React hook `useFetchWithAbort` that properly cancels pending network requests via AbortController when dependencies change or the component unmounts.',
    context: 'Meta Messenger Web & Threads frontend interview.',
    expectedSignals:
      'AbortController.abort() inside useEffect cleanup, handling AbortError gracefully, preventing state update warnings on unmounted components.',
  },

  // Amazon (3 Qs)
  {
    id: 'q_fe_amzn_1',
    company: 'Amazon',
    field: 'frontend',
    topic: 'Cross-Browser Security & XSS / CSRF',
    difficulty: 'Medium',
    question:
      'How do you defend a high-traffic web application against Stored XSS, Reflected XSS, and CSRF attacks? Contrast HttpOnly SameSite cookies with JWT local storage storage.',
    context: 'Amazon Retail Checkout & AWS Console UI engineering bar raiser.',
    expectedSignals:
      'Content Security Policy (CSP), HTML sanitization (DOMPurify), SameSite=Strict cookies vs Authorization Bearer header, X-XSS-Protection limitations.',
  },
  {
    id: 'q_fe_amzn_2',
    company: 'Amazon',
    field: 'frontend',
    topic: 'Client-Side Caching & Offline Capabilities',
    difficulty: 'Medium',
    question:
      'How would you architect offline-first shopping cart persistence in the browser? Compare IndexedDB, LocalStorage, and Service Worker Cache API.',
    context: 'Amazon Pay & 1-Click Buy frontend technical interview.',
    expectedSignals:
      'IndexedDB transaction guarantees, storage limits, Service Worker cache-first vs network-first strategy, sync events upon reconnect.',
  },
  {
    id: 'q_fe_amzn_3',
    company: 'Amazon',
    field: 'frontend',
    topic: 'Debounce vs Throttle Implementation',
    difficulty: 'Easy',
    question:
      'Explain the fundamental difference between debouncing and throttling. Where would you apply each in an autocomplete search bar versus a real-time window resize listener?',
    context: 'Amazon Search bar UI evaluation round.',
    expectedSignals:
      'Debounce delays execution until stillness (search input); throttle guarantees execution at periodic interval (scroll/resize). Bonus for leading/trailing flags.',
  },

  // Microsoft (3 Qs)
  {
    id: 'q_fe_msft_1',
    company: 'Microsoft',
    field: 'frontend',
    topic: 'TypeScript Advanced Generics & Utility Types',
    difficulty: 'Medium',
    question:
      'Explain how TypeScript conditional types (`T extends U ? X : Y`) work. How would you construct a custom `DeepReadonly<T>` or `NonNullableProperties<T>` type utility?',
    context: 'Microsoft Teams & Office 365 Web TypeScript technical interview.',
    expectedSignals:
      'Mapped types, recursive conditional evaluation, infer keyword, keyof indexing, type-narrowing safety in production enterprise codebases.',
  },
  {
    id: 'q_fe_msft_2',
    company: 'Microsoft',
    field: 'frontend',
    topic: 'Web Accessibility (a11y) & WCAG Compliance',
    difficulty: 'Easy',
    question:
      'How do you ensure a complex interactive modal dialog is fully accessible via keyboard and screen readers according to WAI-ARIA standards?',
    context: 'Microsoft Fluent UI & Inclusive Engineering assessment.',
    expectedSignals:
      'Focus trap (Tab / Shift+Tab cycling), restoring focus to trigger on close, aria-modal="true", role="dialog", Escape key listener, aria-labelledby.',
  },
  {
    id: 'q_fe_msft_3',
    company: 'Microsoft',
    field: 'frontend',
    topic: 'Micro-Frontends & Module Federation',
    difficulty: 'Hard',
    question:
      'How does Webpack 5 Module Federation work for enterprise micro-frontends? How do you prevent CSS collision and reconcile conflicting shared React versions between host and remotes?',
    context: 'Microsoft Azure Portal / Power Platform web architecture round.',
    expectedSignals:
      'Shared dependency singleton configuration, dynamic remotes loading at runtime, Shadow DOM or CSS Modules/BEM scoping, error boundaries for remote failures.',
  },

  // Netflix (3 Qs)
  {
    id: 'q_fe_nflx_1',
    company: 'Netflix',
    field: 'frontend',
    topic: 'Streaming UI & Client Memory Management',
    difficulty: 'Hard',
    question:
      'How do you handle memory profiling and garbage collection in a TV / Low-power device web browser running continuous video and infinite horizontal carousels?',
    context: 'Netflix TV UI / Big Screen Web client engineering round.',
    expectedSignals:
      'Chrome DevTools heap snapshots, detached DOM tree leaks, unbinding event listeners, canvas video rendering buffers, image memory reclamation.',
  },
  {
    id: 'q_fe_nflx_2',
    company: 'Netflix',
    field: 'frontend',
    topic: 'Reactive Programming with RxJS / Observables',
    difficulty: 'Medium',
    question:
      'How does an Observable pattern compare to Promises? In a search-as-you-type input, how would you chain `debounceTime`, `distinctUntilChanged`, and `switchMap` to avoid stale race responses?',
    context: 'Netflix Player & Studio Web technical screen.',
    expectedSignals:
      'Multiple emissions vs single resolution, cancellation of pending inner observables via switchMap, handling out-of-order responses.',
  },
  {
    id: 'q_fe_nflx_3',
    company: 'Netflix',
    field: 'frontend',
    topic: 'Server-Side Rendering (SSR) & Hydration Mismatch',
    difficulty: 'Medium',
    question:
      'What causes a React hydration error in SSR frameworks like Next.js, and what are the latency tradeoffs between SSR, SSG, and Incremental Static Regeneration (ISR)?',
    context: 'Netflix Global Landing Pages & Sign-up Flow round.',
    expectedSignals:
      'Browser vs server HTML mismatch (timestamps, window object checks, browser extensions), streaming SSR with suspense, CDN edge caching with stale-while-revalidate.',
  },
];
