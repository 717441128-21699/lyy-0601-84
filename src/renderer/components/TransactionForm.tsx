import React, { useState, useMemo } from 'react';
import { useStore } from '@/store/useStore';
import { Transaction, SplitDetail } from '@shared/types';

interface TransactionFormProps {
  initialData?: Partial<Transaction>;
  onSubmit: (data: Omit<Transaction, 'id' | 'createdAt' | 'updatedAt'>) => void;
  onCancel: () => void;
}

export const TransactionForm: React.FC<TransactionFormProps> = ({ initialData, onSubmit, onCancel }) => {
  const { categories, accounts, members, ledgers, selectedLedgerId, currentMember } = useStore();
  
  const [type, setType] = useState<'income' | 'expense' | 'transfer'>(initialData?.type || 'expense');
  const [amount, setAmount] = useState(initialData?.amount?.toString() || '');
  const [categoryId, setCategoryId] = useState(initialData?.categoryId || '');
  const [accountId, setAccountId] = useState(initialData?.accountId || accounts[0]?.id || '');
  const [toAccountId, setToAccountId] = useState(initialData?.toAccountId || '');
  const [ledgerId, setLedgerId] = useState(initialData?.ledgerId || (selectedLedgerId !== 'all' ? selectedLedgerId : ledgers[0]?.id) || '');
  const [memberId, setMemberId] = useState(initialData?.memberId || currentMember?.id || '');
  const [date, setDate] = useState(initialData?.date || new Date().toISOString().split('T')[0]);
  const [note, setNote] = useState(initialData?.note || '');
  const [tags, setTags] = useState(initialData?.tags?.join(', ') || '');
  const [isSplit, setIsSplit] = useState(initialData?.isSplit || false);
  const [splitDetails, setSplitDetails] = useState<SplitDetail[]>(initialData?.splitDetails || []);
  const [receiptImage, setReceiptImage] = useState(initialData?.receiptImage || '');

  const filteredCategories = useMemo(() => {
    if (type === 'transfer') return [];
    return categories.filter(c => c.type === type);
  }, [categories, type]);

  const availableLedgers = useMemo(() => {
    if (!currentMember) return [];
    return ledgers.filter(l => 
      l.type === 'shared' || 
      l.ownerId === currentMember.id
    );
  }, [ledgers, currentMember]);

  const handleAddSplit = () => {
    if (!amount || parseFloat(amount) <= 0) return;
    const totalAmount = parseFloat(amount);
    const evenShare = totalAmount / members.length;
    const details: SplitDetail[] = members.filter(m => m.isActive).map(m => ({
      memberId: m.id,
      amount: Math.round(evenShare * 100) / 100,
      isPaid: m.id === currentMember?.id,
    }));
    const sum = details.reduce((s, d) => s + d.amount, 0);
    if (Math.abs(sum - totalAmount) > 0.01) {
      details[details.length - 1].amount += Math.round((totalAmount - sum) * 100) / 100;
    }
    setSplitDetails(details);
    setIsSplit(true);
  };

  const handleSplitAmountChange = (memberId: string, value: string) => {
    const newAmount = parseFloat(value) || 0;
    setSplitDetails(prev => prev.map(d => 
      d.memberId === memberId ? { ...d, amount: newAmount } : d
    ));
  };

  const handleUploadReceipt = async () => {
    const files = await window.api.dialog.openFile();
    if (files && files.length > 0) {
      setReceiptImage(files[0]);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numAmount = parseFloat(amount);
    if (!numAmount || numAmount <= 0) return;
    if (type !== 'transfer' && !categoryId) return;
    if (type === 'transfer' && !toAccountId) return;

    onSubmit({
      type,
      amount: numAmount,
      categoryId: type === 'transfer' ? 'cat_transfer' : categoryId,
      accountId,
      toAccountId: type === 'transfer' ? toAccountId : undefined,
      ledgerId,
      memberId,
      date,
      note: note || undefined,
      receiptImage: receiptImage || undefined,
      isSplit,
      splitDetails: isSplit ? splitDetails : undefined,
      tags: tags.split(',').map((t: string) => t.trim()).filter(Boolean),
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="flex gap-2 mb-4">
        {(['expense', 'income', 'transfer'] as const).map(t => (
          <button
            key={t}
            type="button"
            onClick={() => setType(t)}
            className={`flex-1 py-3 rounded-lg font-medium transition-all ${
              type === t
                ? t === 'income' ? 'bg-green-500 text-white'
                : t === 'expense' ? 'bg-red-500 text-white'
                : 'bg-purple-500 text-white'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
          >
            {t === 'income' ? '💰 收入' : t === 'expense' ? '💸 支出' : '🔄 转账'}
          </button>
        ))}
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">金额</label>
        <div className="relative">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500">¥</span>
          <input
            type="number"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="input pl-8 text-lg font-semibold"
            placeholder="0.00"
            step="0.01"
            min="0"
            required
          />
        </div>
      </div>

      {type !== 'transfer' && (
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">分类</label>
          <div className="grid grid-cols-4 gap-2">
            {filteredCategories.map(cat => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategoryId(cat.id)}
                className={`p-3 rounded-lg text-center transition-all ${
                  categoryId === cat.id
                    ? 'ring-2 ring-primary-500 bg-primary-50'
                    : 'bg-gray-50 hover:bg-gray-100'
                }`}
              >
                <span className="text-2xl block mb-1">{cat.icon}</span>
                <span className="text-xs">{cat.name}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            {type === 'transfer' ? '转出账户' : '账户'}
          </label>
          <select value={accountId} onChange={(e) => setAccountId(e.target.value)} className="input" required>
            <option value="">选择账户</option>
            {accounts.map(a => (
              <option key={a.id} value={a.id}>
                {a.name} (¥{a.balance.toFixed(2)})
              </option>
            ))}
          </select>
        </div>

        {type === 'transfer' && (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">转入账户</label>
            <select value={toAccountId} onChange={(e) => setToAccountId(e.target.value)} className="input" required>
              <option value="">选择账户</option>
              {accounts.filter(a => a.id !== accountId).map(a => (
                <option key={a.id} value={a.id}>
                  {a.name} (¥{a.balance.toFixed(2)})
                </option>
              ))}
            </select>
          </div>
        )}

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">账本</label>
          <select value={ledgerId} onChange={(e) => setLedgerId(e.target.value)} className="input" required>
            {availableLedgers.map(l => (
              <option key={l.id} value={l.id}>
                {l.icon} {l.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">记录人</label>
          <select value={memberId} onChange={(e) => setMemberId(e.target.value)} className="input" required>
            {members.filter(m => m.isActive).map(m => (
              <option key={m.id} value={m.id}>{m.name}</option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">日期</label>
        <input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="input"
          required
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">备注</label>
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          className="input resize-none"
          rows={2}
          placeholder="添加备注..."
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">标签 (逗号分隔)</label>
        <input
          type="text"
          value={tags}
          onChange={(e) => setTags(e.target.value)}
          className="input"
          placeholder="例如: 超市, 周末"
        />
      </div>

      {type === 'expense' && (
        <div className="border-t pt-4">
          <div className="flex items-center justify-between mb-3">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={isSplit}
                onChange={(e) => {
                  setIsSplit(e.target.checked);
                  if (e.target.checked && splitDetails.length === 0) {
                    handleAddSplit();
                  }
                }}
                className="rounded"
              />
              <span className="text-sm font-medium text-gray-700">分摊费用</span>
            </label>
            {isSplit && (
              <button type="button" onClick={handleAddSplit} className="text-sm text-primary-600 hover:text-primary-700">
                重新均分
              </button>
            )}
          </div>
          
          {isSplit && (
            <div className="space-y-2 bg-gray-50 p-3 rounded-lg">
              {splitDetails.map(detail => {
                const member = members.find(m => m.id === detail.memberId);
                return (
                  <div key={detail.memberId} className="flex items-center gap-3">
                    <span className="flex-1">{member?.name}</span>
                    <input
                      type="number"
                      value={detail.amount}
                      onChange={(e) => handleSplitAmountChange(detail.memberId, e.target.value)}
                      className="input w-32 text-right text-sm"
                      step="0.01"
                    />
                    <label className="flex items-center gap-1">
                      <input
                        type="checkbox"
                        checked={detail.isPaid}
                        onChange={(e) => setSplitDetails(prev => prev.map(d =>
                          d.memberId === detail.memberId ? { ...d, isPaid: e.target.checked } : d
                        ))}
                        className="rounded"
                      />
                      <span className="text-xs">已付</span>
                    </label>
                  </div>
                );
              })}
              <div className="flex justify-between pt-2 border-t border-gray-200 text-sm">
                <span className="text-gray-600">合计</span>
                <span className="font-medium">¥{splitDetails.reduce((s, d) => s + d.amount, 0).toFixed(2)}</span>
              </div>
            </div>
          )}
        </div>
      )}

      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={handleUploadReceipt}
          className="btn btn-secondary btn-sm"
        >
          📷 {receiptImage ? '更换票据' : '上传票据'}
        </button>
        {receiptImage && (
          <span className="text-sm text-green-600">✓ 已选择票据</span>
        )}
      </div>

      <div className="flex gap-3 pt-4">
        <button type="button" onClick={onCancel} className="btn btn-secondary flex-1">
          取消
        </button>
        <button type="submit" className="btn btn-primary flex-1">
          {initialData?.id ? '保存修改' : '确认记录'}
        </button>
      </div>
    </form>
  );
};
