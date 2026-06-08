import React, { useState, useEffect } from 'react';
import ReactDOM from 'react-dom/client';
import { Layout } from '@/components/Layout';
import { useStore } from '@/store/useStore';
import { formatCurrency } from '@/utils/format';
import type { Budget, Category, Member } from '@shared/types';
import '@/index.css';

const periodMap: Record<Budget['period'], { label: string }> = {
  weekly: { label: '周' },
  monthly: { label: '月' },
  yearly: { label: '年' },
  custom: { label: '自定义' },
};

const BudgetWindow: React.FC = () => {
  const {
    budgets,
    categories,
    members,
    ledgers,
    selectedLedgerId,
    getBudgetUsage,
    addBudget,
    updateBudget,
    deleteBudget,
    canEdit,
    canDelete,
  } = useStore();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingBudget, setEditingBudget] = useState<Budget | null>(null);

  const [formData, setFormData] = useState({
    name: '',
    amount: 0,
    period: 'monthly' as Budget['period'],
    categoryIds: [] as string[],
    memberIds: [] as string[],
    ledgerId: '',
    startDate: new Date().toISOString().split('T')[0],
    endDate: new Date().toISOString().split('T')[0],
    isRollOver: false,
    notifyThreshold: 80,
  });

  useEffect(() => {
    useStore.getState().init();
  }, []);

  useEffect(() => {
    if (ledgers.length > 0 && selectedLedgerId !== 'all') {
      setFormData(prev => ({ ...prev, ledgerId: selectedLedgerId }));
    } else if (ledgers.length > 0) {
      setFormData(prev => ({ ...prev, ledgerId: ledgers[0].id }));
    }
  }, [ledgers, selectedLedgerId]);

  const filteredBudgets = selectedLedgerId === 'all'
    ? budgets
    : budgets.filter(b => b.ledgerId === selectedLedgerId);

  const expenseCategories = categories.filter(c => c.type === 'expense');

  const openAddModal = () => {
    setEditingBudget(null);
    const today = new Date().toISOString().split('T')[0];
    const nextMonth = new Date();
    nextMonth.setMonth(nextMonth.getMonth() + 1);
    setFormData({
      name: '',
      amount: 0,
      period: 'monthly',
      categoryIds: [],
      memberIds: [],
      ledgerId: selectedLedgerId !== 'all' ? selectedLedgerId : ledgers[0]?.id || '',
      startDate: today,
      endDate: nextMonth.toISOString().split('T')[0],
      isRollOver: false,
      notifyThreshold: 80,
    });
    setIsModalOpen(true);
  };

  const openEditModal = (budget: Budget) => {
    setEditingBudget(budget);
    setFormData({
      name: budget.name,
      amount: budget.amount,
      period: budget.period,
      categoryIds: budget.categoryIds,
      memberIds: budget.memberIds,
      ledgerId: budget.ledgerId,
      startDate: budget.startDate,
      endDate: budget.endDate || new Date().toISOString().split('T')[0],
      isRollOver: budget.isRollOver,
      notifyThreshold: budget.notifyThreshold,
    });
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.ledgerId || formData.amount <= 0) return;

    try {
      if (editingBudget) {
        await updateBudget(editingBudget.id, formData);
      } else {
        await addBudget(formData);
      }
      setIsModalOpen(false);
    } catch (error) {
      console.error('Failed to save budget:', error);
    }
  };

  const handleDelete = async (id: string) => {
    if (confirm('确定要删除这个预算吗？')) {
      await deleteBudget(id);
    }
  };

  const toggleCategory = (categoryId: string) => {
    setFormData(prev => ({
      ...prev,
      categoryIds: prev.categoryIds.includes(categoryId)
        ? prev.categoryIds.filter(id => id !== categoryId)
        : [...prev.categoryIds, categoryId],
    }));
  };

  const toggleMember = (memberId: string) => {
    setFormData(prev => ({
      ...prev,
      memberIds: prev.memberIds.includes(memberId)
        ? prev.memberIds.filter(id => id !== memberId)
        : [...prev.memberIds, memberId],
    }));
  };

  const getProgressColor = (percentage: number, remaining: number) => {
    if (remaining < 0) return 'bg-red-500';
    if (percentage >= 90) return 'bg-orange-500';
    if (percentage >= 70) return 'bg-yellow-500';
    return 'bg-green-500';
  };

  return (
    <Layout activeWindow="budget">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-xl font-bold text-gray-800">预算管理</h3>
            <p className="text-sm text-gray-500 mt-1">
              共 {filteredBudgets.length} 个预算
            </p>
          </div>
          <button
            onClick={openAddModal}
            className="btn btn-primary btn-sm"
            disabled={!canEdit(selectedLedgerId === 'all' ? (ledgers[0]?.id || '') : selectedLedgerId)}
            style={{ opacity: !canEdit(selectedLedgerId === 'all' ? (ledgers[0]?.id || '') : selectedLedgerId) ? 0.5 : 1, cursor: !canEdit(selectedLedgerId === 'all' ? (ledgers[0]?.id || '') : selectedLedgerId) ? 'not-allowed' : 'pointer' }}
          >
            ➕ 添加预算
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredBudgets.map(budget => {
            const usage = getBudgetUsage(budget.id);
            const isOverSpent = usage.remaining < 0;
            const canEditThis = canEdit(budget.ledgerId);

            const selectedCategories = budget.categoryIds
              .map((id: string) => categories.find(c => c.id === id))
              .filter(Boolean) as Category[];

            const selectedMembers = budget.memberIds
              .map((id: string) => members.find(m => m.id === id))
              .filter(Boolean) as Member[];

            return (
              <div
                key={budget.id}
                className={`card card-hover ${isOverSpent ? 'border-red-200 bg-red-50/50' : ''}`}
              >
                {isOverSpent && (
                  <div className="flex items-center gap-2 bg-red-100 text-red-700 px-3 py-2 rounded-lg mb-3 text-sm">
                    <span>⚠️</span>
                    <span className="font-medium">警告：已超支 {formatCurrency(Math.abs(usage.remaining))}</span>
                  </div>
                )}

                <div className="flex items-start justify-between mb-3">
                  <div>
                    <h4 className="font-semibold text-gray-800">{budget.name}</h4>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="badge bg-gray-100 text-gray-600">
                        {periodMap[budget.period].label}度
                      </span>
                      {budget.isRollOver && (
                        <span className="badge bg-blue-100 text-blue-600">
                          🔄 滚动结转
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex gap-1">
                    <button
                      onClick={() => openEditModal(budget)}
                      className="p-1.5 hover:bg-gray-100 rounded text-gray-500 hover:text-primary-600 transition-colors"
                      title="编辑"
                      disabled={!canEdit(budget.ledgerId)}
                      style={{ opacity: !canEdit(budget.ledgerId) ? 0.5 : 1, cursor: !canEdit(budget.ledgerId) ? 'not-allowed' : 'pointer' }}
                    >
                      ✏️
                    </button>
                    <button
                      onClick={() => handleDelete(budget.id)}
                      className="p-1.5 hover:bg-gray-100 rounded text-gray-500 hover:text-red-600 transition-colors"
                      title="删除"
                      disabled={!canDelete(budget.ledgerId)}
                      style={{ opacity: !canDelete(budget.ledgerId) ? 0.5 : 1, cursor: !canDelete(budget.ledgerId) ? 'not-allowed' : 'pointer' }}
                    >
                      🗑️
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 mb-3 text-center">
                  <div className="bg-gray-50 rounded-lg p-2">
                    <p className="text-xs text-gray-500">预算金额</p>
                    <p className="font-bold text-gray-800">{formatCurrency(budget.amount)}</p>
                  </div>
                  <div className="bg-gray-50 rounded-lg p-2">
                    <p className="text-xs text-gray-500">已使用</p>
                    <p className="font-bold text-gray-800">{formatCurrency(usage.used)}</p>
                  </div>
                  <div className="bg-gray-50 rounded-lg p-2">
                    <p className="text-xs text-gray-500">剩余</p>
                    <p className={`font-bold ${isOverSpent ? 'text-red-600' : 'text-green-600'}`}>
                      {formatCurrency(usage.remaining)}
                    </p>
                  </div>
                </div>

                <div className="mb-3">
                  <div className="flex justify-between text-sm mb-1">
                    <span className="text-gray-500">使用进度</span>
                    <span className={`font-medium ${isOverSpent ? 'text-red-600' : 'text-gray-700'}`}>
                      {usage.percentage.toFixed(1)}%
                    </span>
                  </div>
                  <div className="w-full h-2 bg-gray-200 rounded-full overflow-hidden">
                    <div
                      className={`h-full transition-all duration-300 ${getProgressColor(usage.percentage, usage.remaining)}`}
                      style={{ width: `${Math.min(usage.percentage, 100)}%` }}
                    />
                  </div>
                  {usage.percentage >= budget.notifyThreshold && !isOverSpent && (
                    <p className="text-xs text-orange-600 mt-1">
                      已超过 {budget.notifyThreshold}% 提醒阈值
                    </p>
                  )}
                </div>

                <div className="space-y-2 text-sm">
                  <div className="flex flex-wrap gap-1 items-center">
                    <span className="text-gray-500">分类：</span>
                    {selectedCategories.length > 0 ? (
                      selectedCategories.map(cat => (
                        <span
                          key={cat.id}
                          className="badge"
                          style={{ backgroundColor: `${cat.color}20`, color: cat.color }}
                        >
                          {cat.icon} {cat.name}
                        </span>
                      ))
                    ) : (
                      <span className="badge bg-blue-100 text-blue-700">
                        🌐 应用于所有分类
                      </span>
                    )}
                  </div>
                  {selectedMembers.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      <span className="text-gray-500">成员：</span>
                      {selectedMembers.map(member => (
                        <span
                          key={member.id}
                          className="badge bg-gray-100 text-gray-600"
                        >
                          👤 {member.name}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {filteredBudgets.length === 0 && (
            <div className="col-span-full text-center py-16 text-gray-400">
              <div className="text-5xl mb-4">📈</div>
              <p>暂无预算，点击右上角添加预算</p>
            </div>
          )}
        </div>
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-2xl p-6 w-full max-w-lg mx-4 max-h-[90vh] overflow-y-auto">
            <h3 className="text-lg font-bold text-gray-800 mb-4">
              {editingBudget ? '编辑预算' : '添加预算'}
            </h3>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">预算名称</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={e => setFormData(prev => ({ ...prev, name: e.target.value }))}
                  className="input"
                  placeholder="例如：餐饮预算"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">预算金额</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={formData.amount}
                    onChange={e => setFormData(prev => ({ ...prev, amount: parseFloat(e.target.value) || 0 }))}
                    className="input"
                    placeholder="0.00"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">预算周期</label>
                  <select
                    value={formData.period}
                    onChange={e => setFormData(prev => ({ ...prev, period: e.target.value as Budget['period'] }))}
                    className="input"
                  >
                    <option value="weekly">周</option>
                    <option value="monthly">月</option>
                    <option value="yearly">年</option>
                    <option value="custom">自定义</option>
                  </select>
                </div>
              </div>

              {formData.period === 'custom' && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">开始日期</label>
                    <input
                      type="date"
                      value={formData.startDate}
                      onChange={e => setFormData(prev => ({ ...prev, startDate: e.target.value }))}
                      className="input"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">结束日期</label>
                    <input
                      type="date"
                      value={formData.endDate}
                      onChange={e => setFormData(prev => ({ ...prev, endDate: e.target.value }))}
                      className="input"
                      required
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">所属账本</label>
                <select
                  value={formData.ledgerId}
                  onChange={e => setFormData(prev => ({ ...prev, ledgerId: e.target.value }))}
                  className="input"
                  required
                >
                  {ledgers.map(ledger => (
                    <option key={ledger.id} value={ledger.id}>
                      {ledger.icon} {ledger.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  适用分类
                  <span className="text-gray-400 font-normal ml-1">（不选则应用于所有分类）</span>
                </label>
                <div className="grid grid-cols-3 gap-2 max-h-32 overflow-y-auto p-2 border border-gray-200 rounded-lg">
                  {expenseCategories.map(category => (
                    <button
                      key={category.id}
                      type="button"
                      onClick={() => toggleCategory(category.id)}
                      className={`p-2 rounded-lg text-sm text-left transition-all ${
                        formData.categoryIds.includes(category.id)
                          ? 'ring-2 ring-primary-500 bg-primary-50'
                          : 'hover:bg-gray-50'
                      }`}
                    >
                      <span style={{ color: category.color }}>{category.icon}</span>
                      <span className="ml-1">{category.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  适用成员
                  <span className="text-gray-400 font-normal ml-1">（不选则应用于所有成员）</span>
                </label>
                <div className="grid grid-cols-3 gap-2 p-2 border border-gray-200 rounded-lg">
                  {members.map(member => (
                    <button
                      key={member.id}
                      type="button"
                      onClick={() => toggleMember(member.id)}
                      className={`p-2 rounded-lg text-sm text-left transition-all ${
                        formData.memberIds.includes(member.id)
                          ? 'ring-2 ring-primary-500 bg-primary-50'
                          : 'hover:bg-gray-50'
                      }`}
                    >
                      <span>👤</span>
                      <span className="ml-1">{member.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">提醒阈值 (%)</label>
                  <input
                    type="number"
                    min="1"
                    max="100"
                    value={formData.notifyThreshold}
                    onChange={e => setFormData(prev => ({ ...prev, notifyThreshold: parseInt(e.target.value) || 80 }))}
                    className="input"
                  />
                </div>
                <div className="flex items-end">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.isRollOver}
                      onChange={e => setFormData(prev => ({ ...prev, isRollOver: e.target.checked }))}
                      className="w-4 h-4 text-primary-600 rounded"
                    />
                    <span className="text-sm text-gray-700">滚动结转余额</span>
                  </label>
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="btn btn-secondary flex-1"
                >
                  取消
                </button>
                <button type="submit" className="btn btn-primary flex-1">
                  {editingBudget ? '保存修改' : '添加预算'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  );
};

ReactDOM.createRoot(document.getElementById('root')!).render(<BudgetWindow />);
