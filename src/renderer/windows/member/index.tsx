import React, { useEffect, useState, useMemo } from 'react';
import ReactDOM from 'react-dom/client';
import { Layout } from '@/components/Layout';
import { useStore } from '@/store/useStore';
import { formatCurrency, formatDate, getStartOfMonth, getEndOfMonth } from '@/utils/format';
import type { Member, Permission } from '@shared/types';
import '@/index.css';

type MemberRole = 'owner' | 'admin' | 'member';

interface MemberFormData {
  name: string;
  email: string;
  role: MemberRole;
  permissions: Permission[];
}

interface PermissionModalData {
  memberId: string;
  memberName: string;
  permissions: Permission[];
}

const initialFormData: MemberFormData = {
  name: '',
  email: '',
  role: 'member',
  permissions: [],
};

const roleLabels: Record<MemberRole, string> = {
  owner: '所有者',
  admin: '管理员',
  member: '普通成员',
};

const roleColors: Record<MemberRole, string> = {
  owner: 'bg-purple-100 text-purple-800',
  admin: 'bg-blue-100 text-blue-800',
  member: 'bg-gray-100 text-gray-800',
};

const MemberWindow: React.FC = () => {
  const {
    members,
    ledgers,
    currentMember,
    selectedLedgerId,
    addMember,
    updateMember,
    updateMemberPermissions,
    deleteMember,
    getMemberContributions,
    canManageMembers,
  } = useStore();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<Member | null>(null);
  const [formData, setFormData] = useState<MemberFormData>(initialFormData);
  const [isPermissionModalOpen, setIsPermissionModalOpen] = useState(false);
  const [permissionModalData, setPermissionModalData] = useState<PermissionModalData | null>(null);
  const [inviteLink, setInviteLink] = useState<string>('');
  const [showInviteLink, setShowInviteLink] = useState(false);

  useEffect(() => {
    useStore.getState().init();
  }, []);

  const dateRange = useMemo(() => ({
    start: getStartOfMonth(),
    end: getEndOfMonth(),
  }), []);

  const contributions = useMemo(() => {
    if (selectedLedgerId === 'all') return {};
    const result = getMemberContributions(selectedLedgerId, dateRange.start, dateRange.end);
    return result.reduce((acc, c) => {
      acc[c.memberId] = c;
      return acc;
    }, {} as Record<string, { income: number; expense: number; net: number }>);
  }, [selectedLedgerId, dateRange, getMemberContributions]);

  const filteredMembers = useMemo(() => {
    if (selectedLedgerId === 'all') return members;
    const ledger = ledgers.find(l => l.id === selectedLedgerId);
    if (!ledger) return members;
    return members.filter(m => ledger.memberIds.includes(m.id));
  }, [members, selectedLedgerId, ledgers]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value,
    }));
  };

  const openModal = (member?: Member) => {
    if (member) {
      setEditingMember(member);
      setFormData({
        name: member.name,
        email: member.email,
        role: member.role,
        permissions: member.permissions,
      });
    } else {
      setEditingMember(null);
      setFormData({
        ...initialFormData,
        permissions: ledgers.map(l => ({
          ledgerId: l.id,
          canView: true,
          canEdit: false,
          canDelete: false,
          canManageMembers: false,
        })),
      });
    }
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingMember(null);
    setFormData(initialFormData);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    const memberData = {
      name: formData.name,
      email: formData.email,
      role: formData.role,
      permissions: formData.permissions,
      isActive: true,
    };

    if (editingMember) {
      await updateMember(editingMember.id, memberData);
    } else {
      await addMember(memberData);
    }
    
    closeModal();
  };

  const handleDelete = async (id: string) => {
    if (window.confirm('确定要删除该成员吗？')) {
      await deleteMember(id);
    }
  };

  const handleGenerateInviteLink = () => {
    const token = Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
    const link = `${window.location.origin}/invite?token=${token}&ledgerId=${selectedLedgerId === 'all' ? '' : selectedLedgerId}`;
    setInviteLink(link);
    setShowInviteLink(true);
  };

  const handleCopyInviteLink = async () => {
    try {
      await navigator.clipboard.writeText(inviteLink);
      alert('邀请链接已复制到剪贴板！');
    } catch {
      alert('复制失败，请手动复制');
    }
  };

  const openPermissionModal = (member: Member) => {
    let permissions = [...member.permissions];
    
    ledgers.forEach(ledger => {
      if (!permissions.find(p => p.ledgerId === ledger.id)) {
        permissions.push({
          ledgerId: ledger.id,
          canView: true,
          canEdit: false,
          canDelete: false,
          canManageMembers: false,
        });
      }
    });

    setPermissionModalData({
      memberId: member.id,
      memberName: member.name,
      permissions,
    });
    setIsPermissionModalOpen(true);
  };

  const closePermissionModal = () => {
    setIsPermissionModalOpen(false);
    setPermissionModalData(null);
  };

  const handlePermissionChange = (ledgerId: string, permissionKey: keyof Permission, value: boolean) => {
    if (!permissionModalData) return;
    
    const updatedPermissions = permissionModalData.permissions.map(p =>
      p.ledgerId === ledgerId ? { ...p, [permissionKey]: value } : p
    );
    
    setPermissionModalData({
      ...permissionModalData,
      permissions: updatedPermissions,
    });
  };

  const handleSavePermissions = async () => {
    if (!permissionModalData) return;
    
    await updateMemberPermissions(permissionModalData.memberId, permissionModalData.permissions);
    closePermissionModal();
  };

  const getLedgerPermission = (permissions: Permission[], ledgerId: string): Permission | undefined => {
    return permissions.find(p => p.ledgerId === ledgerId || p.ledgerId === '*');
  };

  const renderMemberCard = (member: Member) => {
    const memberContribution = contributions[member.id];
    const isCurrentUser = currentMember?.id === member.id;

    return (
      <div key={member.id} className="card card-hover mb-4">
        <div className="flex items-start gap-4">
          <div className="w-16 h-16 rounded-full bg-primary-100 flex items-center justify-center text-2xl font-bold text-primary-600 flex-shrink-0">
            {member.avatar || member.name.charAt(0)}
          </div>
          
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <h3 className="font-semibold text-gray-800 text-lg">
                {member.name}
                {isCurrentUser && <span className="text-primary-500 text-sm ml-1">(我)</span>}
              </h3>
              <span className={`badge ${roleColors[member.role as MemberRole]}`}>
                {roleLabels[member.role as MemberRole]}
              </span>
              <span className={`badge ${member.isActive ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-500'}`}>
                {member.isActive ? '活跃' : '未激活'}
              </span>
            </div>
            
            <p className="text-gray-500 text-sm mb-3">
              📧 {member.email}
            </p>

            {selectedLedgerId !== 'all' && memberContribution && (
              <div className="grid grid-cols-3 gap-4 mb-3 p-3 bg-gray-50 rounded-lg">
                <div>
                  <p className="text-xs text-gray-500 mb-1">本月收入</p>
                  <p className="font-semibold text-green-600">{formatCurrency(memberContribution.income)}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 mb-1">本月支出</p>
                  <p className="font-semibold text-red-600">{formatCurrency(memberContribution.expense)}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 mb-1">净额</p>
                  <p className={`font-semibold ${memberContribution.net >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                    {formatCurrency(memberContribution.net)}
                  </p>
                </div>
              </div>
            )}

            <div className="flex flex-wrap gap-1 mb-3">
              {ledgers.map(ledger => {
                if (!ledger.memberIds.includes(member.id)) return null;
                const perm = getLedgerPermission(member.permissions, ledger.id);
                return (
                  <span key={ledger.id} className="badge bg-gray-100 text-gray-600">
                    {ledger.icon} {ledger.name}
                    {perm?.canEdit && <span className="ml-1 text-blue-500">✏️</span>}
                    {perm?.canDelete && <span className="ml-1 text-red-500">🗑️</span>}
                    {perm?.canManageMembers && <span className="ml-1 text-purple-500">👥</span>}
                  </span>
                );
              })}
            </div>

            <p className="text-xs text-gray-400">
              加入时间: {formatDate(member.createdAt)}
            </p>
          </div>

          {canManageMembers(selectedLedgerId === 'all' ? (ledgers[0]?.id || '') : selectedLedgerId) && member.role !== 'owner' && (
            <div className="flex gap-2 flex-shrink-0">
              <button
                onClick={() => openPermissionModal(member)}
                className="btn btn-secondary btn-sm"
              >
                🔐 权限
              </button>
              <button
                onClick={() => openModal(member)}
                className="btn btn-secondary btn-sm"
              >
                编辑
              </button>
              {!isCurrentUser && (
                <button
                  onClick={() => handleDelete(member.id)}
                  className="btn btn-danger btn-sm"
                >
                  删除
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <Layout activeWindow="member">
      <div className="h-full flex flex-col">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h3 className="text-lg font-semibold text-gray-800">
              成员管理
              <span className="ml-2 text-sm font-normal text-gray-500">
                (共 {filteredMembers.length} 人)
              </span>
            </h3>
          </div>
          <div className="flex gap-3">
            <button
              onClick={handleGenerateInviteLink}
              className="btn btn-secondary"
            >
              🔗 邀请成员
            </button>
            <button
              onClick={() => openModal()}
              className="btn btn-primary"
            >
              ➕ 添加成员
            </button>
          </div>
        </div>

        {showInviteLink && (
          <div className="card mb-6 bg-blue-50 border-blue-200">
            <div className="flex items-center justify-between gap-4">
              <div className="flex-1">
                <p className="text-sm font-medium text-blue-800 mb-1">邀请链接</p>
                <p className="text-sm text-blue-600 break-all font-mono">{inviteLink}</p>
                <p className="text-xs text-blue-500 mt-1">链接有效期为24小时，请妥善保管</p>
              </div>
              <div className="flex gap-2 flex-shrink-0">
                <button
                  onClick={handleCopyInviteLink}
                  className="btn btn-primary btn-sm"
                >
                  📋 复制链接
                </button>
                <button
                  onClick={() => setShowInviteLink(false)}
                  className="btn btn-secondary btn-sm"
                >
                  关闭
                </button>
              </div>
            </div>
          </div>
        )}

        <div className="flex-1 overflow-auto">
          {filteredMembers.length === 0 ? (
            <div className="text-center py-16 text-gray-500">
              <p className="text-4xl mb-4">👥</p>
              <p className="text-lg">暂无成员</p>
              <p className="text-sm mt-2">点击"添加成员"开始添加</p>
            </div>
          ) : (
            filteredMembers.map(renderMemberCard)
          )}
        </div>
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl w-full max-w-lg mx-4 max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-gray-100">
              <h3 className="text-xl font-semibold text-gray-800">
                {editingMember ? '编辑成员' : '添加成员'}
              </h3>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  姓名
                </label>
                <input
                  type="text"
                  name="name"
                  value={formData.name}
                  onChange={handleInputChange}
                  className="input"
                  placeholder="请输入姓名"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  邮箱
                </label>
                <input
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleInputChange}
                  className="input"
                  placeholder="请输入邮箱"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  角色
                </label>
                <select
                  name="role"
                  value={formData.role}
                  onChange={handleInputChange}
                  className="input"
                  required
                >
                  <option value="member">普通成员</option>
                  <option value="admin">管理员</option>
                  {!editingMember && <option value="owner">所有者</option>}
                </select>
                <p className="text-xs text-gray-500 mt-1">
                  {formData.role === 'owner' && '所有者拥有所有权限，且不可删除'}
                  {formData.role === 'admin' && '管理员可以管理成员和编辑所有记录'}
                  {formData.role === 'member' && '普通成员只能查看和编辑自己的记录'}
                </p>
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
                  {editingMember ? '保存修改' : '添加成员'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isPermissionModalOpen && permissionModalData && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl w-full max-w-2xl mx-4 max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-gray-100">
              <h3 className="text-xl font-semibold text-gray-800">
                权限设置 - {permissionModalData.memberName}
              </h3>
            </div>
            <div className="p-6 space-y-6">
              {ledgers.map(ledger => {
                const perm = permissionModalData.permissions.find(p => p.ledgerId === ledger.id);
                if (!perm) return null;
                
                return (
                  <div key={ledger.id} className="border border-gray-200 rounded-lg p-4">
                    <div className="flex items-center gap-2 mb-4">
                      <span className="text-xl">{ledger.icon}</span>
                      <h4 className="font-medium text-gray-800">{ledger.name}</h4>
                      <span className={`badge ${ledger.type === 'shared' ? 'bg-blue-100 text-blue-800' : 'bg-gray-100 text-gray-600'}`}>
                        {ledger.type === 'shared' ? '共享账本' : '个人账本'}
                      </span>
                    </div>
                    
                    <div className="grid grid-cols-2 gap-4">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={perm.canView}
                          onChange={(e) => handlePermissionChange(ledger.id, 'canView', e.target.checked)}
                          className="w-4 h-4 text-primary-600 rounded"
                        />
                        <span className="text-sm text-gray-700">
                          👁️ 查看
                          <span className="text-gray-400 ml-1">查看账本记录</span>
                        </span>
                      </label>
                      
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={perm.canEdit}
                          onChange={(e) => handlePermissionChange(ledger.id, 'canEdit', e.target.checked)}
                          className="w-4 h-4 text-primary-600 rounded"
                        />
                        <span className="text-sm text-gray-700">
                          ✏️ 编辑
                          <span className="text-gray-400 ml-1">创建和编辑记录</span>
                        </span>
                      </label>
                      
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={perm.canDelete}
                          onChange={(e) => handlePermissionChange(ledger.id, 'canDelete', e.target.checked)}
                          className="w-4 h-4 text-primary-600 rounded"
                        />
                        <span className="text-sm text-gray-700">
                          🗑️ 删除
                          <span className="text-gray-400 ml-1">删除记录</span>
                        </span>
                      </label>
                      
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={perm.canManageMembers}
                          onChange={(e) => handlePermissionChange(ledger.id, 'canManageMembers', e.target.checked)}
                          className="w-4 h-4 text-primary-600 rounded"
                        />
                        <span className="text-sm text-gray-700">
                          👥 管理
                          <span className="text-gray-400 ml-1">管理成员权限</span>
                        </span>
                      </label>
                    </div>
                  </div>
                );
              })}

              <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
                <button
                  onClick={closePermissionModal}
                  className="btn btn-secondary"
                >
                  取消
                </button>
                <button
                  onClick={handleSavePermissions}
                  className="btn btn-primary"
                >
                  保存权限
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
};

const root = ReactDOM.createRoot(document.getElementById('root') as HTMLElement);
root.render(<MemberWindow />);
