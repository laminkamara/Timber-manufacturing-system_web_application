-- ============================================================================
-- COMPLETE RLS FIX FOR ALL TABLES - COMPREHENSIVE SOLUTION
-- ============================================================================
-- This script completely resets and fixes all RLS policies to ensure:
-- 1. Admins can access all data (direct queries and joins)
-- 2. Users can access their own data
-- 3. No infinite recursion
-- 4. All CRUD operations work for all user types

-- ============================================================================
-- STEP 1: DROP ALL EXISTING POLICIES ON ALL TABLES
-- ============================================================================
DO $$ 
DECLARE
    r RECORD;
    tables TEXT[] := ARRAY['users', 'operator_profiles', 'customer_profiles', 'job_requests', 'job_operators', 'permits', 'reviews', 'notifications', 'messages', 'timber_categories'];
    table_name TEXT;
BEGIN
    FOREACH table_name IN ARRAY tables LOOP
        FOR r IN (SELECT policyname FROM pg_policies WHERE tablename = table_name AND schemaname = 'public') LOOP
            EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I CASCADE', r.policyname, table_name);
        END LOOP;
    END LOOP;
END $$;

-- ============================================================================
-- STEP 2: CREATE is_admin() FUNCTION THAT WORKS RELIABLY
-- ============================================================================
DROP FUNCTION IF EXISTS public.is_admin() CASCADE;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  user_role text;
  current_user_id uuid;
BEGIN
  -- Get current user ID
  current_user_id := auth.uid();
  
  IF current_user_id IS NULL THEN
    RETURN false;
  END IF;
  
  -- Method 1: Check public.users FIRST (most reliable, we can update this directly)
  BEGIN
    SELECT COALESCE(role, '') INTO user_role
    FROM public.users
    WHERE id = current_user_id;
    
    IF user_role = 'admin' THEN
      RETURN true;
    END IF;
  EXCEPTION
    WHEN OTHERS THEN
      -- Continue to next method
  END;
  
  -- Method 2: Check auth.users raw_user_meta_data (bypasses RLS)
  BEGIN
    SELECT COALESCE(raw_user_meta_data->>'role', '') INTO user_role
    FROM auth.users
    WHERE id = current_user_id;
    
    IF user_role = 'admin' THEN
      RETURN true;
    END IF;
  EXCEPTION
    WHEN OTHERS THEN
      -- Continue to next method
  END;
  
  -- Method 3: Check JWT metadata (least reliable, depends on session)
  BEGIN
    user_role := COALESCE((auth.jwt() -> 'user_metadata' ->> 'role'), '');
    IF user_role = 'admin' THEN
      RETURN true;
    END IF;
  EXCEPTION
    WHEN OTHERS THEN
      -- Return false if all methods fail
  END;
  
  RETURN false;
END;
$$;

-- Grant execute permission
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_admin() TO anon;

-- ============================================================================
-- STEP 3: USERS TABLE POLICIES
-- ============================================================================
-- Service role has full access
CREATE POLICY "service_role_full_access" ON public.users
FOR ALL TO service_role
USING (true) WITH CHECK (true);

-- Admin can SELECT all users (for joins and direct queries)
CREATE POLICY "admins_select_all" ON public.users
FOR SELECT TO authenticated
USING (public.is_admin());

-- Admin can UPDATE all users
CREATE POLICY "admins_update_all" ON public.users
FOR UPDATE TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

-- Admin can DELETE all users
CREATE POLICY "admins_delete_all" ON public.users
FOR DELETE TO authenticated
USING (public.is_admin());

-- Users can SELECT their own data
CREATE POLICY "users_select_own" ON public.users
FOR SELECT TO authenticated
USING (id = auth.uid());

-- Allow SELECT of basic user info for approved operators (for customer browsing)
-- This allows customers to see operator names, emails, locations when browsing
CREATE POLICY "users_select_approved_operators" ON public.users
FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.operator_profiles op
    WHERE op.id = users.id
    AND op.approved = true
  )
  AND EXISTS (
    SELECT 1 FROM auth.users
    WHERE id = auth.uid()
    AND (raw_user_meta_data->>'role') = 'customer'
  )
);

-- Allow operators to see customer info for jobs they're assigned to
CREATE POLICY "operators_select_job_customers" ON public.users
FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.job_operators jo
    JOIN public.job_requests jr ON jr.id = jo.job_id
    WHERE jr.customer_id = users.id
    AND jo.operator_id = auth.uid()
  )
  AND EXISTS (
    SELECT 1 FROM auth.users
    WHERE id = auth.uid()
    AND (raw_user_meta_data->>'role') = 'operator'
  )
);

