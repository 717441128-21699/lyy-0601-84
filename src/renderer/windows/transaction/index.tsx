import React, { useEffect, useMemo, useState } from 'react';
import ReactDOM from 'react-dom/client';
import * as XLSX from 'xlsx';
import { Layout } from '@/components/Layout';
import { TransactionForm } from '@/components/TransactionForm';
import { useStore } from '@/store/useStore';
import { formatCurrency, formatDate, formatRelativeTime } from '@/utils/format';
import { Transaction } from '@shared/types';
import '@/index.css';

const TransactionPage: React.FC = () => {
  const {
    getFilteredTransactions,
    getCategoryById,
    getAccountById,
    getMemberById,
    addTransaction,
    updateTransaction,
    deleteTransaction,
    setSearchQuery,
    searchQuery,
    dateRange,
    setDateRange,
    selectedLedgerId,
    accounts,
    categories,
    members,
    ledgers,
    loading,
    canEdit,
    canDelete,
  } = useStore();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);
  const [filterType, setFilterType] = useState<'all' | 'income' | 'expense' | 'transfer'>('all');
  const [filterCategory, setFilterCategory] = useState<string>('');
  const [filterAccount, setFilterAccount] = useState<string>('');
  const [filterMember, setFilterMember] = useState<string>('');

  useEffect(() => {
    useStore.getState().init();
  }, []);

  const transactions = getFilteredTransactions();

  const filteredTransactions = useMemo(() => {
    return transactions.filter(tx => {
      if (filterType !== 'all' && tx.type !== filterType) return false;
      if (filterCategory && tx.categoryId !== filterCategory) return false;
      if (filterAccount && tx.accountId !== filterAccount && tx.toAccountId !== filterAccount) return false;
      if (filterMember && tx.memberId !== filterMember) return false;
      return true;
    });
  }, [transactions, filterType, filterCategory, filterAccount, filterMember]);

  const groupedTransactions = useMemo(() => {
    const groups: Record<string, Transaction[]> = {};
    filteredTransactions.forEach(tx => {
      if (!groups[tx.date]) {
        groups[tx.date] = [];
      }
      groups[tx.date].push(tx);
    });
    return Object.entries(groups)
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([date, txs]) => ({
        date,
        transactions: txs.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)),
        income: txs.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0),
        expense: txs.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0),
      }));
  }, [filteredTransactions]);

  const dailyStats = useMemo(() => {
    const income = filteredTransactions.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
    const expense = filteredTransactions.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
    return { income, expense, net: income - expense, count: filteredTransactions.length };
  }, [filteredTransactions]);

  const handleAddTransaction = () => {
    setEditingTransaction(null);
    setIsModalOpen(true);
  };

  const handleEditTransaction = (tx: Transaction) => {
    setEditingTransaction(tx);
    setIsModalOpen(true);
  };

  const handleDeleteTransaction = async (id: string) => {
    if (confirm('确定要删除这条交易记录吗？')) {
      await deleteTransaction(id);
    }
  };

  const handleSubmit = async (data: Omit<Transaction, 'id' | 'createdAt' | 'updatedAt'>) => {
    if (editingTransaction) {
      await updateTransaction(editingTransaction.id, data);
    } else {
      await addTransaction(data);
    }
    setIsModalOpen(false);
    setEditingTransaction(null);
  };

  const handleCancel = () => {
    setIsModalOpen(false);
    setEditingTransaction(null);
  };

  const handleExport = async () => {
    const exportData = filteredTransactions.map(tx => ({
      日期: formatDate(tx.date),
      类型: tx.type === 'income' ? '收入' : tx.type === 'expense' ? '支出' : '转账',
      分类: getCategoryById(tx.categoryId)?.name || '其他',
      账户: getAccountById(tx.accountId)?.name || '未知',
      金额: tx.amount,
      记录人: getMemberById(tx.memberId)?.name || '未知',
      备注: tx.note || '',
      标签: tx.tags.join(', '),
    }));

    const ws = XLSX.utils.json_to_sheet(exportData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, '交易记录');
    XLSX.writeFile(wb, `交易记录_${formatDate(new Date(), 'yyyyMMdd')}.xlsx`);
  };

  const handleResetFilters = () => {
    setFilterType('all');
    setFilterCategory('');
    setFilterAccount('');
    setFilterMember('');
    setSearchQuery('');
    setDateRange(null);
  };

  const getTransactionIcon = (tx: Transaction) => {
    const cat = getCategoryById(tx.categoryId);
    return cat?.icon || (tx.type === 'income' ? '💰' : tx.type === 'expense' ? '💸' : '🔄');
  };

  const getCategoryColor = (categoryId: string) => {
    return getCategoryById(categoryId)?.color || '#6b7280';
  };

  const getTypeBadgeClass = (type: string) => {
    switch (type) {
      case 'income': return 'badge-income';
      case 'expense': return 'badge-expense';
      case 'transfer': return 'badge-transfer';
      default: return '';
    }
  };

  const getTypeLabel = (type: string) => {
    switch (type) {
      case 'income': return '收入';
      case 'expense': return '支出';
      case 'transfer': return '转账';
      default: return type;
    }
  };

  const getEffectiveLedgerId = () => {
    return selectedLedgerId === 'all' ? (ledgers[0]?.id || '') : selectedLedgerId;
  };

  return (
    <Layout activeWindow="transaction">
      <div className="flex flex-col h-full">
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 mb-4">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-4">
              <h2 className="text-lg font-semibold text-gray-800">交易记录</h2>
              <div className="flex items-center gap-4 text-sm">
                <span className="text-gray-600">
                  共 <span className="font-semibold text-gray-800">{dailyStats.count}</span> 条
                </span>
                <span className="text-green-600">
                  收入 {formatCurrency(dailyStats.income)}
                </span>
                <span className="text-red-600">
                  支出 {formatCurrency(dailyStats.expense)}
                </span>
                <span className={`font-medium ${dailyStats.net >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                  净额 {formatCurrency(dailyStats.net)}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button onClick={handleExport} className="btn btn-secondary btn-sm">
                📤 导出
              </button>
              <button
                onClick={handleAddTransaction}
                disabled={!canEdit(getEffectiveLedgerId())}
                className={`btn btn-primary btn-sm ${!canEdit(getEffectiveLedgerId()) ? 'opacity-50 cursor-not-allowed' : ''}`}
              >
                ➕ 新增记录
              </button>
            </div>
          </div>

          <div className="grid grid-cols-6 gap-3">
            <div>
              <input
                type="text"
                placeholder="搜索备注或标签..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="input text-sm"
              />
            </div>
            <div>
              <select
                value={filterType}
                onChange={(e) => setFilterType(e.target.value as any)}
                className="input text-sm"
              >
                <option value="all">全部类型</option>
                <option value="income">收入</option>
                <option value="expense">支出</option>
                <option value="transfer">转账</option>
              </select>
            </div>
            <div>
              <select
                value={filterCategory}
                onChange={(e) => setFilterCategory(e.target.value)}
                className="input text-sm"
              >
                <option value="">全部分类</option>
                {categories.map(cat => (
                  <option key={cat.id} value={cat.id}>{cat.icon} {cat.name}</option>
                ))}
              </select>
            </div>
            <div>
              <select
                value={filterAccount}
                onChange={(e) => setFilterAccount(e.target.value)}
                className="input text-sm"
              >
                <option value="">全部账户</option>
                {accounts.map(acc => (
                  <option key={acc.id} value={acc.id}>{acc.name}</option>
                ))}
              </select>
            </div>
            <div>
              <select
                value={filterMember}
                onChange={(e) => setFilterMember(e.target.value)}
                className="input text-sm"
              >
                <option value="">全部成员</option>
                {members.filter(m => m.isActive).map(m => (
                  <option key={m.id} value={m.id}>{m.name}</option>
                ))}
              </select>
            </div>
            <div className="flex gap-2">
              <input
                type="date"
                value={dateRange?.start || ''}
                onChange={(e) => setDateRange({ start: e.target.value, end: dateRange?.end || e.target.value })}
                className="input text-sm flex-1"
              />
              <input
                type="date"
                value={dateRange?.end || ''}
                onChange={(e) => setDateRange({ start: dateRange?.start || e.target.value, end: e.target.value })}
                className="input text-sm flex-1"
              />
            </div>
          </div>

          <div className="flex items-center justify-between mt-3">
            {(filterType !== 'all' || filterCategory || filterAccount || filterMember || searchQuery || dateRange) && (
              <button onClick={handleResetFilters} className="text-sm text-gray-500 hover:text-gray-700">
                🔄 重置筛选
              </button>
            )}
            {selectedLedgerId !== 'all' && (
              <span className="text-sm text-gray-500 ml-auto">
                当前账本: {members.find(m => m.id === selectedLedgerId)?.name || selectedLedgerId}
              </span>
            )}
          </div>
        </div>

        <div className="flex-1 overflow-auto">
          {loading ? (
            <div className="flex items-center justify-center h-64">
              <div className="text-center text-gray-500">
                <p className="text-4xl mb-2">⏳</p>
                <p>加载中...</p>
              </div>
            </div>
          ) : groupedTransactions.length === 0 ? (
            <div className="flex items-center justify-center h-64">
              <div className="text-center text-gray-500">
                <p className="text-6xl mb-4">📭</p>
                <p className="text-lg font-medium mb-2">暂无交易记录</p>
                <p className="text-sm mb-4">点击右上角按钮开始记录您的第一笔交易</p>
                <button
                  onClick={handleAddTransaction}
                  disabled={!canEdit(getEffectiveLedgerId())}
                  className={`btn btn-primary ${!canEdit(getEffectiveLedgerId()) ? 'opacity-50 cursor-not-allowed' : ''}`}
                >
                  ➕ 开始记账
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {groupedTransactions.map(({ date, transactions: txs, income, expense }) => (
                <div key={date} className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
                  <div className="bg-gray-50 px-4 py-2 flex items-center justify-between border-b border-gray-100">
                    <div className="flex items-center gap-3">
                      <span className="font-medium text-gray-800">{formatDate(date, 'yyyy年MM月dd日')}</span>
                      <span className="text-xs text-gray-500">{formatRelativeTime(date)}</span>
                    </div>
                    <div className="flex items-center gap-4 text-sm">
                      {income > 0 && <span className="text-green-600">收 {formatCurrency(income)}</span>}
                      {expense > 0 && <span className="text-red-600">支 {formatCurrency(expense)}</span>}
                      <span className={`font-medium ${income - expense >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                        净 {formatCurrency(income - expense)}
                      </span>
                    </div>
                  </div>
                  <div>
                    {txs.map((tx, idx) => (
                      <div
                        key={tx.id}
                        className={`flex items-center px-4 py-3 hover:bg-gray-50 transition-colors ${idx < txs.length - 1 ? 'border-b border-gray-100' : ''}`}
                      >
                        <div className="flex items-center gap-3 flex-1">
                          <div
                            className="w-10 h-10 rounded-full flex items-center justify-center text-lg"
                            style={{ backgroundColor: `${getCategoryColor(tx.categoryId)}20` }}
                          >
                            {getTransactionIcon(tx)}
                          </div>
                          <div className="flex-1">
                            <div className="flex items-center gap-2">
                              <span className="font-medium text-gray-800">
                                {getCategoryById(tx.categoryId)?.name || (tx.type === 'transfer' ? '转账' : '其他')}
                              </span>
                              <span className={`badge ${getTypeBadgeClass(tx.type)}`}>
                                {getTypeLabel(tx.type)}
                              </span>
                              {tx.isSplit && (
                                <span className="badge bg-blue-100 text-blue-800">分摊</span>
                              )}
                              {tx.tags.length > 0 && (
                                <div className="flex gap-1">
                                  {tx.tags.slice(0, 2).map((tag: string, i: number) => (
                                    <span key={i} className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded">
                                      {tag}
                                    </span>
                                  ))}
                                  {tx.tags.length > 2 && (
                                    <span className="text-xs text-gray-500">+{tx.tags.length - 2}</span>
                                  )}
                                </div>
                              )}
                            </div>
                            <div className="flex items-center gap-3 mt-1 text-xs text-gray-500">
                              <span>{getAccountById(tx.accountId)?.name || '未知账户'}</span>
                              {tx.toAccountId && (
                                <span>→ {getAccountById(tx.toAccountId)?.name || '未知账户'}</span>
                              )}
                              <span>·</span>
                              <span>{getMemberById(tx.memberId)?.name || '未知'}</span>
                              {tx.note && (
                                <>
                                  <span>·</span>
                                  <span className="truncate max-w-xs">{tx.note}</span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-4">
                          <p className={`text-lg font-semibold ${
                            tx.type === 'income' ? 'text-green-600' : tx.type === 'expense' ? 'text-red-600' : 'text-purple-600'
                          }`}>
                            {tx.type === 'income' ? '+' : '-'}{formatCurrency(tx.amount)}
                          </p>
                          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100">
                            <button
                              onClick={() => handleEditTransaction(tx)}
                              disabled={!canEdit(tx.ledgerId)}
                              className={`p-1.5 hover:bg-gray-100 rounded-lg text-gray-500 hover:text-primary-600 transition-colors ${!canEdit(tx.ledgerId) ? 'opacity-50 cursor-not-allowed' : ''}`}
                              title="编辑"
                            >
                              ✏️
                            </button>
                            <button
                              onClick={() => handleDeleteTransaction(tx.id)}
                              disabled={!canDelete(tx.ledgerId)}
                              className={`p-1.5 hover:bg-gray-100 rounded-lg text-gray-500 hover:text-red-600 transition-colors ${!canDelete(tx.ledgerId) ? 'opacity-50 cursor-not-allowed' : ''}`}
                              title="删除"
                            >
                              🗑️
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto m-4">
            <div className="p-6">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-xl font-semibold text-gray-800">
                  {editingTransaction ? '✏️ 编辑交易' : '➕ 新增交易'}
                </h3>
                <button
                  onClick={handleCancel}
                  className="p-1 hover:bg-gray-100 rounded-lg text-gray-500 transition-colors"
                >
                  ✕
                </button>
              </div>
              <TransactionForm
                initialData={editingTransaction || undefined}
                onSubmit={handleSubmit}
                onCancel={handleCancel}
              />
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
};

const root = ReactDOM.createRoot(document.getElementById('root') as HTMLElement);
root.render(<TransactionPage />);
