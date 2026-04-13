-- ============================================================
-- FlashBite - Push Notification Setup SQL (FCM v1 API)
-- Run this in your Supabase SQL Editor
-- ============================================================

-- Step 1: Enable pg_net extension
CREATE EXTENSION IF NOT EXISTS pg_net;

-- Step 2: Create push_subscriptions table
CREATE TABLE IF NOT EXISTS push_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  fcm_token TEXT NOT NULL,
  device_info TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, fcm_token)
);

-- Step 3: Enable RLS on push_subscriptions
ALTER TABLE push_subscriptions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own push subscriptions"
  ON push_subscriptions FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own push subscriptions"
  ON push_subscriptions FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own push subscriptions"
  ON push_subscriptions FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own push subscriptions"
  ON push_subscriptions FOR DELETE
  USING (auth.uid() = user_id);

-- Step 4: Enable Realtime for offers table (skip if already added)
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE offers;
EXCEPTION WHEN duplicate_object THEN
  RAISE NOTICE 'offers table already in supabase_realtime, skipping';
END;
$$;


-- Step 5: Trigger function for ORDER STATUS changes
CREATE OR REPLACE FUNCTION send_order_push_notification()
RETURNS TRIGGER AS $$
DECLARE
  supabase_url TEXT;
  service_role_key TEXT;
BEGIN
  IF OLD.status IS NOT DISTINCT FROM NEW.status THEN
    RETURN NEW;
  END IF;

  IF NEW.status NOT IN ('ACCEPTED', 'PREPARING', 'PREPARED', 'OUT_FOR_DELIVERY', 'DELIVERED', 'REJECTED') THEN
    RETURN NEW;
  END IF;

  supabase_url := current_setting('app.settings.supabase_url', true);
  service_role_key := current_setting('app.settings.service_role_key', true);

  IF supabase_url IS NULL OR supabase_url = '' THEN
    supabase_url := current_setting('supabase.url', true);
  END IF;
  IF service_role_key IS NULL OR service_role_key = '' THEN
    service_role_key := current_setting('supabase.service_role_key', true);
  END IF;

  IF supabase_url IS NULL OR supabase_url = '' THEN
    supabase_url := 'https://kurkkifgkeoxxlhfefnb.supabase.co';
  END IF;

  IF service_role_key IS NULL OR service_role_key = '' THEN
    RAISE NOTICE 'No service_role_key configured, skipping push notification';
    RETURN NEW;
  END IF;

  PERFORM net.http_post(
    url := supabase_url || '/functions/v1/send-push',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || service_role_key
    ),
    body := jsonb_build_object(
      'type', 'order_update',
      'record', jsonb_build_object(
        'id', NEW.id,
        'user_id', NEW.user_id,
        'status', NEW.status,
        'customer_name', NEW.customer_name,
        'total_amount', NEW.total_amount
      ),
      'old_record', jsonb_build_object(
        'status', OLD.status
      )
    )::text
  );

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;


-- Step 6: Create trigger on orders table
DROP TRIGGER IF EXISTS order_status_push_trigger ON orders;
CREATE TRIGGER order_status_push_trigger
  AFTER UPDATE ON orders
  FOR EACH ROW
  EXECUTE FUNCTION send_order_push_notification();


-- Step 7: Trigger function for NEW OFFERS
CREATE OR REPLACE FUNCTION send_offer_push_notification()
RETURNS TRIGGER AS $$
DECLARE
  supabase_url TEXT;
  service_role_key TEXT;
BEGIN
  IF NEW.is_active = false THEN
    RETURN NEW;
  END IF;

  supabase_url := current_setting('app.settings.supabase_url', true);
  service_role_key := current_setting('app.settings.service_role_key', true);

  IF supabase_url IS NULL OR supabase_url = '' THEN
    supabase_url := current_setting('supabase.url', true);
  END IF;
  IF service_role_key IS NULL OR service_role_key = '' THEN
    service_role_key := current_setting('supabase.service_role_key', true);
  END IF;

  IF supabase_url IS NULL OR supabase_url = '' THEN
    supabase_url := 'https://kurkkifgkeoxxlhfefnb.supabase.co';
  END IF;

  IF service_role_key IS NULL OR service_role_key = '' THEN
    RAISE NOTICE 'No service_role_key configured, skipping push notification';
    RETURN NEW;
  END IF;

  PERFORM net.http_post(
    url := supabase_url || '/functions/v1/send-push',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || service_role_key
    ),
    body := jsonb_build_object(
      'type', 'new_offer',
      'record', jsonb_build_object(
        'id', NEW.id,
        'title', NEW.title,
        'description', NEW.description,
        'coupon_code', NEW.coupon_code,
        'discount_type', NEW.discount_type,
        'value', NEW.value,
        'is_active', NEW.is_active
      )
    )::text
  );

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;


-- Step 8: Create trigger on offers table
DROP TRIGGER IF EXISTS new_offer_push_trigger ON offers;
CREATE TRIGGER new_offer_push_trigger
  AFTER INSERT ON offers
  FOR EACH ROW
  EXECUTE FUNCTION send_offer_push_notification();