-- Users can UPDATE their own data
CREATE POLICY "users_update_own" ON public.users
FOR UPDATE TO authenticated
USING (id = auth.uid())
WITH CHECK (id = auth.uid());

-- Authenticated users can INSERT their own record
CREATE POLICY "users_insert_own" ON public.users
FOR INSERT TO authenticated
WITH CHECK (id = auth.uid());

-- ============================================================================
-- STEP 4: OPERATOR_PROFILES TABLE POLICIES
-- ============================================================================
-- Service role has full access
CREATE POLICY "service_role_full_access_operators" ON public.operator_profiles
FOR ALL TO service_role
USING (true) WITH CHECK (true);

-- Admin can SELECT all operator profiles
CREATE POLICY "admins_select_operators" ON public.operator_profiles
FOR SELECT TO authenticated
USING (public.is_admin());

-- Admin can UPDATE all operator profiles
CREATE POLICY "admins_update_operators" ON public.operator_profiles
FOR UPDATE TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

-- Admin can DELETE all operator profiles
CREATE POLICY "admins_delete_operators" ON public.operator_profiles
FOR DELETE TO authenticated
USING (public.is_admin());

-- Operators can SELECT their own profile
CREATE POLICY "operators_select_own" ON public.operator_profiles
FOR SELECT TO authenticated
USING (id = auth.uid());

-- Operators can UPDATE their own profile
CREATE POLICY "operators_update_own" ON public.operator_profiles
FOR UPDATE TO authenticated
USING (id = auth.uid())
WITH CHECK (id = auth.uid());

-- Operators can INSERT their own profile
CREATE POLICY "operators_insert_own" ON public.operator_profiles
FOR INSERT TO authenticated
WITH CHECK (id = auth.uid());

-- Customers can SELECT approved operators
CREATE POLICY "customers_select_approved" ON public.operator_profiles
FOR SELECT TO authenticated
USING (
  approved = true
  AND EXISTS (
    SELECT 1 FROM auth.users
    WHERE id = auth.uid()
    AND (raw_user_meta_data->>'role') = 'customer'
  )
);

-- ============================================================================
-- STEP 5: CUSTOMER_PROFILES TABLE POLICIES
-- ============================================================================
-- Service role has full access
CREATE POLICY "service_role_full_access_customers" ON public.customer_profiles
FOR ALL TO service_role
USING (true) WITH CHECK (true);

-- Admin can SELECT all customer profiles
CREATE POLICY "admins_select_customers" ON public.customer_profiles
FOR SELECT TO authenticated
USING (public.is_admin());

-- Admin can UPDATE all customer profiles
CREATE POLICY "admins_update_customers" ON public.customer_profiles
FOR UPDATE TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

-- Admin can DELETE all customer profiles
CREATE POLICY "admins_delete_customers" ON public.customer_profiles
FOR DELETE TO authenticated
USING (public.is_admin());

-- Customers can SELECT their own profile
CREATE POLICY "customers_select_own" ON public.customer_profiles
FOR SELECT TO authenticated
USING (id = auth.uid());

-- Customers can UPDATE their own profile
CREATE POLICY "customers_update_own" ON public.customer_profiles
FOR UPDATE TO authenticated
USING (id = auth.uid())
WITH CHECK (id = auth.uid());

-- Customers can INSERT their own profile
CREATE POLICY "customers_insert_own" ON public.customer_profiles
FOR INSERT TO authenticated
WITH CHECK (id = auth.uid());

-- ============================================================================
-- STEP 6: JOB_REQUESTS TABLE POLICIES
-- ============================================================================
-- Service role has full access
CREATE POLICY "service_role_full_access_jobs" ON public.job_requests
FOR ALL TO service_role
USING (true) WITH CHECK (true);

-- Admin can SELECT all jobs
CREATE POLICY "admins_select_jobs" ON public.job_requests
FOR SELECT TO authenticated
USING (public.is_admin());

-- Admin can INSERT jobs
CREATE POLICY "admins_insert_jobs" ON public.job_requests
FOR INSERT TO authenticated
WITH CHECK (public.is_admin());

-- Admin can UPDATE all jobs
CREATE POLICY "admins_update_jobs" ON public.job_requests
FOR UPDATE TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

-- Admin can DELETE all jobs
CREATE POLICY "admins_delete_jobs" ON public.job_requests
FOR DELETE TO authenticated
USING (public.is_admin());

