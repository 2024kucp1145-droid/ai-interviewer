export default [
  // ═══════════════════════════════════════════════════════════════════════════
  // 6. DEVOPS, CLOUD & INFRASTRUCTURE / SRE
  // ═══════════════════════════════════════════════════════════════════════════
  // Amazon AWS (3 Qs)
  {
    id: 'q_ops_amzn_1',
    company: 'Amazon',
    field: 'devops',
    topic: 'Kubernetes Pod Scheduling & Resource Constraints',
    difficulty: 'Medium',
    question:
      'Explain the difference between Kubernetes CPU/Memory `requests` versus `limits`. What triggers OOMKilled (Exit Code 137) vs CPU Throttling, and how does CFS quota operate?',
    context: 'Amazon EKS & AWS Cloud Infrastructure DevOps evaluation.',
    expectedSignals:
      'Requests dictate node scheduling placement; limits enforced by Linux cgroups. Memory exceeded triggers kernel OOM killer kill; CPU exceeded results in CFS bandwidth throttling without pod termination.',
  },
  {
    id: 'q_ops_amzn_2',
    company: 'Amazon',
    field: 'devops',
    topic: 'Infrastructure as Code: Terraform State & Drift Detection',
    difficulty: 'Medium',
    question:
      'How does Terraform manage state in enterprise remote backends (S3 + DynamoDB locking)? What is configuration drift and how do you reconcile out-of-band AWS console modifications?',
    context: 'Amazon Managed Cloud DevOps Engineer interview.',
    expectedSignals:
      'State locking prevents concurrent corruptions; `terraform plan` refreshes state against real cloud resources; `terraform import` or state surgery for drift reconciliation.',
  },
  {
    id: 'q_ops_amzn_3',
    company: 'Amazon',
    field: 'devops',
    topic: 'Blue-Green vs Canary Deployment with Istio Service Mesh',
    difficulty: 'Hard',
    question:
      'How do you execute a 95/5 traffic split canary deployment for a critical microservice using Istio VirtualService and automated Prometheus error-rate rollback?',
    context: 'Amazon High-Scale Cloud Operations Bar Raiser round.',
    expectedSignals:
      'VirtualService weight routing, Envoy sidecar proxy injection, Flagger / Argo Rollouts for automated canary analysis, rolling back if HTTP 5xx rate exceeds 0.5%.',
  },

  // Google GCP (3 Qs)
  {
    id: 'q_ops_goog_1',
    company: 'Google',
    field: 'devops',
    topic: 'SRE Principles: Error Budgets & SLA / SLO / SLI',
    difficulty: 'Medium',
    question:
      'Define SLI, SLO, and SLA. If an API has a 99.9% monthly availability SLO, calculate its total permissible downtime budget. What happens when the error budget is exhausted?',
    context: 'Google Site Reliability Engineering (SRE) Core Assessment.',
    expectedSignals:
      'SLI (measured metric), SLO (internal target, 43.8 minutes allowed downtime/month for 99.9%), SLA (contractual legal penalty). Freezing feature rollouts to prioritize stability when budget spent.',
  },
  {
    id: 'q_ops_goog_2',
    company: 'Google',
    field: 'devops',
    topic: 'Docker Multi-Stage Builds & Container Security',
    difficulty: 'Easy',
    question:
      'How do Docker multi-stage builds dramatically shrink production container image size and eliminate security attack vectors? Why should containers never run as root?',
    context: 'Google Container Registry & Cloud Run security technical screen.',
    expectedSignals:
      'Separating build dependencies (compilers, npm devDependencies) from lean runtime image (distroless / alpine), running as unprivileged non-root USER 1001, scanning CVEs with Trivy.',
  },
  {
    id: 'q_ops_goog_3',
    company: 'Google',
    field: 'devops',
    topic: 'Kubernetes Ingress & Service Networking Internals',
    difficulty: 'Hard',
    question:
      'Trace the complete network packet path when an external HTTPS request reaches a Kubernetes Ingress Controller, traverses kube-proxy (iptables/IPVS), and lands on an application Pod.',
    context: 'Google Kubernetes Engine (GKE) networking team interview.',
    expectedSignals:
      'NodePort / Cloud Load Balancer -> Ingress NGINX / Envoy -> CoreDNS resolution -> iptables DNAT rules rewrite destination IP to Pod IP -> veth pair into pod network namespace.',
  },

  // Microsoft Azure (3 Qs)
  {
    id: 'q_ops_msft_1',
    company: 'Microsoft',
    field: 'devops',
    topic: 'CI/CD Pipeline Security & Secret Management',
    difficulty: 'Medium',
    question:
      'How do you prevent secrets leakage in GitHub Actions / Azure DevOps pipelines? Explain OpenID Connect (OIDC) federated credentials without storing long-lived cloud keys.',
    context: 'Microsoft Cloud Security & DevSecOps engineering round.',
    expectedSignals:
      'Short-lived JWT token exchange via OIDC with AWS/Azure, avoiding hardcoded static access keys, secret masking in console logs, HashiCorp Vault / Azure Key Vault.',
  },
  {
    id: 'q_ops_msft_2',
    company: 'Microsoft',
    field: 'devops',
    topic: 'Linux System Debugging & Kernel Metrics',
    difficulty: 'Hard',
    question:
      'A Linux server exhibits 100% CPU utilization, but `top` displays no individual process consuming more than 5%. How do you diagnose high I/O wait, hardware interrupts, or zombie processes?',
    context: 'Microsoft Azure Linux OS Infrastructure & Hyper-V team round.',
    expectedSignals:
      'Checking `dmesg`, `vmstat 1`, `iostat -xz 1`, `/proc/interrupts`, checking for excessive context switching (`pidstat -w`), kernel threads stuck in uninterruptible sleep state (D-state).',
  },
  {
    id: 'q_ops_msft_3',
    company: 'Microsoft',
    field: 'devops',
    topic: 'Disaster Recovery (DR): RTO and RPO Architecture',
    difficulty: 'Medium',
    question:
      'Contrast Recovery Time Objective (RTO) with Recovery Point Objective (RPO). Design a multi-region Active-Passive failover architecture for a critical database with RPO < 1 min.',
    context: 'Microsoft Enterprise Architecture & Cloud Disaster Recovery.',
    expectedSignals:
      'Cross-region asynchronous replication, geo-redundant storage, health check automated DNS failover (Route 53 / Azure Traffic Manager), database promotion procedures.',
  },

  // Netflix (3 Qs)
  {
    id: 'q_ops_nflx_1',
    company: 'Netflix',
    field: 'devops',
    topic: 'Spinnaker Continuous Delivery & Automated Rollouts',
    difficulty: 'Hard',
    question:
      'How does Netflix automate multi-region cloud deployments using Spinnaker pipelines with Kayenta automated canary analysis (ACA) comparing healthy baseline vs canary clusters?',
    context: 'Netflix Continuous Delivery & Cloud Infrastructure interview.',
    expectedSignals:
      'Synthetic test traffic, metric statistical comparison (Mann-Whitney U-test) across CPU, error rates, latency percentiles (p99); automated termination of degraded canary.',
  },
  {
    id: 'q_ops_nflx_2',
    company: 'Netflix',
    field: 'devops',
    topic: 'Auto-Scaling Algorithms: Predictive vs Reactive',
    difficulty: 'Medium',
    question:
      'Why does traditional CPU-threshold auto-scaling fail during sudden traffic surges (e.g. popular show premiere), and how do custom metrics (request queue depth) and predictive scaling solve this?',
    context: 'Netflix Elastic Infrastructure & Capacity planning round.',
    expectedSignals:
      'Virtual machine boot latencies (2-5 min cooldown), scaling on leading indicators (Kafka consumer lag, incoming connection rate) rather than lagging indicators (CPU). Pre-warming.',
  },
  {
    id: 'q_ops_nflx_3',
    company: 'Netflix',
    field: 'devops',
    topic: 'Zero-Trust Network Security & Mutual TLS (mTLS)',
    difficulty: 'Hard',
    question:
      'How do you implement zero-trust microservice communication using SPIFFE / SPIRE identities and automated X.509 certificate rotation for mutual TLS (mTLS) across thousands of containers?',
    context: 'Netflix Security Infrastructure & Cloud Operations round.',
    expectedSignals:
      'Cryptographic workload attestation (SPIFFE ID in SAN of cert), Envoy sidecar terminating mTLS transparently, ephemeral cert renewal (every 12-24h), strict network policy enforcement.',
  },

  // Apple (3 Qs)
  {
    id: 'q_ops_appl_1',
    company: 'Apple',
    field: 'devops',
    topic: 'GitOps Workflow with ArgoCD / Flux',
    difficulty: 'Medium',
    question:
      'How does a GitOps workflow enforce declarative cluster desired state? What happens when an engineer manually runs `kubectl edit` directly on a live production deployment?',
    context: 'Apple Cloud Services & Kubernetes Platform Operations.',
    expectedSignals:
      'Git as single source of truth, reconciliation loop detecting drift between live cluster and Git repo, ArgoCD automated self-heal reverting manual unauthorized overrides.',
  },
  {
    id: 'q_ops_appl_2',
    company: 'Apple',
    field: 'devops',
    topic: 'TLS / SSL Handshake Optimization & ALPN',
    difficulty: 'Medium',
    question:
      'Walk through the TLS 1.3 cryptographic handshake. How does it reduce connection latency to 1-RTT (or 0-RTT resumption) compared to TLS 1.2, and how does ALPN negotiate HTTP/2?',
    context: 'Apple Worldwide Services Edge Networking engineering round.',
    expectedSignals:
      'Diffie-Hellman key exchange parameters sent in ClientHello alongside cipher suites, removal of insecure ciphers, session tickets for 0-RTT, ALPN extension in handshake.',
  },
  {
    id: 'q_ops_appl_3',
    company: 'Apple',
    field: 'devops',
    topic: 'Database Backup Strategies & Point-in-Time Recovery (PITR)',
    difficulty: 'Medium',
    question:
      'How do Write-Ahead Logging (WAL) and continuous base snapshots enable Point-in-Time Recovery (PITR) to restore a database to 1 second before an accidental DROP TABLE occurred?',
    context: 'Apple Core Data Reliability & Storage Infrastructure.',
    expectedSignals:
      'Periodic full snapshot + continuous streaming of archived WAL segments to object storage; replaying WAL transactions up to the exact transaction timestamp before the drop.',
  },
];
