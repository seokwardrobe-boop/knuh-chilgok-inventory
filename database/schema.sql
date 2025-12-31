-- =============================================
-- KNUH(칠곡) 물류팀 진료/수술재료 관리 시스템
-- Supabase 데이터베이스 스키마
-- 단가(금액) 필드 제거 버전
-- =============================================

-- 1. 사용자 테이블
CREATE TABLE users (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    email VARCHAR(255) UNIQUE NOT NULL,
    name VARCHAR(100) NOT NULL,
    role VARCHAR(20) NOT NULL DEFAULT 'staff' CHECK (role IN ('admin', 'staff', 'vendor')),
    company VARCHAR(200),
    vendor_id UUID,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. 거래처 테이블
CREATE TABLE vendors (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(200) NOT NULL,
    contact_person VARCHAR(100),
    phone VARCHAR(50),
    email VARCHAR(255),
    user_id UUID REFERENCES auth.users(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- users 테이블에 vendor_id 외래키 추가
ALTER TABLE users ADD CONSTRAINT fk_vendor FOREIGN KEY (vendor_id) REFERENCES vendors(id);

-- 3. 물품 테이블 (단가 제거)
CREATE TABLE products (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code VARCHAR(50) UNIQUE NOT NULL,          -- 물품코드
    name VARCHAR(200) NOT NULL,                 -- 물품명
    spec VARCHAR(200),                          -- 규격
    vendor_id UUID REFERENCES vendors(id),      -- 거래처
    current_stock INTEGER DEFAULT 0,            -- 현재고
    safety_stock INTEGER DEFAULT 0,             -- 안전재고 (이하면 '부족')
    max_stock INTEGER DEFAULT 0,                -- 최대재고 (초과면 '과다')
    last_in_date DATE,                          -- 마지막 입고일
    monthly_usage INTEGER DEFAULT 0,            -- 전월 사용량
    avg_3month INTEGER DEFAULT 0,               -- 3개월 평균 사용량
    status VARCHAR(20) DEFAULT 'normal' CHECK (status IN ('shortage', 'normal', 'excess')),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. 일일 사용량 (정규불출) 테이블
CREATE TABLE daily_usage (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id UUID NOT NULL REFERENCES products(id),
    quantity INTEGER NOT NULL,                  -- 사용 수량
    department VARCHAR(100),                    -- 사용 부서
    staff_name VARCHAR(100),                    -- 담당자
    usage_date DATE NOT NULL DEFAULT CURRENT_DATE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. 입고 기록 테이블 (단가 제거)
CREATE TABLE daily_inbound (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id UUID NOT NULL REFERENCES products(id),
    quantity INTEGER NOT NULL,                  -- 입고 수량
    vendor_id UUID REFERENCES vendors(id),
    inbound_date DATE NOT NULL DEFAULT CURRENT_DATE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. 발주 요청 테이블
CREATE TABLE order_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id UUID NOT NULL REFERENCES products(id),
    vendor_id UUID NOT NULL REFERENCES vendors(id),
    request_quantity INTEGER NOT NULL,          -- 발주 요청 수량
    current_stock INTEGER,                      -- 요청 당시 현재고
    status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'shipped', 'completed', 'cancelled')),
    requested_by VARCHAR(100),                  -- 요청자
    requested_at TIMESTAMPTZ DEFAULT NOW(),
    confirmed_at TIMESTAMPTZ,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- =============================================
-- 인덱스
-- =============================================
CREATE INDEX idx_products_vendor ON products(vendor_id);
CREATE INDEX idx_products_status ON products(status);
CREATE INDEX idx_products_code ON products(code);
CREATE INDEX idx_daily_usage_date ON daily_usage(usage_date);
CREATE INDEX idx_daily_usage_product ON daily_usage(product_id);
CREATE INDEX idx_daily_inbound_date ON daily_inbound(inbound_date);
CREATE INDEX idx_order_requests_status ON order_requests(status);
CREATE INDEX idx_order_requests_vendor ON order_requests(vendor_id);

-- =============================================
-- RLS (Row Level Security)
-- =============================================
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE vendors ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE daily_usage ENABLE ROW LEVEL SECURITY;
ALTER TABLE daily_inbound ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_requests ENABLE ROW LEVEL SECURITY;

-- 인증된 사용자 접근 정책
CREATE POLICY "Authenticated users can do all" ON users FOR ALL USING (auth.role() = 'authenticated');
CREATE POLICY "Authenticated users can do all" ON vendors FOR ALL USING (auth.role() = 'authenticated');
CREATE POLICY "Authenticated users can do all" ON products FOR ALL USING (auth.role() = 'authenticated');
CREATE POLICY "Authenticated users can do all" ON daily_usage FOR ALL USING (auth.role() = 'authenticated');
CREATE POLICY "Authenticated users can do all" ON daily_inbound FOR ALL USING (auth.role() = 'authenticated');
CREATE POLICY "Authenticated users can do all" ON order_requests FOR ALL USING (auth.role() = 'authenticated');

-- =============================================
-- 샘플 데이터
-- =============================================

-- 거래처
INSERT INTO vendors (name, contact_person, phone, email) VALUES
('대한의료', '김영수', '02-1234-5678', 'kim@daehan.com'),
('메디팜', '이정호', '02-2345-6789', 'lee@medipharm.com'),
('한국의료', '박민수', '02-3456-7890', 'park@koreamedical.com'),
('신한메디칼', '최준혁', '02-4567-8901', 'choi@shinhan.com');

-- 물품 (단가 제거)
INSERT INTO products (code, name, spec, vendor_id, current_stock, safety_stock, max_stock, status) 
SELECT 'M001', '일회용주사기 3ml', '3ml/개', id, 500, 100, 1000, 'normal' FROM vendors WHERE name = '대한의료';

INSERT INTO products (code, name, spec, vendor_id, current_stock, safety_stock, max_stock, status) 
SELECT 'M002', '일회용주사기 5ml', '5ml/개', id, 300, 100, 800, 'normal' FROM vendors WHERE name = '대한의료';

INSERT INTO products (code, name, spec, vendor_id, current_stock, safety_stock, max_stock, status) 
SELECT 'M003', '수술용장갑 6.5', '6.5호/켤레', id, 200, 50, 500, 'normal' FROM vendors WHERE name = '대한의료';

INSERT INTO products (code, name, spec, vendor_id, current_stock, safety_stock, max_stock, status) 
SELECT 'M004', '멸균거즈 4x4', '4x4인치/매', id, 1000, 200, 2000, 'normal' FROM vendors WHERE name = '메디팜';

INSERT INTO products (code, name, spec, vendor_id, current_stock, safety_stock, max_stock, status) 
SELECT 'M005', '알코올솜', '개별포장/개', id, 2000, 500, 4000, 'normal' FROM vendors WHERE name = '메디팜';

INSERT INTO products (code, name, spec, vendor_id, current_stock, safety_stock, max_stock, status) 
SELECT 'M006', '수액세트', '일반/개', id, 400, 100, 800, 'normal' FROM vendors WHERE name = '한국의료';

INSERT INTO products (code, name, spec, vendor_id, current_stock, safety_stock, max_stock, status) 
SELECT 'M007', '혈압커프', '성인용/개', id, 50, 10, 100, 'normal' FROM vendors WHERE name = '한국의료';

INSERT INTO products (code, name, spec, vendor_id, current_stock, safety_stock, max_stock, status) 
SELECT 'M008', '카테터 14G', '14G/개', id, 150, 30, 300, 'normal' FROM vendors WHERE name = '신한메디칼';

INSERT INTO products (code, name, spec, vendor_id, current_stock, safety_stock, max_stock, status) 
SELECT 'M009', '카테터 16G', '16G/개', id, 180, 30, 300, 'normal' FROM vendors WHERE name = '신한메디칼';

INSERT INTO products (code, name, spec, vendor_id, current_stock, safety_stock, max_stock, status) 
SELECT 'M010', '심전도전극', '일회용/개', id, 80, 200, 1500, 'shortage' FROM vendors WHERE name = '신한메디칼';

-- =============================================
-- 완료!
-- 
-- [다음 단계]
-- 1. Supabase Dashboard > Authentication > Users > Add User로 관리자 생성
-- 2. SQL Editor에서 아래 실행 (UUID와 이메일 수정):
--
--    INSERT INTO users (id, email, name, role)
--    VALUES ('생성된-UUID', 'admin@email.com', '관리자', 'admin');
--
-- =============================================
