'use client'

import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { Clock, CheckCircle, Truck, Package, XCircle, RefreshCw, Filter, Eye } from 'lucide-react'

interface OrderRequestsProps {
  userProfile: any
  onUpdate: () => void
}

export default function OrderRequests({ userProfile, onUpdate }: OrderRequestsProps) {
  const [orders, setOrders] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [filterStatus, setFilterStatus] = useState('')
  const [selectedOrder, setSelectedOrder] = useState<any>(null)
  const [showModal, setShowModal] = useState(false)

  const isAdmin = userProfile?.role === 'admin' || userProfile?.role === 'staff'
  const isVendor = userProfile?.role === 'vendor'

  useEffect(() => {
    fetchOrders()
  }, [filterStatus])

  const fetchOrders = async () => {
    setLoading(true)
    try {
      let query = supabase
        .from('order_requests')
        .select('*, products(code, name, spec), vendors(name, contact_person, phone)')
        .order('requested_at', { ascending: false })

      if (filterStatus) query = query.eq('status', filterStatus)
      if (isVendor && userProfile?.vendor_id) {
        query = query.eq('vendor_id', userProfile.vendor_id)
      }

      const { data, error } = await query
      if (error) throw error
      setOrders(data || [])
    } catch (error) {
      console.error('발주 조회 오류:', error)
    } finally {
      setLoading(false)
    }
  }

  const updateStatus = async (orderId: string, newStatus: string) => {
    try {
      const updateData: any = { status: newStatus }
      if (newStatus === 'confirmed') updateData.confirmed_at = new Date().toISOString()

      const { error } = await supabase.from('order_requests').update(updateData).eq('id', orderId)
      if (error) throw error

      if (newStatus === 'completed') {
        const order = orders.find(o => o.id === orderId)
        if (order) {
          const { data: product } = await supabase
            .from('products')
            .select('*')
            .eq('id', order.product_id)
            .single()

          if (product) {
            const newStock = product.current_stock + order.request_quantity
            let status = 'normal'
            if (newStock < product.safety_stock) status = 'shortage'
            else if (newStock > product.max_stock) status = 'excess'

            await supabase
              .from('products')
              .update({ 
                current_stock: newStock, 
                status,
                last_in_date: new Date().toISOString().split('T')[0]
              })
              .eq('id', order.product_id)

            await supabase.from('daily_inbound').insert({
              product_id: order.product_id,
              quantity: order.request_quantity,
              vendor_id: order.vendor_id,
              inbound_date: new Date().toISOString().split('T')[0]
            })
          }
        }
      }

      fetchOrders()
      onUpdate()
      alert('상태가 변경되었습니다.')
    } catch (error) {
      console.error('상태 변경 오류:', error)
      alert('상태 변경에 실패했습니다.')
    }
  }

  const getStatusBadge = (status: string) => {
    const config: Record<string, { icon: any; text: string; cls: string }> = {
      pending: { icon: Clock, text: '대기', cls: 'bg-yellow-100 text-yellow-700' },
      confirmed: { icon: CheckCircle, text: '확인', cls: 'bg-blue-100 text-blue-700' },
      shipped: { icon: Truck, text: '배송중', cls: 'bg-purple-100 text-purple-700' },
      completed: { icon: Package, text: '완료', cls: 'bg-green-100 text-green-700' },
      cancelled: { icon: XCircle, text: '취소', cls: 'bg-red-100 text-red-700' }
    }
    const badge = config[status] || config.pending
    const Icon = badge.icon
    return (
      <span className={`inline-flex items-center space-x-1 px-2 py-1 rounded-full text-xs font-bold ${badge.cls}`}>
        <Icon className="w-3 h-3" />
        <span>{badge.text}</span>
      </span>
    )
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('ko-KR', {
      year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit'
    })
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-gray-800">{isVendor ? '발주 요청 현황' : '발주 관리'}</h2>
          <p className="text-sm text-gray-500">
            {isVendor ? '요청된 발주를 확인하고 처리합니다.' : '재고 부족 품목의 발주 상태를 관리합니다.'}
          </p>
        </div>
        <button onClick={fetchOrders} className="p-2 text-gray-600 hover:bg-gray-100 rounded-lg">
          <RefreshCw className="w-5 h-5" />
        </button>
      </div>

      <div className="bg-white rounded-xl shadow-md p-4">
        <div className="flex items-center space-x-4">
          <Filter className="w-5 h-5 text-gray-400" />
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
          >
            <option value="">전체 상태</option>
            <option value="pending">대기</option>
            <option value="confirmed">확인</option>
            <option value="shipped">배송중</option>
            <option value="completed">완료</option>
            <option value="cancelled">취소</option>
          </select>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-md overflow-hidden">
        {loading ? (
          <div className="p-8 text-center">
            <div className="w-8 h-8 spinner mx-auto"></div>
            <p className="mt-2 text-gray-500">로딩 중...</p>
          </div>
        ) : orders.length === 0 ? (
          <div className="p-8 text-center text-gray-500">발주 요청이 없습니다.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-red-600 text-white">
                <tr>
                  <th className="px-4 py-3 text-left">요청일시</th>
                  <th className="px-4 py-3 text-left">물품</th>
                  <th className="px-4 py-3 text-left hidden md:table-cell">거래처</th>
                  <th className="px-4 py-3 text-right">요청수량</th>
                  <th className="px-4 py-3 text-center">상태</th>
                  <th className="px-4 py-3 text-center">액션</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {orders.map((order, idx) => (
                  <tr key={order.id} className={idx % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                    <td className="px-4 py-3 text-xs text-gray-600">{formatDate(order.requested_at)}</td>
                    <td className="px-4 py-3">
                      <span className="font-mono text-red-600">{order.products?.code}</span>
                      <br />
                      <span className="text-gray-600">{order.products?.name}</span>
                    </td>
                    <td className="px-4 py-3 hidden md:table-cell">{order.vendors?.name}</td>
                    <td className="px-4 py-3 text-right font-bold">{order.request_quantity?.toLocaleString()}</td>
                    <td className="px-4 py-3 text-center">{getStatusBadge(order.status)}</td>
                    <td className="px-4 py-3 text-center">
                      <div className="flex items-center justify-center space-x-1 flex-wrap gap-1">
                        <button
                          onClick={() => { setSelectedOrder(order); setShowModal(true); }}
                          className="p-1 text-gray-500 hover:bg-gray-100 rounded"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        {isVendor && order.status === 'pending' && (
                          <button onClick={() => updateStatus(order.id, 'confirmed')} className="px-2 py-1 bg-blue-500 text-white text-xs rounded">확인</button>
                        )}
                        {isVendor && order.status === 'confirmed' && (
                          <button onClick={() => updateStatus(order.id, 'shipped')} className="px-2 py-1 bg-purple-500 text-white text-xs rounded">배송</button>
                        )}
                        {isAdmin && order.status === 'shipped' && (
                          <button onClick={() => updateStatus(order.id, 'completed')} className="px-2 py-1 bg-green-500 text-white text-xs rounded">입고</button>
                        )}
                        {(isAdmin || isVendor) && ['pending', 'confirmed'].includes(order.status) && (
                          <button
                            onClick={() => { if (confirm('취소하시겠습니까?')) updateStatus(order.id, 'cancelled'); }}
                            className="px-2 py-1 bg-red-500 text-white text-xs rounded"
                          >취소</button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showModal && selectedOrder && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-lg">
            <div className="p-6 border-b"><h3 className="text-lg font-bold">발주 상세</h3></div>
            <div className="p-6 space-y-4 text-sm">
              <div className="grid grid-cols-2 gap-4">
                <div><p className="text-gray-500">물품코드</p><p className="font-mono">{selectedOrder.products?.code}</p></div>
                <div><p className="text-gray-500">상태</p>{getStatusBadge(selectedOrder.status)}</div>
              </div>
              <div><p className="text-gray-500">물품명</p><p>{selectedOrder.products?.name}</p></div>
              <div><p className="text-gray-500">규격</p><p>{selectedOrder.products?.spec}</p></div>
              <div className="grid grid-cols-2 gap-4">
                <div><p className="text-gray-500">요청수량</p><p className="font-bold text-lg">{selectedOrder.request_quantity?.toLocaleString()}</p></div>
                <div><p className="text-gray-500">요청당시 재고</p><p>{selectedOrder.current_stock?.toLocaleString()}</p></div>
              </div>
              <div>
                <p className="text-gray-500">거래처</p>
                <p>{selectedOrder.vendors?.name}</p>
                <p className="text-sm text-gray-400">{selectedOrder.vendors?.contact_person} / {selectedOrder.vendors?.phone}</p>
              </div>
              <div><p className="text-gray-500">요청자</p><p>{selectedOrder.requested_by}</p></div>
            </div>
            <div className="p-6 border-t flex justify-end">
              <button onClick={() => setShowModal(false)} className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg">닫기</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
