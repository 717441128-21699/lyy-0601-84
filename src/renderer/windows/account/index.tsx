import React, { useState, useEffect } from 'react';
import ReactDOM from 'react-dom/client';
import { Layout } from '@/components/Layout';
import { useStore } from '@/store/useStore';
import { formatCurrency } from '@/utils/format';
import type { Account } from '@shared/types';
import '@/index.css';

const accountTypeMap: Record<Account['type'], { label: string; icon: string }> = {
  cash: { label: '现金', icon: '💵' },
  bank: { label: '银行', icon: '🏦' },
  credit: { label: '信用卡', icon: '💳' },
  investment: { label: '投资', icon: '📈' },
  other: { label: '其他', icon: '💰' },
};

const colorOptions = [
  '#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6',
  '#EC4899', '#06B6D4', '#84CC16', '#F97316', '#6366F1',
];

const AccountWindow: React.FC = () => {
  const {
    accounts,
    ledgers,
    selectedLedgerId,
    getTotalBalance,
    addAccount,
    updateAccount,
    deleteAccount,
    addTransaction,
    canEdit,
    canDelete,
  } = useStore();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<Account | null>(null);

  const [formData, setFormData] = useState({
    name: '',
    type: 'cash' as Account['type'],
    balance: 0,
    currency: 'CNY',
    color: '#3B82F6',
    bankName: '',
    cardNumber: '',
    remark: '',
    ledgerId: '',
  });

  const [transferData, setTransferData] = useState({
    fromAccountId: '',
    toAccountId: '',
    amount: 0,
    note: '',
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

  const filteredAccounts = selectedLedgerId === 'all'
    ? accounts.filter(a => !a.isArchived)
    : accounts.filter(a => a.ledgerId === selectedLedgerId && !a.isArchived);

  const openAddModal = () => {
    setEditingAccount(null);
    setFormData({
      name: '',
      type: 'cash',
      balance: 0,
      currency: 'CNY',
      color: '#3B82F6',
      bankName: '',
      cardNumber: '',
      remark: '',
      ledgerId: selectedLedgerId !== 'all' ? selectedLedgerId : ledgers[0]?.id || '',
    });
    setIsModalOpen(true);
  };

  const openEditModal = (account: Account) => {
    setEditingAccount(account);
    setFormData({
      name: account.name,
      type: account.type,
      balance: account.balance,
      currency: account.currency,
      color: account.color,
      bankName: account.bankName || '',
      cardNumber: account.cardNumber || '',
      remark: account.remark || '',
      ledgerId: account.ledgerId,
    });
    setIsModalOpen(true);
  };

  const openTransferModal = (fromAccount?: Account) => {
    setTransferData({
      fromAccountId: fromAccount?.id || '',
      toAccountId: '',
      amount: 0,
      note: '',
    });
    setIsTransferModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.ledgerId) return;

    try {
      if (editingAccount) {
        await updateAccount(editingAccount.id, formData);
      } else {
        await addAccount({
          ...formData,
          memberId: useStore.getState().currentMember?.id,
          isArchived: false,
        });
      }
      setIsModalOpen(false);
    } catch (error) {
      console.error('Failed to save account:', error);
    }
  };

  const handleTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!transferData.fromAccountId || !transferData.toAccountId || transferData.amount <= 0) return;

    try {
      await addTransaction({
        type: 'transfer',
        amount: transferData.amount,
        categoryId: 'transfer',
        accountId: transferData.fromAccountId,
        toAccountId: transferData.toAccountId,
        ledgerId: accounts.find(a => a.id === transferData.fromAccountId)?.ledgerId || '',
        memberId: useStore.getState().currentMember?.id || '',
        date: new Date().toISOString().split('T')[0],
        isSplit: false,
        tags: [],
        note: transferData.note,
      });
      setIsTransferModalOpen(false);
    } catch (error) {
      console.error('Failed to transfer:', error);
    }
  };

  const handleDelete = async (id: string) => {
    if (confirm('确定要删除这个账户吗？相关的交易记录不会被删除。')) {
      await deleteAccount(id);
    }
  };

  const totalBalance = getTotalBalance();

  return (
    <Layout activeWindow="account">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-xl font-bold text-gray-800">账户管理</h3>
            <p className="text-sm text-gray-500 mt-1">
              总资产：<span className="text-2xl font-bold text-primary-600">{formatCurrency(totalBalance)}</span>
            </p>
          </div>
          <div className="flex gap-3">
            <button
              onClick={() => openTransferModal()}
              className="btn btn-secondary btn-sm"
              disabled={!canEdit(selectedLedgerId === 'all' ? (ledgers[0]?.id || '') : selectedLedgerId)}
              style={{ opacity: !canEdit(selectedLedgerId === 'all' ? (ledgers[0]?.id || '') : selectedLedgerId) ? 0.5 : 1, cursor: !canEdit(selectedLedgerId === 'all' ? (ledgers[0]?.id || '') : selectedLedgerId) ? 'not-allowed' : 'pointer' }}
            >
              ↔️ 转账
            </button>
            <button
              onClick={openAddModal}
              className="btn btn-primary btn-sm"
              disabled={!canEdit(selectedLedgerId === 'all' ? (ledgers[0]?.id || '') : selectedLedgerId)}
              style={{ opacity: !canEdit(selectedLedgerId === 'all' ? (ledgers[0]?.id || '') : selectedLedgerId) ? 0.5 : 1, cursor: !canEdit(selectedLedgerId === 'all' ? (ledgers[0]?.id || '') : selectedLedgerId) ? 'not-allowed' : 'pointer' }}
            >
              ➕ 添加账户
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredAccounts.map(account => {
            const typeInfo = accountTypeMap[account.type];
            const canEditThis = canEdit(account.ledgerId);

            return (
              <div
                key={account.id}
                className="card card-hover"
                style={{ borderLeftColor: account.color, borderLeftWidth: '4px' }}
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <div
                      className="w-12 h-12 rounded-xl flex items-center justify-center text-2xl"
                      style={{ backgroundColor: `${account.color}20` }}
                    >
                      {typeInfo.icon}
                    </div>
                    <div>
                      <h4 className="font-semibold text-gray-800">{account.name}</h4>
                      <span className="badge bg-gray-100 text-gray-600">{typeInfo.label}</span>
                    </div>
                  </div>
                  <div className="flex gap-1">
                    <button
                      onClick={() => openEditModal(account)}
                      className="p-1.5 hover:bg-gray-100 rounded text-gray-500 hover:text-primary-600 transition-colors"
                      title="编辑"
                      disabled={!canEdit(account.ledgerId)}
                      style={{ opacity: !canEdit(account.ledgerId) ? 0.5 : 1, cursor: !canEdit(account.ledgerId) ? 'not-allowed' : 'pointer' }}
                    >
                      ✏️
                    </button>
                    <button
                      onClick={() => openTransferModal(account)}
                      className="p-1.5 hover:bg-gray-100 rounded text-gray-500 hover:text-primary-600 transition-colors"
                      title="转账"
                      disabled={!canEdit(account.ledgerId)}
                      style={{ opacity: !canEdit(account.ledgerId) ? 0.5 : 1, cursor: !canEdit(account.ledgerId) ? 'not-allowed' : 'pointer' }}
                    >
                      ↔️
                    </button>
                    <button
                      onClick={() => handleDelete(account.id)}
                      className="p-1.5 hover:bg-gray-100 rounded text-gray-500 hover:text-red-600 transition-colors"
                      title="删除"
                      disabled={!canDelete(account.ledgerId)}
                      style={{ opacity: !canDelete(account.ledgerId) ? 0.5 : 1, cursor: !canDelete(account.ledgerId) ? 'not-allowed' : 'pointer' }}
                    >
                      🗑️
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex justify-between items-end">
                    <span className="text-sm text-gray-500">余额</span>
                    <span className={`text-xl font-bold ${account.balance >= 0 ? 'text-gray-800' : 'text-red-600'}`}>
                      {formatCurrency(account.balance, account.currency)}
                    </span>
                  </div>
                  {account.bankName && (
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-500">开户行</span>
                      <span className="text-gray-700">{account.bankName}</span>
                    </div>
                  )}
                  {account.cardNumber && (
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-500">卡号</span>
                      <span className="text-gray-700 font-mono">{account.cardNumber}</span>
                    </div>
                  )}
                  {account.remark && (
                    <p className="text-xs text-gray-400 mt-2 pt-2 border-t border-gray-100">
                      {account.remark}
                    </p>
                  )}
                </div>
              </div>
            );
          })}

          {filteredAccounts.length === 0 && (
            <div className="col-span-full text-center py-16 text-gray-400">
              <div className="text-5xl mb-4">💳</div>
              <p>暂无账户，点击右上角添加账户</p>
            </div>
          )}
        </div>
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-2xl p-6 w-full max-w-md mx-4 max-h-[90vh] overflow-y-auto">
            <h3 className="text-lg font-bold text-gray-800 mb-4">
              {editingAccount ? '编辑账户' : '添加账户'}
            </h3>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">账户名称</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={e => setFormData(prev => ({ ...prev, name: e.target.value }))}
                  className="input"
                  placeholder="例如：工商银行储蓄卡"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">账户类型</label>
                <div className="grid grid-cols-5 gap-2">
                  {Object.entries(accountTypeMap).map(([type, info]) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setFormData(prev => ({ ...prev, type: type as Account['type'] }))}
                      className={`p-2 rounded-lg border-2 transition-all flex flex-col items-center gap-1 ${
                        formData.type === type
                          ? 'border-primary-500 bg-primary-50'
                          : 'border-gray-200 hover:border-gray-300'
                      }`}
                    >
                      <span className="text-xl">{info.icon}</span>
                      <span className="text-xs">{info.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">初始余额</label>
                  <input
                    type="number"
                    step="0.01"
                    value={formData.balance}
                    onChange={e => setFormData(prev => ({ ...prev, balance: parseFloat(e.target.value) || 0 }))}
                    className="input"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">货币</label>
                  <select
                    value={formData.currency}
                    onChange={e => setFormData(prev => ({ ...prev, currency: e.target.value }))}
                    className="input"
                  >
                    <option value="CNY">¥ CNY</option>
                    <option value="USD">$ USD</option>
                    <option value="EUR">€ EUR</option>
                    <option value="JPY">¥ JPY</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">主题颜色</label>
                <div className="flex gap-2 flex-wrap">
                  {colorOptions.map(color => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setFormData(prev => ({ ...prev, color }))}
                      className={`w-8 h-8 rounded-full transition-all ${
                        formData.color === color ? 'ring-2 ring-offset-2 ring-primary-500 scale-110' : ''
                      }`}
                      style={{ backgroundColor: color }}
                    />
                  ))}
                </div>
              </div>

              {formData.type === 'bank' || formData.type === 'credit' ? (
                <>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">银行名称</label>
                    <input
                      type="text"
                      value={formData.bankName}
                      onChange={e => setFormData(prev => ({ ...prev, bankName: e.target.value }))}
                      className="input"
                      placeholder="例如：中国工商银行"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">卡号</label>
                    <input
                      type="text"
                      value={formData.cardNumber}
                      onChange={e => setFormData(prev => ({ ...prev, cardNumber: e.target.value }))}
                      className="input"
                      placeholder="例如：6222 **** **** 8888"
                    />
                  </div>
                </>
              ) : null}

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
                <label className="block text-sm font-medium text-gray-700 mb-1">备注</label>
                <textarea
                  value={formData.remark}
                  onChange={e => setFormData(prev => ({ ...prev, remark: e.target.value }))}
                  className="input"
                  rows={2}
                  placeholder="可选"
                />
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
                  {editingAccount ? '保存修改' : '添加账户'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isTransferModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-2xl p-6 w-full max-w-md mx-4">
            <h3 className="text-lg font-bold text-gray-800 mb-4">账户转账</h3>
            <form onSubmit={handleTransfer} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">转出账户</label>
                <select
                  value={transferData.fromAccountId}
                  onChange={e => setTransferData(prev => ({ ...prev, fromAccountId: e.target.value }))}
                  className="input"
                  required
                >
                  <option value="">选择转出账户</option>
                  {filteredAccounts.map(a => (
                    <option key={a.id} value={a.id}>
                      {accountTypeMap[a.type].icon} {a.name} ({formatCurrency(a.balance, a.currency)})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">转入账户</label>
                <select
                  value={transferData.toAccountId}
                  onChange={e => setTransferData(prev => ({ ...prev, toAccountId: e.target.value }))}
                  className="input"
                  required
                >
                  <option value="">选择转入账户</option>
                  {filteredAccounts
                    .filter(a => a.id !== transferData.fromAccountId)
                    .map(a => (
                      <option key={a.id} value={a.id}>
                        {accountTypeMap[a.type].icon} {a.name} ({formatCurrency(a.balance, a.currency)})
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">转账金额</label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={transferData.amount}
                  onChange={e => setTransferData(prev => ({ ...prev, amount: parseFloat(e.target.value) || 0 }))}
                  className="input"
                  placeholder="请输入转账金额"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">备注</label>
                <input
                  type="text"
                  value={transferData.note}
                  onChange={e => setTransferData(prev => ({ ...prev, note: e.target.value }))}
                  className="input"
                  placeholder="可选"
                />
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsTransferModalOpen(false)}
                  className="btn btn-secondary flex-1"
                >
                  取消
                </button>
                <button type="submit" className="btn btn-primary flex-1">
                  确认转账
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  );
};

ReactDOM.createRoot(document.getElementById('root')!).render(<AccountWindow />);
