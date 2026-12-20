export default [
  // ═══════════════════════════════════════════════════════════════════════════
  // 4. SYSTEM DESIGN & ARCHITECTURE
  // ═══════════════════════════════════════════════════════════════════════════
  // Meta (3 Qs)
  {
    id: 'q_sd_meta_1',
    company: 'Meta',
    field: 'system_design',
    topic: 'Design Real-Time Chat & Messaging (WhatsApp / Messenger)',
    difficulty: 'Hard',
    question:
      'Design an end-to-end real-time chat application supporting 1-on-1 messaging, group chats (500 members), presence indicators (online/offline), and read receipts.',
    context: 'Meta E5 / E6 System Design Interview (WhatsApp Infrastructure).',
    expectedSignals:
      'WebSocket gateway servers, message broker (Kafka/Pulsar), Cassandra/ScyllaDB for chronological chat storage, fan-out on write for group messages, heartbeat presence service in Redis.',
  },
  {
    id: 'q_sd_meta_2',
    company: 'Meta',
    field: 'system_design',
    topic: 'Design Social Media News Feed (Facebook Feed)',
    difficulty: 'Hard',
    question:
      'Design Facebook News Feed for 2 billion daily active users. Address feed generation trade-offs between Fan-Out-on-Write (Push) versus Fan-Out-on-Read (Pull) for celebrity accounts.',
    context: 'Meta Core Feed & Ranking infrastructure interview.',
    expectedSignals:
      'Hybrid model: Push to follower in-memory redis timelines for regular users; Pull at query time for celebrities (>100k followers). Ranking service, timeline cache.',
  },
  {
    id: 'q_sd_meta_3',
    company: 'Meta',
    field: 'system_design',
    topic: 'Design Distributed Web Crawler',
    difficulty: 'Hard',
    question:
      'Design a distributed web crawler capable of crawling 10 billion web pages per month. How do you handle URL deduplication, politeness policies, and robot.txt compliance?',
    context: 'Meta Search & AI indexing systems engineering round.',
    expectedSignals:
      'URL Frontier with priority and politeness queues (per domain), Bloom filter for visited URLs, content fingerprinting (SimHash) for duplicate detection, DNS cache.',
  },

  // Google (3 Qs)
  {
    id: 'q_sd_goog_1',
    company: 'Google',
    field: 'system_design',
    topic: 'Design YouTube / Video Streaming Platform',
    difficulty: 'Hard',
    question:
      'Design YouTube video upload, transcoding pipeline, and adaptive bitrate streaming (HLS / DASH) across global edge CDN nodes for millions of concurrent viewers.',
    context: 'Google L5 / L6 Media Infrastructure System Design round.',
    expectedSignals:
      'Chunked multi-part upload to Blob storage (GCS/S3), async task queue for transcoding into multiple resolutions (1080p, 720p, 480p), manifest generation, CDN edge caching strategy.',
  },
  {
    id: 'q_sd_goog_2',
    company: 'Google',
    field: 'system_design',
    topic: 'Design Google Docs Collaborative Real-Time Editor',
    difficulty: 'Hard',
    question:
      'Design a real-time collaborative document editing system like Google Docs. Compare Operational Transformation (OT) with Conflict-Free Replicated Data Types (CRDTs).',
    context: 'Google Workspace Core Architecture technical interview.',
    expectedSignals:
      'Centralized server state transformation (OT) vs peer-to-peer commutative state (CRDT - Yjs/Automerge), causal ordering, client undo/redo buffer, compaction of document history.',
  },
  {
    id: 'q_sd_goog_3',
    company: 'Google',
    field: 'system_design',
    topic: 'Design Distributed Unique ID Generator (Snowflake)',
    difficulty: 'Medium',
    question:
      'Design a distributed 64-bit strictly unique, roughly time-sorted ID generator capable of generating 100,000 IDs per second without database auto-increment bottlenecks.',
    context: 'Google Cloud Platform Foundation infrastructure round.',
    expectedSignals:
      'Twitter Snowflake structure: 1 sign bit + 41-bit timestamp (69 years) + 10-bit machine/datacenter ID + 12-bit sequence counter (4096 IDs per ms per node). Clock drift handling.',
  },

  // Amazon (3 Qs)
  {
    id: 'q_sd_amzn_1',
    company: 'Amazon',
    field: 'system_design',
    topic: 'Design Flash Sale / High-Concurrency Booking Engine',
    difficulty: 'Hard',
    question:
      'Design an e-commerce flash sale system (like Amazon Great Indian Festival) where 50,000 users attempt to checkout 500 limited stock iPhone units in the first 5 seconds.',
    context: 'Amazon SDE-3 / Principal Retail Systems Architecture interview.',
    expectedSignals:
      'Redis atomic Lua script `DECR` for stock pre-reservation, message queue decoupling (SQS) to throttle DB writes, virtual waiting room queue, cache warm-up, rate limiting checkout bots.',
  },
  {
    id: 'q_sd_amzn_2',
    company: 'Amazon',
    field: 'system_design',
    topic: 'Design Distributed Key-Value Store (Dynamo)',
    difficulty: 'Hard',
    question:
      'Design a distributed key-value store with high availability, eventual consistency, sloppy quorums (W + R > N), and hinted handoff based on the Amazon Dynamo paper.',
    context: 'Amazon AWS DynamoDB & S3 Core team system design round.',
    expectedSignals:
      'Consistent hashing ring, vector clocks for conflict resolution, read-repair, Merkle trees for anti-entropy sync, tunable consistency levels.',
  },
  {
    id: 'q_sd_amzn_3',
    company: 'Amazon',
    field: 'system_design',
    topic: 'Design URL Shortener Service (TinyURL)',
    difficulty: 'Easy',
    question:
      'Design a scalable URL shortener service handling 100 million new URLs per month and a 10:1 read-to-write ratio. Discuss hashing algorithms and custom aliases.',
    context: 'Standard Amazon SDE-2 System Design primer interview.',
    expectedSignals:
      'Base62 encoding of 64-bit ID (7 chars = 3.5 trillion URLs), MD5/SHA256 truncation vs auto-increment counter, caching top accessed URLs in Redis, HTTP 301 vs 302 redirect trade-offs.',
  },

  // Netflix (3 Qs)
  {
    id: 'q_sd_nflx_1',
    company: 'Netflix',
    field: 'system_design',
    topic: 'Design Netflix Open Connect CDN & Video Delivery',
    difficulty: 'Hard',
    question:
      'How does Netflix route video traffic to Open Connect Appliances (OCAs) deployed directly inside ISP networks? How do you prevent ISP backhaul congestion during peak streaming hours?',
    context: 'Netflix Edge & Content Delivery Infrastructure Architecture.',
    expectedSignals:
      'DNS steering and BGP routing, pre-positioning content during off-peak hours based on predicted regional views, health checking OCAs, byte-range caching.',
  },
  {
    id: 'q_sd_nflx_2',
    company: 'Netflix',
    field: 'system_design',
    topic: 'Design Recommendation Engine Scoring & Candidate Generation',
    difficulty: 'Hard',
    question:
      'Design the backend architecture serving personalized top-picks for 250 million users within 200 milliseconds. Discuss offline training vs nearline feature stores and online ranking.',
    context: 'Netflix Machine Learning Platform & Algorithmic Systems.',
    expectedSignals:
      'Two-stage architecture: Candidate retrieval (vector search / ANN in Milvus/Faiss from 100k to 500 items) followed by heavy neural ranking model inference; feature store (Redis/Feast).',
  },
  {
    id: 'q_sd_nflx_3',
    company: 'Netflix',
    field: 'system_design',
    topic: 'Design Centralized Logging & Anomaly Alerting',
    difficulty: 'Medium',
    question:
      'Design a real-time log analytics platform processing 5 TB of log events per hour from 50,000 microservice containers with search and automated threshold anomaly alerts.',
    context: 'Netflix Platform Engineering & Observability interview.',
    expectedSignals:
      'Log shippers (Vector/Fluentd) -> Kafka ingestion buffer -> Flink/Spark streaming aggregations -> Elasticsearch/OpenSearch indexing + S3 parquet deep archive.',
  },

  // Uber (3 Qs)
  {
    id: 'q_sd_uber_1',
    company: 'Uber',
    field: 'system_design',
    topic: 'Design Uber Ride Dispatch & Dynamic Surge Pricing',
    difficulty: 'Hard',
    question:
      'Design Uber ride matching and real-time surge pricing engine. How do you aggregate supply (available drivers) and demand (requested rides) in micro-regions every 10 seconds?',
    context: 'Uber Core Marketplace Dynamic Pricing system design.',
    expectedSignals:
      'Spatial grid aggregation using H3 hexagons, streaming stateful processing (Apache Flink), surge multiplier calculation curve, atomic lock on driver dispatch to avoid double-assignment.',
  },
  {
    id: 'q_sd_uber_2',
    company: 'Uber',
    field: 'system_design',
    topic: 'Design Real-Time ETA Calculation & Routing Service',
    difficulty: 'Hard',
    question:
      'Design an ETA routing service that recalculates arrival estimates for 15 million rides simultaneously, accounting for real-time traffic slowdowns and road construction.',
    context: 'Uber Routing & Maps Infrastructure evaluation.',
    expectedSignals:
      'Contraction Hierarchies / A* search on partitioned road network graph, live segment speed overlays, pre-computed routing tables, caching common OD (origin-destination) routes.',
  },
  {
    id: 'q_sd_uber_3',
    company: 'Uber',
    field: 'system_design',
    topic: 'Design Distributed Notification & Push Engine',
    difficulty: 'Medium',
    question:
      'Design an omni-channel notification engine (APNs, FCM, SMS, Email) sending 50 million notifications daily with prioritization, user opt-out preferences, and frequency capping.',
    context: 'Uber Customer Communications Platform interview.',
    expectedSignals:
      'Queue per channel (priority lanes for OTP vs marketing), idempotency key on notification dispatch, user preference service in Redis, dead-letter fallback (Push fails -> send SMS).',
  },
];
