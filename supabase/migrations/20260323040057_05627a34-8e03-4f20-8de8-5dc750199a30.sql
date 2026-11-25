
-- Fix old assignment/unassignment notifications that leaked to all users
-- Set visibility to superadmin-only for ones without a target user
UPDATE public.announcements 
SET visibility = ARRAY['superadmin']::text[] 
WHERE category = 'project' 
  AND (title LIKE '%assigned%' OR title LIKE '%removed%') 
  AND target_user_id IS NULL;
