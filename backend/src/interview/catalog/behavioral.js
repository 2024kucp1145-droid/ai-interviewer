export default [
  // ═══════════════════════════════════════════════════════════════════════════
  // 8. BEHAVIORAL & LEADERSHIP PRINCIPLES
  // ═══════════════════════════════════════════════════════════════════════════
  // Amazon (3 Qs)
  {
    id: 'q_beh_amzn_1',
    company: 'Amazon',
    field: 'behavioral',
    topic: 'Customer Obsession & Bias for Action',
    difficulty: 'Medium',
    question:
      'Tell me about a time when you had to make an urgent technical decision without having all the required data. What calculated risks did you take and what was the customer outcome?',
    context: 'Amazon SDE / Engineering Manager Leadership Principles Bar Raiser.',
    expectedSignals:
      'STAR method (Situation, Task, Action, Result), two-way door decision framework, customer-first metrics, quantifying business impact and learnings.',
  },
  {
    id: 'q_beh_amzn_2',
    company: 'Amazon',
    field: 'behavioral',
    topic: 'Have Backbone; Disagree and Commit',
    difficulty: 'Medium',
    question:
      'Describe a situation where you strongly disagreed with a senior leader or architect on an architectural direction. How did you present your counter-evidence, and what happened after the final decision?',
    context: 'Amazon SDE-2 / SDE-3 Leadership Evaluation.',
    expectedSignals:
      'Respectful and data-driven debate, focusing on system requirements rather than ego, committing 100% to team execution once a decision was finalized.',
  },
  {
    id: 'q_beh_amzn_3',
    company: 'Amazon',
    field: 'behavioral',
    topic: 'Ownership & Deep Dive (Root Cause Analysis)',
    difficulty: 'Medium',
    question:
      'Tell me about a critical production outage or bug that occurred in your service. How did you diagnose the root cause using the 5 Whys, and what systemic guardrails did you put in place?',
    context: 'Amazon Correction of Error (COE) / Bar Raiser assessment.',
    expectedSignals:
      'Taking personal responsibility, 5 Whys RCA, automating regression tests, preventive monitors rather than blaming individuals.',
  },

  // Google (3 Qs)
  {
    id: 'q_beh_goog_1',
    company: 'Google',
    field: 'behavioral',
    topic: 'Googliness & Navigating Ambiguity',
    difficulty: 'Medium',
    question:
      'Describe a project where the initial requirements were extremely vague and stakeholders had conflicting visions. How did you navigate the ambiguity to create alignment and deliver?',
    context: 'Google Googliness & Culture Technical Fit round.',
    expectedSignals:
      'Proactive requirement clarification, creating rapid prototypes or RFCs to get feedback, empathetic stakeholder collaboration, doing the right thing for users.',
  },
  {
    id: 'q_beh_goog_2',
    company: 'Google',
    field: 'behavioral',
    topic: 'Collaboration Across Diverse Global Teams',
    difficulty: 'Easy',
    question:
      'Tell me about a time you worked with a cross-functional teammate (e.g. Product Manager, Designer, QA) who had a very different working style or communication friction with you.',
    context: 'Google Collaborative Engineering & Teamwork round.',
    expectedSignals:
      'Active listening, seeking common goals, adapting communication style, positive conflict resolution without escalation.',
  },
  {
    id: 'q_beh_goog_3',
    company: 'Google',
    field: 'behavioral',
    topic: 'Pushing Technical Boundaries & Learning from Failure',
    difficulty: 'Medium',
    question:
      'Walk through an ambitious technical initiative or prototype you championed that ultimately did not succeed or was shelved. What did you learn and how did it influence your future engineering decisions?',
    context: 'Google Innovation & Growth Mindset assessment.',
    expectedSignals:
      'Intellectual humility, rapid experimentation, extracting valuable reusable learnings, celebrating courageous attempts.',
  },

  // Microsoft (3 Qs)
  {
    id: 'q_beh_msft_1',
    company: 'Microsoft',
    field: 'behavioral',
    topic: 'Growth Mindset & Adopting Unfamiliar Tech',
    difficulty: 'Easy',
    question:
      'Tell me about a time you had to deliver on a critical feature using a programming language or framework you had never used before under a tight deadline. How did you ramp up?',
    context: 'Microsoft Growth Mindset & Continuous Learning evaluation.',
    expectedSignals:
      'Disciplined self-learning, consulting documentation and team mentors, delivering incremental working code, turning the learning into team knowledge.',
  },
  {
    id: 'q_beh_msft_2',
    company: 'Microsoft',
    field: 'behavioral',
    topic: 'Mentorship & Elevating Others',
    difficulty: 'Medium',
    question:
      'Describe an occasion where you noticed a junior engineer or intern was struggling with a complex codebase or feeling imposter syndrome. How did you support and mentor them?',
    context: 'Microsoft Senior Engineer Leadership & Inclusion interview.',
    expectedSignals:
      'Empathy, pair programming, breaking tasks into manageable milestones, celebrating their independent wins, creating psychological safety.',
  },
  {
    id: 'q_beh_msft_3',
    company: 'Microsoft',
    field: 'behavioral',
    topic: 'Customer Focus & Resolving Technical Debt',
    difficulty: 'Medium',
    question:
      'How do you balance pushing for clean code and refactoring accumulated technical debt against strict product feature launch deadlines demanded by business management?',
    context: 'Microsoft Engineering Excellence & Pragmatism interview.',
    expectedSignals:
      'Quantifying technical debt in terms of developer velocity, incident rates, and customer latency; allocating dedicated 15-20% capacity in sprint cycles.',
  },

  // Meta (3 Qs)
  {
    id: 'q_beh_meta_1',
    company: 'Meta',
    field: 'behavioral',
    topic: 'Move Fast & Ruthless Prioritization',
    difficulty: 'Medium',
    question:
      'Meta operates with a "Move Fast" philosophy. Describe a time you made a deliberate technical trade-off (e.g. cutting scope or shipping with known non-critical bugs) to hit a competitive market window.',
    context: 'Meta Cultural Fit & Speed of Execution screen.',
    expectedSignals:
      'Understanding business value vs engineering perfectionism, risk containment, establishing clear post-launch cleanup tickets, tracking monitoring metrics.',
  },
  {
    id: 'q_beh_meta_2',
    company: 'Meta',
    field: 'behavioral',
    topic: 'Handling Direct Constructive Feedback',
    difficulty: 'Easy',
    question:
      'Tell me about the toughest, most critical code review or performance review feedback you have ever received. How did you react emotionally and how did it change your engineering practices?',
    context: 'Meta Open Communication & Feedback interview.',
    expectedSignals:
      'Receptiveness without defensiveness, separating self-worth from code, concrete behavior changes, thanking the reviewer for their investment.',
  },
  {
    id: 'q_beh_meta_3',
    company: 'Meta',
    field: 'behavioral',
    topic: 'High Agency & Solving Ambiguous Broken Systems',
    difficulty: 'Medium',
    question:
      'Describe a situation where an important issue or broken internal workflow was nobody’s explicit responsibility, but you stepped up and fixed it for the whole team.',
    context: 'Meta High-Impact Ownership interview.',
    expectedSignals:
      'Internal locus of control, proactive tool creation, improving team productivity, inspiring others to take initiative.',
  },

  // Netflix (3 Qs)
  {
    id: 'q_beh_nflx_1',
    company: 'Netflix',
    field: 'behavioral',
    topic: 'Freedom and Responsibility & Context Not Control',
    difficulty: 'Hard',
    question:
      'Netflix culture emphasizes "Freedom and Responsibility" with minimal micro-management. Tell me about a time you operated autonomously as the single decision maker on a critical project.',
    context: 'Netflix Culture Memo & Executive Leadership interview.',
    expectedSignals:
      'Seeking context actively from cross-functional peers, self-discipline, accountable for outcomes without shifting blame, high transparency.',
  },
  {
    id: 'q_beh_nflx_2',
    company: 'Netflix',
    field: 'behavioral',
    topic: 'Radical Candor & Courageous Conversations',
    difficulty: 'Medium',
    question:
      'Tell me about a time you had to deliver direct, uncomfortable feedback to a peer or manager whose performance or code quality was hurting the project velocity.',
    context: 'Netflix High Performance & Radical Candor interview.',
    expectedSignals:
      'Caring personally while challenging directly, timely 1-on-1 private conversation, factual examples, helping them find a path to improvement.',
  },
  {
    id: 'q_beh_nflx_3',
    company: 'Netflix',
    field: 'behavioral',
    topic: 'Keeper Test Mindset & Talent Density',
    difficulty: 'Hard',
    question:
      'Netflix aims for high talent density (the "Keeper Test"). What does excellence mean to you in day-to-day engineering, and how do you hold yourself and your teammates to high standards?',
    context: 'Netflix Culture & Senior Staff round.',
    expectedSignals:
      'Commitment to high quality, constructive rigor in code reviews, continuous curiosity, pride in team excellence rather than individual heroics.',
  },
];
