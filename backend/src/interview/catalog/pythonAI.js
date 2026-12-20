export default [
  // ═══════════════════════════════════════════════════════════════════════════
  // 5. PYTHON, DATA SCIENCE & MACHINE LEARNING / AI
  // ═══════════════════════════════════════════════════════════════════════════
  // Google (3 Qs)
  {
    id: 'q_py_goog_1',
    company: 'Google',
    field: 'python_ai',
    topic: 'Python GIL (Global Interpreter Lock) & Concurrency',
    difficulty: 'Medium',
    question:
      'How does the CPython Global Interpreter Lock impact multi-threaded CPU-bound programs versus I/O-bound programs? How do asyncio and multiprocessing bypass GIL limitations?',
    context: 'Google Brain / AI Infrastructure Python engineer interview.',
    expectedSignals:
      'Reference counting thread safety, GIL released on I/O operations, process separation with IPC/shared memory (multiprocessing), async event loop cooperative multitasking.',
  },
  {
    id: 'q_py_goog_2',
    company: 'Google',
    field: 'python_ai',
    topic: 'Transformer Architecture & Self-Attention Calculation',
    difficulty: 'Hard',
    question:
      'Explain the mathematical formulation of Scaled Dot-Product Attention in Transformers: $$\\text{Attention}(Q, K, V) = \\text{softmax}\\left(\\frac{QK^T}{\\sqrt{d_k}}\\right)V$$. Why is scaling by $$\\sqrt{d_k}$$ critical?',
    context: 'Google DeepMind & Gemini Research Engineering technical screen.',
    expectedSignals:
      'Dot product magnitude grows with vector dimension causing softmax gradients to vanish (saturation in extreme regions); scaling maintains unit variance; O(N^2) memory complexity.',
  },
  {
    id: 'q_py_goog_3',
    company: 'Google',
    field: 'python_ai',
    topic: 'Vector Database & Approximate Nearest Neighbor (ANN)',
    difficulty: 'Hard',
    question:
      'How do Hierarchical Navigable Small World (HNSW) graphs and Inverted File Index (IVF) search vector embeddings in sub-millisecond latencies for RAG pipelines?',
    context: 'Google Cloud Vertex AI & Enterprise Search interview.',
    expectedSignals:
      'Multi-layer proximity graph navigation, Voronoi cell clustering in IVF, recall vs latency trade-offs, cosine similarity vs L2 Euclidean distance quantization.',
  },

  // Microsoft (3 Qs)
  {
    id: 'q_py_msft_1',
    company: 'Microsoft',
    field: 'python_ai',
    topic: 'Python Memory Management & Circular Garbage Collection',
    difficulty: 'Medium',
    question:
      'How does Python manage object allocation and deallocation? How does the generational garbage collector (Gen 0, 1, 2) detect and eliminate circular reference loops?',
    context: 'Microsoft Azure Machine Learning & Python core platform round.',
    expectedSignals:
      'PyObject reference counting (deallocated immediately when refcount reaches 0), cyclic GC tracking container types with doubly linked lists, generational promotion thresholds.',
  },
  {
    id: 'q_py_msft_2',
    company: 'Microsoft',
    field: 'python_ai',
    topic: 'Retrieval Augmented Generation (RAG) Architecture',
    difficulty: 'Hard',
    question:
      'Design an enterprise RAG pipeline for Copilot answering queries across 50,000 PDFs. How do you optimize document chunking, semantic re-ranking, and prevent hallucinations?',
    context: 'Microsoft 365 Copilot & Azure OpenAI service architecture.',
    expectedSignals:
      'Recursive semantic chunking with overlap, embedding model, cross-encoder re-ranking (Cohere/BGE), citations grounding, guardrails verification prompt filters.',
  },
  {
    id: 'q_py_msft_3',
    company: 'Microsoft',
    field: 'python_ai',
    topic: 'Pandas Vectorization vs Python Loops',
    difficulty: 'Easy',
    question:
      'Why is `df.apply()` or row-by-row iteration dramatically slower than vectorized NumPy / Pandas operations on a 10-million row dataset? Explain memory layout and SIMD.',
    context: 'Microsoft Data Analytics & Power BI backend team screen.',
    expectedSignals:
      'Homogeneous contiguous C-array memory blocks, CPU cache locality, SIMD vector instructions, avoiding Python interpreter overhead on each element.',
  },

  // Meta (3 Qs)
  {
    id: 'q_py_meta_1',
    company: 'Meta',
    field: 'python_ai',
    topic: 'PyTorch Autograd Engine & Gradient Computation',
    difficulty: 'Medium',
    question:
      'How does PyTorch dynamically construct a Directed Acyclic Graph (DAG) of Tensor operations during the forward pass to execute reverse-mode automatic differentiation in `.backward()`?',
    context: 'Meta FAIR (Fundamental AI Research) & PyTorch core team interview.',
    expectedSignals:
      'Computation graph tracking `grad_fn` on tensors with `requires_grad=True`, chain rule propagation, clearing gradients with `optimizer.zero_grad()`, `torch.no_grad()`.',
  },
  {
    id: 'q_py_meta_2',
    company: 'Meta',
    field: 'python_ai',
    topic: 'Model Quantization: FP32 to INT8 / FP8',
    difficulty: 'Hard',
    question:
      'Explain post-training quantization (PTQ) vs quantization-aware training (QAT). How do INT8 / FP8 weights reduce inference VRAM footprint on GPUs while preserving perplexity?',
    context: 'Meta Llama Open Source Inference optimization engineering round.',
    expectedSignals:
      'Symmetric vs asymmetric scaling factor and zero-point calibration, memory bandwidth bottleneck relief in LLMs, clipping outliers, simulated quantization during QAT.',
  },
  {
    id: 'q_py_meta_3',
    company: 'Meta',
    field: 'python_ai',
    topic: 'Python Decorators & Context Managers',
    difficulty: 'Easy',
    question:
      'Write a Python decorator `@timed_retry(max_retries=3, delay=1.0)` that logs function runtime and retries on exceptions. Explain `functools.wraps` and `__enter__` / `__exit__`.',
    context: 'Meta Python infrastructure & production tooling interview.',
    expectedSignals:
      'Closure retaining arguments, preserving `__name__` and docstring via wraps, context manager exception suppression via `__exit__` return value.',
  },

  // Amazon (3 Qs)
  {
    id: 'q_py_amzn_1',
    company: 'Amazon',
    field: 'python_ai',
    topic: 'Handling Imbalanced Datasets & Evaluation Metrics',
    difficulty: 'Medium',
    question:
      'In a fraud detection model where only 0.05% of transactions are fraudulent, why is Accuracy completely misleading? Compare Precision, Recall, F1-Score, and ROC-AUC.',
    context: 'Amazon Fraud Detector & Machine Learning SDE-2 round.',
    expectedSignals:
      'Accuracy paradox (99.95% accuracy by predicting all legitimate), Precision vs Recall trade-offs, PR-AUC for heavy skew, SMOTE oversampling vs focal loss.',
  },
  {
    id: 'q_py_amzn_2',
    company: 'Amazon',
    field: 'python_ai',
    topic: 'Distributed LLM Training: Data vs Tensor Parallelism',
    difficulty: 'Hard',
    question:
      'When training a 70B parameter model that cannot fit into single 80GB A100 GPU VRAM, contrast DeepSpeed ZeRO stages, Pipeline Parallelism, and Megatron-LM Tensor Parallelism.',
    context: 'Amazon AWS Trainium & SageMaker Foundation Model training team.',
    expectedSignals:
      'ZeRO-1/2/3 partitioning optimizer states, gradients, and model parameters; inter-GPU communication bandwidth (NVLink vs InfiniBand), all-reduce overhead.',
  },
  {
    id: 'q_py_amzn_3',
    company: 'Amazon',
    field: 'python_ai',
    topic: 'FastAPI Concurrency vs Flask WSGI',
    difficulty: 'Easy',
    question:
      'How does FastAPI achieve high concurrent request handling using `async def` and Starlette compared to traditional synchronous WSGI servers like Flask / Django?',
    context: 'Amazon Microservices & Internal ML APIs technical screen.',
    expectedSignals:
      'ASGI event loop handling thousands of concurrent idle sockets without dedicated OS thread per connection, Pydantic data validation with type hints.',
  },

  // Apple (3 Qs)
  {
    id: 'q_py_appl_1',
    company: 'Apple',
    field: 'python_ai',
    topic: 'On-Device ML Inference & CoreML Optimization',
    difficulty: 'Hard',
    question:
      'How do you convert and prune a PyTorch model into Apple CoreML / Neural Engine (ANE) format to guarantee sub-10ms latency on an iPhone without draining battery?',
    context: 'Apple Siri & On-Device Intelligence engineering team round.',
    expectedSignals:
      'Weight pruning (unstructured vs structured), FP16 quantization, Core ML Tools conversion, hardware-aware latency profiling for Apple Neural Engine.',
  },
  {
    id: 'q_py_appl_2',
    company: 'Apple',
    field: 'python_ai',
    topic: 'Python Generators & Memory Streaming',
    difficulty: 'Easy',
    question:
      'How do generator functions using `yield` enable processing gigabyte-sized log files with almost zero RAM consumption? How does `itertools` optimize iterator pipelines?',
    context: 'Apple Data Infrastructure & OS telemetry processing round.',
    expectedSignals:
      'Lazy evaluation (state suspended and resumed via generator protocol), generator expressions vs list comprehensions, avoiding full file buffering.',
  },
  {
    id: 'q_py_appl_3',
    company: 'Apple',
    field: 'python_ai',
    topic: 'Overfitting Detection & Regularization Techniques',
    difficulty: 'Medium',
    question:
      'How do L1 Lasso, L2 Ridge, Dropout, and Early Stopping prevent neural network overfitting? What is the mathematical intuition behind L1 producing sparse weight vectors?',
    context: 'Apple Health & Biometric Machine Learning research round.',
    expectedSignals:
      'Diamond constraint region in L1 leading to corner intersections (weights zeroed out) vs circular L2 penalizing large magnitudes; dropout breaking co-adaptations.',
  },
];
