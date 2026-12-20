export default [
  // ═══════════════════════════════════════════════════════════════════════════
  // 7. JAVA & SPRING BOOT ENTERPRISE
  // ═══════════════════════════════════════════════════════════════════════════
  // Amazon (3 Qs)
  {
    id: 'q_java_amzn_1',
    company: 'Amazon',
    field: 'java',
    topic: 'JVM Garbage Collection: G1GC vs ZGC Mechanics',
    difficulty: 'Hard',
    question:
      'Compare G1GC with low-latency ZGC (Z Garbage Collector). How does ZGC achieve sub-millisecond stop-the-world (STW) pauses even on multi-terabyte heap allocations using colored pointers?',
    context: 'Amazon Payments & Retail Core Java services interview.',
    expectedSignals:
      'Colored pointers (reference bitmask metadata), load barriers on memory dereference, concurrent marking and relocation phases eliminating long STW pauses.',
  },
  {
    id: 'q_java_amzn_2',
    company: 'Amazon',
    field: 'java',
    topic: 'Spring Boot Dependency Injection & Bean Lifecycles',
    difficulty: 'Medium',
    question:
      'Explain the lifecycle of a Spring Bean from instantiation to destruction. How does Spring detect and resolve circular dependencies between `@Service` beans in Singleton scope?',
    context: 'Amazon SDE-2 Enterprise Java Services technical screen.',
    expectedSignals:
      'Three-stage cache in DefaultSingletonBeanRegistry (singletonObjects, earlySingletonObjects, singletonFactories), BeanPostProcessor callbacks, `@PostConstruct` vs InitializingBean.',
  },
  {
    id: 'q_java_amzn_3',
    company: 'Amazon',
    field: 'java',
    topic: 'Java Concurrency: ConcurrentHashMap Internals',
    difficulty: 'Medium',
    question:
      'How does ConcurrentHashMap achieve high concurrent read/write throughput without global synchronized locks in Java 8+? Compare CAS (Compare-And-Swap) with synchronized bucket heads.',
    context: 'Amazon High-Throughput Services SDE-2 interview.',
    expectedSignals:
      'Lock-free CAS for empty bucket insertion, synchronizing only the root node of single hash bin during collision, volatile Node.val for lock-free reads, TreeBin conversion at 8 nodes.',
  },

  // Microsoft (3 Qs)
  {
    id: 'q_java_msft_1',
    company: 'Microsoft',
    field: 'java',
    topic: 'Java Memory Model (JMM) & Volatile Keyword',
    difficulty: 'Hard',
    question:
      'What is the Java Memory Model happens-before guarantee? Why does `volatile` guarantee visibility and prevent instruction reordering without providing mutual exclusion (atomicity)?',
    context: 'Microsoft Cloud & Enterprise Java Infrastructure technical screen.',
    expectedSignals:
      'CPU memory barriers (LoadLoad, StoreStore), flush to main memory, CPU cache coherency (MESI protocol), why `volatile int count; count++` is not thread-safe (requires AtomicInteger).',
  },
  {
    id: 'q_java_msft_2',
    company: 'Microsoft',
    field: 'java',
    topic: 'Spring Boot Transactional Propagation & Pitfalls',
    difficulty: 'Medium',
    question:
      'Explain Spring `@Transactional` propagation types (REQUIRED vs REQUIRES_NEW). Why does calling a `@Transactional` method from within the same class fail to initiate a new transaction?',
    context: 'Microsoft Commerce & Billing Platform Java interview.',
    expectedSignals:
      'Spring CGLIB / JDK dynamic AOP proxy interception: internal `this.method()` bypasses proxy layer; rollbackFor default on unchecked RuntimeExceptions vs checked exceptions.',
  },
  {
    id: 'q_java_msft_3',
    company: 'Microsoft',
    field: 'java',
    topic: 'Java Virtual Threads (Project Loom)',
    difficulty: 'Medium',
    question:
      'How do Java 21 Virtual Threads revolutionize asynchronous programming compared to traditional 1:1 OS Platform Threads? What is thread pinning and carrier thread unmounting?',
    context: 'Microsoft Azure Core Services Java 21 adoption round.',
    expectedSignals:
      'M:N lightweight user-mode threads mounted on carrier ForkJoinPool, unmounting on non-blocking I/O, thread pinning when executing synchronized blocks or native JNI calls.',
  },

  // Oracle (3 Qs)
  {
    id: 'q_java_orcl_1',
    company: 'Oracle',
    field: 'java',
    topic: 'Java ClassLoader Hierarchy & Delegation Model',
    difficulty: 'Hard',
    question:
      'Explain the Parent Delegation model in Java ClassLoaders (Bootstrap, Extension/Platform, Application). How do application servers or OSGi break this model to allow hot code swapping?',
    context: 'Oracle JVM & WebLogic Core Engineering interview.',
    expectedSignals:
      'Child delegates to parent first to prevent tampering with core classes (`java.lang.*`), custom `loadClass()` override for child-first loading in servlet containers, class isolation.',
  },
  {
    id: 'q_java_orcl_2',
    company: 'Oracle',
    field: 'java',
    topic: 'JPA / Hibernate N+1 Query Problem & Solutions',
    difficulty: 'Medium',
    question:
      'What causes the notorious N+1 query problem in Hibernate when fetching `@OneToMany` relationships? Compare `JOIN FETCH`, `@EntityGraph`, and Batch Size (`default_batch_fetch_size`).',
    context: 'Oracle Cloud Applications Database & JPA engineering round.',
    expectedSignals:
      'Lazy loading triggering individual SELECT query per child entity, JPQL `JOIN FETCH` resulting in single query, `@BatchSize(size = 50)` using SQL `IN (?, ?...)`, pagination memory risks.',
  },
  {
    id: 'q_java_orcl_3',
    company: 'Oracle',
    field: 'java',
    topic: 'Java Reflection vs MethodHandles vs Bytecode Manipulation',
    difficulty: 'Hard',
    question:
      'Why is standard Java Reflection slow compared to direct method invocation? How do `MethodHandles` (JSR 292) and Bytecode manipulation (ByteBuddy/ASM) achieve near-native performance?',
    context: 'Oracle Java Language & Compiler Tools team round.',
    expectedSignals:
      'Security access checks, boxing/unboxing overhead, JIT inability to inline reflective invocations; MethodHandle invocation inlining by GraalVM/HotSpot after type profiling.',
  },

  // Google (3 Qs)
  {
    id: 'q_java_goog_1',
    company: 'Google',
    field: 'java',
    topic: 'Google Guava & Immutability Patterns',
    difficulty: 'Easy',
    question:
      'Why does Google mandate `ImmutableList` and `ImmutableMap` across its internal Java codebases? Compare defensive copying with unmodifiable collections (`Collections.unmodifiableList`).',
    context: 'Google Core Libraries & Shared Java Infrastructure round.',
    expectedSignals:
      '`unmodifiableList` is only a wrapper (if backing collection changes, view changes); immutable collections guarantee thread safety, zero synchronization overhead, and memory compaction.',
  },
  {
    id: 'q_java_goog_2',
    company: 'Google',
    field: 'java',
    topic: 'Java Generics Type Erasure & Reification',
    difficulty: 'Medium',
    question:
      'Why cannot you instantiate `new T()` or `new T[10]` in Java Generics? How does Type Erasure work at bytecode level and how does Super Type Tokens (`TypeToken<T>`) capture generic types at runtime?',
    context: 'Google Android Framework & Gson team interview.',
    expectedSignals:
      'Backward compatibility with pre-Java 5 JVMs, type information erased and replaced with upper bound / Object and synthetic casts inserted; anonymous inner class retaining metadata in Signature attribute.',
  },
  {
    id: 'q_java_goog_3',
    company: 'Google',
    field: 'java',
    topic: 'High-Performance Java: Memory Alignment & Off-Heap Storage',
    difficulty: 'Hard',
    question:
      'How do high-frequency applications use `sun.misc.Unsafe` or `Foreign Function & Memory API` (Project Panama) to allocate memory off-heap, bypassing Garbage Collection overhead completely?',
    context: 'Google Ads High-Throughput Auction Bidding engine round.',
    expectedSignals:
      'Direct byte buffers, avoiding GC pauses for multi-gigabyte caches, manual memory deallocation lifecycle, cache line padding (preventing false sharing via `@Contended`).',
  },

  // Goldman Sachs (3 Qs)
  {
    id: 'q_java_gs_1',
    company: 'Goldman Sachs',
    field: 'java',
    topic: 'LMAX Disruptor Pattern & Ring Buffers',
    difficulty: 'Hard',
    question:
      'How does the LMAX Disruptor pattern achieve millions of transactions per second on single core Java systems? Explain mechanical sympathy, ring buffers, and sequence barriers.',
    context: 'Goldman Sachs Electronic Trading Platform Java interview.',
    expectedSignals:
      'Pre-allocated contiguous memory ring buffer avoiding object allocations, lock-free sequence counters with CAS, cache-line padding to prevent false sharing between consumer/producer.',
  },
  {
    id: 'q_java_gs_2',
    company: 'Goldman Sachs',
    field: 'java',
    topic: 'BigDecimal vs Floating Point for Financial Calculations',
    difficulty: 'Easy',
    question:
      'Why must financial monetary amounts never be represented using `double` or `float` in Java? Explain binary floating-point representation IEEE 754 and `BigDecimal.valueOf()`.',
    context: 'Goldman Sachs Risk & Pricing Core Java assessment.',
    expectedSignals:
      'Inability to accurately represent decimal fractions like 0.1 in binary (results in precision accumulation error); `new BigDecimal(0.1)` vs `new BigDecimal("0.1")` or `BigDecimal.valueOf(0.1)`.',
  },
  {
    id: 'q_java_gs_3',
    company: 'Goldman Sachs',
    field: 'java',
    topic: 'Distributed Transactions & Saga Pattern in Spring Boot',
    difficulty: 'Hard',
    question:
      'How do you coordinate distributed transactions across multiple microservices without Two-Phase Commit (2PC) blocking locks? Contrast Choreography vs Orchestration in the Saga pattern.',
    context: 'Goldman Sachs Transaction Banking & Clearing interview.',
    expectedSignals:
      'Compensating transactions on failure, eventual consistency, event-driven choreography via Kafka vs centralized state machine orchestrator (Temporal/Camunda).',
  },
];
