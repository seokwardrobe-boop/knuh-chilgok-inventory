'use client'

import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { Search, RefreshCw, Download, ShoppingCart, Filter } from 'lucide-react'

interface InventoryListProps {
  userProfile: any
}

export default function InventoryList({ userProfile }: InventoryListProps) {
  const [products, setProducts] = useState<any[]>([])
  const [vendors, setVendors] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [filterVendor, setFilterVendor] = useState('')
  const [filterStatus, setFilterStatus] = useState('')
  
  // 발주 모달
  const [showOrderModal, setShowOrderModal] = useState(false)
  const [selectedProduct, setSelectedProduct] = useState<any>(null)
  const [orderQuantity, setOrderQuantity] = useState(0)

  const isAdmin = userProfile?.role === 'admin' || userProfile?.role === 'staff'

  useEffect(() => {
    fetchProducts()
    fetchVendors()
  }, [filterVendor, filterStatus])

  const fetchProducts = async () => {
    setLoading(true)
    try {
      let query = supabase
        .from('products')
        .select('*, vendors(name)')
        .order('code')

      if (filterVendor) query = query.eq('vendor_id', filterVendor)
      if (filterStatus) query = query.eq('status', filterStatus)
      if (userProfile?.role === 'vendor' && userProfile?.vendor_id) {
        query = query.eq('vendor_id', userProfile.vendor_id)
      }

      const { data, error } = await query
      if (error) throw error

      setProducts(data?.map(p => ({ ...p, vendor_name: p.vendors?.name })) || [])
    } catch (error) {
      console.error('물품 조회 오류:', error)
    } finally {
      setLoading(false)
    }
  }

  const fetchVendors = async () => {
    const { data } = await supabase.from('vendors').select('id, name').order('name')
    setVendors(data || [])
  }

  // 검색 필터링
  const filteredProducts = products.filter(p => {
    if (!searchTerm) return true
    const term = searchTerm.toLowerCase()
    return p.code?.toLowerCase().includes(term) ||
           p.name?.toLowerCase().includes(term) ||
           p.vendor_name?.toLowerCase().includes(term)
  })

  // 상태 뱃지
  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'shortage':
        return <span className="badge-shortage">부족</span>
      case 'normal':
        return <span className="badge-normal">정상</span>
      case 'excess':
        return <span className="badge-excess">과다</span>
      default:
        return null
    }
  }

  // 발주 요청
  const handleOrderRequest = async () => {
    if (!selectedProduct || orderQuantity <= 0) return

    try {
      const { error } = await supabase.from('order_requests').insert({
        product_id: selectedProduct.id,
        vendor_id: selectedProduct.vendor_id,
        request_quantity: orderQuantity,
        current_stock: selectedProduct.current_stock,
        status: 'pending',
        requested_by: userProfile?.name || 'Unknown',
        requested_at: new Date().toISOString()
      })

      if (error) throw error

      alert('발주 요청이 등록되었습니다.')
      setShowOrderModal(false)
      setSelectedProduct(null)
      setOrderQuantity(0)
    } catch (error) {
      console.error('발주 요청 오류:', error)
      alert('발주 요청에 실패했습니다.')
    }
  }

  // CSV 다운로드
  const exportCSV = () => {
    const headers = ['물품코드', '물품명', '규격', '거래처', '현재고', '안전재고', '최대재고', '상태']
    const rows = filteredProducts.map(p => [
      p.code, p.name, p.spec, p.vendor_name, p.current_stock, p.safety_stock, p.max_stock,
      p.status === 'shortage' ? '부족' : p.status === 'normal' ? '정상' : '과다'
    ])

    const csv = [headers, ...rows].map(r => r.join(',')).join('\n')
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' })
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = `재고현황_${new Date().toISOString().split('T')[0]}.csv`
    link.click()
  }

  return (
    <div className="space-y-4">
      {/* 헤더 */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-gray-800">재고 현황</h2>
          <p className="text-sm text-gray-500">진료재료 및 수술재료 재고를 조회합니다.</p>
        </div>
        <div className="flex items-center space-x-2">
          <button onClick={fetchProducts} className="p-2 text-gray-600 hover:bg-gray-100 rounded-lg" title="새로고침">
            <RefreshCw className="w-5 h-5" />
          </button>
          <button onClick={exportCSV} className="flex items-center space-x-1 px-3 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700">
            <Download className="w-4 h-4" />
            <span className="hidden sm:inline">내보내기</span>
          </button>
        </div>
      </div>

      {/* 검색 & 필터 */}
      <div className="bg-white rounded-xl shadow-md p-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="text"
              placeholder="물품코드, 물품명, 거래처 검색"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
            />
          </div>
          <select
            value={filterVendor}
            onChange={(e) => setFilterVendor(e.target.value)}
            className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
          >
            <option value="">전체 거래처</option>
            {vendors.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}
          </select>
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
          >
            <option value="">전체 상태</option>
            <option value="shortage">재고 부족</option>
            <option value="normal">정상</option>
            <option value="excess">과다</option>
          </select>
        </div>
      </div>

      {/* 테이블 */}
      <div className="bg-white rounded-xl shadow-md overflow-hidden">
        {loading ? (
          <div className="p-8 text-center">
            <div className="w-8 h-8 spinner mx-auto"></div>
            <p className="mt-2 text-gray-500">로딩 중...</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-red-600 text-white">
                <tr>
                  <th className="px-4 py-3 text-left">물품코드</th>
                  <th className="px-4 py-3 text-left">물품명</th>
                  <th className="px-4 py-3 text-left hidden md:table-cell">규격</th>
                  <th className="px-4 py-3 text-left hidden lg:table-cell">거래처</th>
                  <th className="px-4 py-3 text-right">현재고</th>
                  <th className="px-4 py-3 text-right hidden sm:table-cell">안전재고</th>
                  <th className="px-4 py-3 text-center">상태</th>
                  {isAdmin && <th className="px-4 py-3 text-center">발주</th>}
                </tr>
              </thead>
              <tbody className="divide-y">
                {filteredProducts.map((p, idx) => (
                  <tr key={p.id} className={idx % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                    <td className="px-4 py-3 font-mono text-red-600">{p.code}</td>
                    <td className="px-4 py-3 font-medium">{p.name}</td>
                    <td className="px-4 py-3 text-gray-600 hidden md:table-cell">{p.spec}</td>
                    <td className="px-4 py-3 text-gray-600 hidden lg:table-cell">{p.vendor_name}</td>
                    <td className={`px-4 py-3 text-right font-bold ${p.status === 'shortage' ? 'text-red-600' : ''}`}>
                      {p.current_stock?.toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-right text-gray-600 hidden sm:table-cell">
                      {p.safety_stock?.toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-center">{getStatusBadge(p.status)}</td>
                    {isAdmin && (
                      <td className="px-4 py-3 text-center">
                        <button
                          onClick={() => {
                            setSelectedProduct(p)
                            setOrderQuantity(Math.max(0, p.safety_stock - p.current_stock))
                            setShowOrderModal(true)
                          }}
                          className="p-1 text-red-600 hover:bg-red-50 rounded"
                          title="발주 요청"
                        >
                          <ShoppingCart className="w-5 h-5" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
            {filteredProducts.length === 0 && (
              <div className="p-8 text-center text-gray-500">검색 결과가 없습니다.</div>
            )}
          </div>
        )}
      </div>

      {/* 발주 요청 모달 */}
      {showOrderModal && selectedProduct && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md">
            <div className="p-6 border-b">
              <h3 className="text-lg font-bold">발주 요청</h3>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm text-gray-500 mb-1">물품</label>
                <p className="font-medium">{selectedProduct.name} ({selectedProduct.code})</p>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm text-gray-500 mb-1">현재고</label>
                  <p className="font-bold text-red-600">{selectedProduct.current_stock}</p>
                </div>
                <div>
                  <label className="block text-sm text-gray-500 mb-1">안전재고</label>
                  <p>{selectedProduct.safety_stock}</p>
                </div>
              </div>
              <div>
                <label className="block text-sm text-gray-500 mb-1">발주 수량</label>
                <input
                  type="number"
                  value={orderQuantity}
                  onChange={(e) => setOrderQuantity(parseInt(e.target.value) || 0)}
                  min="1"
                  className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
                />
              </div>
            </div>
            <div className="p-6 border-t flex justify-end space-x-3">
              <button onClick={() => setShowOrderModal(false)} className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg">
                취소
              </button>
              <button onClick={handleOrderRequest} className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700">
                발주 요청
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
