-- ============================================================
-- FlashBite — Security Fix Migration
-- Run this in Supabase SQL Editor IMMEDIATELY
-- ============================================================
-- NOTE: Uses auth.uid()::text casts because user_id columns
-- may be TEXT type in some tables.

-- ═══════════════════════════════════════════════════════════
-- 1. VERIFY RLS IS ENABLED ON ALL TABLES
-- ═══════════════════════════════════════════════════════════
ALTER TABLE restaurants ENABLE ROW LEVEL SECURITY;
ALTER TABLE menu ENABLE ROW LEVEL SECURITY;
ALTER TABLE delivery_agents ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE offers ENABLE ROW LEVEL SECURITY;
ALTER TABLE push_subscriptions ENABLE ROW LEVEL SECURITY;


-- ═══════════════════════════════════════════════════════════
-- 2. ORDERS TABLE — ADD MISSING UPDATE/DELETE POLICIES
-- ═══════════════════════════════════════════════════════════

-- Admin can do everything on orders (SELECT, INSERT, UPDATE, DELETE)
DROP POLICY IF EXISTS "Admins can manage all orders" ON orders;
CREATE POLICY "Admins can manage all orders"
  ON orders FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id::text = auth.uid()::text
      AND users.role = 'admin'
    )
  );

-- Users can update ONLY their own draft orders (AWAITING_PAYMENT status)
DROP POLICY IF EXISTS "Users can update own draft orders" ON orders;
CREATE POLICY "Users can update own draft orders"
  ON orders FOR UPDATE
  USING (
    auth.uid()::text = user_id::text
    AND status = 'AWAITING_PAYMENT'
  )
  WITH CHECK (
    auth.uid()::text = user_id::text
  );


-- ═══════════════════════════════════════════════════════════
-- 3. USERS TABLE — PREVENT ROLE ESCALATION
-- ═══════════════════════════════════════════════════════════

DROP POLICY IF EXISTS "Users can update their own profile" ON users;
CREATE POLICY "Users can update their own profile"
  ON users FOR UPDATE
  USING (auth.uid()::text = id::text)
  WITH CHECK (
    auth.uid()::text = id::text
    -- Prevent users from changing their own role
    AND role = (SELECT role FROM users WHERE id::text = auth.uid()::text)
  );


-- ═══════════════════════════════════════════════════════════
-- 4. COUPON USAGE TRACKING
-- ═══════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS coupon_usage (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL,
  coupon_code TEXT NOT NULL,
  order_id UUID REFERENCES orders(id),
  used_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, coupon_code)
);

ALTER TABLE coupon_usage ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own coupon usage"
  ON coupon_usage FOR SELECT
  USING (auth.uid()::text = user_id::text);


-- ═══════════════════════════════════════════════════════════
-- 5. CLEANUP ABANDONED DRAFT ORDERS
-- ═══════════════════════════════════════════════════════════

CREATE OR REPLACE FUNCTION cleanup_abandoned_drafts()
RETURNS void AS $$
BEGIN
  DELETE FROM orders
  WHERE status = 'AWAITING_PAYMENT'
  AND created_at < NOW() - INTERVAL '30 minutes';

  RAISE NOTICE 'Cleaned up abandoned draft orders';
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;


-- ═══════════════════════════════════════════════════════════
-- 6. ADD INDEX FOR PERFORMANCE AT SCALE
-- ═══════════════════════════════════════════════════════════

-- Index for fast order lookups by user
CREATE INDEX IF NOT EXISTS idx_orders_user_id ON orders(user_id);

-- Index for fast order lookups by status (admin filtering)
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);

-- Index for fast order lookups by created_at (pagination)
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at DESC);

-- Index for draft order cleanup
CREATE INDEX IF NOT EXISTS idx_orders_draft_cleanup
  ON orders(status, created_at)
  WHERE status = 'AWAITING_PAYMENT';

-- Index for coupon usage lookups
CREATE INDEX IF NOT EXISTS idx_coupon_usage_user ON coupon_usage(user_id, coupon_code);

-- Index for push subscription lookups
CREATE INDEX IF NOT EXISTS idx_push_subs_user ON push_subscriptions(user_id);

-- Index for menu lookups by restaurant
CREATE INDEX IF NOT EXISTS idx_menu_restaurant ON menu(restaurant_id) WHERE is_available = true;

