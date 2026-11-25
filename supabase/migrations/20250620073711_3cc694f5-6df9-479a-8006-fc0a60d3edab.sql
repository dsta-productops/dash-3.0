
-- First, let's see what chapters exist in the database
-- We need to insert the missing chapters first, then add portfolios

-- Insert the chapters if they don't exist
INSERT INTO chapters (id, name) 
VALUES 
  ('DSTA Experience', 'DSTA Experience'),
  ('Enterprise Experience', 'Enterprise Experience'),
  ('Command Centre Experience', 'Command Centre Experience')
ON CONFLICT (id) DO NOTHING;

-- Now insert portfolios for DSTA Experience chapter
INSERT INTO portfolios (name, chapter_id) 
VALUES 
  ('Employee Experience', 'DSTA Experience'),
  ('Employer Brand Experience', 'DSTA Experience')
ON CONFLICT DO NOTHING;

-- Insert portfolios for Enterprise Experience chapter  
INSERT INTO portfolios (name, chapter_id)
VALUES
  ('MINDEF Employee Experience', 'Enterprise Experience'),
  ('NS Experience', 'Enterprise Experience'),
  ('Development Experience', 'Enterprise Experience')
ON CONFLICT DO NOTHING;

-- Insert portfolios for Command Centre Experience chapter
INSERT INTO portfolios (name, chapter_id)
VALUES
  ('HQ Systems', 'Command Centre Experience'),
  ('Field Systems', 'Command Centre Experience'),
  ('Info Systems', 'Command Centre Experience')
ON CONFLICT DO NOTHING;