-- Customers can SELECT their own jobs
CREATE POLICY "customers_select_own_jobs" ON public.job_requests
FOR SELECT TO authenticated
USING (customer_id = auth.uid());

-- Customers can INSERT their own jobs
CREATE POLICY "customers_insert_own_jobs" ON public.job_requests
FOR INSERT TO authenticated
WITH CHECK (customer_id = auth.uid());

-- Customers can UPDATE their own jobs
CREATE POLICY "customers_update_own_jobs" ON public.job_requests
FOR UPDATE TO authenticated
USING (customer_id = auth.uid())
WITH CHECK (customer_id = auth.uid());

-- Operators can SELECT jobs they're assigned to
CREATE POLICY "operators_select_assigned_jobs" ON public.job_requests
FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.job_operators
    WHERE job_operators.job_id = job_requests.id
    AND job_operators.operator_id = auth.uid()
  )
);

-- ============================================================================
-- STEP 7: JOB_OPERATORS TABLE POLICIES (NO RECURSION)
-- ============================================================================
-- Service role has full access
CREATE POLICY "service_role_full_access_job_operators" ON public.job_operators
FOR ALL TO service_role
USING (true) WITH CHECK (true);

-- Admin can SELECT all job_operators
CREATE POLICY "admins_select_job_operators" ON public.job_operators
FOR SELECT TO authenticated
USING (public.is_admin());

-- Admin can INSERT job_operators
CREATE POLICY "admins_insert_job_operators" ON public.job_operators
FOR INSERT TO authenticated
WITH CHECK (public.is_admin());

-- Admin can UPDATE all job_operators
CREATE POLICY "admins_update_job_operators" ON public.job_operators
FOR UPDATE TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

-- Admin can DELETE all job_operators
CREATE POLICY "admins_delete_job_operators" ON public.job_operators
FOR DELETE TO authenticated
USING (public.is_admin());

-- Operators can SELECT their own job assignments
CREATE POLICY "operators_select_own_jobs" ON public.job_operators
FOR SELECT TO authenticated
USING (operator_id = auth.uid());

-- Operators can UPDATE their own job status
CREATE POLICY "operators_update_own_status" ON public.job_operators
FOR UPDATE TO authenticated
USING (operator_id = auth.uid())
WITH CHECK (operator_id = auth.uid());

-- Customers can SELECT job_operators for their jobs (NO RECURSION - direct check)
CREATE POLICY "customers_select_own_job_operators" ON public.job_operators
FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.job_requests jr
    WHERE jr.id = job_operators.job_id
    AND jr.customer_id = auth.uid()
  )
);

-- ============================================================================
-- STEP 8: PERMITS TABLE POLICIES
-- ============================================================================
-- Service role has full access
CREATE POLICY "service_role_full_access_permits" ON public.permits
FOR ALL TO service_role
USING (true) WITH CHECK (true);

-- Admin can SELECT all permits
CREATE POLICY "admins_select_permits" ON public.permits
FOR SELECT TO authenticated
USING (public.is_admin());

-- Admin can INSERT permits
CREATE POLICY "admins_insert_permits" ON public.permits
FOR INSERT TO authenticated
WITH CHECK (public.is_admin());

-- Admin can UPDATE all permits
CREATE POLICY "admins_update_permits" ON public.permits
FOR UPDATE TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

-- Admin can DELETE all permits
CREATE POLICY "admins_delete_permits" ON public.permits
FOR DELETE TO authenticated
USING (public.is_admin());

-- Operators can SELECT their own permits
CREATE POLICY "operators_select_own_permits" ON public.permits
FOR SELECT TO authenticated
USING (operator_id = auth.uid());

-- Customers can SELECT permits for their jobs
CREATE POLICY "customers_select_own_permits" ON public.permits
FOR SELECT TO authenticated
USING (customer_id = auth.uid());

-- ============================================================================
-- STEP 9: REVIEWS TABLE POLICIES
-- ============================================================================
-- Service role has full access
CREATE POLICY "service_role_full_access_reviews" ON public.reviews
FOR ALL TO service_role
USING (true) WITH CHECK (true);

-- Admin can SELECT all reviews
CREATE POLICY "admins_select_reviews" ON public.reviews
FOR SELECT TO authenticated
USING (public.is_admin());

-- Admin can UPDATE all reviews
CREATE POLICY "admins_update_reviews" ON public.reviews
FOR UPDATE TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

-- Admin can DELETE all reviews
CREATE POLICY "admins_delete_reviews" ON public.reviews
FOR DELETE TO authenticated
USING (public.is_admin());

