'use client'

import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { Plus, Edit2, Trash2, UserPlus, Key, X } from 'lucide-react'

export default function VendorManagement() {
  const [vendors, setVendors] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [showAccountModal, setShowAccountModal] = useState(false)
  const [editingVendor, setEditingVendor] = useState<any>(null)
  const [formData, setFormData] = useState({ name: '', contact_person: '', phone: '', email: '' })
  const [accountData, setAccountData] = useState({ email: '', password: '', name: '' })

  useEffect(() => {
    fetchVendors()
  }, [])

  const fetchVendors = async () => {
    setLoading(true)
    const { data, error } = await supabase.from('vendors').select('*').order('name')
    if (!error) setVendors(data || [])
    setLoading(false)
  }

  const handleSubmit = async () => {
    if (!formData.name.trim()) {
      alert('거래처명을 입력해주세요.')
      return
    }

    try {
      if (editingVendor) {
        await supabase.from('vendors').update(formData).eq('id', editingVendor.id)
        alert('거래처가 수정되었습니다.')
      } else {
        await supabase.from('vendors').insert(formData)
        alert('거래처가 등록되었습니다.')
      }
      setShowModal(false)
      setEditingVendor(null)
      setFormData({ name: '', contact_person: '', phone: '', email: '' })
      fetchVendors()
    } catch (error) {
      alert('저장에 실패했습니다.')
    }
  }

  const handleDelete = async (vendor: any) => {
    if (!confirm(`${vendor.name} 거래처를 삭제하시겠습니까?`)) return
    try {
      await supabase.from('vendors').delete().eq('id', vendor.id)
      alert('삭제되었습니다.')
      fetchVendors()
    } catch (error) {
      alert('삭제에 실패했습니다.')
    }
  }

  const handleCreateAccount = async () => {
    if (!accountData.email || !accountData.password || !accountData.name) {
      alert('모든 정보를 입력해주세요.')
      return
    }
    if (accountData.password.length < 6) {
      alert('비밀번호는 6자 이상이어야 합니다.')
      return
    }

    try {
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: accountData.email,
        password: accountData.password,
      })

      if (authError) throw authError

      if (authData.user) {
        await supabase.from('users').insert({
          id: authData.user.id,
          email: accountData.email,
          name: accountData.name,
          role: 'vendor',
          company: editingVendor.name,
          vendor_id: editingVendor.id
        })

        await supabase.from('vendors').update({ user_id: authData.user.id }).eq('id', editingVendor.id)
      }

      alert('계정이 생성되었습니다.\n로그인 정보를 거래처에 전달해주세요.')
      setShowAccountModal(false)
      setAccountData({ email: '', password: '', name: '' })
      setEditingVendor(null)
      fetchVendors()
    } catch (error: any) {
      alert(error.message || '계정 생성에 실패했습니다.')
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-gray-800">거래처 관리</h2>
          <p className="text-sm text-gray-500">거래처 정보를 관리하고 로그인 계정을 발급합니다.</p>
        </div>
        <button
          onClick={() => { setEditingVendor(null); setFormData({ name: '', contact_person: '', phone: '', email: '' }); setShowModal(true); }}
          className="flex items-center space-x-2 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700"
        >
          <Plus className="w-5 h-5" />
          <span>거래처 추가</span>
        </button>
      </div>

      <div className="bg-white rounded-xl shadow-md overflow-hidden">
        {loading ? (
          <div className="p-8 text-center">
            <div className="w-8 h-8 spinner mx-auto"></div>
          </div>
        ) : vendors.length === 0 ? (
          <div className="p-8 text-center text-gray-500">등록된 거래처가 없습니다.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-red-600 text-white">
                <tr>
                  <th className="px-4 py-3 text-left">거래처명</th>
                  <th className="px-4 py-3 text-left">담당자</th>
                  <th className="px-4 py-3 text-left hidden md:table-cell">연락처</th>
                  <th className="px-4 py-3 text-left hidden lg:table-cell">이메일</th>
                  <th className="px-4 py-3 text-center">계정</th>
                  <th className="px-4 py-3 text-center">관리</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {vendors.map((v, idx) => (
                  <tr key={v.id} className={idx % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                    <td className="px-4 py-3 font-medium">{v.name}</td>
                    <td className="px-4 py-3">{v.contact_person}</td>
                    <td className="px-4 py-3 hidden md:table-cell">{v.phone}</td>
                    <td className="px-4 py-3 hidden lg:table-cell">{v.email}</td>
                    <td className="px-4 py-3 text-center">
                      {v.user_id ? (
                        <span className="px-2 py-1 bg-green-100 text-green-700 text-xs rounded-full">활성화</span>
                      ) : (
                        <button
                          onClick={() => { setEditingVendor(v); setAccountData({ email: v.email || '', password: '', name: v.contact_person || '' }); setShowAccountModal(true); }}
                          className="flex items-center space-x-1 px-2 py-1 bg-blue-100 text-blue-700 text-xs rounded-full hover:bg-blue-200"
                        >
                          <UserPlus className="w-3 h-3" />
                          <span>계정생성</span>
                        </button>
                      )}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <div className="flex items-center justify-center space-x-1">
                        <button
                          onClick={() => { setEditingVendor(v); setFormData({ name: v.name, contact_person: v.contact_person || '', phone: v.phone || '', email: v.email || '' }); setShowModal(true); }}
                          className="p-1 text-blue-500 hover:bg-blue-50 rounded"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button onClick={() => handleDelete(v)} className="p-1 text-red-500 hover:bg-red-50 rounded">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* 거래처 추가/수정 모달 */}
      {showModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md">
            <div className="p-6 border-b flex items-center justify-between">
              <h3 className="text-lg font-bold">{editingVendor ? '거래처 수정' : '거래처 추가'}</h3>
              <button onClick={() => setShowModal(false)} className="text-gray-400 hover:text-gray-600"><X className="w-5 h-5" /></button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">거래처명 *</label>
                <input type="text" value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">담당자</label>
                <input type="text" value={formData.contact_person} onChange={(e) => setFormData({ ...formData, contact_person: e.target.value })}
                  className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">연락처</label>
                <input type="tel" value={formData.phone} onChange={(e) => setFormData({ ...formData, phone: e.target.value })} placeholder="010-1234-5678"
                  className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">이메일</label>
                <input type="email" value={formData.email} onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500" />
              </div>
            </div>
            <div className="p-6 border-t flex justify-end space-x-3">
              <button onClick={() => setShowModal(false)} className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg">취소</button>
              <button onClick={handleSubmit} className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700">저장</button>
            </div>
          </div>
        </div>
      )}

      {/* 계정 생성 모달 */}
      {showAccountModal && editingVendor && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md">
            <div className="p-6 border-b flex items-center justify-between">
              <h3 className="text-lg font-bold">거래처 계정 생성</h3>
              <button onClick={() => setShowAccountModal(false)} className="text-gray-400 hover:text-gray-600"><X className="w-5 h-5" /></button>
            </div>
            <div className="p-6 space-y-4">
              <div className="p-3 bg-blue-50 rounded-lg">
                <p className="text-sm text-blue-700"><strong>{editingVendor.name}</strong> 거래처의 로그인 계정을 생성합니다.</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">담당자 이름 *</label>
                <input type="text" value={accountData.name} onChange={(e) => setAccountData({ ...accountData, name: e.target.value })}
                  className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">로그인 이메일 *</label>
                <input type="email" value={accountData.email} onChange={(e) => setAccountData({ ...accountData, email: e.target.value })}
                  className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">비밀번호 * (6자 이상)</label>
                <input type="password" value={accountData.password} onChange={(e) => setAccountData({ ...accountData, password: e.target.value })}
                  className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500" />
              </div>
            </div>
            <div className="p-6 border-t flex justify-end space-x-3">
              <button onClick={() => setShowAccountModal(false)} className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg">취소</button>
              <button onClick={handleCreateAccount} className="flex items-center space-x-2 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700">
                <Key className="w-4 h-4" />
                <span>계정 생성</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
