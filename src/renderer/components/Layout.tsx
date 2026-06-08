import React, { useState, useEffect } from 'react';
import { useStore } from '@/store/useStore';
import { WindowName } from '@shared/types';

interface LayoutProps {
  children: React.ReactNode;
  activeWindow?: WindowName;
}

const navItems: { name: WindowName; icon: string; label: string }[] = [
  { name: 'overview', icon: '📊', label: '总览' },
  { name: 'transaction', icon: '✏️', label: '记账' },
  { name: 'account', icon: '💳', label: '账户' },
  { name: 'budget', icon: '📈', label: '预算' },
  { name: 'bill', icon: '📄', label: '账单' },
  { name: 'member', icon: '👥', label: '成员' },
  { name: 'analysis', icon: '📉', label: '分析' },
  { name: 'settings', icon: '⚙️', label: '设置' },
];

export const Layout: React.FC<LayoutProps> = ({ children, activeWindow }) => {
  const { ledgers, selectedLedgerId, setSelectedLedgerId, currentMember, canView, refreshAll } = useStore();
  const [isNavCollapsed, setIsNavCollapsed] = useState(false);

  const accessibleLedgers = React.useMemo(() => {
    return ledgers.filter(ledger => canView(ledger.id));
  }, [ledgers, canView]);

  useEffect(() => {
    if (selectedLedgerId !== 'all' && !canView(selectedLedgerId)) {
      const firstAccessible = accessibleLedgers[0]?.id || 'all';
      setSelectedLedgerId(firstAccessible);
      refreshAll();
    }
  }, [selectedLedgerId, canView, accessibleLedgers, setSelectedLedgerId, refreshAll]);

  const openWindow = async (windowName: WindowName) => {
    if (windowName !== activeWindow) {
      await window.api.window.open(windowName);
    }
  };

  return (
    <div className="flex h-screen bg-gray-50">
      <aside className={`bg-white border-r border-gray-200 flex flex-col transition-all duration-300 ${isNavCollapsed ? 'w-16' : 'w-64'}`}>
        <div className="p-4 border-b border-gray-100 flex items-center justify-between">
          <div className={`flex items-center gap-2 ${isNavCollapsed ? 'justify-center' : ''}`}>
            <span className="text-2xl">💰</span>
            {!isNavCollapsed && (
              <div>
                <h1 className="font-bold text-lg text-gray-800">家庭预算管家</h1>
                <p className="text-xs text-gray-500">Family Budget Manager</p>
              </div>
            )}
          </div>
          <button
            onClick={() => setIsNavCollapsed(!isNavCollapsed)}
            className="p-1 hover:bg-gray-100 rounded"
            title={isNavCollapsed ? '展开' : '收起'}
          >
            {isNavCollapsed ? '→' : '←'}
          </button>
        </div>

        {!isNavCollapsed && (
          <div className="p-3 border-b border-gray-100">
            <label className="text-xs font-medium text-gray-500 mb-1.5 block">选择账本</label>
            <select
              value={selectedLedgerId}
              onChange={(e) => setSelectedLedgerId(e.target.value)}
              className="input text-sm"
            >
              <option value="all">📋 所有账本</option>
              {accessibleLedgers.map(l => (
                <option key={l.id} value={l.id}>
                  {l.icon} {l.name} {l.type === 'personal' ? '(个人)' : '(共享)'}
                </option>
              ))}
            </select>
          </div>
        )}

        <nav className="flex-1 p-2 space-y-1 overflow-y-auto">
          {navItems.map(item => (
            <button
              key={item.name}
              onClick={() => openWindow(item.name)}
              className={`sidebar-item w-full text-left ${activeWindow === item.name ? 'sidebar-item-active' : ''} ${isNavCollapsed ? 'justify-center px-2' : ''}`}
              title={isNavCollapsed ? item.label : ''}
            >
              <span className="text-lg">{item.icon}</span>
              {!isNavCollapsed && <span>{item.label}</span>}
              {!isNavCollapsed && activeWindow === item.name && (
                <span className="ml-auto text-xs bg-primary-100 text-primary-600 px-2 py-0.5 rounded-full">当前</span>
              )}
            </button>
          ))}
        </nav>

        {currentMember && !isNavCollapsed && (
          <div className="p-3 border-t border-gray-100">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-primary-100 flex items-center justify-center text-lg">
                {currentMember.name.charAt(0)}
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-medium text-gray-800 truncate">{currentMember.name}</p>
                <p className="text-xs text-gray-500">
                  {currentMember.role === 'owner' ? '所有者' : currentMember.role === 'admin' ? '管理员' : '成员'}
                </p>
              </div>
            </div>
          </div>
        )}
      </aside>

      <main className="flex-1 flex flex-col overflow-hidden">
        <header className="bg-white border-b border-gray-200 px-6 py-3 flex items-center justify-between">
          {activeWindow && (
            <div className="flex items-center gap-2">
              <span className="text-xl">{navItems.find(n => n.name === activeWindow)?.icon}</span>
              <h2 className="text-lg font-semibold text-gray-800">
                {navItems.find(n => n.name === activeWindow)?.label}
              </h2>
            </div>
          )}
          <div className="flex items-center gap-3">
            <button
              onClick={() => window.api.window.open('transaction')}
              className="btn btn-primary btn-sm"
            >
              ➕ 快速记账
            </button>
          </div>
        </header>

        <div className="flex-1 overflow-auto p-6">
          {children}
        </div>
      </main>
    </div>
  );
};
