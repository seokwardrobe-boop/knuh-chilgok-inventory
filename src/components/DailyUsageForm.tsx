'use client'

import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { Plus, Trash2, Save, Search, X } from 'lucide-react'

interface DailyUsageFormProps {
  onUpdate: () => void
}

interface UsageItem {
  id: string
  product_id: string
  product_code: string
  product_name: string
  quantity: number
  department: string
}

export default function DailyUsageForm({ onUpdate }: DailyUsageFormProps) {
  const [usageDate, setUsageDate] = useState(new Date().toISOString().split('T')[0])
  const [staffName, setStaffName] = useState('')
  const [items, setItems] = useState<UsageItem[]>([])
  const [products, setProducts] = useState<any[]>([])
  const [searchTerm, setSearchTerm] = useState('')
  const [showSearch, setShowSearch] = useState(false)
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null)
  const [loading, setSaving] = useState(false)
  const [todayUsage, setTodayUsage] = useState<any[]>([])

  const departments = [
    '외과병동', '내과병동', '응급실', '수술실', '중환자실', 
    'ICU', 'NICU', '소아과병동', '산부인과병동', '정형외과병동',
    '신경외과병동', '재활의학과', '진단검사의학과', '영상의학과', 
    '중앙공급실', '기타'
  ]

  useEffect(() => {
    fetchProducts()
    fetchTodayUsage()
  }, [usageDate])

  const fetchProducts = async () => {
    const { data } = await supabase
      .from('products')
      .select('id, code, name, current_stock')
      .order('code')
    setProducts(data || [])
  }

  const fetchTodayUsage = async () => {
    const { data } = await supabase
      .from('daily_usage')
      .select('*, products(code, name)')
      .eq('usage_date', usageDate)
      .order('created_at', { ascending: false })
    setTodayUsage(data || [])
  }

  const filteredProducts = products.filter(p =>
    p.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.name.toLowerCase().includes(searchTerm.toLowerCase())
  )

  const addItem = () => {
    setItems([...items, {
      id: Date.now().toString(),
      product_id: '',
      product_code: '',
      product_name: '',
      quantity: 1,
      department: departments[0]
    }])
  }

  const removeItem = (index: number) => {
    setItems(items.filter((_, i) => i !== index))
  }

  const selectProduct = (product: any) => {
    if (selectedIndex !== null) {
      const newItems = [...items]
      newItems[selectedIndex] = {
        ...newItems[selectedIndex],
        product_id: product.id,
        product_code: product.code,
        product_name: product.name
      }
      setItems(newItems)
    }
    setShowSearch(false)
    setSearchTerm('')
    setSelectedIndex(null)
  }

  const updateItem = (index: number, field: string, value: any) => {
    const newItems = [...items]
    newItems[index] = { ...newItems[index], [field]: value }
    setItems(newItems)
  }

  const handleSubmit = async () => {
    if (!staffName.trim()) {
      alert('담당자 이름을 입력해주세요.')
      return
    }
    if (items.length === 0) {
      alert('사용 항목을 추가해주세요.')
      return
    }
    if (items.some(item => !item.product_id || item.quantity <= 0)) {
      alert('모든 항목의 물품과 수량을 올바르게 입력해주세요.')
      return
    }

    setSaving(true)

    try {
      // 1. 사용량 기록 추가
      const records = items.map(item => ({
        product_id: item.product_id,
        quantity: item.quantity,
        department: item.department,
        staff_name: staffName,
        usage_date: usageDate
      }))

      const { error: insertError } = await supabase.from('daily_usage').insert(records)
      if (insertError) throw insertError

      // 2. 재고 차감 및 상태 업데이트
      for (const item of items) {
        const product = products.find(p => p.id === item.product_id)
        if (product) {
          const { data: fullProduct } = await supabase
            .from('products')
            .select('*')
            .eq('id', item.product_id)
            .single()

          if (fullProduct) {
            const newStock = Math.max(0, fullProduct.current_stock - item.quantity)
            let newStatus = 'normal'
            if (newStock < fullProduct.safety_stock) newStatus = 'shortage'
            else if (newStock > fullProduct.max_stock) newStatus = 'excess'

            await supabase
              .from('products')
              .update({ current_stock: newStock, status: newStatus })
              .eq('id', item.product_id)
          }
        }
      }

      alert(`${items.length}건의 사용량이 등록되었습니다.`)
      setItems([])
      fetchProducts()
      fetchTodayUsage()
      onUpdate()
    } catch (error) {
      console.error('저장 오류:', error)
      alert('사용량 등록에 실패했습니다.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* 헤더 */}
      <div>
        <h2 className="text-2xl font-bold text-gray-800">사용량 입력</h2>
        <p className="text-sm text-gray-500">일일 정규불출 수량을 입력하면 재고가 자동으로 차감됩니다.</p>
      </div>

      {/* 기본 정보 */}
      <div className="bg-white rounded-xl shadow-md p-6">
        <h3 className="text-lg font-bold text-gray-800 mb-4">기본 정보</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">사용 일자</label>
            <input
              type="date"
              value={usageDate}
              onChange={(e) => setUsageDate(e.target.value)}
              className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">담당자</label>
            <input
              type="text"
              value={staffName}
              onChange={(e) => setStaffName(e.target.value)}
              placeholder="담당자 이름 입력"
              className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
            />
          </div>
        </div>
      </div>

      {/* 사용 항목 */}
      <div className="bg-white rounded-xl shadow-md p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold text-gray-800">사용 항목</h3>
          <button
            onClick={addItem}
            className="flex items-center space-x-1 px-3 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700"
          >
            <Plus className="w-4 h-4" />
            <span>항목 추가</span>
          </button>
        </div>

        {items.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            [항목 추가] 버튼을 눌러 사용 항목을 추가하세요.
          </div>
        ) : (
          <div className="space-y-3">
            {items.map((item, index) => (
              <div key={item.id} className="flex flex-wrap items-center gap-2 p-4 bg-gray-50 rounded-lg">
                {/* 물품 선택 */}
                <div className="flex-1 min-w-[200px]">
                  <button
                    onClick={() => { setSelectedIndex(index); setShowSearch(true); }}
                    className="w-full px-4 py-2 border rounded-lg text-left bg-white hover:bg-gray-50"
                  >
                    {item.product_code ? (
                      <span><span className="text-red-600 font-mono">{item.product_code}</span> - {item.product_name}</span>
                    ) : (
                      <span className="text-gray-400">물품 선택...</span>
                    )}
                  </button>
                </div>

                {/* 부서 */}
                <select
                  value={item.department}
                  onChange={(e) => updateItem(index, 'department', e.target.value)}
                  className="px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
                >
                  {departments.map(d => <option key={d} value={d}>{d}</option>)}
                </select>

                {/* 수량 */}
                <input
                  type="number"
                  value={item.quantity}
                  onChange={(e) => updateItem(index, 'quantity', parseInt(e.target.value) || 0)}
                  min="1"
                  className="w-20 px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500 text-center"
                />

                {/* 삭제 */}
                <button onClick={() => removeItem(index)} className="p-2 text-red-500 hover:bg-red-50 rounded-lg">
                  <Trash2 className="w-5 h-5" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* 저장 버튼 */}
        {items.length > 0 && (
          <div className="mt-6 flex justify-end">
            <button
              onClick={handleSubmit}
              disabled={loading}
              className="flex items-center space-x-2 px-6 py-3 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50"
            >
              <Save className="w-5 h-5" />
              <span>{loading ? '저장 중...' : '사용량 저장'}</span>
            </button>
          </div>
        )}
      </div>

      {/* 오늘 사용 내역 */}
      <div className="bg-white rounded-xl shadow-md p-6">
        <h3 className="text-lg font-bold text-gray-800 mb-4">{usageDate} 사용 내역</h3>
        {todayUsage.length === 0 ? (
          <div className="text-center py-8 text-gray-500">해당 일자의 사용 내역이 없습니다.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-2 text-left">물품코드</th>
                  <th className="px-4 py-2 text-left">물품명</th>
                  <th className="px-4 py-2 text-left">부서</th>
                  <th className="px-4 py-2 text-right">수량</th>
                  <th className="px-4 py-2 text-left">담당자</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {todayUsage.map(u => (
                  <tr key={u.id} className="hover:bg-gray-50">
                    <td className="px-4 py-2 font-mono text-red-600">{u.products?.code}</td>
                    <td className="px-4 py-2">{u.products?.name}</td>
                    <td className="px-4 py-2">{u.department}</td>
                    <td className="px-4 py-2 text-right font-bold">{u.quantity}</td>
                    <td className="px-4 py-2">{u.staff_name}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* 물품 검색 모달 */}
      {showSearch && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-lg max-h-[80vh] overflow-hidden">
            <div className="p-4 border-b flex items-center justify-between">
              <h4 className="font-bold">물품 검색</h4>
              <button onClick={() => { setShowSearch(false); setSearchTerm(''); }} className="text-gray-400 hover:text-gray-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 border-b">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="물품코드 또는 물품명 검색"
                  className="w-full pl-10 pr-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
                  autoFocus
                />
              </div>
            </div>
            <div className="overflow-y-auto max-h-96">
              {filteredProducts.map(p => (
                <button
                  key={p.id}
                  onClick={() => selectProduct(p)}
                  className="w-full px-4 py-3 text-left hover:bg-gray-50 border-b flex justify-between items-center"
                >
                  <div>
                    <span className="font-mono text-red-600">{p.code}</span>
                    <span className="ml-2">{p.name}</span>
                  </div>
                  <span className="text-sm text-gray-500">재고: {p.current_stock}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
