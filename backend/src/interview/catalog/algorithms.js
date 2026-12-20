export default [
  // ═══════════════════════════════════════════════════════════════════════════
  // 3. DATA STRUCTURES & ALGORITHMS (DSA)
  // ═══════════════════════════════════════════════════════════════════════════
  // Google (3 Qs)
  {
    id: 'q_dsa_goog_1',
    company: 'Google',
    field: 'dsa',
    topic: 'Graph Algorithms & Topological Sort',
    difficulty: 'Medium',
    question:
      'Given an array of build dependencies (e.g. Course Schedule), determine if all tasks can be completed and output a valid compile sequence. What algorithm and time complexity do you use?',
    context: 'Google L4 Core Coding Round (LeetCode #207 / #210).',
    expectedSignals:
      "Kahn's Algorithm (in-degree array + BFS Queue) or DFS with 3-color cycle detection (White/Gray/Black). Time O(V + E), Space O(V + E).",
  },
  {
    id: 'q_dsa_goog_2',
    company: 'Google',
    field: 'dsa',
    topic: 'Trie & Prefix Matching with Frequency',
    difficulty: 'Hard',
    question:
      'Implement an autocomplete system (Search Autocomplete) that returns top 3 most frequently searched query suggestions matching a prefix in real-time.',
    context: 'Google Search Typeahead Engineering Coding Round (LeetCode #642).',
    expectedSignals:
      'Trie node storing top-K heap or cached list of top queries, character transitions, updating frequencies dynamically without re-sorting entire tree.',
  },
  {
    id: 'q_dsa_goog_3',
    company: 'Google',
    field: 'dsa',
    topic: 'Monotonic Stack / Sliding Window Maximum',
    difficulty: 'Hard',
    question:
      'Given an integer array nums and a sliding window of size k moving from left to right, return the max sliding window values in O(N) time.',
    context: 'Google Algorithm & Quantitative Assessment (LeetCode #239).',
    expectedSignals:
      'Double-ended queue (Deque) maintaining indices in monotonically decreasing value order. Remove out-of-window elements from front, smaller elements from back.',
  },

  // Amazon (3 Qs)
  {
    id: 'q_dsa_amzn_1',
    company: 'Amazon',
    field: 'dsa',
    topic: 'Heap / Priority Queue & Top K Elements',
    difficulty: 'Medium',
    question:
      'Given a stream of real-time product reviews with rating scores, how do you continuously maintain the median review rating or top K most frequent items in O(log K) per insertion?',
    context: 'Amazon SDE-1 / SDE-2 Algorithms round (LeetCode #295 / #347).',
    expectedSignals:
      'Two heaps: Max-heap for lower half and Min-heap for upper half, balancing size difference <= 1. O(1) median lookup, O(log N) insertion.',
  },
  {
    id: 'q_dsa_amzn_2',
    company: 'Amazon',
    field: 'dsa',
    topic: 'Breadth-First Search on 2D Matrix (Rotting Oranges)',
    difficulty: 'Medium',
    question:
      'You are given an m x n grid representing fresh and rotten packages. Every minute, any fresh package adjacent (4-directionally) to a rotten package rots. Return minimum minutes until no fresh packages remain.',
    context: 'Amazon Logistics & Fulfillment algorithmic screen (LeetCode #994).',
    expectedSignals:
      'Multi-source BFS using queue seeded with all initial rotten positions, tracking fresh count, incrementing minutes per level until queue empty.',
  },
  {
    id: 'q_dsa_amzn_3',
    company: 'Amazon',
    field: 'dsa',
    topic: 'Dynamic Programming (Coin Change / Knapsack)',
    difficulty: 'Medium',
    question:
      'You are given coin denominations and an amount. Compute the fewest coins needed to make up that amount, or return -1 if impossible. Analyze time and space complexity.',
    context: 'Amazon Payments & Financial calculations round (LeetCode #322).',
    expectedSignals:
      'Bottom-up DP: dp[i] = min(dp[i], dp[i - coin] + 1) initialized to amount + 1. Time O(amount * coins.length), Space O(amount).',
  },

  // Microsoft (3 Qs)
  {
    id: 'q_dsa_msft_1',
    company: 'Microsoft',
    field: 'dsa',
    topic: 'Binary Tree Lowest Common Ancestor (LCA)',
    difficulty: 'Medium',
    question:
      'Given a binary tree and two nodes p and q, find their Lowest Common Ancestor. What is the time complexity and how does your solution differ if it is a Binary Search Tree (BST)?',
    context: 'Microsoft SDE Technical Coding Assessment (LeetCode #236 / #235).',
    expectedSignals:
      'Post-order DFS traversal returning non-null when node found. In BST, traverse left if both < root, right if both > root; split point is LCA in O(H) time.',
  },
  {
    id: 'q_dsa_msft_2',
    company: 'Microsoft',
    field: 'dsa',
    topic: 'LRU Cache Design (O(1) Get and Put)',
    difficulty: 'Medium',
    question:
      'Design an LRU (Least Recently Used) cache with `get(key)` and `put(key, value)` both running in guaranteed strict O(1) time complexity.',
    context: 'Microsoft Systems & Operating Systems core round (LeetCode #146).',
    expectedSignals:
      'Hash Map (key -> Node) paired with Doubly Linked List (head/tail dummy nodes). Move accessed nodes to head, evict from tail upon capacity limit.',
  },
  {
    id: 'q_dsa_msft_3',
    company: 'Microsoft',
    field: 'dsa',
    topic: 'Merge K Sorted Lists',
    difficulty: 'Hard',
    question:
      'You are given an array of k linked-lists, each sorted in ascending order. Merge all into one sorted linked-list and return its head. Optimize beyond O(N * k).',
    context: 'Microsoft Azure Data engineering interview (LeetCode #23).',
    expectedSignals:
      'Min-Heap of size k holding current node of each list (O(N log k)), or divide-and-conquer merge pairs (similar to merge sort, O(N log k), O(1) extra space).',
  },

  // Meta (3 Qs)
  {
    id: 'q_dsa_meta_1',
    company: 'Meta',
    field: 'dsa',
    topic: 'String Parsing & Minimum Remove to Make Valid Parentheses',
    difficulty: 'Medium',
    question:
      'Given a string of parentheses and letters, remove the minimum number of parentheses so the resulting string is valid. Return any valid result in O(N) time.',
    context: 'Meta E4/E5 Speed Coding Round (LeetCode #1249).',
    expectedSignals:
      'Stack storing indices of unmatched opening brackets; set of invalid closing indices; build output string skipping filtered indices.',
  },
  {
    id: 'q_dsa_meta_2',
    company: 'Meta',
    field: 'dsa',
    topic: 'Two Pointers & Trapping Rain Water',
    difficulty: 'Hard',
    question:
      'Given n non-negative integers representing elevation map where width of each bar is 1, compute how much water it can trap after raining.',
    context: 'Meta Core Algorithms Round (LeetCode #42).',
    expectedSignals:
      'Two pointers (left, right) with left_max and right_max variables. O(N) time and O(1) space, advancing the pointer with smaller max height.',
  },
  {
    id: 'q_dsa_meta_3',
    company: 'Meta',
    field: 'dsa',
    topic: 'Binary Search on Rotated Sorted Array',
    difficulty: 'Medium',
    question:
      'Search for target in an integer array sorted in ascending order with distinct values, but rotated at an unknown pivot index. Must be strictly O(log N) time.',
    context: 'Meta E4 Coding Round (LeetCode #33).',
    expectedSignals:
      'Modified binary search: determine which half (left to mid vs mid to right) is normally sorted, then check if target lies within that sorted range.',
  },

  // Apple (3 Qs)
  {
    id: 'q_dsa_appl_1',
    company: 'Apple',
    field: 'dsa',
    topic: 'Interval Merging & Insert Interval',
    difficulty: 'Medium',
    question:
      'Given a collection of intervals, merge all overlapping intervals and return an array of non-overlapping intervals in sorted order.',
    context: 'Apple Calendar & Scheduling engine team round (LeetCode #56 / #57).',
    expectedSignals:
      'Sort by interval start time, iterate and compare current interval start with last merged interval end; update max(end1, end2). O(N log N).',
  },
  {
    id: 'q_dsa_appl_2',
    company: 'Apple',
    field: 'dsa',
    topic: 'Bit Manipulation & Single Number II',
    difficulty: 'Medium',
    question:
      'Given an integer array where every element appears three times except for one which appears exactly once, find that single element in linear time and O(1) space.',
    context: 'Apple Hardware / OS Embedded Software engineering round (LeetCode #137).',
    expectedSignals:
      'Bitwise sum modulo 3 across all 32 bits, or bitmask states using two variables `ones` and `twos` with XOR and NOT gates.',
  },
  {
    id: 'q_dsa_appl_3',
    company: 'Apple',
    field: 'dsa',
    topic: 'Design Underground / Metro Transit System',
    difficulty: 'Medium',
    question:
      'Design an underground railway tracker with `checkIn(id, station, t)`, `checkOut(id, station, t)`, and `getAverageTime(startStation, endStation)` in O(1) average time.',
    context: 'Apple Maps / Transit services technical interview (LeetCode #1396).',
    expectedSignals:
      'Two hash maps: 1) Active check-ins: id -> {station, time}; 2) Aggregated route stats: "stationA-stationB" -> {totalDuration, tripCount}.',
  },
];
