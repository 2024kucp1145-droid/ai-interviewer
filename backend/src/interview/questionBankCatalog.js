import frontend from './catalog/frontend.js';
import backend from './catalog/backend.js';
import algorithms from './catalog/algorithms.js';
import systemDesign from './catalog/systemDesign.js';
import pythonAI from './catalog/pythonAI.js';
import devops from './catalog/devops.js';
import java from './catalog/java.js';
import behavioral from './catalog/behavioral.js';
/**
 * Company-Wise Technical Question Bank Catalog
 * Curated real-world questions from top tech giants (Google, Microsoft, Amazon, Meta, Netflix, Apple, Uber, etc.)
 * Organized across core software engineering domains with 5 top companies × 3 top questions each.
 */

export const DOMAIN_FIELDS = [
  { id: 'all', label: 'All Domains' },
  { id: 'frontend', label: 'Frontend & Web (React, JS, CSS)' },
  { id: 'backend', label: 'Backend, APIs & Microservices' },
  { id: 'dsa', label: 'Data Structures & Algorithms' },
  { id: 'system_design', label: 'System Design & Architecture' },
  { id: 'python_ai', label: 'Python, Data Science & AI' },
  { id: 'devops', label: 'DevOps, Cloud & Kubernetes' },
  { id: 'java', label: 'Java & Spring Boot Enterprise' },
  { id: 'behavioral', label: 'Behavioral & Leadership Principles' },
];

export const TOP_COMPANIES = [
  { id: 'all', name: 'All Companies', color: '#6366f1' },
  { id: 'Google', name: 'Google', color: '#ea4335', icon: 'bi-google' },
  { id: 'Microsoft', name: 'Microsoft', color: '#00a4ef', icon: 'bi-microsoft' },
  { id: 'Amazon', name: 'Amazon', color: '#ff9900', icon: 'bi-cart-check' },
  { id: 'Meta', name: 'Meta', color: '#0668e1', icon: 'bi-meta' },
  { id: 'Netflix', name: 'Netflix', color: '#e50914', icon: 'bi-film' },
  { id: 'Apple', name: 'Apple', color: '#555555', icon: 'bi-apple' },
  { id: 'Uber', name: 'Uber', color: '#000000', icon: 'bi-car-front' },
];

export const COMPANY_QUESTION_CATALOG = [
  ...frontend,
  ...backend,
  ...algorithms,
  ...systemDesign,
  ...pythonAI,
  ...devops,
  ...java,
  ...behavioral,
];

/**
 * Filter questions by field domain and/or company
 */
export function getCatalogQuestions({ field = 'all', company = 'all', search = '' } = {}) {
  return COMPANY_QUESTION_CATALOG.filter((q) => {
    if (field && field !== 'all' && q.field !== field) return false;
    if (company && company !== 'all' && q.company.toLowerCase() !== company.toLowerCase())
      return false;
    if (search && search.trim()) {
      const s = search.toLowerCase();
      const match =
        q.question.toLowerCase().includes(s) ||
        q.topic.toLowerCase().includes(s) ||
        q.company.toLowerCase().includes(s) ||
        (q.context && q.context.toLowerCase().includes(s));
      if (!match) return false;
    }
    return true;
  });
}
