-- ============================================================
-- FlashBite — CORRECTED Security Revert Migration
-- Run this in Supabase SQL Editor to undo security changes ONLY
-- ============================================================

-- 1. DROP ONLY THE NEW POLICIES WE ADDED
DROP POLICY IF EXISTS "Admins can manage all orders" ON orders;
DROP POLICY IF EXISTS "Users can update own draft orders" ON orders;

-- 2. REVERT 'USERS' UPDATE POLICY TO ITS ORIGINAL STATE
DROP POLICY IF EXISTS "Users can update their own profile" ON users;
CREATE POLICY "Users can update their own profile" ON users FOR UPDATE USING (auth.uid()::text = id::text);

-- 3. DROP THE NEW TABLE WE ADDED
DROP TABLE IF EXISTS coupon_usage CASCADE;

-- 4. DROP THE CLEANUP FUNCTION WE ADDED
DROP FUNCTION IF EXISTS cleanup_abandoned_drafts();

-- 5. DROP THE INDEXES WE ADDED
DROP INDEX IF EXISTS idx_orders_user_id;
DROP INDEX IF EXISTS idx_orders_status;
DROP INDEX IF EXISTS idx_orders_created_at;
DROP INDEX IF EXISTS idx_orders_draft_cleanup;
DROP INDEX IF EXISTS idx_coupon_usage_user;
DROP INDEX IF EXISTS idx_push_subs_user;
DROP INDEX IF EXISTS idx_menu_restaurant;