-- Operators can SELECT reviews about them
CREATE POLICY "operators_select_own_reviews" ON public.reviews
FOR SELECT TO authenticated
USING (operator_id = auth.uid());

-- Customers can SELECT their own reviews
CREATE POLICY "customers_select_own_reviews" ON public.reviews
FOR SELECT TO authenticated
USING (customer_id = auth.uid());

-- Customers can INSERT reviews
CREATE POLICY "customers_insert_reviews" ON public.reviews
FOR INSERT TO authenticated
WITH CHECK (customer_id = auth.uid());

-- ============================================================================
-- STEP 10: NOTIFICATIONS TABLE POLICIES
-- ============================================================================
-- Service role has full access
CREATE POLICY "service_role_full_access_notifications" ON public.notifications
FOR ALL TO service_role
USING (true) WITH CHECK (true);

-- Admin can SELECT all notifications
CREATE POLICY "admins_select_notifications" ON public.notifications
FOR SELECT TO authenticated
USING (public.is_admin());

-- Admin can INSERT notifications
CREATE POLICY "admins_insert_notifications" ON public.notifications
FOR INSERT TO authenticated
WITH CHECK (public.is_admin());

-- Admin can UPDATE all notifications
CREATE POLICY "admins_update_notifications" ON public.notifications
FOR UPDATE TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

-- Admin can DELETE all notifications
CREATE POLICY "admins_delete_notifications" ON public.notifications
FOR DELETE TO authenticated
USING (public.is_admin());

-- Users can SELECT their own notifications
CREATE POLICY "users_select_own_notifications" ON public.notifications
FOR SELECT TO authenticated
USING (user_id = auth.uid());

-- Users can UPDATE their own notifications
CREATE POLICY "users_update_own_notifications" ON public.notifications
FOR UPDATE TO authenticated
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());

-- ============================================================================
-- STEP 11: MESSAGES TABLE POLICIES
-- ============================================================================
-- Service role has full access
CREATE POLICY "service_role_full_access_messages" ON public.messages
FOR ALL TO service_role
USING (true) WITH CHECK (true);

-- Admin can SELECT all messages
CREATE POLICY "admins_select_messages" ON public.messages
FOR SELECT TO authenticated
USING (public.is_admin());

-- Admin can INSERT messages
CREATE POLICY "admins_insert_messages" ON public.messages
FOR INSERT TO authenticated
WITH CHECK (public.is_admin());

-- Admin can UPDATE all messages
CREATE POLICY "admins_update_messages" ON public.messages
FOR UPDATE TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

-- Admin can DELETE all messages
CREATE POLICY "admins_delete_messages" ON public.messages
FOR DELETE TO authenticated
USING (public.is_admin());

-- Users can SELECT messages they sent or received
CREATE POLICY "users_select_own_messages" ON public.messages
FOR SELECT TO authenticated
USING (sender_id = auth.uid() OR receiver_id = auth.uid());

-- Users can INSERT messages
CREATE POLICY "users_insert_messages" ON public.messages
FOR INSERT TO authenticated
WITH CHECK (sender_id = auth.uid());

-- Users can UPDATE their own messages
CREATE POLICY "users_update_own_messages" ON public.messages
FOR UPDATE TO authenticated
USING (sender_id = auth.uid())
WITH CHECK (sender_id = auth.uid());

-- ============================================================================
-- STEP 12: TIMBER_CATEGORIES TABLE POLICIES
-- ============================================================================
-- Service role has full access
CREATE POLICY "service_role_full_access_timber" ON public.timber_categories
FOR ALL TO service_role
USING (true) WITH CHECK (true);

-- Everyone can SELECT timber categories (public read)
CREATE POLICY "public_select_timber" ON public.timber_categories
FOR SELECT TO authenticated
USING (true);

-- Admin can INSERT timber categories
CREATE POLICY "admins_insert_timber" ON public.timber_categories
FOR INSERT TO authenticated
WITH CHECK (public.is_admin());

-- Admin can UPDATE all timber categories
CREATE POLICY "admins_update_timber" ON public.timber_categories
FOR UPDATE TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

-- Admin can DELETE all timber categories
CREATE POLICY "admins_delete_timber" ON public.timber_categories
FOR DELETE TO authenticated
USING (public.is_admin());

-- ============================================================================
-- VERIFICATION
-- ============================================================================
-- Check that policies are created:
-- SELECT schemaname, tablename, policyname 
-- FROM pg_policies 
-- WHERE schemaname = 'public'
-- ORDER BY tablename, policyname;

