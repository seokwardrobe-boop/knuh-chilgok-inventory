'use client'

import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { FileText, Download, Calendar, TrendingDown, Package, AlertTriangle } from 'lucide-react'

export default function Reports() {
  const [reportType, setReportType] = useState('inventory')
  const [dateRange, setDateRange] = useState({
    start: new Date(new Date().setDate(1)).toISOString().split('T')[0],
    end: new Date().toISOString().split('T')[0]
  })
  const [reportData, setReportData] = useState<any>(null)
  const [loading, setLoading] = useState(false)

  const generateReport = async () => {
    setLoading(true)
    try {
      switch (reportType) {
        case 'inventory': await generateInventoryReport(); break
        case 'usage': await generateUsageReport(); break
        case 'shortage': await generateShortageReport(); break
        case 'vendor': await generateVendorReport(); break
      }
    } catch (error) {
      console.error('리포트 생성 오류:', error)
    } finally {
      setLoading(false)
    }
  }

  const generateInventoryReport = async () => {
    const { data: products } = await supabase.from('products').select('*, vendors(name)').order('code')
    const summary = {
      total: products?.length || 0,
      shortage: products?.filter(p => p.status === 'shortage').length || 0,
      normal: products?.filter(p => p.status === 'normal').length || 0,
      excess: products?.filter(p => p.status === 'excess').length || 0,
    }
    setReportData({ type: 'inventory', title: '재고 현황 리포트', date: new Date().toLocaleDateString('ko-KR'), summary, items: products })
  }

  const generateUsageReport = async () => {
    const { data: usage } = await supabase
      .from('daily_usage')
      .select('*, products(code, name)')
      .gte('usage_date', dateRange.start)
      .lte('usage_date', dateRange.end)
      .order('usage_date', { ascending: false })

    const byDepartment: Record<string, { count: number; quantity: number }> = {}
    usage?.forEach(u => {
      if (!byDepartment[u.department]) byDepartment[u.department] = { count: 0, quantity: 0 }
      byDepartment[u.department].count++
      byDepartment[u.department].quantity += u.quantity
    })

    setReportData({
      type: 'usage',
      title: '사용량 리포트',
      dateRange,
      summary: {
        totalRecords: usage?.length || 0,
        totalQuantity: usage?.reduce((sum, u) => sum + u.quantity, 0) || 0,
      },
      byDepartment,
      items: usage
    })
  }

  const generateShortageReport = async () => {
    const { data: shortage } = await supabase
      .from('products')
      .select('*, vendors(name, contact_person, phone)')
      .eq('status', 'shortage')
      .order('current_stock')

    setReportData({
      type: 'shortage',
      title: '재고 부족 리포트',
      date: new Date().toLocaleDateString('ko-KR'),
      summary: {
        totalShortage: shortage?.length || 0,
        totalNeeded: shortage?.reduce((sum, p) => sum + (p.safety_stock - p.current_stock), 0) || 0,
      },
      items: shortage
    })
  }

  const generateVendorReport = async () => {
    const { data: vendors } = await supabase.from('vendors').select('*').order('name')
    const vendorStats = await Promise.all(
      (vendors || []).map(async (v) => {
        const { count: productCount } = await supabase.from('products').select('*', { count: 'exact', head: true }).eq('vendor_id', v.id)
        const { count: pendingOrders } = await supabase.from('order_requests').select('*', { count: 'exact', head: true }).eq('vendor_id', v.id).eq('status', 'pending')
        return { ...v, productCount: productCount || 0, pendingOrders: pendingOrders || 0 }
      })
    )
    setReportData({
      type: 'vendor',
      title: '거래처별 현황 리포트',
      date: new Date().toLocaleDateString('ko-KR'),
      summary: {
        totalVendors: vendors?.length || 0,
        totalProducts: vendorStats.reduce((sum, v) => sum + v.productCount, 0),
        totalPendingOrders: vendorStats.reduce((sum, v) => sum + v.pendingOrders, 0)
      },
      items: vendorStats
    })
  }

  const exportCSV = () => {
    if (!reportData) return
    let csv = '', filename = ''

    if (reportData.type === 'inventory') {
      csv = '물품코드,물품명,규격,거래처,현재고,안전재고,최대재고,상태\n'
      reportData.items.forEach((i: any) => {
        csv += `${i.code},${i.name},${i.spec},${i.vendors?.name},${i.current_stock},${i.safety_stock},${i.max_stock},${i.status === 'shortage' ? '부족' : i.status === 'normal' ? '정상' : '과다'}\n`
      })
      filename = `재고현황_${reportData.date}.csv`
    } else if (reportData.type === 'shortage') {
      csv = '물품코드,물품명,현재고,안전재고,부족량,거래처,담당자,연락처\n'
      reportData.items.forEach((i: any) => {
        csv += `${i.code},${i.name},${i.current_stock},${i.safety_stock},${i.safety_stock - i.current_stock},${i.vendors?.name},${i.vendors?.contact_person},${i.vendors?.phone}\n`
      })
      filename = `재고부족_${reportData.date}.csv`
    } else if (reportData.type === 'usage') {
      csv = '일자,물품코드,물품명,부서,수량,담당자\n'
      reportData.items.forEach((i: any) => {
        csv += `${i.usage_date},${i.products?.code},${i.products?.name},${i.department},${i.quantity},${i.staff_name}\n`
      })
      filename = `사용량_${dateRange.start}_${dateRange.end}.csv`
    } else if (reportData.type === 'vendor') {
      csv = '거래처명,담당자,연락처,이메일,물품수,대기발주\n'
      reportData.items.forEach((i: any) => {
        csv += `${i.name},${i.contact_person},${i.phone},${i.email},${i.productCount},${i.pendingOrders}\n`
      })
      filename = `거래처현황_${reportData.date}.csv`
    }

    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' })
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = filename
    link.click()
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-gray-800">리포트</h2>
        <p className="text-sm text-gray-500">재고 현황 및 사용량 통계를 확인하고 다운로드합니다.</p>
      </div>

      {/* 리포트 유형 선택 */}
      <div className="bg-white rounded-xl shadow-md p-6">
        <h3 className="text-lg font-bold text-gray-800 mb-4">리포트 유형</h3>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { id: 'inventory', icon: Package, label: '재고 현황' },
            { id: 'usage', icon: TrendingDown, label: '사용량' },
            { id: 'shortage', icon: AlertTriangle, label: '재고 부족' },
            { id: 'vendor', icon: FileText, label: '거래처별' },
          ].map(item => (
            <button
              key={item.id}
              onClick={() => setReportType(item.id)}
              className={`p-4 rounded-lg border-2 transition-colors ${reportType === item.id ? 'border-red-600 bg-red-50' : 'border-gray-200 hover:border-gray-300'}`}
            >
              <item.icon className={`w-8 h-8 mx-auto mb-2 ${reportType === item.id ? 'text-red-600' : 'text-gray-400'}`} />
              <p className="font-medium text-sm">{item.label}</p>
            </button>
          ))}
        </div>

        {reportType === 'usage' && (
          <div className="mt-4 flex items-center space-x-4">
            <Calendar className="w-5 h-5 text-gray-400" />
            <input type="date" value={dateRange.start} onChange={(e) => setDateRange({ ...dateRange, start: e.target.value })}
              className="px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500" />
            <span>~</span>
            <input type="date" value={dateRange.end} onChange={(e) => setDateRange({ ...dateRange, end: e.target.value })}
              className="px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500" />
          </div>
        )}

        <div className="mt-6">
          <button onClick={generateReport} disabled={loading}
            className="px-6 py-3 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50">
            {loading ? '생성 중...' : '리포트 생성'}
          </button>
        </div>
      </div>

      {/* 결과 */}
      {reportData && (
        <div className="bg-white rounded-xl shadow-md p-6">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-lg font-bold text-gray-800">{reportData.title}</h3>
            <button onClick={exportCSV} className="flex items-center space-x-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700">
              <Download className="w-4 h-4" />
              <span>CSV 다운로드</span>
            </button>
          </div>

          {/* 요약 */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            {reportData.type === 'inventory' && (
              <>
                <div className="p-4 bg-gray-50 rounded-lg"><p className="text-sm text-gray-500">전체 품목</p><p className="text-2xl font-bold">{reportData.summary.total}</p></div>
                <div className="p-4 bg-red-50 rounded-lg"><p className="text-sm text-red-600">부족</p><p className="text-2xl font-bold text-red-600">{reportData.summary.shortage}</p></div>
                <div className="p-4 bg-green-50 rounded-lg"><p className="text-sm text-green-600">정상</p><p className="text-2xl font-bold text-green-600">{reportData.summary.normal}</p></div>
                <div className="p-4 bg-yellow-50 rounded-lg"><p className="text-sm text-yellow-600">과다</p><p className="text-2xl font-bold text-yellow-600">{reportData.summary.excess}</p></div>
              </>
            )}
            {reportData.type === 'usage' && (
              <>
                <div className="p-4 bg-gray-50 rounded-lg"><p className="text-sm text-gray-500">총 건수</p><p className="text-2xl font-bold">{reportData.summary.totalRecords}</p></div>
                <div className="p-4 bg-blue-50 rounded-lg col-span-1 lg:col-span-3"><p className="text-sm text-blue-600">총 사용 수량</p><p className="text-2xl font-bold text-blue-600">{reportData.summary.totalQuantity.toLocaleString()}</p></div>
              </>
            )}
            {reportData.type === 'shortage' && (
              <>
                <div className="p-4 bg-red-50 rounded-lg"><p className="text-sm text-red-600">부족 품목</p><p className="text-2xl font-bold text-red-600">{reportData.summary.totalShortage}</p></div>
                <div className="p-4 bg-yellow-50 rounded-lg col-span-1 lg:col-span-3"><p className="text-sm text-yellow-600">필요 수량 합계</p><p className="text-2xl font-bold text-yellow-600">{reportData.summary.totalNeeded.toLocaleString()}</p></div>
              </>
            )}
            {reportData.type === 'vendor' && (
              <>
                <div className="p-4 bg-gray-50 rounded-lg"><p className="text-sm text-gray-500">거래처 수</p><p className="text-2xl font-bold">{reportData.summary.totalVendors}</p></div>
                <div className="p-4 bg-blue-50 rounded-lg"><p className="text-sm text-blue-600">전체 물품</p><p className="text-2xl font-bold text-blue-600">{reportData.summary.totalProducts}</p></div>
                <div className="p-4 bg-yellow-50 rounded-lg col-span-2"><p className="text-sm text-yellow-600">대기 발주</p><p className="text-2xl font-bold text-yellow-600">{reportData.summary.totalPendingOrders}</p></div>
              </>
            )}
          </div>

          {/* 데이터 테이블 */}
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50">
                {reportData.type === 'inventory' && (
                  <tr>
                    <th className="px-4 py-2 text-left">물품코드</th>
                    <th className="px-4 py-2 text-left">물품명</th>
                    <th className="px-4 py-2 text-left">거래처</th>
                    <th className="px-4 py-2 text-right">현재고</th>
                    <th className="px-4 py-2 text-right">안전재고</th>
                    <th className="px-4 py-2 text-center">상태</th>
                  </tr>
                )}
                {reportData.type === 'shortage' && (
                  <tr>
                    <th className="px-4 py-2 text-left">물품코드</th>
                    <th className="px-4 py-2 text-left">물품명</th>
                    <th className="px-4 py-2 text-right">현재고</th>
                    <th className="px-4 py-2 text-right">안전재고</th>
                    <th className="px-4 py-2 text-right">부족량</th>
                    <th className="px-4 py-2 text-left">거래처</th>
                  </tr>
                )}
                {reportData.type === 'vendor' && (
                  <tr>
                    <th className="px-4 py-2 text-left">거래처명</th>
                    <th className="px-4 py-2 text-left">담당자</th>
                    <th className="px-4 py-2 text-left">연락처</th>
                    <th className="px-4 py-2 text-right">물품 수</th>
                    <th className="px-4 py-2 text-right">대기 발주</th>
                  </tr>
                )}
              </thead>
              <tbody className="divide-y">
                {reportData.items?.slice(0, 20).map((item: any, idx: number) => (
                  <tr key={idx} className="hover:bg-gray-50">
                    {reportData.type === 'inventory' && (
                      <>
                        <td className="px-4 py-2 font-mono text-red-600">{item.code}</td>
                        <td className="px-4 py-2">{item.name}</td>
                        <td className="px-4 py-2">{item.vendors?.name}</td>
                        <td className="px-4 py-2 text-right">{item.current_stock}</td>
                        <td className="px-4 py-2 text-right">{item.safety_stock}</td>
                        <td className="px-4 py-2 text-center">
                          <span className={`px-2 py-1 text-xs rounded-full ${item.status === 'shortage' ? 'bg-red-100 text-red-700' : item.status === 'normal' ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'}`}>
                            {item.status === 'shortage' ? '부족' : item.status === 'normal' ? '정상' : '과다'}
                          </span>
                        </td>
                      </>
                    )}
                    {reportData.type === 'shortage' && (
                      <>
                        <td className="px-4 py-2 font-mono text-red-600">{item.code}</td>
                        <td className="px-4 py-2">{item.name}</td>
                        <td className="px-4 py-2 text-right text-red-600 font-bold">{item.current_stock}</td>
                        <td className="px-4 py-2 text-right">{item.safety_stock}</td>
                        <td className="px-4 py-2 text-right text-red-600">{item.safety_stock - item.current_stock}</td>
                        <td className="px-4 py-2">{item.vendors?.name}</td>
                      </>
                    )}
                    {reportData.type === 'vendor' && (
                      <>
                        <td className="px-4 py-2 font-medium">{item.name}</td>
                        <td className="px-4 py-2">{item.contact_person}</td>
                        <td className="px-4 py-2">{item.phone}</td>
                        <td className="px-4 py-2 text-right">{item.productCount}</td>
                        <td className="px-4 py-2 text-right">{item.pendingOrders}</td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
            {reportData.items?.length > 20 && (
              <div className="p-4 text-center text-gray-500 text-sm">
                총 {reportData.items.length}개 중 20개 표시 (전체는 CSV 다운로드)
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
