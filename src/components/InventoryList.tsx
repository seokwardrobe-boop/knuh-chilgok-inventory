'use client'

import { useState, useEffect, useRef } from 'react'
import { supabase } from '@/lib/supabase'
import { Search, RefreshCw, Download, ShoppingCart, Upload, X, FileSpreadsheet, AlertCircle, CheckCircle } from 'lucide-react'
import * as XLSX from 'xlsx'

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

  // 엑셀 업로드
  const [showUploadModal, setShowUploadModal] = useState(false)
  const [uploadData, setUploadData] = useState<any[]>([])
  const [uploadErrors, setUploadErrors] = useState<string[]>([])
  const [uploading, setUploading] = useState(false)
  const [uploadSuccess, setUploadSuccess] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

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

  // 엑셀 템플릿 다운로드
  const downloadTemplate = () => {
    const templateData = [
      {
        '물품코드': 'M001',
        '물품명': '일회용주사기 3ml',
        '규격': '3ml/개',
        '거래처명': '대한의료',
        '현재고': 100,
        '안전재고': 50,
        '최대재고': 500
      },
      {
        '물품코드': 'M002',
        '물품명': '멸균거즈',
        '규격': '4x4인치',
        '거래처명': '메디팜',
        '현재고': 200,
        '안전재고': 100,
        '최대재고': 1000
      }
    ]

    const ws = XLSX.utils.json_to_sheet(templateData)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, '재고목록')
    
    // 열 너비 설정
    ws['!cols'] = [
      { wch: 12 }, // 물품코드
      { wch: 25 }, // 물품명
      { wch: 15 }, // 규격
      { wch: 15 }, // 거래처명
      { wch: 10 }, // 현재고
      { wch: 10 }, // 안전재고
      { wch: 10 }, // 최대재고
    ]
    
    XLSX.writeFile(wb, '재고_업로드_양식.xlsx')
  }

  // 엑셀 파일 읽기
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    setUploadErrors([])
    setUploadData([])
    setUploadSuccess(false)

    const reader = new FileReader()
    reader.onload = (event) => {
      try {
        const data = event.target?.result
        const workbook = XLSX.read(data, { type: 'binary' })
        const sheetName = workbook.SheetNames[0]
        const sheet = workbook.Sheets[sheetName]
        const jsonData = XLSX.utils.sheet_to_json(sheet)

        if (jsonData.length === 0) {
          setUploadErrors(['엑셀 파일에 데이터가 없습니다.'])
          return
        }

        // 데이터 검증
        const errors: string[] = []
        const validData: any[] = []

        jsonData.forEach((row: any, index: number) => {
          const rowNum = index + 2 // 헤더 제외

          if (!row['물품코드']) {
            errors.push(`${rowNum}행: 물품코드가 없습니다.`)
            return
          }
          if (!row['물품명']) {
            errors.push(`${rowNum}행: 물품명이 없습니다.`)
            return
          }

          validData.push({
            code: String(row['물품코드']).trim(),
            name: String(row['물품명']).trim(),
            spec: row['규격'] ? String(row['규격']).trim() : '',
            vendor_name: row['거래처명'] ? String(row['거래처명']).trim() : '',
            current_stock: parseInt(row['현재고']) || 0,
            safety_stock: parseInt(row['안전재고']) || 0,
            max_stock: parseInt(row['최대재고']) || 0
          })
        })

        if (errors.length > 0) {
          setUploadErrors(errors.slice(0, 10)) // 최대 10개 오류만 표시
          if (errors.length > 10) {
            setUploadErrors([...errors.slice(0, 10), `... 외 ${errors.length - 10}개 오류`])
          }
        }

        setUploadData(validData)
      } catch (error) {
        console.error('파일 읽기 오류:', error)
        setUploadErrors(['엑셀 파일을 읽을 수 없습니다. 올바른 형식인지 확인해주세요.'])
      }
    }
    reader.readAsBinaryString(file)
  }

  // 엑셀 데이터 저장
  const handleUploadSubmit = async () => {
    if (uploadData.length === 0) return

    setUploading(true)
    setUploadErrors([])

    try {
      const errors: string[] = []
      let successCount = 0

      for (const item of uploadData) {
        // 거래처 찾기 또는 생성
        let vendorId = null
        if (item.vendor_name) {
          const { data: existingVendor } = await supabase
            .from('vendors')
            .select('id')
            .eq('name', item.vendor_name)
            .single()

          if (existingVendor) {
            vendorId = existingVendor.id
          } else {
            // 거래처 새로 생성
            const { data: newVendor, error: vendorError } = await supabase
              .from('vendors')
              .insert({ name: item.vendor_name })
              .select('id')
              .single()

            if (newVendor) {
              vendorId = newVendor.id
            }
          }
        }

        // 재고 상태 계산
        let status = 'normal'
        if (item.current_stock < item.safety_stock) status = 'shortage'
        else if (item.current_stock > item.max_stock) status = 'excess'

        // 기존 물품 확인
        const { data: existingProduct } = await supabase
          .from('products')
          .select('id')
          .eq('code', item.code)
          .single()

        if (existingProduct) {
          // 업데이트
          const { error } = await supabase
            .from('products')
            .update({
              name: item.name,
              spec: item.spec,
              vendor_id: vendorId,
              current_stock: item.current_stock,
              safety_stock: item.safety_stock,
              max_stock: item.max_stock,
              status,
              updated_at: new Date().toISOString()
            })
            .eq('id', existingProduct.id)

          if (error) {
            errors.push(`${item.code}: 업데이트 실패`)
          } else {
            successCount++
          }
        } else {
          // 새로 추가
          const { error } = await supabase
            .from('products')
            .insert({
              code: item.code,
              name: item.name,
              spec: item.spec,
              vendor_id: vendorId,
              current_stock: item.current_stock,
              safety_stock: item.safety_stock,
              max_stock: item.max_stock,
              status
            })

          if (error) {
            errors.push(`${item.code}: 추가 실패`)
          } else {
            successCount++
          }
        }
      }

      if (errors.length > 0) {
        setUploadErrors(errors)
      }

      if (successCount > 0) {
        setUploadSuccess(true)
        fetchProducts()
        fetchVendors()
        alert(`${successCount}개 물품이 성공적으로 처리되었습니다.`)
      }

    } catch (error) {
      console.error('업로드 오류:', error)
      setUploadErrors(['업로드 중 오류가 발생했습니다.'])
    } finally {
      setUploading(false)
    }
  }

  // 모달 닫기 및 초기화
  const closeUploadModal = () => {
    setShowUploadModal(false)
    setUploadData([])
    setUploadErrors([])
    setUploadSuccess(false)
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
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
          {isAdmin && (
            <button 
              onClick={() => setShowUploadModal(true)} 
              className="flex items-center space-x-1 px-3 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
            >
              <Upload className="w-4 h-4" />
              <span className="hidden sm:inline">엑셀 업로드</span>
            </button>
          )}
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

      {/* 엑셀 업로드 모달 */}
      {showUploadModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl max-h-[90vh] overflow-hidden">
            <div className="p-6 border-b flex items-center justify-between">
              <h3 className="text-lg font-bold flex items-center space-x-2">
                <FileSpreadsheet className="w-5 h-5 text-green-600" />
                <span>엑셀 파일로 재고 업로드</span>
              </h3>
              <button onClick={closeUploadModal} className="text-gray-400 hover:text-gray-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <div className="p-6 space-y-4 overflow-y-auto max-h-[60vh]">
              {/* 안내 */}
              <div className="bg-blue-50 p-4 rounded-lg">
                <h4 className="font-bold text-blue-800 mb-2">📋 업로드 안내</h4>
                <ul className="text-sm text-blue-700 space-y-1">
                  <li>• 엑셀 파일(.xlsx, .xls)을 업로드하여 재고를 일괄 등록/수정합니다.</li>
                  <li>• <strong>물품코드</strong>가 동일한 항목은 자동으로 업데이트됩니다.</li>
                  <li>• 새로운 물품코드는 신규 등록됩니다.</li>
                  <li>• 거래처명이 없으면 자동으로 생성됩니다.</li>
                </ul>
              </div>

              {/* 템플릿 다운로드 */}
              <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                <div>
                  <p className="font-medium">📥 양식 다운로드</p>
                  <p className="text-sm text-gray-500">엑셀 업로드 양식을 다운로드하세요.</p>
                </div>
                <button
                  onClick={downloadTemplate}
                  className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 flex items-center space-x-2"
                >
                  <Download className="w-4 h-4" />
                  <span>양식 다운로드</span>
                </button>
              </div>

              {/* 파일 선택 */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">파일 선택</label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx,.xls"
                  onChange={handleFileUpload}
                  className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* 오류 표시 */}
              {uploadErrors.length > 0 && (
                <div className="bg-red-50 p-4 rounded-lg">
                  <div className="flex items-center space-x-2 text-red-700 mb-2">
                    <AlertCircle className="w-5 h-5" />
                    <span className="font-bold">오류가 발견되었습니다</span>
                  </div>
                  <ul className="text-sm text-red-600 space-y-1">
                    {uploadErrors.map((err, idx) => (
                      <li key={idx}>• {err}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* 미리보기 */}
              {uploadData.length > 0 && (
                <div>
                  <div className="flex items-center space-x-2 mb-2">
                    <CheckCircle className="w-5 h-5 text-green-600" />
                    <span className="font-medium">미리보기 ({uploadData.length}건)</span>
                  </div>
                  <div className="overflow-x-auto border rounded-lg">
                    <table className="w-full text-sm">
                      <thead className="bg-gray-100">
                        <tr>
                          <th className="px-3 py-2 text-left">물품코드</th>
                          <th className="px-3 py-2 text-left">물품명</th>
                          <th className="px-3 py-2 text-left">규격</th>
                          <th className="px-3 py-2 text-left">거래처</th>
                          <th className="px-3 py-2 text-right">현재고</th>
                          <th className="px-3 py-2 text-right">안전재고</th>
                          <th className="px-3 py-2 text-right">최대재고</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {uploadData.slice(0, 10).map((item, idx) => (
                          <tr key={idx} className="hover:bg-gray-50">
                            <td className="px-3 py-2 font-mono text-red-600">{item.code}</td>
                            <td className="px-3 py-2">{item.name}</td>
                            <td className="px-3 py-2">{item.spec}</td>
                            <td className="px-3 py-2">{item.vendor_name}</td>
                            <td className="px-3 py-2 text-right">{item.current_stock}</td>
                            <td className="px-3 py-2 text-right">{item.safety_stock}</td>
                            <td className="px-3 py-2 text-right">{item.max_stock}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {uploadData.length > 10 && (
                      <div className="p-2 text-center text-gray-500 text-sm bg-gray-50">
                        ... 외 {uploadData.length - 10}건
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="p-6 border-t flex justify-end space-x-3">
              <button onClick={closeUploadModal} className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg">
                취소
              </button>
              <button
                onClick={handleUploadSubmit}
                disabled={uploadData.length === 0 || uploading}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center space-x-2"
              >
                {uploading ? (
                  <>
                    <div className="w-4 h-4 spinner"></div>
                    <span>처리 중...</span>
                  </>
                ) : (
                  <>
                    <Upload className="w-4 h-4" />
                    <span>업로드 ({uploadData.length}건)</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
