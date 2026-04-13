-- ============================================================
-- FlashBite - Razorpay Payment Columns Migration
-- Run this in Supabase SQL Editor
-- ============================================================

-- Add Razorpay payment columns to orders table
ALTER TABLE orders ADD COLUMN IF NOT EXISTS razorpay_order_id TEXT;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS razorpay_payment_id TEXT;

-- Update payment_method column to allow 'ONLINE' value
-- (It likely already supports text, but just in case)
COMMENT ON COLUMN orders.razorpay_order_id IS 'Razorpay order ID for online payments';
COMMENT ON COLUMN orders.razorpay_payment_id IS 'Razorpay payment ID after successful payment';
