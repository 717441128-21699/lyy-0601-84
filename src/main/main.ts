import 'module-alias/register';
import { app, BrowserWindow, ipcMain, dialog, shell } from 'electron';
import * as path from 'path';
import * as fs from 'fs';
import { WINDOW_CONFIGS, WindowName, AppSettings, Member, Ledger, Account, Category, Transaction, Budget, Bill, RecurringTransaction, MonthlySettlement } from '@shared/types';

const windows: Map<WindowName, BrowserWindow> = new Map();
let isDev = !app.isPackaged;

function createWindow(windowName: WindowName): BrowserWindow {
  const config = WINDOW_CONFIGS[windowName];
  
  const win = new BrowserWindow({
    width: config.width,
    height: config.height,
    minWidth: config.minWidth,
    minHeight: config.minHeight,
    maximizable: config.maximizable ?? true,
    resizable: config.resizable ?? true,
    title: `家庭预算管家 - ${config.title}`,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
    show: false,
  });

  win.once('ready-to-show', () => {
    win.show();
  });

  if (isDev) {
    win.loadURL(`http://localhost:3000/${windowName}.html`);
    win.webContents.openDevTools({ mode: 'detach' });
  } else {
    win.loadFile(path.join(__dirname, '../renderer/', `${windowName}.html`));
  }

  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  windows.set(windowName, win);
  return win;
}

function showWindow(windowName: WindowName) {
  const existingWin = windows.get(windowName);
  if (existingWin && !existingWin.isDestroyed()) {
    if (existingWin.isMinimized()) existingWin.restore();
    existingWin.focus();
  } else {
    createWindow(windowName);
  }
}

function closeAllWindows() {
  windows.forEach(win => {
    if (!win.isDestroyed()) win.close();
  });
  windows.clear();
}

function revertTx(tx: Transaction, db: Database) {
  const account = db.accounts.find(a => a.id === tx.accountId);
  if (account) {
    if (tx.type === 'income') {
      account.balance -= tx.amount;
    } else if (tx.type === 'expense') {
      account.balance += tx.amount;
    } else if (tx.type === 'transfer' && tx.toAccountId) {
      const toAccount = db.accounts.find(a => a.id === tx.toAccountId);
      if (toAccount) {
        account.balance += tx.amount;
        toAccount.balance -= tx.amount;
      }
    }
  }
}

function applyTx(tx: Transaction, db: Database) {
  const account = db.accounts.find(a => a.id === tx.accountId);
  if (account) {
    if (tx.type === 'income') {
      account.balance += tx.amount;
    } else if (tx.type === 'expense') {
      account.balance -= tx.amount;
    } else if (tx.type === 'transfer' && tx.toAccountId) {
      const toAccount = db.accounts.find(a => a.id === tx.toAccountId);
      if (toAccount) {
        account.balance -= tx.amount;
        toAccount.balance += tx.amount;
      }
    }
  }
}

const DATA_DIR = path.join(app.getPath('userData'), 'data');
const DB_FILE = path.join(DATA_DIR, 'app-data.json');

interface Database {
  settings: AppSettings;
  members: Member[];
  ledgers: Ledger[];
  accounts: Account[];
  categories: Category[];
  transactions: Transaction[];
  budgets: Budget[];
  bills: Bill[];
  recurringTransactions: RecurringTransaction[];
  settlements: MonthlySettlement[];
  currentMemberId: string;
}

