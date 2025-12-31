'use client'

import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { 
  Building2, Package, TrendingDown, ShoppingCart, Users, 
  LogOut, Menu, X, Bell, Search, Plus, FileText,
  AlertTriangle, CheckCircle, Clock, BarChart3, Home
} from 'lucide-react'

import InventoryList from './InventoryList'
import DailyUsageForm from './DailyUsageForm'
import OrderRequests from './OrderRequests'
import VendorManagement from './VendorManagement'
import Reports from './Reports'

interface DashboardProps {
  user: any
  userProfile: any
  onLogout: () => void
}

export default function Dashboard({ user, userProfile, onLogout }: DashboardProps) {
  const [activeMenu, setActiveMenu] = useState('home')
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [stats, setStats] = useState({
    totalProducts: 0,
    shortageCount: 0,
    pendingOrders: 0,
    todayUsage: 0
  })
  const [shortageItems, setShortageItems] = useState<any[]>([])

  // 권한 확인
  const isAdmin = userProfile?.role === 'admin' || userProfile?.role === 'staff'
  const isVendor = userProfile?.role === 'vendor'

  useEffect(() => {
    fetchStats()
    fetchShortageItems()
  }, [])

  // 통계 조회
  const fetchStats = async () => {
    try {
      // 전체 물품 수
      const { count: totalProducts } = await supabase
        .from('products')
        .select('*', { count: 'exact', head: true })

      // 재고 부족 품목
      const { count: shortageCount } = await supabase
        .from('products')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'shortage')

      // 대기 중인 발주
      const { count: pendingOrders } = await supabase
        .from('order_requests')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'pending')

      // 오늘 사용량
      const today = new Date().toISOString().split('T')[0]
      const { data: todayData } = await supabase
        .from('daily_usage')
        .select('quantity')
        .eq('usage_date', today)

      const todayUsage = todayData?.reduce((sum, item) => sum + item.quantity, 0) || 0

      setStats({
        totalProducts: totalProducts || 0,
        shortageCount: shortageCount || 0,
        pendingOrders: pendingOrders || 0,
        todayUsage
      })
    } catch (error) {
      console.error('통계 조회 오류:', error)
    }
  }

  // 재고 부족 품목 조회
  const fetchShortageItems = async () => {
    try {
      const { data } = await supabase
        .from('products')
        .select('*, vendors(name)')
        .eq('status', 'shortage')
        .order('current_stock', { ascending: true })
        .limit(10)

      setShortageItems(data || [])
    } catch (error) {
      console.error('부족 품목 조회 오류:', error)
    }
  }

  // 로그아웃
  const handleLogout = async () => {
    if (confirm('로그아웃 하시겠습니까?')) {
      await supabase.auth.signOut()
      onLogout()
    }
  }

  // 메뉴 항목
  const menuItems = isAdmin ? [
    { id: 'home', label: '홈', icon: Home },
    { id: 'inventory', label: '재고현황', icon: Package },
    { id: 'usage', label: '사용량 입력', icon: TrendingDown },
    { id: 'orders', label: '발주관리', icon: ShoppingCart },
    { id: 'vendors', label: '거래처관리', icon: Users },
    { id: 'reports', label: '리포트', icon: FileText },
  ] : [
    { id: 'home', label: '홈', icon: Home },
    { id: 'orders', label: '발주요청', icon: ShoppingCart },
    { id: 'inventory', label: '재고현황', icon: Package },
  ]

  return (
    <div className="min-h-screen bg-gray-100">
      
      {/* ===== 헤더 ===== */}
      <header className="bg-red-600 text-white shadow-lg fixed top-0 left-0 right-0 z-50">
        <div className="flex items-center justify-between px-4 py-3">
          
          {/* 로고 & 메뉴 토글 */}
          <div className="flex items-center space-x-3">
            <button 
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden p-2 hover:bg-red-700 rounded-lg transition"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
            
            <div className="flex items-center space-x-2">
              <Building2 className="w-8 h-8" />
              <div className="hidden sm:block">
                <h1 className="font-bold text-lg leading-tight">KNUH(칠곡)</h1>
                <p className="text-xs text-red-200">물류팀 (진료/수술재료)</p>
              </div>
              <div className="sm:hidden">
                <h1 className="font-bold">KNUH 물류팀</h1>
              </div>
            </div>
          </div>

          {/* 사용자 정보 & 로그아웃 */}
          <div className="flex items-center space-x-2">
            {/* 알림 배지 */}
            {stats.shortageCount > 0 && (
              <div className="hidden sm:flex items-center space-x-1 px-2 py-1 bg-yellow-500 text-yellow-900 rounded-full text-xs font-bold">
                <AlertTriangle className="w-3 h-3" />
                <span>부족 {stats.shortageCount}</span>
              </div>
            )}

            {/* 사용자 정보 */}
            <div className="hidden sm:flex items-center space-x-2 px-3 py-1 bg-red-700 rounded-lg">
              <div className="text-right">
                <p className="text-sm font-medium">{userProfile?.name}</p>
                <p className="text-xs text-red-200">
                  {userProfile?.role === 'admin' ? '관리자' : 
                   userProfile?.role === 'staff' ? '직원' : '거래처'}
                </p>
              </div>
            </div>

            {/* 로그아웃 */}
            <button 
              onClick={handleLogout}
              className="p-2 hover:bg-red-700 rounded-lg transition"
              title="로그아웃"
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {/* ===== 사이드바 (데스크톱) ===== */}
      <aside className="hidden lg:block fixed left-0 top-14 bottom-0 w-52 bg-white shadow-lg overflow-y-auto">
        <nav className="p-3 space-y-1">
          {menuItems.map(item => (
            <button
              key={item.id}
              onClick={() => setActiveMenu(item.id)}
              className={`w-full flex items-center space-x-3 px-4 py-3 rounded-lg transition-colors text-left ${
                activeMenu === item.id 
                  ? 'bg-red-600 text-white' 
                  : 'text-gray-700 hover:bg-gray-100'
              }`}
            >
              <item.icon className="w-5 h-5" />
              <span className="font-medium">{item.label}</span>
            </button>
          ))}
        </nav>

        {/* 사이드바 하단 정보 */}
        <div className="absolute bottom-0 left-0 right-0 p-4 border-t bg-gray-50">
          <p className="text-xs text-gray-500 text-center">
            칠곡경북대학교병원<br/>물류팀 재고관리
          </p>
        </div>
      </aside>

      {/* ===== 모바일 메뉴 ===== */}
      {mobileMenuOpen && (
        <div 
          className="lg:hidden fixed inset-0 z-40 bg-black bg-opacity-50"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div 
            className="fixed left-0 top-14 bottom-0 w-64 bg-white shadow-xl"
            onClick={e => e.stopPropagation()}
          >
            <nav className="p-3 space-y-1">
              {menuItems.map(item => (
                <button
                  key={item.id}
                  onClick={() => {
                    setActiveMenu(item.id)
                    setMobileMenuOpen(false)
                  }}
                  className={`w-full flex items-center space-x-3 px-4 py-3 rounded-lg transition-colors text-left ${
                    activeMenu === item.id 
                      ? 'bg-red-600 text-white' 
                      : 'text-gray-700 hover:bg-gray-100'
                  }`}
                >
                  <item.icon className="w-5 h-5" />
                  <span className="font-medium">{item.label}</span>
                </button>
              ))}
            </nav>
          </div>
        </div>
      )}

      {/* ===== 메인 콘텐츠 ===== */}
      <main className="lg:ml-52 pt-14 min-h-screen">
        <div className="p-4 lg:p-6">
          
          {/* 홈 화면 */}
          {activeMenu === 'home' && (
            <div className="space-y-6">
              
              {/* 환영 메시지 */}
              <div className="bg-white rounded-xl shadow-md p-6">
                <h2 className="text-xl font-bold text-gray-800">
                  안녕하세요, {userProfile?.name}님! 👋
                </h2>
                <p className="text-gray-600 mt-1">
                  KNUH(칠곡) 물류팀 진료/수술재료 재고관리 시스템입니다.
                </p>
              </div>

              {/* 통계 카드 */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white rounded-xl shadow-md p-4 border-l-4 border-blue-500">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-gray-500 text-sm">전체 품목</p>
                      <p className="text-2xl font-bold text-gray-800">{stats.totalProducts}</p>
                    </div>
                    <Package className="w-10 h-10 text-blue-500 opacity-50" />
                  </div>
                </div>

                <div className="bg-white rounded-xl shadow-md p-4 border-l-4 border-red-500">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-gray-500 text-sm">재고 부족</p>
                      <p className="text-2xl font-bold text-red-600">{stats.shortageCount}</p>
                    </div>
                    <AlertTriangle className="w-10 h-10 text-red-500 opacity-50" />
                  </div>
                </div>

                <div className="bg-white rounded-xl shadow-md p-4 border-l-4 border-yellow-500">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-gray-500 text-sm">대기 발주</p>
                      <p className="text-2xl font-bold text-yellow-600">{stats.pendingOrders}</p>
                    </div>
                    <Clock className="w-10 h-10 text-yellow-500 opacity-50" />
                  </div>
                </div>

                <div className="bg-white rounded-xl shadow-md p-4 border-l-4 border-green-500">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-gray-500 text-sm">오늘 사용</p>
                      <p className="text-2xl font-bold text-green-600">{stats.todayUsage}</p>
                    </div>
                    <TrendingDown className="w-10 h-10 text-green-500 opacity-50" />
                  </div>
                </div>
              </div>

              {/* 빠른 작업 */}
              <div className="bg-white rounded-xl shadow-md p-6">
                <h3 className="text-lg font-bold text-gray-800 mb-4">빠른 작업</h3>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  {isAdmin && (
                    <>
                      <button 
                        onClick={() => setActiveMenu('usage')}
                        className="flex flex-col items-center p-4 bg-gray-50 rounded-lg hover:bg-red-50 transition"
                      >
                        <TrendingDown className="w-8 h-8 text-red-600 mb-2" />
                        <span className="text-sm font-medium">사용량 입력</span>
                        <span className="text-xs text-gray-500">정규불출 등록</span>
                      </button>
                      <button 
                        onClick={() => setActiveMenu('orders')}
                        className="flex flex-col items-center p-4 bg-gray-50 rounded-lg hover:bg-red-50 transition"
                      >
                        <ShoppingCart className="w-8 h-8 text-red-600 mb-2" />
                        <span className="text-sm font-medium">발주 요청</span>
                        <span className="text-xs text-gray-500">부족 품목 발주</span>
                      </button>
                    </>
                  )}
                  <button 
                    onClick={() => setActiveMenu('inventory')}
                    className="flex flex-col items-center p-4 bg-gray-50 rounded-lg hover:bg-red-50 transition"
                  >
                    <Search className="w-8 h-8 text-red-600 mb-2" />
                    <span className="text-sm font-medium">재고 조회</span>
                    <span className="text-xs text-gray-500">현재고 확인</span>
                  </button>
                  <button 
                    onClick={() => setActiveMenu('reports')}
                    className="flex flex-col items-center p-4 bg-gray-50 rounded-lg hover:bg-red-50 transition"
                  >
                    <FileText className="w-8 h-8 text-red-600 mb-2" />
                    <span className="text-sm font-medium">리포트</span>
                    <span className="text-xs text-gray-500">통계 및 분석</span>
                  </button>
                </div>
              </div>

              {/* 재고 부족 품목 */}
              {stats.shortageCount > 0 && (
                <div className="bg-white rounded-xl shadow-md p-6">
                  <h3 className="text-lg font-bold text-red-600 mb-4 flex items-center">
                    <AlertTriangle className="w-5 h-5 mr-2" />
                    재고 부족 품목 (발주 필요)
                  </h3>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="px-4 py-2 text-left">물품코드</th>
                          <th className="px-4 py-2 text-left">물품명</th>
                          <th className="px-4 py-2 text-right">현재고</th>
                          <th className="px-4 py-2 text-right">안전재고</th>
                          <th className="px-4 py-2 text-right">부족량</th>
                          <th className="px-4 py-2 text-left">거래처</th>
                        </tr>
                      </thead>
                      <tbody>
                        {shortageItems.map(item => (
                          <tr key={item.id} className="border-b hover:bg-red-50">
                            <td className="px-4 py-2 font-mono text-red-600">{item.code}</td>
                            <td className="px-4 py-2">{item.name}</td>
                            <td className="px-4 py-2 text-right font-bold text-red-600">{item.current_stock}</td>
                            <td className="px-4 py-2 text-right">{item.safety_stock}</td>
                            <td className="px-4 py-2 text-right text-red-600 font-bold">
                              {item.safety_stock - item.current_stock}
                            </td>
                            <td className="px-4 py-2 text-gray-600">{item.vendors?.name}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {isAdmin && (
                    <div className="mt-4 text-right">
                      <button
                        onClick={() => setActiveMenu('orders')}
                        className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition"
                      >
                        발주 요청하기 →
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* 시스템 안내 */}
              <div className="bg-blue-50 rounded-xl p-6">
                <h3 className="text-lg font-bold text-blue-800 mb-3">📌 시스템 안내</h3>
                <ul className="text-sm text-blue-700 space-y-2">
                  <li>• <strong>재고현황:</strong> 전체 진료/수술재료 재고를 조회하고 검색합니다.</li>
                  <li>• <strong>사용량 입력:</strong> 일일 정규불출 수량을 입력하면 재고가 자동 차감됩니다.</li>
                  <li>• <strong>발주관리:</strong> 부족 품목을 거래처에 발주 요청합니다.</li>
                  <li>• <strong>거래처관리:</strong> 거래처 정보 및 로그인 계정을 관리합니다.</li>
                  <li>• <strong>리포트:</strong> 재고 현황 및 사용량 통계를 확인합니다.</li>
                </ul>
              </div>
            </div>
          )}

          {/* 재고 현황 */}
          {activeMenu === 'inventory' && (
            <InventoryList userProfile={userProfile} />
          )}

          {/* 사용량 입력 */}
          {activeMenu === 'usage' && isAdmin && (
            <DailyUsageForm onUpdate={() => { fetchStats(); fetchShortageItems(); }} />
          )}

          {/* 발주 관리 */}
          {activeMenu === 'orders' && (
            <OrderRequests userProfile={userProfile} onUpdate={fetchStats} />
          )}

          {/* 거래처 관리 */}
          {activeMenu === 'vendors' && isAdmin && (
            <VendorManagement />
          )}

          {/* 리포트 */}
          {activeMenu === 'reports' && (
            <Reports />
          )}

        </div>
      </main>
    </div>
  )
}
