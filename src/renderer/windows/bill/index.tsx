import React, { useEffect, useState, useMemo } from 'react';
import ReactDOM from 'react-dom/client';
import { Layout } from '@/components/Layout';
import { useStore } from '@/store/useStore';
import { formatCurrency, formatDate } from '@/utils/format';
import type { Bill } from '@shared/types';
import '@/index.css';

type TabType = 'unpaid' | 'paid';
type RecurringFrequency = 'daily' | 'weekly' | 'monthly' | 'yearly';

interface BillFormData {
  name: string;
  amount: string;
  dueDate: string;
  categoryId: string;
  accountId: string;
  ledgerId: string;
  isRecurring: boolean;
  recurringFrequency: RecurringFrequency;
  note: string;
}

const initialFormData: BillFormData = {
  name: '',
  amount: '',
  dueDate: formatDate(new Date()),
  categoryId: '',
  accountId: '',
  ledgerId: '',
  isRecurring: false,
  recurringFrequency: 'monthly',
  note: '',
};

const BillWindow: React.FC = () => {
  const {
    bills,
    ledgers,
    categories,
    accounts,
    selectedLedgerId,
    addBill,
    updateBill,
    deleteBill,
    getCategoryById,
    getAccountById,
    getLedgerById,
    canEdit,
    canDelete,
  } = useStore();

  const [activeTab, setActiveTab] = useState<TabType>('unpaid');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingBill, setEditingBill] = useState<Bill | null>(null);
  const [formData, setFormData] = useState<BillFormData>(initialFormData);

  useEffect(() => {
    useStore.getState().init();
  }, []);

  const isOverdue = (dueDate: string): boolean => {
    return new Date(dueDate) < new Date(new Date().toDateString());
  };

  const calculateNextDueDate = (currentDate: string, frequency: RecurringFrequency): string => {
    const date = new Date(currentDate);
    switch (frequency) {
      case 'daily':
        date.setDate(date.getDate() + 1);
        break;
      case 'weekly':
        date.setDate(date.getDate() + 7);
        break;
      case 'monthly':
        date.setMonth(date.getMonth() + 1);
        break;
      case 'yearly':
        date.setFullYear(date.getFullYear() + 1);
        break;
    }
    return formatDate(date);
  };

  const getFrequencyLabel = (frequency: RecurringFrequency): string => {
    const labels: Record<RecurringFrequency, string> = {
      daily: '每日',
      weekly: '每周',
      monthly: '每月',
      yearly: '每年',
    };
    return labels[frequency];
  };

  const filteredBills = useMemo(() => {
    let filtered = [...bills];
    
    if (selectedLedgerId !== 'all') {
      filtered = filtered.filter(b => b.ledgerId === selectedLedgerId);
    }
    
    if (activeTab === 'unpaid') {
      filtered = filtered.filter(b => !b.isPaid);
    } else {
      filtered = filtered.filter(b => b.isPaid);
    }
    
    return filtered.sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime());
  }, [bills, activeTab, selectedLedgerId]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value, type } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? (e.target as HTMLInputElement).checked : value,
    }));
  };

  const openModal = (bill?: Bill) => {
    if (bill) {
      setEditingBill(bill);
      setFormData({
        name: bill.name,
        amount: bill.amount.toString(),
        dueDate: bill.dueDate,
        categoryId: bill.categoryId,
        accountId: bill.accountId || '',
        ledgerId: bill.ledgerId,
        isRecurring: !!bill.recurringId,
        recurringFrequency: bill.recurringFrequency || 'monthly',
        note: bill.note || '',
      });
    } else {
      setEditingBill(null);
      setFormData({
        ...initialFormData,
        ledgerId: selectedLedgerId === 'all' ? (ledgers[0]?.id || '') : selectedLedgerId,
        categoryId: categories.find(c => c.type === 'expense')?.id || '',
        accountId: accounts[0]?.id || '',
      });
    }
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingBill(null);
    setFormData(initialFormData);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    const isEditingPaidBill = editingBill?.isPaid;
    
    const billData = {
      name: formData.name,
      amount: parseFloat(formData.amount),
      dueDate: formData.dueDate,
      categoryId: formData.categoryId,
      accountId: formData.accountId || undefined,
      ledgerId: formData.ledgerId,
      isPaid: isEditingPaidBill ? true : false,
      paidDate: isEditingPaidBill ? editingBill!.paidDate : undefined,
      paidAmount: isEditingPaidBill ? parseFloat(formData.amount) : undefined,
      note: formData.note || undefined,
    };

    let recurringId: string | undefined;
    let recurringFrequency: RecurringFrequency | undefined;

    if (editingBill) {
      recurringId = formData.isRecurring ? (editingBill.recurringId || `recurring_${Date.now()}`) : undefined;
      recurringFrequency = formData.isRecurring ? formData.recurringFrequency : undefined;
      const updates: Partial<Bill> = {
        ...billData,
        recurringId,
        recurringFrequency,
      };
      if (!formData.isRecurring) {
        updates.recurringId = undefined;
        updates.recurringFrequency = undefined;
      }
      await updateBill(editingBill.id, updates);
    } else {
      recurringId = formData.isRecurring ? `recurring_${Date.now()}` : undefined;
      recurringFrequency = formData.isRecurring ? formData.recurringFrequency : undefined;
      await addBill({
        ...billData,
        recurringId,
        recurringFrequency,
      });
    }
    
    closeModal();
  };

  const handleMarkPaid = async (bill: Bill) => {
    let paidTransactionId: string | undefined;
    
    if (bill.accountId) {
      const currentMember = useStore.getState().currentMember;
      const newTx = await useStore.getState().addTransaction({
        type: 'expense',
        amount: bill.amount,
        categoryId: bill.categoryId,
        accountId: bill.accountId,
        ledgerId: bill.ledgerId,
        memberId: currentMember?.id || '',
        date: formatDate(new Date()),
        note: `账单支付: ${bill.name}`,
        isSplit: false,
        tags: ['账单', '自动记录'],
      });
      paidTransactionId = newTx?.id;
    }

    await updateBill(bill.id, {
      isPaid: true,
      paidDate: formatDate(new Date()),
      paidAmount: bill.amount,
      paidTransactionId,
    });

    if (bill.recurringId && bill.recurringFrequency) {
      const nextDueDate = calculateNextDueDate(bill.dueDate, bill.recurringFrequency);
      await addBill({
        name: bill.name,
        amount: bill.amount,
        dueDate: nextDueDate,
        categoryId: bill.categoryId,
        accountId: bill.accountId,
        ledgerId: bill.ledgerId,
        isPaid: false,
        recurringId: bill.recurringId,
        recurringFrequency: bill.recurringFrequency,
        note: bill.note,
      });
    }
  };

  const handleDelete = async (id: string) => {
    if (window.confirm('确定要删除这条账单吗？')) {
      await deleteBill(id);
    }
  };

  const renderBillCard = (bill: Bill) => {
    const category = getCategoryById(bill.categoryId);
    const account = bill.accountId ? getAccountById(bill.accountId) : null;
    const ledger = getLedgerById(bill.ledgerId);
    const overdue = !bill.isPaid && isOverdue(bill.dueDate);

    return (
      <div
        key={bill.id}
        className={`card card-hover mb-3 ${overdue ? 'border-red-300 bg-red-50' : ''}`}
      >
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-2">
              {category && (
                <span className="text-xl" style={{ color: category.color }}>
                  {category.icon}
                </span>
              )}
              <h3 className="font-semibold text-gray-800">{bill.name}</h3>
              {bill.recurringId && (
                <span className="badge bg-blue-100 text-blue-800">
                  🔄 定期
                </span>
              )}
              {overdue && (
                <span className="badge bg-red-100 text-red-800 animate-pulse">
                  ⚠️ 逾期
                </span>
              )}
              {bill.isPaid && (
                <span className="badge bg-green-100 text-green-800">
                  ✓ 已付
                </span>
              )}
            </div>
            <p className="text-2xl font-bold text-gray-900 mb-2">
              {formatCurrency(bill.amount)}
            </p>
            <div className="flex flex-wrap gap-3 text-sm text-gray-500">
              <span>📅 到期日: {formatDate(bill.dueDate)}</span>
              {bill.recurringFrequency && (
                <span className="text-blue-600">
                  🔄 {getFrequencyLabel(bill.recurringFrequency)}
                  {!bill.isPaid && ` · 下期: ${formatDate(calculateNextDueDate(bill.dueDate, bill.recurringFrequency))}`}
                </span>
              )}
              {account && <span>💳 {account.name}</span>}
              {ledger && <span>📋 {ledger.name}</span>}
              {bill.paidDate && <span>✓ 支付日: {formatDate(bill.paidDate)}</span>}
            </div>
            {bill.note && (
              <p className="text-sm text-gray-500 mt-2">📝 {bill.note}</p>
            )}
          </div>
          <div className="flex gap-2">
            {!bill.isPaid && (
              <button
                onClick={() => handleMarkPaid(bill)}
                disabled={!canEdit(bill.ledgerId)}
                className={`btn btn-success btn-sm ${!canEdit(bill.ledgerId) ? 'opacity-50 cursor-not-allowed' : ''}`}
              >
                标记已付
              </button>
            )}
            <button
              onClick={() => openModal(bill)}
              disabled={!canEdit(bill.ledgerId)}
              className={`btn btn-secondary btn-sm ${!canEdit(bill.ledgerId) ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              编辑
            </button>
            <button
              onClick={() => handleDelete(bill.id)}
              disabled={!canDelete(bill.ledgerId)}
              className={`btn btn-danger btn-sm ${!canDelete(bill.ledgerId) ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              删除
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <Layout activeWindow="bill">
      <div className="h-full flex flex-col">
        <div className="flex items-center justify-between mb-6">
          <div className="flex bg-white rounded-lg p-1 border border-gray-200">
            <button
              onClick={() => setActiveTab('unpaid')}
              className={`px-4 py-2 rounded-md text-sm font-medium transition-all ${
                activeTab === 'unpaid'
                  ? 'bg-primary-500 text-white'
                  : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              待付账单 ({bills.filter(b => !b.isPaid).length})
            </button>
            <button
              onClick={() => setActiveTab('paid')}
              className={`px-4 py-2 rounded-md text-sm font-medium transition-all ${
                activeTab === 'paid'
                  ? 'bg-primary-500 text-white'
                  : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              已付账单 ({bills.filter(b => b.isPaid).length})
            </button>
          </div>
          <button
            onClick={() => openModal()}
            disabled={!canEdit(selectedLedgerId === 'all' ? (ledgers[0]?.id || '') : selectedLedgerId)}
            className={`btn btn-primary ${!canEdit(selectedLedgerId === 'all' ? (ledgers[0]?.id || '') : selectedLedgerId) ? 'opacity-50 cursor-not-allowed' : ''}`}
          >
            ➕ 添加账单
          </button>
        </div>

        <div className="flex-1 overflow-auto">
          {filteredBills.length === 0 ? (
            <div className="text-center py-16 text-gray-500">
              <p className="text-4xl mb-4">📄</p>
              <p className="text-lg">暂无{activeTab === 'unpaid' ? '待付' : '已付'}账单</p>
            </div>
          ) : (
            filteredBills.map(renderBillCard)
          )}
        </div>
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl w-full max-w-lg mx-4 max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-gray-100">
              <h3 className="text-xl font-semibold text-gray-800">
                {editingBill ? '编辑账单' : '添加账单'}
              </h3>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  账单名称
                </label>
                <input
                  type="text"
                  name="name"
                  value={formData.name}
                  onChange={handleInputChange}
                  className="input"
                  placeholder="例如：房租、水电费"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    金额
                  </label>
                  <input
                    type="number"
                    name="amount"
                    value={formData.amount}
                    onChange={handleInputChange}
                    className="input"
                    placeholder="0.00"
                    step="0.01"
                    min="0"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    到期日
                  </label>
                  <input
                    type="date"
                    name="dueDate"
                    value={formData.dueDate}
                    onChange={handleInputChange}
                    className="input"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    分类
                  </label>
                  <select
                    name="categoryId"
                    value={formData.categoryId}
                    onChange={handleInputChange}
                    className="input"
                    required
                  >
                    <option value="">选择分类</option>
                    {categories
                      .filter(c => c.type === 'expense')
                      .map(c => (
                        <option key={c.id} value={c.id}>
                          {c.icon} {c.name}
                        </option>
                      ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    支付账户
                  </label>
                  <select
                    name="accountId"
                    value={formData.accountId}
                    onChange={handleInputChange}
                    className="input"
                  >
                    <option value="">选择账户</option>
                    {accounts.map(a => (
                      <option key={a.id} value={a.id}>
                        💳 {a.name} ({formatCurrency(a.balance)})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  账本
                </label>
                <select
                  name="ledgerId"
                  value={formData.ledgerId}
                  onChange={handleInputChange}
                  className="input"
                  required
                >
                  {ledgers.map(l => (
                    <option key={l.id} value={l.id}>
                      {l.icon} {l.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-3">
                <input
                  type="checkbox"
                  id="isRecurring"
                  name="isRecurring"
                  checked={formData.isRecurring}
                  onChange={handleInputChange}
                  className="w-4 h-4 text-primary-600 rounded"
                />
                <label htmlFor="isRecurring" className="text-sm text-gray-700">
                  设为定期账单
                </label>
              </div>

              {formData.isRecurring && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    重复频率
                  </label>
                  <select
                    name="recurringFrequency"
                    value={formData.recurringFrequency}
                    onChange={handleInputChange}
                    className="input"
                  >
                    <option value="daily">每日</option>
                    <option value="weekly">每周</option>
                    <option value="monthly">每月</option>
                    <option value="yearly">每年</option>
                  </select>
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  备注
                </label>
                <textarea
                  name="note"
                  value={formData.note}
                  onChange={handleInputChange}
                  className="input"
                  rows={3}
                  placeholder="添加备注信息..."
                />
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
                <button
                  type="button"
                  onClick={closeModal}
                  className="btn btn-secondary"
                >
                  取消
                </button>
                <button type="submit" className="btn btn-primary">
                  {editingBill ? '保存修改' : '添加账单'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  );
};

const root = ReactDOM.createRoot(document.getElementById('root') as HTMLElement);
root.render(<BillWindow />);