function initDatabase(): Database {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }

  if (fs.existsSync(DB_FILE)) {
    try {
      const data = fs.readFileSync(DB_FILE, 'utf-8');
      return JSON.parse(data);
    } catch (e) {
      console.error('Failed to read database:', e);
    }
  }

  const defaultCategories: Category[] = [
    { id: 'cat_1', name: '工资', type: 'income', icon: '💼', color: '#22c55e', isDefault: true },
    { id: 'cat_2', name: '奖金', type: 'income', icon: '🎁', color: '#22c55e', isDefault: true },
    { id: 'cat_3', name: '投资收益', type: 'income', icon: '📈', color: '#22c55e', isDefault: true },
    { id: 'cat_4', name: '其他收入', type: 'income', icon: '💰', color: '#22c55e', isDefault: true },
    { id: 'cat_5', name: '餐饮', type: 'expense', icon: '🍜', color: '#ef4444', isDefault: true },
    { id: 'cat_6', name: '交通', type: 'expense', icon: '🚗', color: '#ef4444', isDefault: true },
    { id: 'cat_7', name: '购物', type: 'expense', icon: '🛒', color: '#ef4444', isDefault: true },
    { id: 'cat_8', name: '住房', type: 'expense', icon: '🏠', color: '#ef4444', isDefault: true },
    { id: 'cat_9', name: '水电燃气', type: 'expense', icon: '💡', color: '#ef4444', isDefault: true },
    { id: 'cat_10', name: '医疗', type: 'expense', icon: '🏥', color: '#ef4444', isDefault: true },
    { id: 'cat_11', name: '教育', type: 'expense', icon: '📚', color: '#ef4444', isDefault: true },
    { id: 'cat_12', name: '娱乐', type: 'expense', icon: '🎮', color: '#ef4444', isDefault: true },
    { id: 'cat_13', name: '其他支出', type: 'expense', icon: '📝', color: '#ef4444', isDefault: true },
  ];

  const defaultMember: Member = {
    id: 'member_1',
    name: '我',
    email: 'me@family.com',
    role: 'owner',
    permissions: [{ ledgerId: '*', canView: true, canEdit: true, canDelete: true, canManageMembers: true }],
    createdAt: new Date().toISOString(),
    isActive: true,
  };

  const defaultLedger: Ledger = {
    id: 'ledger_1',
    name: '家庭账本',
    type: 'shared',
    ownerId: 'member_1',
    memberIds: ['member_1'],
    color: '#3b82f6',
    icon: '🏠',
    description: '家庭共享账本',
    createdAt: new Date().toISOString(),
    isArchived: false,
  };

  const personalLedger: Ledger = {
    id: 'ledger_2',
    name: '个人账本',
    type: 'personal',
    ownerId: 'member_1',
    memberIds: ['member_1'],
    color: '#8b5cf6',
    icon: '👤',
    description: '我的个人账本',
    createdAt: new Date().toISOString(),
    isArchived: false,
  };

  const defaultAccount: Account = {
    id: 'account_1',
    name: '现金',
    type: 'cash',
    balance: 1000,
    currency: 'CNY',
    memberId: 'member_1',
    ledgerId: 'ledger_1',
    color: '#10b981',
    createdAt: new Date().toISOString(),
    isArchived: false,
  };

  const bankAccount: Account = {
    id: 'account_2',
    name: '银行卡',
    type: 'bank',
    balance: 50000,
    currency: 'CNY',
    memberId: 'member_1',
    ledgerId: 'ledger_1',
    color: '#3b82f6',
    bankName: '招商银行',
    createdAt: new Date().toISOString(),
    isArchived: false,
  };

  const defaultSettings: AppSettings = {
    currency: 'CNY',
    dateFormat: 'yyyy-MM-dd',
    theme: 'light',
    language: 'zh-CN',
    autoBackup: true,
    backupInterval: 'weekly',
    dataPath: DATA_DIR,
  };

  const db: Database = {
    settings: defaultSettings,
    members: [defaultMember],
    ledgers: [defaultLedger, personalLedger],
    accounts: [defaultAccount, bankAccount],
    categories: defaultCategories,
    transactions: [],
    budgets: [],
    bills: [],
    recurringTransactions: [],
    settlements: [],
    currentMemberId: 'member_1',
  };

  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
  return db;
}

let db: Database;

function saveDatabase() {
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
}

function generateId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

ipcMain.handle('db:get', () => db);

ipcMain.handle('db:settings:get', () => db.settings);
ipcMain.handle('db:settings:update', (_, settings: Partial<AppSettings>) => {
  db.settings = { ...db.settings, ...settings };
  saveDatabase();
  return db.settings;
});

