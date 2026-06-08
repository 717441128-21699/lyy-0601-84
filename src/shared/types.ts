export interface Member {
  id: string;
  name: string;
  email: string;
  avatar?: string;
  role: 'owner' | 'admin' | 'member';
  permissions: Permission[];
  createdAt: string;
  isActive: boolean;
}

export interface Permission {
  ledgerId: string;
  canView: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canManageMembers: boolean;
}

export interface Ledger {
  id: string;
  name: string;
  type: 'personal' | 'shared';
  ownerId: string;
  memberIds: string[];
  color: string;
  icon: string;
  description?: string;
  createdAt: string;
  isArchived: boolean;
}

export interface Account {
  id: string;
  name: string;
  type: 'cash' | 'bank' | 'credit' | 'investment' | 'other';
  balance: number;
  currency: string;
  memberId?: string;
  ledgerId: string;
  color: string;
  cardNumber?: string;
  bankName?: string;
  remark?: string;
  createdAt: string;
  isArchived: boolean;
}

export interface Category {
  id: string;
  name: string;
  type: 'income' | 'expense';
  icon: string;
  color: string;
  parentId?: string;
  isDefault: boolean;
  rules?: CategoryRule[];
}

export interface CategoryRule {
  id: string;
  keyword: string;
  matchType: 'contains' | 'equals' | 'startsWith';
  autoApply: boolean;
}

export interface SplitDetail {
  memberId: string;
  amount: number;
  isPaid: boolean;
}

export interface Transaction {
  id: string;
  type: 'income' | 'expense' | 'transfer';
  amount: number;
  categoryId: string;
  accountId: string;
  toAccountId?: string;
  ledgerId: string;
  memberId: string;
  date: string;
  note?: string;
  receiptImage?: string;
  isSplit: boolean;
  splitDetails?: SplitDetail[];
  recurringId?: string;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export interface RecurringTransaction {
  id: string;
  baseTransaction: Omit<Transaction, 'id' | 'date' | 'createdAt' | 'updatedAt'>;
  frequency: 'daily' | 'weekly' | 'monthly' | 'yearly';
  startDate: string;
  endDate?: string;
  nextRunDate: string;
  isActive: boolean;
  createdAt: string;
}

export interface Budget {
  id: string;
  name: string;
  ledgerId: string;
  categoryIds: string[];
  amount: number;
  period: 'monthly' | 'weekly' | 'yearly' | 'custom';
  startDate: string;
  endDate?: string;
  memberIds: string[];
  isRollOver: boolean;
  notifyThreshold: number;
  createdAt: string;
}

export interface Bill {
  id: string;
  name: string;
  amount: number;
  dueDate: string;
  categoryId: string;
  accountId?: string;
  ledgerId: string;
  isPaid: boolean;
  paidDate?: string;
  paidAmount?: number;
  paidTransactionId?: string;
  recurringId?: string;
  recurringFrequency?: 'daily' | 'weekly' | 'monthly' | 'yearly';
  note?: string;
  createdAt: string;
}

export interface MonthlySettlement {
  id: string;
  month: string;
  ledgerId: string;
  totalIncome: number;
  totalExpense: number;
  netBalance: number;
  memberContributions: {
    memberId: string;
    income: number;
    expense: number;
    net: number;
  }[];
  categorySummaries: {
    categoryId: string;
    amount: number;
    type: 'income' | 'expense';
  }[];
  createdAt: string;
}

export interface AppSettings {
  currency: string;
  dateFormat: string;
  theme: 'light' | 'dark' | 'system';
  language: string;
  autoBackup: boolean;
  backupInterval: 'daily' | 'weekly' | 'monthly';
  lastBackup?: string;
  dataPath: string;
}

export interface WindowConfig {
  name: string;
  title: string;
  width: number;
  height: number;
  minWidth?: number;
  minHeight?: number;
  maximizable?: boolean;
  resizable?: boolean;
}

export type WindowName = 'overview' | 'transaction' | 'account' | 'budget' | 'bill' | 'member' | 'analysis' | 'settings';

export const WINDOW_CONFIGS: Record<WindowName, WindowConfig> = {
  overview: { name: 'overview', title: '总览', width: 1200, height: 800, minWidth: 900, minHeight: 600 },
  transaction: { name: 'transaction', title: '记账', width: 1000, height: 700, minWidth: 800, minHeight: 550 },
  account: { name: 'account', title: '账户', width: 1000, height: 700, minWidth: 800, minHeight: 550 },
  budget: { name: 'budget', title: '预算', width: 1000, height: 700, minWidth: 800, minHeight: 550 },
  bill: { name: 'bill', title: '账单', width: 1000, height: 700, minWidth: 800, minHeight: 550 },
  member: { name: 'member', title: '成员', width: 900, height: 650, minWidth: 750, minHeight: 500 },
  analysis: { name: 'analysis', title: '分析', width: 1200, height: 800, minWidth: 900, minHeight: 600 },
  settings: { name: 'settings', title: '设置', width: 800, height: 600, minWidth: 650, minHeight: 450, maximizable: false },
};
