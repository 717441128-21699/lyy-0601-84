import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { format } from 'date-fns';
import type { Member, Ledger, Account, Category, Transaction, Budget, Bill, RecurringTransaction, MonthlySettlement, AppSettings, Permission } from '@shared/types';

interface AppState {
  loading: boolean;
  settings: AppSettings | null;
  currentMember: Member | null;
  members: Member[];
  ledgers: Ledger[];
  accounts: Account[];
  categories: Category[];
  transactions: Transaction[];
  budgets: Budget[];
  bills: Bill[];
  recurringTransactions: RecurringTransaction[];
  settlements: MonthlySettlement[];
  selectedLedgerId: string;
  searchQuery: string;
  dateRange: { start: string; end: string } | null;

  init: () => Promise<void>;
  refreshAll: () => Promise<void>;
  
  setSelectedLedgerId: (id: string) => void;
  setSearchQuery: (query: string) => void;
  setDateRange: (range: { start: string; end: string } | null) => void;

  addTransaction: (tx: Omit<Transaction, 'id' | 'createdAt' | 'updatedAt'>) => Promise<Transaction>;
  updateTransaction: (id: string, updates: Partial<Transaction>) => Promise<Transaction>;
  deleteTransaction: (id: string) => Promise<boolean>;

  addAccount: (account: Omit<Account, 'id' | 'createdAt'>) => Promise<Account>;
  updateAccount: (id: string, updates: Partial<Account>) => Promise<Account>;
  deleteAccount: (id: string) => Promise<boolean>;

  addMember: (member: Omit<Member, 'id' | 'createdAt'>) => Promise<Member>;
  updateMember: (id: string, updates: Partial<Member>) => Promise<Member>;
  updateMemberPermissions: (memberId: string, permissions: Permission[]) => Promise<Member>;
  deleteMember: (id: string) => Promise<boolean>;
  switchMember: (id: string) => Promise<boolean>;

  addBudget: (budget: Omit<Budget, 'id' | 'createdAt'>) => Promise<Budget>;
  updateBudget: (id: string, updates: Partial<Budget>) => Promise<Budget>;
  deleteBudget: (id: string) => Promise<boolean>;

  addBill: (bill: Omit<Bill, 'id' | 'createdAt'>) => Promise<Bill>;
  updateBill: (id: string, updates: Partial<Bill>) => Promise<Bill>;
  deleteBill: (id: string) => Promise<boolean>;

  addLedger: (ledger: Omit<Ledger, 'id' | 'createdAt'>) => Promise<Ledger>;
  updateLedger: (id: string, updates: Partial<Ledger>) => Promise<Ledger>;

  addCategory: (category: Omit<Category, 'id'>) => Promise<Category>;
  updateCategory: (id: string, updates: Partial<Category>) => Promise<Category | null>;
  deleteCategory: (id: string) => Promise<boolean>;

  updateSettings: (settings: Partial<AppSettings>) => Promise<AppSettings>;

  createSettlement: (settlement: Omit<MonthlySettlement, 'id' | 'createdAt'>) => Promise<MonthlySettlement>;

  canView: (ledgerId: string) => boolean;
  canEdit: (ledgerId: string) => boolean;
  canDelete: (ledgerId: string) => boolean;
  canManageMembers: (ledgerId: string) => boolean;

  getFilteredTransactions: () => Transaction[];
  getLedgerTransactions: (ledgerId: string) => Transaction[];
  getMemberTransactions: (memberId: string) => Transaction[];
  getCategoryById: (id: string) => Category | undefined;
  getAccountById: (id: string) => Account | undefined;
  getMemberById: (id: string) => Member | undefined;
  getLedgerById: (id: string) => Ledger | undefined;
  getTotalBalance: () => number;
  getMonthlyIncome: (month: string) => number;
  getMonthlyExpense: (month: string) => number;
  getBudgetUsage: (budgetId: string) => { used: number; remaining: number; percentage: number };
  getCategoryStats: (type: 'income' | 'expense', startDate: string, endDate: string) => { categoryId: string; amount: number }[];
  getMemberContributions: (ledgerId: string, startDate: string, endDate: string) => { memberId: string; income: number; expense: number; net: number }[];
  getTrendData: (ledgerId: string, months: number) => { month: string; income: number; expense: number }[];
}

