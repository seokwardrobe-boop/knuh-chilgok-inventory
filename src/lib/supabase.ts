import { createClient } from '@supabase/supabase-js'

// 환경 변수에서 Supabase 설정 가져오기
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || ''
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ''

// Supabase 클라이언트 생성
export const supabase = createClient(supabaseUrl, supabaseAnonKey)

// ============================================
// 타입 정의 (단가 필드 제거됨)
// ============================================

// 사용자 타입
export interface User {
  id: string
  email: string
  name: string
  role: 'admin' | 'staff' | 'vendor'  // admin: 관리자, staff: 직원, vendor: 거래처
  company?: string
  vendor_id?: string
  created_at: string
}

// 거래처 타입
export interface Vendor {
  id: string
  name: string
  contact_person: string
  phone: string
  email: string
  user_id?: string
  created_at: string
}

// 물품 타입 (단가 제거)
export interface Product {
  id: string
  code: string           // 물품코드
  name: string           // 물품명
  spec: string           // 규격
  vendor_id: string      // 거래처 ID
  vendor_name?: string   // 거래처명 (조인용)
  current_stock: number  // 현재고
  safety_stock: number   // 안전재고 (이 수량 이하면 '부족')
  max_stock: number      // 최대재고 (이 수량 초과면 '과다')
  last_in_date?: string  // 마지막 입고일
  monthly_usage: number  // 전월 사용량
  avg_3month: number     // 3개월 평균 사용량
  status: 'shortage' | 'normal' | 'excess'  // 재고 상태
  created_at: string
}

// 일일 사용량 (정규불출) 타입
export interface DailyUsage {
  id: string
  product_id: string
  product_code?: string
  product_name?: string
  quantity: number       // 사용 수량
  department: string     // 사용 부서
  staff_name: string     // 담당자
  usage_date: string     // 사용일
  created_at: string
}

// 입고 기록 타입
export interface DailyInbound {
  id: string
  product_id: string
  product_code?: string
  product_name?: string
  quantity: number       // 입고 수량
  vendor_id: string
  vendor_name?: string
  inbound_date: string   // 입고일
  created_at: string
}

// 발주 요청 타입
export interface OrderRequest {
  id: string
  product_id: string
  product_code?: string
  product_name?: string
  vendor_id: string
  vendor_name?: string
  request_quantity: number  // 발주 요청 수량
  current_stock: number     // 요청 당시 현재고
  status: 'pending' | 'confirmed' | 'shipped' | 'completed' | 'cancelled'
  requested_by: string      // 요청자
  requested_at: string      // 요청일시
  confirmed_at?: string     // 확인일시
  notes?: string            // 비고
}
