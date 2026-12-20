export default [
  // ═══════════════════════════════════════════════════════════════════════════
  // 2. BACKEND & APIS & DISTRIBUTED SYSTEMS (Node.js, Express, Microservices)
  // ═══════════════════════════════════════════════════════════════════════════
  // Amazon (3 Qs)
  {
    id: 'q_be_amzn_1',
    company: 'Amazon',
    field: 'backend',
    topic: 'Idempotency in Distributed Payment / Order APIs',
    difficulty: 'Medium',
    question:
      'How do you guarantee strict idempotency for financial transactions and checkout order creation when network retries or client timeouts occur?',
    context: 'Amazon Pay & Retail Order Processing Systems SDE-2 round.',
    expectedSignals:
      'Unique Idempotency-Key in HTTP headers, atomic DB insert / Redis lock with TTL, storing request status and returning identical cached response upon duplicate key.',
  },
  {
    id: 'q_be_amzn_2',
    company: 'Amazon',
    field: 'backend',
    topic: 'Database Locking: Pessimistic vs Optimistic',
    difficulty: 'Medium',
    question:
      'When multiple customers attempt to purchase the final item in warehouse inventory simultaneously, how do you prevent race conditions using optimistic vs pessimistic locking?',
    context: 'Amazon Inventory & Fulfillment Services technical interview.',
    expectedSignals:
      '`SELECT FOR UPDATE` (pessimistic) vs version column `UPDATE items SET stock = stock - 1, version = version + 1 WHERE id = ? AND version = ?` (optimistic), retry strategies, throughput impact.',
  },
  {
    id: 'q_be_amzn_3',
    company: 'Amazon',
    field: 'backend',
    topic: 'Asynchronous Event-Driven Messaging (SQS / Kafka)',
    difficulty: 'Hard',
    question:
      'Explain at-least-once vs exactly-once delivery semantics in message queues. How do you design consumer worker services to safely tolerate duplicated messages and dead-letter queue (DLQ) retries?',
    context: 'Amazon AWS Core Distributed Services SDE-2 / SDE-3 round.',
    expectedSignals:
      'Consumer idempotency via processed message dedup keys, poison pill handling, exponential backoff with jitter, DLQ alerting.',
  },

  // Google (3 Qs)
  {
    id: 'q_be_goog_1',
    company: 'Google',
    field: 'backend',
    topic: 'gRPC vs REST & Protocol Buffers Serialization',
    difficulty: 'Medium',
    question:
      'Compare gRPC with HTTP/2 and Protobuf against traditional REST APIs with JSON. Why does Google prefer Protobuf for internal inter-service remote procedure calls?',
    context: 'Google Core Infrastructure & Cloud backend engineering round.',
    expectedSignals:
      'Binary packing compactness, strongly typed schemas, multiplexing multiple streams on single TCP connection, bi-directional streaming, lower CPU parsing overhead.',
  },
  {
    id: 'q_be_goog_2',
    company: 'Google',
    field: 'backend',
    topic: 'Node.js Non-Blocking I/O & Thread Pool Starvation',
    difficulty: 'Medium',
    question:
      'Node.js is single-threaded for JavaScript execution, but how does libuv handle file I/O, DNS lookup, and cryptographic computations? How can thread pool starvation occur?',
    context: 'Google Cloud Platform Serverless / Firebase Functions interview.',
    expectedSignals:
      'libuv default UV_THREADPOOL_SIZE (4 threads), blocking synchronous calls (crypto.pbkdf2Sync / fs.readFileSync) stalling all async tasks, cluster module vs worker threads.',
  },
  {
    id: 'q_be_goog_3',
    company: 'Google',
    field: 'backend',
    topic: 'Distributed Tracing & Distributed Context Propagation',
    difficulty: 'Hard',
    question:
      'How do you trace a single user request traversing 20 internal microservices using OpenTelemetry / W3C Trace Context headers (traceparent, tracestate)?',
    context: 'Google SRE & Observability Infrastructure evaluation.',
    expectedSignals:
      'Span ID, Trace ID correlation across HTTP/gRPC boundaries, baggage propagation, tail-based vs head-based sampling to control storage overhead.',
  },

  // Microsoft (3 Qs)
  {
    id: 'q_be_msft_1',
    company: 'Microsoft',
    field: 'backend',
    topic: 'API Rate Limiting & Throttling Algorithms',
    difficulty: 'Medium',
    question:
      'Explain Token Bucket, Leaky Bucket, and Sliding Window Log rate limiting algorithms. How would you implement distributed rate limiting across a cluster using Redis?',
    context: 'Microsoft Graph API & Azure API Management team interview.',
    expectedSignals:
      'Sliding window counter using Redis sorted sets (ZREMRANGEBYSCORE + ZADD) or Lua scripts for atomic token consumption, handling burst capacity vs smooth throttling.',
  },
  {
    id: 'q_be_msft_2',
    company: 'Microsoft',
    field: 'backend',
    topic: 'SQL Query Optimization & B-Tree Index Mechanics',
    difficulty: 'Medium',
    question:
      'Explain how B-Tree indexes function in PostgreSQL/MySQL. Why does `WHERE age = 30 AND status = "active"` benefit from a composite index `(status, age)`, and what is index selectivity?',
    context: 'Microsoft Azure SQL Database & Cosmos DB team round.',
    expectedSignals:
      'Leftmost prefix rule, clustered vs non-clustered index, cardinality and selectivity, index-only scans (covering index), avoid indexing low cardinality columns like booleans alone.',
  },
  {
    id: 'q_be_msft_3',
    company: 'Microsoft',
    field: 'backend',
    topic: 'Zero-Downtime Database Schema Migrations',
    difficulty: 'Hard',
    question:
      'How do you rename a column or add a non-nullable column with a default value to a 500-million-row production database table without taking downtime or holding exclusive table locks?',
    context: 'Microsoft Enterprise Cloud reliability engineering round.',
    expectedSignals:
      'Expand and contract pattern: 1) add new nullable column, 2) double-write in backend, 3) backfill historical rows in small batches, 4) switch reads, 5) drop old column.',
  },

  // Uber (3 Qs)
  {
    id: 'q_be_uber_1',
    company: 'Uber',
    field: 'backend',
    topic: 'Geospatial Indexing & High-Frequency Location Ingestion',
    difficulty: 'Hard',
    question:
      'How do you ingest and query GPS coordinates from 2 million active drivers every 4 seconds to match riders within a 2 km radius? Compare Uber H3 hexagonal indexing with GeoHash / R-Tree.',
    context: 'Uber Rider / Driver Matching Platform engineering interview.',
    expectedSignals:
      'Hexagonal hierarchical spatial index (Uber H3), integer bitmask representations, in-memory spatial caches (Redis GEO / custom memory grid), pub/sub geospatial partitions.',
  },
  {
    id: 'q_be_uber_2',
    company: 'Uber',
    field: 'backend',
    topic: 'Circuit Breaker Pattern & Cascading Failures',
    difficulty: 'Medium',
    question:
      'How does a Circuit Breaker (Closed, Open, Half-Open) protect backend microservices from cascading failure when a downstream partner API becomes unresponsive?',
    context: 'Uber Core Platform Resiliency technical screen.',
    expectedSignals:
      'Failure threshold triggers, timeout bounds, fallback degraded responses, exponential probing in half-open state, correlation with bulkheads.',
  },
  {
    id: 'q_be_uber_3',
    company: 'Uber',
    field: 'backend',
    topic: 'WebSocket Connection Management at Scale',
    difficulty: 'Medium',
    question:
      'How do you maintain 5 million persistent WebSocket connections for real-time driver ride dispatch across multiple stateless server nodes?',
    context: 'Uber Real-time Push Messaging team evaluation.',
    expectedSignals:
      'Redis Pub/Sub or Kafka routing backbone, sticky sessions vs connection brokers, TCP socket file descriptor limits (ulimit), ping-pong heartbeats to detect ghost sockets.',
  },

  // Netflix (3 Qs)
  {
    id: 'q_be_nflx_1',
    company: 'Netflix',
    field: 'backend',
    topic: 'Distributed Caching Strategies: Cache-Aside vs Write-Through',
    difficulty: 'Medium',
    question:
      'Contrast Cache-Aside, Write-Through, and Write-Behind caching strategies. How do you mitigate Cache Stampede (Thundering Herd) and Cache Penetration when cache keys expire?',
    context: 'Netflix Playback and Recommendation API platform round.',
    expectedSignals:
      'Probabilistic early expiration (XFetch), mutex locking around cache miss DB queries, Bloom filters for non-existent keys (penetration), jitter on TTLs.',
  },
  {
    id: 'q_be_nflx_2',
    company: 'Netflix',
    field: 'backend',
    topic: 'Chaos Engineering & Graceful Degradation',
    difficulty: 'Hard',
    question:
      'How do you design a tiered fallback response in your backend APIs so that when recommendation engines crash, users still see a working home feed instead of HTTP 500 errors?',
    context: 'Netflix Chaos Monkey & Resilience team interview.',
    expectedSignals:
      'Graceful degradation, static pre-baked popular titles fallback, feature flags, aggressive client-side caching, circuit breaking with fallback lambdas.',
  },
  {
    id: 'q_be_nflx_3',
    company: 'Netflix',
    field: 'backend',
    topic: 'Data Partitioning & Consistent Hashing',
    difficulty: 'Hard',
    question:
      'Explain how Consistent Hashing with virtual nodes prevents massive data reshuffling when nodes join or leave a distributed caching or database cluster.',
    context: 'Netflix EVCache / Distributed Data tier interview.',
    expectedSignals:
      'Hash ring topology (0 to 2^32-1), virtual nodes for uniform distribution, O(1/N) keys migrated on node churn, replica placement strategies.',
  },
];
