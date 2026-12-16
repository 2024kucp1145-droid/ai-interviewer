import assert from 'assert';
import { encryptApiKey, decryptApiKey } from '../backend/src/keys/vault.js';
import { validateEvidenceQuotes } from '../backend/src/reports/generator.js';
import { GeminiProvider } from '../backend/src/ai/gemini.js';
import { eraseLocalCandidate, initDatabase, db } from '../backend/src/db/database.js';

console.log('--- Running AI Interviewer Automated Test Suite ---\n');

// Test 1: AES-256-GCM Key Encryption Round-Trip
console.log('1. Testing AES-256-GCM Vault Key Encryption / Decryption...');
const testKey = 'AIzaSy_TEST_KEY_123456789_abcdef';
const encrypted = encryptApiKey(testKey);
assert(encrypted.includes(':'), 'Encrypted payload must contain iv:authTag:cipher');
const decrypted = decryptApiKey(encrypted);
assert.strictEqual(decrypted, testKey, 'Decrypted key must match original test key');
console.log('   ✓ AES-256-GCM encryption round-trip PASSED\n');

// Test 2: Database Initialization & Tables
console.log('2. Testing Database Schema Initialization...');
initDatabase();
const tableCount = db.prepare("SELECT count(*) as count FROM sqlite_master WHERE type='table'").get().count;
assert(tableCount >= 10, 'Must have at least 10 tables initialized');
console.log(`   ✓ Found ${tableCount} tables in SQLite database\n`);

// Test 3: Evidence-Quote Verification in Report (Anti-Hallucination)
console.log('3. Testing Evidence-Quote Verification (Section 6.3 Anti-Hallucination)...');
const mockTranscript = [
  { idx: 1, role: 'ai', text: 'Tell me about tuples.' },
  { idx: 2, role: 'candidate', text: 'Lists are mutable while tuples are immutable in Python.' }
];

const mockReport = {
  skills: [
    {
      skill: 'Python Basics',
      score: 4,
      evidence: [
        { quote: 'tuples are immutable in Python', turn: 2 },
        { quote: 'I built a distributed Kafka cluster with 10 nodes', turn: 99 },
        { quote: '', turn: 2 },
        { quote: 'tuples are immutable in Python', turn: 1 }
      ]
    }
  ]
};

const validated = validateEvidenceQuotes(mockReport, mockTranscript);
const verifiedEvidence = validated.skills[0].evidence;
assert.strictEqual(verifiedEvidence[0].verified_in_transcript, true, 'Real quote should be marked verified');
assert.strictEqual(verifiedEvidence[1].verified_in_transcript, false, 'Fabricated quote must be caught');
assert.strictEqual(verifiedEvidence[2].verified_in_transcript, false, 'Empty quote must be rejected');
assert.strictEqual(verifiedEvidence[3].verified_in_transcript, false, 'Quote on the wrong turn must be rejected');
assert.strictEqual(validated.skills[0].confidence, 'low', 'Confidence should drop to low when hallucination is detected');
console.log('   ✓ Evidence quote validator detected hallucination and lowered confidence correctly\n');

// Test 4: Gemini Provider Fallback / Simulator
console.log('4. Testing Gemini Provider Adapter & Fallback Engine...');
const provider = new GeminiProvider();
const simTurn = await provider.generate({
  systemPrompt: 'You are a technical interviewer',
  messages: [{ role: 'candidate', text: 'Hello, ready for interview.' }]
});
assert(simTurn.text, 'Provider should return valid response even without live API key');
console.log(`   ✓ Provider returned response using model: ${simTurn.model}\n`);

console.log('5. Testing candidate erasure and organization isolation...');
const verifyErasure = db.transaction(() => {
  const orgId = 'test-erasure-org';
  const candidateId = 'test-erasure-candidate';
  const interviewId = 'test-erasure-interview';
  db.prepare("INSERT INTO organizations (id, name) VALUES (?, 'Test organization')").run(orgId);
  db.prepare(`
    INSERT INTO candidates (id, org_id, name, email, phone, resume_text)
    VALUES (?, ?, 'Test applicant', 'applicant@example.test', '5550100', 'Resume text')
  `).run(candidateId, orgId);
  db.prepare("INSERT INTO interviews (id, job_id, candidate_id, token_hash) VALUES (?, 'test-job', ?, 'test-token')").run(interviewId, candidateId);
  db.prepare("INSERT INTO turns (id, interview_id, idx, role, text) VALUES ('test-turn', ?, 1, 'candidate', 'Test answer')").run(interviewId);
  db.prepare("INSERT INTO reports (id, interview_id, json, model) VALUES ('test-report', ?, '{}', 'test')").run(interviewId);
  db.prepare("INSERT INTO proctor_snapshots (id, interview_id, reason, image_data) VALUES ('test-image', ?, 'test', 'image')").run(interviewId);
  assert.equal(eraseLocalCandidate(candidateId, 'other-org'), false);
  assert.equal(eraseLocalCandidate(candidateId, orgId), true);
  assert.equal(eraseLocalCandidate(candidateId, orgId), true);
  for (const table of ['turns', 'reports', 'report_shares', 'proctor_snapshots']) {
    assert.equal(db.prepare(`SELECT 1 FROM ${table} WHERE interview_id = ?`).get(interviewId), undefined);
  }
  assert.equal(db.prepare('SELECT 1 FROM interviews WHERE id = ?').get(interviewId), undefined);
  const erased = db.prepare('SELECT name, email, phone, resume_text, deleted_at FROM candidates WHERE id = ?').get(candidateId);
  assert.deepEqual([erased.name, erased.email, erased.phone, erased.resume_text], ['[DELETED_DPDP]', '', null, null]);
  assert.ok(erased.deleted_at);
  db.prepare('DELETE FROM candidates WHERE id = ?').run(candidateId);
  db.prepare('DELETE FROM organizations WHERE id = ?').run(orgId);
});
verifyErasure();
console.log('   Candidate erasure checks passed');

console.log('====================================================');
console.log('✅ ALL TEST SUITES PASSED SUCCESSFULLY!');
console.log('====================================================\n');
