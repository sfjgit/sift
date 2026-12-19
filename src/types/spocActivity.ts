// CASPA SPOC activity pop-up: Comments · Tasks · Sales Status · Emails
export type ActivityTab = 'comment' | 'task' | 'status' | 'emails';
export interface SpocActivity {
  spoc: {
    id: string;
    name: string;
    designation: string | null;
    client: { id: string; name: string };
  };
  comments: { id: string; text: string; at: string; editedAt: string | null; by: string | null }[];
  tasks: {
    id: string;
    kind: string;
    title: string;
    notes: string | null;
    dueAt: string | null;
    status: string;
    closeNote: string | null;
    closedAt: string | null;
    createdAt: string;
    assignee: string | null;
    createdBy: string | null;
  }[];
  salesStatus: {
    current: string | null;
    at: string | null;
    history: { id: string; change: string; at: string; by: string | null }[];
  };
  emails: {
    marks: { id: string; status: string; at: string; by: string | null }[];
    campaigns: {
      id: string;
      status: string;
      sentAt: string | null;
      repliedAt: string | null;
      campaign: { id: string; name: string };
    }[];
  };
}
