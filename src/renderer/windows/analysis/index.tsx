import React, { useEffect, useState, useMemo } from 'react';
import ReactDOM from 'react-dom/client';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  PieChart, Pie, Cell, BarChart, Bar
} from 'recharts';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Layout } from '@/components/Layout';
import { useStore } from '@/store/useStore';
import { formatCurrency, formatDate, getMonthStr, getStartOfMonth, getEndOfMonth } from '@/utils/format';
import '@/index.css';

const COLORS = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899', '#06B6D4', '#84CC16'];

const AnalysisWindow: React.FC = () => {
  const {
    selectedLedgerId,
    ledgers,
    settlements,
    settings,
    getTrendData,
    getCategoryStats,
    getMemberContributions,
    getLedgerById,
    getCategoryById,
    getMemberById,
    getMonthlyIncome,
    getMonthlyExpense,
    createSettlement
  } = useStore();

  const [dateRange, setDateRange] = useState<{ start: string; end: string }>(() => ({
    start: getStartOfMonth(new Date(new Date().getFullYear(), new Date().getMonth() - 5, 1)),
    end: getEndOfMonth()
  }));

  const [showExportMenu, setShowExportMenu] = useState(false);

  useEffect(() => {
    useStore.getState().init();
  }, []);

  const trendData = useMemo(() => {
    const ledgerId = selectedLedgerId === 'all' ? ledgers[0]?.id || '' : selectedLedgerId;
    return getTrendData(ledgerId, 6).map(item => ({
      ...item,
      month: item.month.replace('-', '年') + '月'
    }));
  }, [selectedLedgerId, ledgers, getTrendData]);

  const expenseCategoryData = useMemo(() => {
    return getCategoryStats('expense', dateRange.start, dateRange.end).map(item => {
      const category = getCategoryById(item.categoryId);
      return {
        name: category?.name || '未知',
        value: item.amount,
        color: category?.color || COLORS[0]
      };
    });
  }, [dateRange, getCategoryStats, getCategoryById]);

  const incomeCategoryData = useMemo(() => {
    return getCategoryStats('income', dateRange.start, dateRange.end).map(item => {
      const category = getCategoryById(item.categoryId);
      return {
        name: category?.name || '未知',
        value: item.amount,
        color: category?.color || COLORS[1]
      };
    });
  }, [dateRange, getCategoryStats, getCategoryById]);

  const memberContributionData = useMemo(() => {
    const ledgerId = selectedLedgerId === 'all' ? ledgers[0]?.id || '' : selectedLedgerId;
    return getMemberContributions(ledgerId, dateRange.start, dateRange.end).map(item => {
      const member = getMemberById(item.memberId);
      return {
        name: member?.name || '未知',
        收入: item.income,
        支出: item.expense,
        净额: item.net
      };
    });
  }, [selectedLedgerId, ledgers, dateRange, getMemberContributions, getMemberById]);

  const totalIncome = useMemo(() => trendData.reduce((sum, item) => sum + item.income, 0), [trendData]);
  const totalExpense = useMemo(() => trendData.reduce((sum, item) => sum + item.expense, 0), [trendData]);
  const netBalance = totalIncome - totalExpense;

  const handleGenerateSettlement = async () => {
    const ledgerId = selectedLedgerId === 'all' ? ledgers[0]?.id : selectedLedgerId;
    if (!ledgerId) return;

    const month = getMonthStr();
    const categoryStats = getCategoryStats('expense', getStartOfMonth(), getEndOfMonth());
    const memberContribs = getMemberContributions(ledgerId, getStartOfMonth(), getEndOfMonth());

    await createSettlement({
      month,
      ledgerId,
      totalIncome: getMonthlyIncome(month),
      totalExpense: getMonthlyExpense(month),
      netBalance: getMonthlyIncome(month) - getMonthlyExpense(month),
      memberContributions: memberContribs,
      categorySummaries: categoryStats.map(c => ({
        categoryId: c.categoryId,
        amount: c.amount,
        type: 'expense' as const
      }))
    });

    alert('本月结算已生成！');
  };

  const handleExportExcel = () => {
    const wb = XLSX.utils.book_new();

    const summaryData = [
      ['项目', '金额'],
      ['总收入', formatCurrency(totalIncome, settings?.currency)],
      ['总支出', formatCurrency(totalExpense, settings?.currency)],
      ['净结余', formatCurrency(netBalance, settings?.currency)],
      ['统计范围', `${formatDate(dateRange.start)} - ${formatDate(dateRange.end)}`]
    ];
    const summaryWs = XLSX.utils.aoa_to_sheet(summaryData);
    XLSX.utils.book_append_sheet(wb, summaryWs, '汇总');

    const trendWs = XLSX.utils.json_to_sheet(trendData.map(t => ({
      月份: t.month,
      收入: t.income,
      支出: t.expense,
      结余: t.income - t.expense
    })));
    XLSX.utils.book_append_sheet(wb, trendWs, '收支趋势');

    const expenseWs = XLSX.utils.json_to_sheet(expenseCategoryData.map(c => ({
      分类: c.name,
      金额: c.value,
      占比: `${((c.value / totalExpense) * 100).toFixed(1)}%`
    })));
    XLSX.utils.book_append_sheet(wb, expenseWs, '支出分类');

    const incomeWs = XLSX.utils.json_to_sheet(incomeCategoryData.map(c => ({
      分类: c.name,
      金额: c.value,
      占比: `${((c.value / totalIncome) * 100).toFixed(1)}%`
    })));
    XLSX.utils.book_append_sheet(wb, incomeWs, '收入分类');

    const memberWs = XLSX.utils.json_to_sheet(memberContributionData.map(m => ({
      成员: m.name,
      收入: m.收入,
      支出: m.支出,
      净额: m.净额
    })));
    XLSX.utils.book_append_sheet(wb, memberWs, '成员贡献');

    XLSX.writeFile(wb, `财务报表_${formatDate(dateRange.start)}_${formatDate(dateRange.end)}.xlsx`);
  };

  const handleExportPDF = () => {
    const doc = new jsPDF();

    doc.setFontSize(18);
    doc.text('财务分析报表', 14, 22);

    doc.setFontSize(11);
    doc.text(`统计范围: ${formatDate(dateRange.start)} - ${formatDate(dateRange.end)}`, 14, 32);
    doc.text(`生成时间: ${formatDate(new Date(), 'yyyy-MM-dd HH:mm')}`, 14, 38);

    autoTable(doc, {
      startY: 45,
      head: [['项目', '金额']],
      body: [
        ['总收入', formatCurrency(totalIncome, settings?.currency)],
        ['总支出', formatCurrency(totalExpense, settings?.currency)],
        ['净结余', formatCurrency(netBalance, settings?.currency)]
      ],
      headStyles: { fillColor: [59, 130, 246] }
    });

    const currentY = (doc as any).lastAutoTable.finalY + 10;

    autoTable(doc, {
      startY: currentY,
      head: [['月份', '收入', '支出', '结余']],
      body: trendData.map(t => [
        t.month,
        formatCurrency(t.income, settings?.currency),
        formatCurrency(t.expense, settings?.currency),
        formatCurrency(t.income - t.expense, settings?.currency)
      ]),
      headStyles: { fillColor: [16, 185, 129] }
    });

    doc.save(`财务报表_${formatDate(dateRange.start)}_${formatDate(dateRange.end)}.pdf`);
  };

  const currentLedgerName = useMemo(() => {
    if (selectedLedgerId === 'all') return '所有账本';
    return getLedgerById(selectedLedgerId)?.name || '';
  }, [selectedLedgerId, getLedgerById]);

  return (
    <Layout activeWindow="analysis">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-800">财务分析</h1>
            <p className="text-gray-500 mt-1">当前账本: {currentLedgerName}</p>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={handleGenerateSettlement}
              className="btn btn-success btn-sm"
            >
              📊 生成本月结算
            </button>
            <div className="relative">
              <button
                onClick={() => setShowExportMenu(!showExportMenu)}
                className="btn btn-primary btn-sm"
              >
                📥 导出报表
              </button>
              {showExportMenu && (
                <div className="absolute right-0 mt-2 w-40 bg-white rounded-lg shadow-lg border border-gray-100 py-1 z-10">
                  <button
                    onClick={() => { handleExportExcel(); setShowExportMenu(false); }}
                    className="w-full px-4 py-2 text-left hover:bg-gray-50 text-sm"
                  >
                    📄 导出 Excel
                  </button>
                  <button
                    onClick={() => { handleExportPDF(); setShowExportMenu(false); }}
                    className="w-full px-4 py-2 text-left hover:bg-gray-50 text-sm"
                  >
                    📑 导出 PDF
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="card">
          <div className="flex items-center gap-4 flex-wrap">
            <div className="flex items-center gap-2">
              <label className="text-sm font-medium text-gray-600">时间范围:</label>
              <input
                type="date"
                value={dateRange.start}
                onChange={(e) => setDateRange(prev => ({ ...prev, start: e.target.value }))}
                className="input w-auto text-sm"
              />
              <span className="text-gray-400">至</span>
              <input
                type="date"
                value={dateRange.end}
                onChange={(e) => setDateRange(prev => ({ ...prev, end: e.target.value }))}
                className="input w-auto text-sm"
              />
            </div>
            <div className="flex gap-2">
              {[
                { label: '本月', months: 1 },
                { label: '近3月', months: 3 },
                { label: '近6月', months: 6 },
                { label: '本年', months: 12 }
              ].map(item => (
                <button
                  key={item.label}
                  onClick={() => {
                    const now = new Date();
                    setDateRange({
                      start: getStartOfMonth(new Date(now.getFullYear(), now.getMonth() - item.months + 1, 1)),
                      end: getEndOfMonth()
                    });
                  }}
                  className="btn btn-secondary btn-sm"
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-4">
          <div className="card">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-500 text-sm">总收入</p>
                <p className="text-2xl font-bold text-green-600 mt-1">
                  {formatCurrency(totalIncome, settings?.currency)}
                </p>
              </div>
              <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center text-2xl">
                📈
              </div>
            </div>
          </div>
          <div className="card">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-500 text-sm">总支出</p>
                <p className="text-2xl font-bold text-red-600 mt-1">
                  {formatCurrency(totalExpense, settings?.currency)}
                </p>
              </div>
              <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center text-2xl">
                📉
              </div>
            </div>
          </div>
          <div className="card">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-500 text-sm">净结余</p>
                <p className={`text-2xl font-bold mt-1 ${netBalance >= 0 ? 'text-blue-600' : 'text-red-600'}`}>
                  {formatCurrency(netBalance, settings?.currency)}
                </p>
              </div>
              <div className={`w-12 h-12 rounded-full flex items-center justify-center text-2xl ${netBalance >= 0 ? 'bg-blue-100' : 'bg-red-100'}`}>
                {netBalance >= 0 ? '💰' : '⚠️'}
              </div>
            </div>
          </div>
        </div>

        <div className="card">
          <h3 className="text-lg font-semibold text-gray-800 mb-4">📊 收支趋势（最近6个月）</h3>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trendData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                <XAxis dataKey="month" stroke="#6B7280" />
                <YAxis stroke="#6B7280" />
                <Tooltip
                  formatter={(value: number) => formatCurrency(value, settings?.currency)}
                  contentStyle={{ borderRadius: '8px', border: '1px solid #E5E7EB' }}
                />
                <Legend />
                <Line
                  type="monotone"
                  dataKey="income"
                  name="收入"
                  stroke="#10B981"
                  strokeWidth={3}
                  dot={{ fill: '#10B981', strokeWidth: 2 }}
                />
                <Line
                  type="monotone"
                  dataKey="expense"
                  name="支出"
                  stroke="#EF4444"
                  strokeWidth={3}
                  dot={{ fill: '#EF4444', strokeWidth: 2 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-6">
          <div className="card">
            <h3 className="text-lg font-semibold text-gray-800 mb-4">🥧 支出分类占比</h3>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={expenseCategoryData}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                    outerRadius={80}
                    fill="#8884d8"
                    dataKey="value"
                  >
                    {expenseCategoryData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color || COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value: number) => formatCurrency(value, settings?.currency)} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div className="card">
            <h3 className="text-lg font-semibold text-gray-800 mb-4">🥧 收入分类占比</h3>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={incomeCategoryData}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                    outerRadius={80}
                    fill="#8884d8"
                    dataKey="value"
                  >
                    {incomeCategoryData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color || COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value: number) => formatCurrency(value, settings?.currency)} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        <div className="card">
          <h3 className="text-lg font-semibold text-gray-800 mb-4">👥 成员贡献对比</h3>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={memberContributionData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                <XAxis dataKey="name" stroke="#6B7280" />
                <YAxis stroke="#6B7280" />
                <Tooltip
                  formatter={(value: number) => formatCurrency(value, settings?.currency)}
                  contentStyle={{ borderRadius: '8px', border: '1px solid #E5E7EB' }}
                />
                <Legend />
                <Bar dataKey="收入" fill="#10B981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="支出" fill="#EF4444" radius={[4, 4, 0, 0]} />
                <Bar dataKey="净额" fill="#3B82F6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card">
          <h3 className="text-lg font-semibold text-gray-800 mb-4">📜 月度结算历史</h3>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-200">
                  <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">月份</th>
                  <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">账本</th>
                  <th className="text-right py-3 px-4 text-sm font-medium text-gray-500">总收入</th>
                  <th className="text-right py-3 px-4 text-sm font-medium text-gray-500">总支出</th>
                  <th className="text-right py-3 px-4 text-sm font-medium text-gray-500">净结余</th>
                  <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">生成时间</th>
                </tr>
              </thead>
              <tbody>
                {settlements.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="text-center py-8 text-gray-400">
                      暂无结算记录，点击上方按钮生成本月结算
                    </td>
                  </tr>
                ) : (
                  settlements.slice().reverse().map(settlement => (
                    <tr key={settlement.id} className="border-b border-gray-100 hover:bg-gray-50">
                      <td className="py-3 px-4 font-medium">{settlement.month}</td>
                      <td className="py-3 px-4">{getLedgerById(settlement.ledgerId)?.name || '-'}</td>
                      <td className="py-3 px-4 text-right text-green-600">
                        {formatCurrency(settlement.totalIncome, settings?.currency)}
                      </td>
                      <td className="py-3 px-4 text-right text-red-600">
                        {formatCurrency(settlement.totalExpense, settings?.currency)}
                      </td>
                      <td className={`py-3 px-4 text-right font-medium ${settlement.netBalance >= 0 ? 'text-blue-600' : 'text-red-600'}`}>
                        {formatCurrency(settlement.netBalance, settings?.currency)}
                      </td>
                      <td className="py-3 px-4 text-gray-500 text-sm">
                        {formatDate(settlement.createdAt, 'yyyy-MM-dd HH:mm')}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </Layout>
  );
};

ReactDOM.createRoot(document.getElementById('root')!).render(<AnalysisWindow />);
