import 'module-alias/register';
import { contextBridge, ipcRenderer } from 'electron';
import { AppSettings, Member, Ledger, Account, Category, Transaction, Budget, Bill, RecurringTransaction, MonthlySettlement, WindowName } from '@shared/types';

const api = {
  db: {
    get: () => ipcRenderer.invoke('db:get'),
    
    settings: {
      get: () => ipcRenderer.invoke('db:settings:get'),
      update: (settings: Partial<AppSettings>) => ipcRenderer.invoke('db:settings:update', settings),
    },
    
    members: {
      list: () => ipcRenderer.invoke('db:members:list'),
      get: (id: string) => ipcRenderer.invoke('db:members:get', id),
      create: (member: Omit<Member, 'id' | 'createdAt'>) => ipcRenderer.invoke('db:members:create', member),
      update: (id: string, updates: Partial<Member>) => ipcRenderer.invoke('db:members:update', id, updates),
      delete: (id: string) => ipcRenderer.invoke('db:members:delete', id),
      current: () => ipcRenderer.invoke('db:members:current'),
      switch: (id: string) => ipcRenderer.invoke('db:members:switch', id),
    },
    
    ledgers: {
      list: () => ipcRenderer.invoke('db:ledgers:list'),
      get: (id: string) => ipcRenderer.invoke('db:ledgers:get', id),
      create: (ledger: Omit<Ledger, 'id' | 'createdAt'>) => ipcRenderer.invoke('db:ledgers:create', ledger),
      update: (id: string, updates: Partial<Ledger>) => ipcRenderer.invoke('db:ledgers:update', id, updates),
    },
    
    accounts: {
      list: () => ipcRenderer.invoke('db:accounts:list'),
      create: (account: Omit<Account, 'id' | 'createdAt'>) => ipcRenderer.invoke('db:accounts:create', account),
      update: (id: string, updates: Partial<Account>) => ipcRenderer.invoke('db:accounts:update', id, updates),
      delete: (id: string) => ipcRenderer.invoke('db:accounts:delete', id),
    },
    
    categories: {
      list: () => ipcRenderer.invoke('db:categories:list'),
      create: (category: Omit<Category, 'id'>) => ipcRenderer.invoke('db:categories:create', category),
      update: (id: string, updates: Partial<Category>) => ipcRenderer.invoke('db:categories:update', id, updates),
      delete: (id: string) => ipcRenderer.invoke('db:categories:delete', id),
    },
    
    transactions: {
      list: () => ipcRenderer.invoke('db:transactions:list'),
      get: (id: string) => ipcRenderer.invoke('db:transactions:get', id),
      create: (tx: Omit<Transaction, 'id' | 'createdAt' | 'updatedAt'>) => ipcRenderer.invoke('db:transactions:create', tx),
      update: (id: string, updates: Partial<Transaction>) => ipcRenderer.invoke('db:transactions:update', id, updates),
      delete: (id: string) => ipcRenderer.invoke('db:transactions:delete', id),
    },
    
    budgets: {
      list: () => ipcRenderer.invoke('db:budgets:list'),
      create: (budget: Omit<Budget, 'id' | 'createdAt'>) => ipcRenderer.invoke('db:budgets:create', budget),
      update: (id: string, updates: Partial<Budget>) => ipcRenderer.invoke('db:budgets:update', id, updates),
      delete: (id: string) => ipcRenderer.invoke('db:budgets:delete', id),
    },
    
    bills: {
      list: () => ipcRenderer.invoke('db:bills:list'),
      create: (bill: Omit<Bill, 'id' | 'createdAt'>) => ipcRenderer.invoke('db:bills:create', bill),
      update: (id: string, updates: Partial<Bill>) => ipcRenderer.invoke('db:bills:update', id, updates),
      delete: (id: string) => ipcRenderer.invoke('db:bills:delete', id),
    },
    
    recurring: {
      list: () => ipcRenderer.invoke('db:recurring:list'),
    },
    
    settlements: {
      list: () => ipcRenderer.invoke('db:settlements:list'),
      create: (settlement: Omit<MonthlySettlement, 'id' | 'createdAt'>) => ipcRenderer.invoke('db:settlements:create', settlement),
    },
  },
  
  window: {
    open: (name: WindowName) => ipcRenderer.invoke('window:open', name),
    close: (name: WindowName) => ipcRenderer.invoke('window:close', name),
  },
  
  app: {
    quit: () => ipcRenderer.invoke('app:quit'),
  },
  
  dialog: {
    openFile: () => ipcRenderer.invoke('dialog:openFile'),
    save: (defaultPath?: string) => ipcRenderer.invoke('dialog:save', defaultPath),
  },
};

contextBridge.exposeInMainWorld('api', api);

export type API = typeof api;