ipcMain.handle('db:members:list', () => db.members);
ipcMain.handle('db:members:get', (_, id: string) => db.members.find(m => m.id === id));
ipcMain.handle('db:members:create', (_, member: Omit<Member, 'id' | 'createdAt'>) => {
  const newMember: Member = { ...member, id: generateId('member'), createdAt: new Date().toISOString() };
  db.members.push(newMember);
  
  member.permissions.forEach(perm => {
    const ledger = db.ledgers.find(l => l.id === perm.ledgerId);
    if (ledger && !ledger.memberIds.includes(newMember.id)) {
      ledger.memberIds.push(newMember.id);
    }
  });
  
  saveDatabase();
  return newMember;
});
ipcMain.handle('db:members:update', (_, id: string, updates: Partial<Member>) => {
  const index = db.members.findIndex(m => m.id === id);
  if (index === -1) return null;
  
  const oldMember = db.members[index];
  const newMember = { ...oldMember, ...updates };
  
  if (updates.permissions) {
    db.ledgers.forEach(ledger => {
      const perm = updates.permissions!.find(p => p.ledgerId === ledger.id || p.ledgerId === '*');
      const hasViewPermission = perm?.canView ?? false;
      if (hasViewPermission && !ledger.memberIds.includes(id)) {
        ledger.memberIds.push(id);
      } else if (!hasViewPermission && ledger.memberIds.includes(id)) {
        ledger.memberIds = ledger.memberIds.filter(mid => mid !== id);
      }
    });
  }
  
  db.members[index] = newMember;
  saveDatabase();
  return newMember;
});
ipcMain.handle('db:members:delete', (_, id: string) => {
  db.members = db.members.filter(m => m.id !== id);
  db.ledgers.forEach(ledger => {
    ledger.memberIds = ledger.memberIds.filter(mid => mid !== id);
  });
  saveDatabase();
  return true;
});
ipcMain.handle('db:members:current', () => db.members.find(m => m.id === db.currentMemberId));
ipcMain.handle('db:members:switch', (_, id: string) => {
  if (db.members.find(m => m.id === id)) {
    db.currentMemberId = id;
    saveDatabase();
    return true;
  }
  return false;
});

ipcMain.handle('db:ledgers:list', () => db.ledgers);
ipcMain.handle('db:ledgers:get', (_, id: string) => db.ledgers.find(l => l.id === id));
ipcMain.handle('db:ledgers:create', (_, ledger: Omit<Ledger, 'id' | 'createdAt'>) => {
  const newLedger: Ledger = { ...ledger, id: generateId('ledger'), createdAt: new Date().toISOString() };
  db.ledgers.push(newLedger);
  saveDatabase();
  return newLedger;
});
ipcMain.handle('db:ledgers:update', (_, id: string, updates: Partial<Ledger>) => {
  const index = db.ledgers.findIndex(l => l.id === id);
  if (index > -1) {
    db.ledgers[index] = { ...db.ledgers[index], ...updates };
    saveDatabase();
  }
  return db.ledgers[index];
});

ipcMain.handle('db:accounts:list', () => db.accounts);
ipcMain.handle('db:accounts:create', (_, account: Omit<Account, 'id' | 'createdAt'>) => {
  const newAccount: Account = { ...account, id: generateId('account'), createdAt: new Date().toISOString() };
  db.accounts.push(newAccount);
  saveDatabase();
  return newAccount;
});
ipcMain.handle('db:accounts:update', (_, id: string, updates: Partial<Account>) => {
  const index = db.accounts.findIndex(a => a.id === id);
  if (index > -1) {
    db.accounts[index] = { ...db.accounts[index], ...updates };
    saveDatabase();
  }
  return db.accounts[index];
});
ipcMain.handle('db:accounts:delete', (_, id: string) => {
  db.accounts = db.accounts.filter(a => a.id !== id);
  saveDatabase();
  return true;
});

ipcMain.handle('db:categories:list', () => db.categories);
ipcMain.handle('db:categories:create', (_, category: Omit<Category, 'id'>) => {
  const newCategory: Category = { ...category, id: generateId('cat') };
  db.categories.push(newCategory);
  saveDatabase();
  return newCategory;
});
ipcMain.handle('db:categories:update', (_, id: string, updates: Partial<Category>) => {
  const index = db.categories.findIndex(c => c.id === id);
  if (index === -1) return null;
  db.categories[index] = { ...db.categories[index], ...updates };
  saveDatabase();
  return db.categories[index];
});

ipcMain.handle('db:categories:delete', (_, id: string) => {
  const category = db.categories.find(c => c.id === id);
  if (!category || category.isDefault) return false;
  db.categories = db.categories.filter(c => c.id !== id);
  saveDatabase();
  return true;
});

