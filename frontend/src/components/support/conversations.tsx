import { type Alerts } from './EmailAlerts';

export type Message = { from: string; text: string; at?: number };

export type Ticket = {
  id: string;
  audience: string;
  status: string;
  thread: Message[];
  version: number;
  assignee?: string;
  updated_at: number;
};

export type Result = {
  ticket: Ticket;
  receipt?: string;
  channel?: string;
  alerts?: Alerts;
  notice?: string;
};

export const statuses = ['Open', 'In progress', 'Resolved'];

export const suggestions = {
  Visitor: ['How does FlexHire work?', 'Pricing and credits', 'Sign-in help'],
  Recruiter: ['Create a role', 'Invite candidates', 'Billing and credits'],
  Candidate: ['Join my interview', 'Find my report', 'Microphone help'],
  Interview: ['No sound', 'Microphone help', 'Submit an answer'],
};

export type Audience = keyof typeof suggestions;

export function Thread({ items, staff = false }: { items: Message[]; staff?: boolean }) {
  return (
    <div className="grid gap-3" aria-live="polite">
      {items.map((item, i) => {
        const mine = staff ? item.from === 'Support' : item.from === 'You';
        return (
          <div className={mine ? 'fh-bubble mine' : 'fh-bubble'} key={i}>
            <small>
              {staff && item.from === 'You' ? 'Customer' : item.from}
              {item.at ? ' · ' + new Date(item.at).toLocaleString() : ''}
            </small>
            <p>{item.text}</p>
          </div>
        );
      })}
    </div>
  );
}