export const useStore = create<AppState>()(
  persist(
    (set, get) => ({
      loading: false,
      settings: null,
      currentMember: null,
      members: [],
      ledgers: [],
      accounts: [],
      categories: [],
      transactions: [],
      budgets: [],
      bills: [],
      recurringTransactions: [],
      settlements: [],
      selectedLedgerId: 'all',
      searchQuery: '',
      dateRange: null,

      init: async () => {
        set({ loading: true });
        try {
          const [settings, members, currentMember, ledgers, accounts, categories, transactions, budgets, bills, recurring, settlements] = await Promise.all([
            window.api.db.settings.get(),
            window.api.db.members.list(),
            window.api.db.members.current(),
            window.api.db.ledgers.list(),
            window.api.db.accounts.list(),
            window.api.db.categories.list(),
            window.api.db.transactions.list(),
            window.api.db.budgets.list(),
            window.api.db.bills.list(),
            window.api.db.recurring.list(),
            window.api.db.settlements.list(),
          ]);
          set({
            settings,
            members,
            currentMember,
            ledgers,
            accounts,
            categories,
            transactions,
            budgets,
            bills,
            recurringTransactions: recurring,
            settlements,
            loading: false,
          });
        } catch (error) {
          console.error('Failed to init store:', error);
          set({ loading: false });
        }
      },

      refreshAll: async () => {
        await get().init();
      },

      setSelectedLedgerId: (id) => set({ selectedLedgerId: id }),
      setSearchQuery: (query) => set({ searchQuery: query }),
      setDateRange: (range) => set({ dateRange: range }),

      addTransaction: async (tx) => {
        const newTx = await window.api.db.transactions.create(tx);
        await get().refreshAll();
        return newTx;
      },
      updateTransaction: async (id, updates) => {
        const tx = await window.api.db.transactions.update(id, updates);
        await get().refreshAll();
        return tx;
      },
      deleteTransaction: async (id) => {
        const result = await window.api.db.transactions.delete(id);
        await get().refreshAll();
        return result;
      },

      addAccount: async (account) => {
        const newAccount = await window.api.db.accounts.create(account);
        await get().refreshAll();
        return newAccount;
      },
      updateAccount: async (id, updates) => {
        const account = await window.api.db.accounts.update(id, updates);
        await get().refreshAll();
        return account;
      },
      deleteAccount: async (id) => {
        const result = await window.api.db.accounts.delete(id);
        await get().refreshAll();
        return result;
      },

      addMember: async (member) => {
        const newMember = await window.api.db.members.create(member);
        await get().refreshAll();
        return newMember;
      },
      updateMember: async (id, updates) => {
        const member = await window.api.db.members.update(id, updates);
        await get().refreshAll();
        return member;
      },
      updateMemberPermissions: async (memberId, permissions) => {
        return get().updateMember(memberId, { permissions });
      },
      deleteMember: async (id) => {
        const result = await window.api.db.members.delete(id);
        await get().refreshAll();
        return result;
      },
      switchMember: async (id) => {
        const result = await window.api.db.members.switch(id);
        if (result) await get().refreshAll();
        return result;
      },

      addBudget: async (budget) => {
        const newBudget = await window.api.db.budgets.create(budget);
        await get().refreshAll();
        return newBudget;
      },
      updateBudget: async (id, updates) => {
        const budget = await window.api.db.budgets.update(id, updates);
        await get().refreshAll();
        return budget;
      },
      deleteBudget: async (id) => {
        const result = await window.api.db.budgets.delete(id);
        await get().refreshAll();
        return result;
      },

      addBill: async (bill) => {
        const newBill = await window.api.db.bills.create(bill);
        await get().refreshAll();
        return newBill;
      },
      updateBill: async (id, updates) => {
        const bill = await window.api.db.bills.update(id, updates);
        await get().refreshAll();
        return bill;
      },
      deleteBill: async (id) => {
        const result = await window.api.db.bills.delete(id);
        await get().refreshAll();
        return result;
      },

      addLedger: async (ledger) => {
        const newLedger = await window.api.db.ledgers.create(ledger);
        await get().refreshAll();
        return newLedger;
      },
      updateLedger: async (id, updates) => {
        const ledger = await window.api.db.ledgers.update(id, updates);
        await get().refreshAll();
        return ledger;
      },

      addCategory: async (category) => {
        const newCat = await window.api.db.categories.create(category);
        await get().refreshAll();
        return newCat;
      },
      updateCategory: async (id: string, updates: Partial<Category>) => {
        const cat = await window.api.db.categories.update(id, updates);
        await get().refreshAll();
        return cat;
      },
      deleteCategory: async (id: string) => {
        const result = await window.api.db.categories.delete(id);
        if (result) await get().refreshAll();
        return result;
      },

      updateSettings: async (settings) => {
        const newSettings = await window.api.db.settings.update(settings);
        set({ settings: newSettings });
        return newSettings;
      },

      createSettlement: async (settlement) => {
        const newSettlement = await window.api.db.settlements.create(settlement);
        await get().refreshAll();
        return newSettlement;
      },

      canView: (ledgerId: string) => {
        const { currentMember } = get();
        if (!currentMember) return false;
        if (currentMember.role === 'owner') return true;
        const perm = currentMember.permissions.find((p: Permission) => p.ledgerId === ledgerId || p.ledgerId === '*');
        return perm?.canView ?? false;
      },
      canEdit: (ledgerId: string) => {
        const { currentMember } = get();
        if (!currentMember) return false;
        if (currentMember.role === 'owner') return true;
        const perm = currentMember.permissions.find((p: Permission) => p.ledgerId === ledgerId || p.ledgerId === '*');
        return perm?.canEdit ?? false;
      },
      canDelete: (ledgerId: string) => {
        const { currentMember } = get();
        if (!currentMember) return false;
        if (currentMember.role === 'owner') return true;
        const perm = currentMember.permissions.find((p: Permission) => p.ledgerId === ledgerId || p.ledgerId === '*');
        return perm?.canDelete ?? false;
      },
      canManageMembers: (ledgerId: string) => {
        const { currentMember } = get();
        if (!currentMember) return false;
        if (currentMember.role === 'owner') return true;
        const perm = currentMember.permissions.find((p: Permission) => p.ledgerId === ledgerId || p.ledgerId === '*');
        return perm?.canManageMembers ?? false;
      },

      getFilteredTransactions: () => {
        const { transactions, selectedLedgerId, searchQuery, dateRange } = get();
        let filtered = [...transactions];
        
        if (selectedLedgerId !== 'all') {
          filtered = filtered.filter(t => t.ledgerId === selectedLedgerId);
        }
        
        if (searchQuery) {
          const query = searchQuery.toLowerCase();
          filtered = filtered.filter(t =>
            t.note?.toLowerCase().includes(query) ||
            t.tags.some((tag: string) => tag.toLowerCase().includes(query))
          );
        }
        
        if (dateRange) {
          filtered = filtered.filter(t =>
            t.date >= dateRange.start && t.date <= dateRange.end
          );
        }
        
        return filtered.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
      },

      getLedgerTransactions: (ledgerId) => {
        return get().transactions.filter(t => t.ledgerId === ledgerId);
      },

      getMemberTransactions: (memberId) => {
        return get().transactions.filter(t => t.memberId === memberId);
      },

      getCategoryById: (id) => {
        return get().categories.find(c => c.id === id);
      },

      getAccountById: (id) => {
        return get().accounts.find(a => a.id === id);
      },

      getMemberById: (id) => {
        return get().members.find(m => m.id === id);
      },

      getLedgerById: (id) => {
        return get().ledgers.find(l => l.id === id);
      },

      getTotalBalance: () => {
        return get().accounts.reduce((sum, a) => sum + a.balance, 0);
      },

      getMonthlyIncome: (month) => {
        return get().transactions
          .filter(t => t.type === 'income' && t.date.startsWith(month))
          .reduce((sum, t) => sum + t.amount, 0);
      },

      getMonthlyExpense: (month) => {
        return get().transactions
          .filter(t => t.type === 'expense' && t.date.startsWith(month))
          .reduce((sum, t) => sum + t.amount, 0);
      },

      getBudgetUsage: (budgetId) => {
        const budget = get().budgets.find(b => b.id === budgetId);
        if (!budget) return { used: 0, remaining: 0, percentage: 0 };
        
        let startOfPeriod, endOfPeriod;
        const now = new Date();

        if (budget.period === 'weekly') {
          const day = now.getDay();
          const diff = now.getDate() - day + (day === 0 ? -6 : 1);
          startOfPeriod = format(new Date(now.getFullYear(), now.getMonth(), diff), 'yyyy-MM-dd');
          endOfPeriod = format(new Date(now.getFullYear(), now.getMonth(), diff + 6), 'yyyy-MM-dd');
        } else if (budget.period === 'monthly') {
          startOfPeriod = format(new Date(now.getFullYear(), now.getMonth(), 1), 'yyyy-MM-dd');
          endOfPeriod = format(new Date(now.getFullYear(), now.getMonth() + 1, 0), 'yyyy-MM-dd');
        } else if (budget.period === 'yearly') {
          startOfPeriod = format(new Date(now.getFullYear(), 0, 1), 'yyyy-MM-dd');
          endOfPeriod = format(new Date(now.getFullYear(), 11, 31), 'yyyy-MM-dd');
        } else {
          startOfPeriod = budget.startDate;
          endOfPeriod = budget.endDate || format(now, 'yyyy-MM-dd');
        }
        
        const used = get().transactions
          .filter(t =>
            t.type === 'expense' &&
            t.ledgerId === budget.ledgerId &&
            (budget.categoryIds.length === 0 || budget.categoryIds.includes(t.categoryId)) &&
            t.date >= startOfPeriod &&
            t.date <= endOfPeriod &&
            (budget.memberIds.length === 0 || budget.memberIds.includes(t.memberId))
          )
          .reduce((sum, t) => sum + t.amount, 0);
        
        return {
          used,
          remaining: budget.amount - used,
          percentage: Math.min((used / budget.amount) * 100, 100),
        };
      },

      getCategoryStats: (type, startDate, endDate) => {
        const txs = get().transactions.filter(t =>
          t.type === type && t.date >= startDate && t.date <= endDate
        );
        
        const stats: Record<string, number> = {};
        txs.forEach(t => {
          stats[t.categoryId] = (stats[t.categoryId] || 0) + t.amount;
        });
        
        return Object.entries(stats)
          .map(([categoryId, amount]) => ({ categoryId, amount }))
          .sort((a, b) => b.amount - a.amount);
      },

      getMemberContributions: (ledgerId, startDate, endDate) => {
        const txs = get().transactions.filter(t =>
          t.ledgerId === ledgerId && t.date >= startDate && t.date <= endDate
        );
        
        const contributions: Record<string, { income: number; expense: number }> = {};
        
        txs.forEach(t => {
          if (!contributions[t.memberId]) {
            contributions[t.memberId] = { income: 0, expense: 0 };
          }
          if (t.type === 'income') {
            contributions[t.memberId].income += t.amount;
          } else if (t.type === 'expense') {
            contributions[t.memberId].expense += t.amount;
          }
        });
        
        return Object.entries(contributions).map(([memberId, data]) => ({
          memberId,
          income: data.income,
          expense: data.expense,
          net: data.income - data.expense,
        }));
      },

      getTrendData: (ledgerId, months) => {
        const result = [];
        const now = new Date();
        
        for (let i = months - 1; i >= 0; i--) {
          const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
          const monthStr = date.toISOString().slice(0, 7);
          
          const monthTxs = get().transactions.filter(t =>
            t.ledgerId === ledgerId && t.date.startsWith(monthStr)
          );
          
          result.push({
            month: monthStr,
            income: monthTxs.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0),
            expense: monthTxs.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0),
          });
        }
        
        return result;
      },
    }),
    {
      name: 'family-budget-storage',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        selectedLedgerId: state.selectedLedgerId,
        searchQuery: state.searchQuery,
        dateRange: state.dateRange,
      }),
    }
  )
);
