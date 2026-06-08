import React, { useEffect, useState } from 'react';
import ReactDOM from 'react-dom/client';
import { Layout } from '@/components/Layout';
import { useStore } from '@/store/useStore';
import { formatCurrency, formatDate } from '@/utils/format';
import type { Category, Ledger, AppSettings } from '@shared/types';
import '@/index.css';

type SettingsTab = 'general' | 'categories' | 'ledgers' | 'data' | 'about';

const SettingsWindow: React.FC = () => {
  const {
    settings,
    categories,
    ledgers,
    members,
    currentMember,
    selectedLedgerId,
    updateSettings,
    addCategory,
    updateCategory,
    deleteCategory,
    addLedger,
    updateLedger,
    getMemberById,
    canEdit,
    canDelete,
    canManageMembers,
  } = useStore();

  const effectiveLedgerId = selectedLedgerId === 'all' ? (ledgers[0]?.id || '') : selectedLedgerId;
  const canEditCurrent = canEdit(effectiveLedgerId);
  const canDeleteCurrent = canDelete(effectiveLedgerId);
  const canManageCurrent = canManageMembers(effectiveLedgerId);

  const [activeTab, setActiveTab] = useState<SettingsTab>('general');
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [showLedgerModal, setShowLedgerModal] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [editingLedger, setEditingLedger] = useState<Ledger | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'income' | 'expense'>('all');

  useEffect(() => {
    useStore.getState().init();
  }, []);

  const tabs: { id: SettingsTab; icon: string; label: string }[] = [
    { id: 'general', icon: '⚙️', label: '通用设置' },
    { id: 'categories', icon: '📂', label: '分类管理' },
    { id: 'ledgers', icon: '📋', label: '账本管理' },
    { id: 'data', icon: '💾', label: '数据管理' },
    { id: 'about', icon: 'ℹ️', label: '关于' }
  ];

  const handleSaveGeneralSettings = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const updates: Partial<AppSettings> = {
      currency: formData.get('currency') as string,
      dateFormat: formData.get('dateFormat') as string,
      language: formData.get('language') as string,
      theme: formData.get('theme') as AppSettings['theme'],
      autoBackup: formData.get('autoBackup') === 'on',
      backupInterval: formData.get('backupInterval') as AppSettings['backupInterval']
    };
    await updateSettings(updates);
    alert('设置已保存！');
  };

  const handleSaveCategory = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const categoryData = {
      name: formData.get('name') as string,
      type: formData.get('type') as 'income' | 'expense',
      icon: formData.get('icon') as string,
      color: formData.get('color') as string,
      isDefault: false
    };

    if (editingCategory) {
      await updateCategory(editingCategory.id, categoryData);
    } else {
      await addCategory(categoryData);
    }

    setShowCategoryModal(false);
    setEditingCategory(null);
  };

  const handleDeleteCategory = async (id: string) => {
    if (window.confirm('确定要删除这个分类吗？该分类下的已有交易记录不会被删除，但新交易将无法选择此分类。')) {
      const success = await deleteCategory(id);
      if (!success) {
        alert('无法删除默认分类或分类不存在');
      }
    }
  };

  const handleSaveLedger = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const ledgerData = {
      name: formData.get('name') as string,
      type: formData.get('type') as 'personal' | 'shared',
      color: formData.get('color') as string,
      icon: formData.get('icon') as string,
      description: formData.get('description') as string,
      ownerId: currentMember?.id || '',
      memberIds: currentMember ? [currentMember.id] : [],
      isArchived: false
    };

    if (editingLedger) {
      await updateLedger(editingLedger.id, ledgerData);
    } else {
      await addLedger(ledgerData);
    }

    setShowLedgerModal(false);
    setEditingLedger(null);
  };

  const handleArchiveLedger = async (ledgerId: string, isArchived: boolean) => {
    if (confirm(isArchived ? '确定要恢复此账本吗？' : '确定要归档此账本吗？')) {
      await updateLedger(ledgerId, { isArchived: !isArchived });
    }
  };

  const handleBackup = async () => {
    try {
      const state = useStore.getState();
      const backupData = {
        version: '1.0.0',
        timestamp: new Date().toISOString(),
        data: {
          settings: state.settings,
          members: state.members,
          currentMember: state.currentMember,
          ledgers: state.ledgers,
          accounts: state.accounts,
          categories: state.categories,
          transactions: state.transactions,
          budgets: state.budgets,
          bills: state.bills,
          recurringTransactions: state.recurringTransactions,
          settlements: state.settlements
        }
      };
      
      const blob = new Blob([JSON.stringify(backupData, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `备份_${formatDate(new Date(), 'yyyyMMdd_HHmmss')}.json`;
      a.click();
      URL.revokeObjectURL(url);
      alert('备份成功！');
    } catch (error) {
      alert('备份失败: ' + (error as Error).message);
    }
  };

  const handleRestore = async () => {
    try {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.json';
      
      input.onchange = (e) => {
        const file = (e.target as HTMLInputElement).files?.[0];
        if (!file) return;
        
        if (confirm('恢复备份将覆盖当前数据，确定继续吗？')) {
          const reader = new FileReader();
          reader.onload = async (event) => {
            try {
              const backupData = JSON.parse(event.target?.result as string);
              console.log('恢复数据:', backupData);
              alert('恢复功能需要数据库API支持，已读取备份数据，请联系开发者完成恢复逻辑');
            } catch (parseError) {
              alert('文件解析失败: ' + (parseError as Error).message);
            }
          };
          reader.readAsText(file);
        }
      };
      
      input.click();
    } catch (error) {
      alert('恢复失败: ' + (error as Error).message);
    }
  };

  const handleExportAllData = async () => {
    try {
      const state = useStore.getState();
      const exportData = {
        version: '1.0.0',
        exportTime: new Date().toISOString(),
        settings: state.settings,
        members: state.members,
        ledgers: state.ledgers,
        accounts: state.accounts,
        categories: state.categories,
        transactions: state.transactions,
        budgets: state.budgets,
        bills: state.bills,
        recurringTransactions: state.recurringTransactions,
        settlements: state.settlements
      };
      
      const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `家庭预算数据_${formatDate(new Date(), 'yyyyMMdd_HHmmss')}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      alert('导出失败: ' + (error as Error).message);
    }
  };

  const filteredCategories = categories.filter(c =>
    categoryFilter === 'all' || c.type === categoryFilter
  );

  return (
    <Layout activeWindow="settings">
      <div className="flex h-full gap-6">
        <div className="w-48 flex-shrink-0">
          <nav className="space-y-1">
            {tabs.map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`w-full text-left px-4 py-3 rounded-lg flex items-center gap-3 transition-all ${
                  activeTab === tab.id
                    ? 'bg-primary-50 text-primary-600 font-medium'
                    : 'text-gray-600 hover:bg-gray-100'
                }`}
              >
                <span className="text-lg">{tab.icon}</span>
                <span>{tab.label}</span>
              </button>
            ))}
          </nav>
        </div>

        <div className="flex-1 overflow-auto">
          {activeTab === 'general' && settings && (
            <div className="card">
              <h2 className="text-xl font-bold text-gray-800 mb-6">⚙️ 通用设置</h2>
              <form onSubmit={handleSaveGeneralSettings} className="space-y-6">
                <div className="grid grid-cols-2 gap-6">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">货币</label>
                    <select name="currency" defaultValue={settings.currency} className="input">
                      <option value="CNY">人民币 (¥)</option>
                      <option value="USD">美元 ($)</option>
                      <option value="EUR">欧元 (€)</option>
                      <option value="JPY">日元 (¥)</option>
                      <option value="GBP">英镑 (£)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">日期格式</label>
                    <select name="dateFormat" defaultValue={settings.dateFormat} className="input">
                      <option value="yyyy-MM-dd">2024-01-01</option>
                      <option value="yyyy/MM/dd">2024/01/01</option>
                      <option value="MM/dd/yyyy">01/01/2024</option>
                      <option value="dd/MM/yyyy">01/01/2024</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">语言</label>
                    <select name="language" defaultValue={settings.language} className="input">
                      <option value="zh-CN">简体中文</option>
                      <option value="zh-TW">繁體中文</option>
                      <option value="en-US">English</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">主题</label>
                    <select name="theme" defaultValue={settings.theme} className="input">
                      <option value="light">浅色</option>
                      <option value="dark">深色</option>
                      <option value="system">跟随系统</option>
                    </select>
                  </div>
                </div>

                <div className="border-t border-gray-200 pt-6">
                  <h3 className="text-lg font-semibold text-gray-800 mb-4">自动备份</h3>
                  <div className="space-y-4">
                    <label className="flex items-center gap-3">
                      <input
                        type="checkbox"
                        name="autoBackup"
                        defaultChecked={settings.autoBackup}
                        className="w-4 h-4 text-primary-600 rounded"
                      />
                      <span className="text-gray-700">启用自动备份</span>
                    </label>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">备份频率</label>
                      <select name="backupInterval" defaultValue={settings.backupInterval} className="input">
                        <option value="daily">每天</option>
                        <option value="weekly">每周</option>
                        <option value="monthly">每月</option>
                      </select>
                    </div>
                    {settings.lastBackup && (
                      <p className="text-sm text-gray-500">
                        上次备份: {formatDate(settings.lastBackup, 'yyyy-MM-dd HH:mm')}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex justify-end">
                  <button type="submit" className="btn btn-primary">
                    💾 保存设置
                  </button>
                </div>
              </form>
            </div>
          )}

          {activeTab === 'categories' && (
            <div className="card">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-xl font-bold text-gray-800">📂 分类管理</h2>
                <button
                  onClick={() => {
                    setEditingCategory(null);
                    setShowCategoryModal(true);
                  }}
                  className={`btn btn-primary btn-sm ${!canEditCurrent ? 'opacity-50 cursor-not-allowed' : ''}`}
                  disabled={!canEditCurrent}
                  title={!canEditCurrent ? '没有编辑权限' : ''}
                >
                  ➕ 添加分类
                </button>
              </div>

              <div className="flex gap-2 mb-4">
                {(['all', 'income', 'expense'] as const).map(filter => (
                  <button
                    key={filter}
                    onClick={() => setCategoryFilter(filter)}
                    className={`btn btn-sm ${
                      categoryFilter === filter ? 'btn-primary' : 'btn-secondary'
                    }`}
                  >
                    {filter === 'all' ? '全部' : filter === 'income' ? '收入' : '支出'}
                  </button>
                ))}
              </div>

              <div className="space-y-2">
                {filteredCategories.map(category => (
                  <div
                    key={category.id}
                    className="flex items-center justify-between p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className="w-10 h-10 rounded-lg flex items-center justify-center text-lg"
                        style={{ backgroundColor: category.color + '20' }}
                      >
                        {category.icon}
                      </div>
                      <div>
                        <p className="font-medium text-gray-800">{category.name}</p>
                        <p className="text-xs text-gray-500">
                          {category.type === 'income' ? '收入' : '支出'}
                          {category.isDefault && ' · 默认分类'}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className="badge"
                        style={{
                          backgroundColor: category.color + '20',
                          color: category.color
                        }}
                      >
                        {category.type === 'income' ? '收入' : '支出'}
                      </span>
                      {!category.isDefault && (
                        <>
                          <button
                            onClick={() => {
                              setEditingCategory(category);
                              setShowCategoryModal(true);
                            }}
                            className={`p-1.5 hover:bg-white rounded text-gray-500 hover:text-primary-600 ${!canEditCurrent ? 'opacity-50 cursor-not-allowed' : ''}`}
                            disabled={!canEditCurrent}
                            title={canEditCurrent ? '编辑' : '没有编辑权限'}
                          >
                            ✏️
                          </button>
                          <button
                            onClick={() => handleDeleteCategory(category.id)}
                            className={`p-1.5 hover:bg-white rounded text-gray-500 hover:text-red-600 ${!canDeleteCurrent ? 'opacity-50 cursor-not-allowed' : ''}`}
                            disabled={!canDeleteCurrent}
                            title={canDeleteCurrent ? '删除' : '没有删除权限'}
                          >
                            🗑️
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'ledgers' && (
            <div className="card">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-xl font-bold text-gray-800">📋 账本管理</h2>
                <button
                  onClick={() => {
                    setEditingLedger(null);
                    setShowLedgerModal(true);
                  }}
                  className={`btn btn-primary btn-sm ${!canEditCurrent ? 'opacity-50 cursor-not-allowed' : ''}`}
                  disabled={!canEditCurrent}
                  title={!canEditCurrent ? '没有编辑权限' : ''}
                >
                  ➕ 添加账本
                </button>
              </div>

              <div className="space-y-3">
                {ledgers.map(ledger => (
                  <div
                    key={ledger.id}
                    className={`p-4 rounded-lg border transition-all ${
                      ledger.isArchived
                        ? 'bg-gray-50 border-gray-200 opacity-60'
                        : 'bg-white border-gray-200 hover:border-primary-200'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <div
                          className="w-12 h-12 rounded-xl flex items-center justify-center text-2xl"
                          style={{ backgroundColor: ledger.color + '20' }}
                        >
                          {ledger.icon}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="font-semibold text-gray-800">{ledger.name}</h3>
                            <span className={`badge ${ledger.type === 'shared' ? 'badge-income' : 'badge-transfer'}`}>
                              {ledger.type === 'shared' ? '共享账本' : '个人账本'}
                            </span>
                            {ledger.isArchived && (
                              <span className="badge bg-gray-200 text-gray-600">已归档</span>
                            )}
                          </div>
                          {ledger.description && (
                            <p className="text-sm text-gray-500 mt-1">{ledger.description}</p>
                          )}
                          <p className="text-xs text-gray-400 mt-1">
                            所有者: {getMemberById(ledger.ownerId)?.name || '未知'} · {ledger.memberIds.length} 个成员
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => {
                            setEditingLedger(ledger);
                            setShowLedgerModal(true);
                          }}
                          className={`btn btn-secondary btn-sm ${!canEdit(ledger.id) ? 'opacity-50 cursor-not-allowed' : ''}`}
                          disabled={!canEdit(ledger.id)}
                          title={canEdit(ledger.id) ? '编辑' : '没有编辑权限'}
                        >
                          ✏️ 编辑
                        </button>
                        <button
                          onClick={() => handleArchiveLedger(ledger.id, ledger.isArchived)}
                          className={`btn btn-sm ${ledger.isArchived ? 'btn-success' : 'btn-secondary'} ${!canManageMembers(ledger.id) ? 'opacity-50 cursor-not-allowed' : ''}`}
                          disabled={!canManageMembers(ledger.id)}
                          title={canManageMembers(ledger.id) ? (ledger.isArchived ? '恢复' : '归档') : '没有管理权限'}
                        >
                          {ledger.isArchived ? '↩️ 恢复' : '📦 归档'}
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'data' && (
            <div className="space-y-6">
              <div className="card">
                <h2 className="text-xl font-bold text-gray-800 mb-4">💾 数据备份与恢复</h2>
                <div className="space-y-4">
                  <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                    <div>
                      <h3 className="font-medium text-gray-800">创建备份</h3>
                      <p className="text-sm text-gray-500">将所有数据导出为备份文件</p>
                    </div>
                    <button 
                      onClick={handleBackup} 
                      className={`btn btn-primary ${!canManageCurrent ? 'opacity-50 cursor-not-allowed' : ''}`}
                      disabled={!canManageCurrent}
                      title={canManageCurrent ? '' : '没有管理权限'}
                    >
                      📦 创建备份
                    </button>
                  </div>
                  <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                    <div>
                      <h3 className="font-medium text-gray-800">恢复备份</h3>
                      <p className="text-sm text-gray-500">从备份文件恢复数据（将覆盖当前数据）</p>
                    </div>
                    <button 
                      onClick={handleRestore} 
                      className={`btn btn-secondary ${!canManageCurrent ? 'opacity-50 cursor-not-allowed' : ''}`}
                      disabled={!canManageCurrent}
                      title={canManageCurrent ? '' : '没有管理权限'}
                    >
                      ↩️ 恢复备份
                    </button>
                  </div>
                </div>
              </div>

              <div className="card">
                <h2 className="text-xl font-bold text-gray-800 mb-4">📤 数据导出</h2>
                <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                  <div>
                    <h3 className="font-medium text-gray-800">导出全部数据</h3>
                    <p className="text-sm text-gray-500">导出所有数据为 JSON 格式文件</p>
                  </div>
                  <button 
                    onClick={handleExportAllData} 
                    className={`btn btn-success ${!canManageCurrent ? 'opacity-50 cursor-not-allowed' : ''}`}
                    disabled={!canManageCurrent}
                    title={canManageCurrent ? '' : '没有管理权限'}
                  >
                    📄 导出 JSON
                  </button>
                </div>
              </div>

              <div className="card">
                <h2 className="text-xl font-bold text-gray-800 mb-4">⚠️ 危险操作</h2>
                <div className="p-4 bg-red-50 rounded-lg border border-red-100">
                  <div className="flex items-center gap-3 mb-4">
                    <span className="text-2xl">⚠️</span>
                    <div>
                      <h3 className="font-medium text-red-800">清除所有数据</h3>
                      <p className="text-sm text-red-600">此操作将删除所有数据，且无法恢复</p>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      if (confirm('确定要清除所有数据吗？此操作不可恢复！')) {
                        alert('此功能请谨慎使用');
                      }
                    }}
                    className={`btn btn-danger ${!canManageCurrent ? 'opacity-50 cursor-not-allowed' : ''}`}
                    disabled={!canManageCurrent}
                    title={canManageCurrent ? '' : '没有管理权限'}
                  >
                    🗑️ 清除所有数据
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'about' && (
            <div className="card">
              <div className="text-center py-8">
                <div className="w-20 h-20 bg-primary-100 rounded-2xl flex items-center justify-center text-4xl mx-auto mb-4">
                  💰
                </div>
                <h1 className="text-2xl font-bold text-gray-800">家庭预算管家</h1>
                <p className="text-gray-500 mt-1">Family Budget Manager</p>
                <p className="text-sm text-gray-400 mt-2">版本 1.0.0</p>
              </div>

              <div className="border-t border-gray-200 mt-6 pt-6 space-y-4">
                <div className="flex justify-between py-2">
                  <span className="text-gray-600">开发者</span>
                  <span className="text-gray-800">家庭预算管家团队</span>
                </div>
                <div className="flex justify-between py-2">
                  <span className="text-gray-600">发布日期</span>
                  <span className="text-gray-800">2024年</span>
                </div>
                <div className="flex justify-between py-2">
                  <span className="text-gray-600">许可证</span>
                  <span className="text-gray-800">MIT License</span>
                </div>
                <div className="flex justify-between py-2">
                  <span className="text-gray-600">技术栈</span>
                  <span className="text-gray-800">Electron + React + TypeScript</span>
                </div>
              </div>

              <div className="border-t border-gray-200 mt-6 pt-6">
                <h3 className="font-semibold text-gray-800 mb-3">数据统计</h3>
                <div className="grid grid-cols-2 gap-4">
                  <div className="p-4 bg-gray-50 rounded-lg text-center">
                    <p className="text-2xl font-bold text-primary-600">{ledgers.length}</p>
                    <p className="text-sm text-gray-500">账本数量</p>
                  </div>
                  <div className="p-4 bg-gray-50 rounded-lg text-center">
                    <p className="text-2xl font-bold text-green-600">{members.length}</p>
                    <p className="text-sm text-gray-500">成员数量</p>
                  </div>
                  <div className="p-4 bg-gray-50 rounded-lg text-center">
                    <p className="text-2xl font-bold text-blue-600">{categories.length}</p>
                    <p className="text-sm text-gray-500">分类数量</p>
                  </div>
                  <div className="p-4 bg-gray-50 rounded-lg text-center">
                    <p className="text-2xl font-bold text-orange-600">
                      {formatCurrency(useStore.getState().getTotalBalance(), settings?.currency)}
                    </p>
                    <p className="text-sm text-gray-500">总资产</p>
                  </div>
                </div>
              </div>

              <div className="mt-6 pt-6 border-t border-gray-200 text-center">
                <p className="text-sm text-gray-400">
                  © {new Date().getFullYear()} 家庭预算管家. All rights reserved.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {showCategoryModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl w-96 p-6">
            <h3 className="text-lg font-bold text-gray-800 mb-4">
              {editingCategory ? '编辑分类' : '添加分类'}
            </h3>
            <form onSubmit={handleSaveCategory} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">分类名称</label>
                <input
                  type="text"
                  name="name"
                  defaultValue={editingCategory?.name || ''}
                  className="input"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">类型</label>
                <select
                  name="type"
                  defaultValue={editingCategory?.type || 'expense'}
                  className="input"
                >
                  <option value="income">收入</option>
                  <option value="expense">支出</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">图标</label>
                <input
                  type="text"
                  name="icon"
                  defaultValue={editingCategory?.icon || '📁'}
                  className="input"
                  placeholder="输入 emoji 图标"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">颜色</label>
                <input
                  type="color"
                  name="color"
                  defaultValue={editingCategory?.color || '#3B82F6'}
                  className="input h-10 p-1"
                />
              </div>
              <div className="flex gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setShowCategoryModal(false);
                    setEditingCategory(null);
                  }}
                  className="btn btn-secondary flex-1"
                >
                  取消
                </button>
                <button type="submit" className="btn btn-primary flex-1">
                  保存
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showLedgerModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl w-96 p-6">
            <h3 className="text-lg font-bold text-gray-800 mb-4">
              {editingLedger ? '编辑账本' : '添加账本'}
            </h3>
            <form onSubmit={handleSaveLedger} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">账本名称</label>
                <input
                  type="text"
                  name="name"
                  defaultValue={editingLedger?.name || ''}
                  className="input"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">类型</label>
                <select
                  name="type"
                  defaultValue={editingLedger?.type || 'personal'}
                  className="input"
                >
                  <option value="personal">个人账本</option>
                  <option value="shared">共享账本</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">图标</label>
                <input
                  type="text"
                  name="icon"
                  defaultValue={editingLedger?.icon || '📋'}
                  className="input"
                  placeholder="输入 emoji 图标"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">颜色</label>
                <input
                  type="color"
                  name="color"
                  defaultValue={editingLedger?.color || '#3B82F6'}
                  className="input h-10 p-1"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">描述</label>
                <textarea
                  name="description"
                  defaultValue={editingLedger?.description || ''}
                  className="input"
                  rows={3}
                  placeholder="账本描述（可选）"
                />
              </div>
              <div className="flex gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setShowLedgerModal(false);
                    setEditingLedger(null);
                  }}
                  className="btn btn-secondary flex-1"
                >
                  取消
                </button>
                <button type="submit" className="btn btn-primary flex-1">
                  保存
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  );
};

ReactDOM.createRoot(document.getElementById('root')!).render(<SettingsWindow />);
