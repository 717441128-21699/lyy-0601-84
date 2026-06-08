import React, { useEffect, useMemo } from 'react';
import ReactDOM from 'react-dom/client';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
} from 'recharts';
import { Layout } from '@/components/Layout';
import { useStore } from '@/store/useStore';
import { formatCurrency, formatDate, getMonthStr, getStartOfMonth, getEndOfMonth } from '@/utils/format';
import { Transaction } from '@shared/types';
import '@/index.css';

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#06b6d4', '#84cc16'];

const Overview: React.FC = () => {
  const {
    accounts,
    transactions,
    budgets,
    bills,
    categories,
    selectedLedgerId,
    getTotalBalance,
    getMonthlyIncome,
    getMonthlyExpense,
    getTrendData,
    getBudgetUsage,
    getCategoryStats,
    getCategoryById,
    getAccountById,
  } = useStore();

  useEffect(() => {
    useStore.getState().init();
  }, []);

  const currentMonth = getMonthStr();

  const totalAssets = useMemo(() => getTotalBalance(), [getTotalBalance]);
  const monthlyIncome = useMemo(() => getMonthlyIncome(currentMonth), [getMonthlyIncome, currentMonth]);
  const monthlyExpense = useMemo(() => getMonthlyExpense(currentMonth), [getMonthlyExpense, currentMonth]);
  const monthlyBalance = monthlyIncome - monthlyExpense;

  const trendData = useMemo(() => {
    const ledgerId = selectedLedgerId === 'all' ? (accounts[0]?.ledgerId || '') : selectedLedgerId;
    return getTrendData(ledgerId, 6);
  }, [getTrendData, selectedLedgerId, accounts]);

  const recentTransactions = useMemo(() => {
    return [...transactions]
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .slice(0, 10);
  }, [transactions]);

  const categoryExpenseStats = useMemo(() => {
    const start = getStartOfMonth();
    const end = getEndOfMonth();
    const stats = getCategoryStats('expense', start, end);
    return stats.slice(0, 8).map(s => ({
      ...s,
      name: getCategoryById(s.categoryId)?.name || '其他',
      icon: getCategoryById(s.categoryId)?.icon || '📦',
    }));
  }, [getCategoryStats, getCategoryById]);

  const upcomingBills = useMemo(() => {
    const today = new Date().toISOString().split('T')[0];
    const nextWeek = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
    return bills
      .filter(b => !b.isPaid && b.dueDate >= today && b.dueDate <= nextWeek)
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  }, [bills]);

  const budgetProgress = useMemo(() => {
    return budgets.map(budget => ({
      ...budget,
      ...getBudgetUsage(budget.id),
    }));
  }, [budgets, getBudgetUsage]);

  const accountBalances = useMemo(() => {
    return accounts
      .filter(a => !a.isArchived)
      .sort((a, b) => b.balance - a.balance);
  }, [accounts]);

  const getTransactionIcon = (tx: Transaction) => {
    const cat = getCategoryById(tx.categoryId);
    return cat?.icon || (tx.type === 'income' ? '💰' : tx.type === 'expense' ? '💸' : '🔄');
  };

  const getCategoryColor = (categoryId: string) => {
    return getCategoryById(categoryId)?.color || '#6b7280';
  };

  return (
    <Layout activeWindow="overview">
      <div className="space-y-6">
        <div className="grid grid-cols-4 gap-4">
          <div className="card bg-gradient-to-br from-blue-500 to-blue-600 text-white">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-blue-100 text-sm">总资产</p>
                <p className="text-2xl font-bold mt-1">{formatCurrency(totalAssets)}</p>
              </div>
              <span className="text-4xl opacity-80">💎</span>
            </div>
          </div>

          <div className="card bg-gradient-to-br from-green-500 to-green-600 text-white">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-green-100 text-sm">本月收入</p>
                <p className="text-2xl font-bold mt-1">{formatCurrency(monthlyIncome)}</p>
              </div>
              <span className="text-4xl opacity-80">📈</span>
            </div>
          </div>

          <div className="card bg-gradient-to-br from-red-500 to-red-600 text-white">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-red-100 text-sm">本月支出</p>
                <p className="text-2xl font-bold mt-1">{formatCurrency(monthlyExpense)}</p>
              </div>
              <span className="text-4xl opacity-80">📉</span>
            </div>
          </div>

          <div className={`card bg-gradient-to-br ${monthlyBalance >= 0 ? 'from-purple-500 to-purple-600' : 'from-orange-500 to-orange-600'} text-white`}>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-purple-100 text-sm">本月结余</p>
                <p className="text-2xl font-bold mt-1">{formatCurrency(monthlyBalance)}</p>
              </div>
              <span className="text-4xl opacity-80">{monthlyBalance >= 0 ? '💵' : '⚠️'}</span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-4">
          <div className="card col-span-2">
            <h3 className="font-semibold text-gray-800 mb-4">📊 现金流趋势</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={trendData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                  <XAxis dataKey="month" tick={{ fontSize: 12 }} stroke="#9ca3af" />
                  <YAxis tick={{ fontSize: 12 }} stroke="#9ca3af" />
                  <Tooltip
                    formatter={(value: number) => formatCurrency(value)}
                    contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)' }}
                  />
                  <Legend />
                  <Line type="monotone" dataKey="income" name="收入" stroke="#10b981" strokeWidth={2} dot={{ fill: '#10b981', r: 4 }} />
                  <Line type="monotone" dataKey="expense" name="支出" stroke="#ef4444" strokeWidth={2} dot={{ fill: '#ef4444', r: 4 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="card">
            <h3 className="font-semibold text-gray-800 mb-4">🥧 支出分类</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={categoryExpenseStats}
                    cx="50%"
                    cy="50%"
                    innerRadius={40}
                    outerRadius={80}
                    paddingAngle={2}
                    dataKey="amount"
                    label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                    labelLine={false}
                  >
                    {categoryExpenseStats.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value: number) => formatCurrency(value)} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-4">
          <div className="card col-span-2">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-gray-800">📝 最近交易</h3>
              <button
                onClick={() => window.api.window.open('transaction')}
                className="text-sm text-primary-600 hover:text-primary-700"
              >
                查看全部 →
              </button>
            </div>
            <div className="space-y-2">
              {recentTransactions.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  <p className="text-4xl mb-2">📭</p>
                  <p>暂无交易记录</p>
                </div>
              ) : (
                recentTransactions.map(tx => (
                  <div key={tx.id} className="flex items-center justify-between p-3 hover:bg-gray-50 rounded-lg transition-colors">
                    <div className="flex items-center gap-3">
                      <div
                        className="w-10 h-10 rounded-full flex items-center justify-center text-lg"
                        style={{ backgroundColor: `${getCategoryColor(tx.categoryId)}20` }}
                      >
                        {getTransactionIcon(tx)}
                      </div>
                      <div>
                        <p className="font-medium text-gray-800">
                          {getCategoryById(tx.categoryId)?.name || (tx.type === 'transfer' ? '转账' : '其他')}
                        </p>
                        <p className="text-xs text-gray-500">
                          {formatDate(tx.date)} · {getAccountById(tx.accountId)?.name || '未知账户'}
                        </p>
                      </div>
                    </div>
                    <p className={`font-semibold ${tx.type === 'income' ? 'text-green-600' : tx.type === 'expense' ? 'text-red-600' : 'text-purple-600'}`}>
                      {tx.type === 'income' ? '+' : '-'}{formatCurrency(tx.amount)}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="space-y-4">
            <div className="card">
              <h3 className="font-semibold text-gray-800 mb-3">📋 待付账单</h3>
              {upcomingBills.length === 0 ? (
                <div className="text-center py-4 text-gray-500 text-sm">
                  <p className="text-2xl mb-1">✅</p>
                  <p>暂无待付账单</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {upcomingBills.map(bill => (
                    <div key={bill.id} className="flex items-center justify-between p-2 bg-yellow-50 rounded-lg">
                      <div>
                        <p className="text-sm font-medium text-gray-800">{bill.name}</p>
                        <p className="text-xs text-gray-500">到期: {formatDate(bill.dueDate, 'MM-dd')}</p>
                      </div>
                      <p className="text-sm font-semibold text-red-600">{formatCurrency(bill.amount)}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="card">
              <h3 className="font-semibold text-gray-800 mb-3">💳 账户概览</h3>
              <div className="space-y-2">
                {accountBalances.slice(0, 5).map(account => (
                  <div key={account.id} className="flex items-center justify-between p-2 hover:bg-gray-50 rounded-lg transition-colors">
                    <div className="flex items-center gap-2">
                      <div
                        className="w-8 h-8 rounded-full flex items-center justify-center text-white text-sm font-medium"
                        style={{ backgroundColor: account.color }}
                      >
                        {account.type === 'cash' ? '💵' : account.type === 'bank' ? '🏦' : account.type === 'credit' ? '💳' : '📊'}
                      </div>
                      <span className="text-sm text-gray-700">{account.name}</span>
                    </div>
                    <span className="text-sm font-semibold text-gray-800">{formatCurrency(account.balance)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="card">
          <h3 className="font-semibold text-gray-800 mb-4">🎯 预算执行</h3>
          {budgetProgress.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <p className="text-4xl mb-2">📊</p>
              <p>暂无预算，去设置一个吧</p>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-4">
              {budgetProgress.map(budget => (
                <div key={budget.id} className="p-4 bg-gray-50 rounded-lg">
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-medium text-gray-800">{budget.name}</span>
                    <span className={`text-sm font-semibold ${budget.percentage >= 100 ? 'text-red-600' : budget.percentage >= 80 ? 'text-yellow-600' : 'text-green-600'}`}>
                      {budget.percentage.toFixed(0)}%
                    </span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2 mb-2">
                    <div
                      className={`h-2 rounded-full transition-all duration-300 ${
                        budget.percentage >= 100 ? 'bg-red-500' : budget.percentage >= 80 ? 'bg-yellow-500' : 'bg-green-500'
                      }`}
                      style={{ width: `${Math.min(budget.percentage, 100)}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-xs text-gray-500">
                    <span>已用 {formatCurrency(budget.used)}</span>
                    <span>预算 {formatCurrency(budget.amount)}</span>
                  </div>
                  {budget.remaining > 0 && (
                    <p className="text-xs text-green-600 mt-1">剩余 {formatCurrency(budget.remaining)}</p>
                  )}
                  {budget.remaining < 0 && (
                    <p className="text-xs text-red-600 mt-1">超支 {formatCurrency(Math.abs(budget.remaining))}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card">
          <h3 className="font-semibold text-gray-800 mb-4">📈 分类支出统计</h3>
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryExpenseStats}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} stroke="#9ca3af" />
                <YAxis tick={{ fontSize: 12 }} stroke="#9ca3af" />
                <Tooltip formatter={(value: number) => formatCurrency(value)} />
                <Bar dataKey="amount" name="金额" radius={[4, 4, 0, 0]}>
                  {categoryExpenseStats.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </Layout>
  );
};

const root = ReactDOM.createRoot(document.getElementById('root') as HTMLElement);
root.render(<Overview />);