ipcMain.handle('db:transactions:list', () => db.transactions);
ipcMain.handle('db:transactions:get', (_, id: string) => db.transactions.find(t => t.id === id));
ipcMain.handle('db:transactions:create', (_, transaction: Omit<Transaction, 'id' | 'createdAt' | 'updatedAt'>) => {
  const now = new Date().toISOString();
  const newTransaction: Transaction = { ...transaction, id: generateId('tx'), createdAt: now, updatedAt: now };
  db.transactions.push(newTransaction);

  const account = db.accounts.find(a => a.id === transaction.accountId);
  if (account) {
    if (transaction.type === 'income') {
      account.balance += transaction.amount;
    } else if (transaction.type === 'expense') {
      account.balance -= transaction.amount;
    } else if (transaction.type === 'transfer' && transaction.toAccountId) {
      const toAccount = db.accounts.find(a => a.id === transaction.toAccountId);
      if (toAccount) {
        account.balance -= transaction.amount;
        toAccount.balance += transaction.amount;
      }
    }
  }

  saveDatabase();
  return newTransaction;
});
ipcMain.handle('db:transactions:update', (_, id: string, updates: Partial<Transaction>) => {
  const index = db.transactions.findIndex(t => t.id === id);
  if (index === -1) return null;

  const oldTx = db.transactions[index];
  const newTx = { ...oldTx, ...updates, updatedAt: new Date().toISOString() };

  revertTx(oldTx, db);
  applyTx(newTx, db);

  db.transactions[index] = newTx;
  saveDatabase();
  return newTx;
});
ipcMain.handle('db:transactions:delete', (_, id: string) => {
  const tx = db.transactions.find(t => t.id === id);
  if (tx) {
    const account = db.accounts.find(a => a.id === tx.accountId);
    if (account) {
      if (tx.type === 'income') {
        account.balance -= tx.amount;
      } else if (tx.type === 'expense') {
        account.balance += tx.amount;
      } else if (tx.type === 'transfer' && tx.toAccountId) {
        const toAccount = db.accounts.find(a => a.id === tx.toAccountId);
        if (toAccount) {
          account.balance += tx.amount;
          toAccount.balance -= tx.amount;
        }
      }
    }
  }
  db.transactions = db.transactions.filter(t => t.id !== id);
  saveDatabase();
  return true;
});

ipcMain.handle('db:budgets:list', () => db.budgets);
ipcMain.handle('db:budgets:create', (_, budget: Omit<Budget, 'id' | 'createdAt'>) => {
  const newBudget: Budget = { ...budget, id: generateId('budget'), createdAt: new Date().toISOString() };
  db.budgets.push(newBudget);
  saveDatabase();
  return newBudget;
});
ipcMain.handle('db:budgets:update', (_, id: string, updates: Partial<Budget>) => {
  const index = db.budgets.findIndex(b => b.id === id);
  if (index > -1) {
    db.budgets[index] = { ...db.budgets[index], ...updates };
    saveDatabase();
  }
  return db.budgets[index];
});
ipcMain.handle('db:budgets:delete', (_, id: string) => {
  db.budgets = db.budgets.filter(b => b.id !== id);
  saveDatabase();
  return true;
});

