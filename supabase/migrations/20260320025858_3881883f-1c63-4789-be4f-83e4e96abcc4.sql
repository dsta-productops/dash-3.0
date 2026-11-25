
SELECT cron.schedule(
  'auto-system-notifications-daily',
  '0 0 * * *',
  $$
  SELECT
    net.http_post(
        url:='https://oewmlnihqntebpmbjazs.supabase.co/functions/v1/auto-system-notifications',
        headers:='{"Content-Type": "application/json", "Authorization": "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9ld21sbmlocW50ZWJwbWJqYXpzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NDM1NjIyNzksImV4cCI6MjA1OTEzODI3OX0.AyZZ61QwWlUoaqhDOq7iFPt5XP7nkVpDAd6c4JA3SxI"}'::jsonb,
        body:=concat('{"time": "', now(), '"}')::jsonb
    ) as request_id;
  $$
);