ipcMain.handle('db:bills:list', () => db.bills);
ipcMain.handle('db:bills:create', (_, bill: Omit<Bill, 'id' | 'createdAt'>) => {
  const newBill: Bill = { ...bill, id: generateId('bill'), createdAt: new Date().toISOString() };
  db.bills.push(newBill);
  saveDatabase();
  return newBill;
});
ipcMain.handle('db:bills:update', (_, id: string, updates: Partial<Bill>) => {
  const index = db.bills.findIndex(b => b.id === id);
  if (index > -1) {
    const oldBill = db.bills[index];
    
    if (oldBill.isPaid && (updates.amount !== undefined || updates.accountId !== undefined)) {
      let oldTx = oldBill.paidTransactionId 
        ? db.transactions.find(t => t.id === oldBill.paidTransactionId)
        : undefined;
      
      if (!oldTx && oldBill.paidAmount && oldBill.accountId) {
        oldTx = db.transactions.find(t => 
          t.type === 'expense' &&
          t.amount === oldBill.paidAmount! &&
          t.accountId === oldBill.accountId &&
          t.ledgerId === oldBill.ledgerId &&
          t.note?.includes(`账单支付: ${oldBill.name}`)
        );
      }
      
      if (oldTx) {
        revertTx(oldTx, db);
        db.transactions = db.transactions.filter(t => t.id !== oldTx!.id);
      } else if (oldBill.paidAmount && oldBill.accountId) {
        const oldAccount = db.accounts.find(a => a.id === oldBill.accountId);
        if (oldAccount) {
          oldAccount.balance += oldBill.paidAmount;
        }
      }
      
      const newAccountId = updates.accountId !== undefined ? updates.accountId : oldBill.accountId;
      const newAmount = updates.amount !== undefined ? updates.amount : oldBill.amount;
      
      if (newAccountId && newAmount > 0) {
        const currentMemberId = db.currentMemberId;
        const newTx: Transaction = {
          id: generateId('tx'),
          type: 'expense',
          amount: newAmount,
          categoryId: oldBill.categoryId,
          accountId: newAccountId,
          ledgerId: oldBill.ledgerId,
          memberId: currentMemberId,
          date: oldBill.paidDate || new Date().toISOString().split('T')[0],
          note: `账单支付: ${oldBill.name}`,
          isSplit: false,
          tags: ['账单', '自动记录'],
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        applyTx(newTx, db);
        db.transactions.push(newTx);
        updates.paidTransactionId = newTx.id;
        updates.paidAmount = newAmount;
      } else {
        updates.paidTransactionId = undefined;
        updates.paidAmount = undefined;
      }
    }
    
    db.bills[index] = { ...oldBill, ...updates };
    
    if (oldBill.recurringId) {
      const syncFields: Partial<Bill> = {};
      if (updates.amount !== undefined) syncFields.amount = updates.amount;
      if (updates.accountId !== undefined) syncFields.accountId = updates.accountId;
      if (updates.dueDate !== undefined) syncFields.dueDate = updates.dueDate;
      if (updates.recurringFrequency !== undefined) syncFields.recurringFrequency = updates.recurringFrequency;
      
      if (Object.keys(syncFields).length > 0) {
        db.bills.forEach((bill, i) => {
          if (bill.recurringId === oldBill.recurringId && 
              bill.id !== id && 
              !bill.isPaid) {
            db.bills[i] = { ...bill, ...syncFields };
          }
        });
      }
    }
    
    saveDatabase();
  }
  return db.bills[index];
});
ipcMain.handle('db:bills:delete', (_, id: string) => {
  const bill = db.bills.find(b => b.id === id);
  if (bill && bill.isPaid && bill.paidTransactionId) {
    const oldTx = db.transactions.find(t => t.id === bill.paidTransactionId);
    if (oldTx) {
      revertTx(oldTx, db);
      db.transactions = db.transactions.filter(t => t.id !== oldTx.id);
    }
  }
  db.bills = db.bills.filter(b => b.id !== id);
  saveDatabase();
  return true;
});

ipcMain.handle('db:recurring:list', () => db.recurringTransactions);

ipcMain.handle('db:settlements:list', () => db.settlements);
ipcMain.handle('db:settlements:create', (_, settlement: Omit<MonthlySettlement, 'id' | 'createdAt'>) => {
  const newSettlement: MonthlySettlement = { ...settlement, id: generateId('settlement'), createdAt: new Date().toISOString() };
  db.settlements.push(newSettlement);
  saveDatabase();
  return newSettlement;
});

ipcMain.handle('window:open', (_, windowName: WindowName) => {
  showWindow(windowName);
  return true;
});

ipcMain.handle('window:close', (_, windowName: WindowName) => {
  const win = windows.get(windowName);
  if (win && !win.isDestroyed()) {
    win.close();
    windows.delete(windowName);
  }
  return true;
});

ipcMain.handle('app:quit', () => {
  closeAllWindows();
  app.quit();
});

ipcMain.handle('dialog:openFile', async () => {
  const result = await dialog.showOpenDialog({
    properties: ['openFile'],
    filters: [
      { name: 'Images', extensions: ['jpg', 'png', 'gif', 'webp'] },
      { name: 'All Files', extensions: ['*'] },
    ],
  });
  return result.filePaths;
});

ipcMain.handle('dialog:save', async (_, defaultPath: string) => {
  const result = await dialog.showSaveDialog({
    defaultPath,
    filters: [
      { name: 'Excel', extensions: ['xlsx'] },
      { name: 'PDF', extensions: ['pdf'] },
      { name: 'JSON', extensions: ['json'] },
    ],
  });
  return result.filePath;
});

app.whenReady().then(() => {
  db = initDatabase();
  createWindow('overview');

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow('overview');
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
