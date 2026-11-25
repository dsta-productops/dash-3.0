
-- First, let's find the Employee Experience portfolio ID
-- Then create the programmes and link existing projects

-- Insert programmes under Employee Experience portfolio
INSERT INTO programmes (name, portfolio_id) 
SELECT 'Work', p.id FROM portfolios p WHERE p.name = 'Employee Experience'
UNION ALL
SELECT 'Workforce', p.id FROM portfolios p WHERE p.name = 'Employee Experience'  
UNION ALL
SELECT 'Workplace', p.id FROM portfolios p WHERE p.name = 'Employee Experience';

-- Update existing projects to link them to the Employee Experience portfolio and Work programme
UPDATE projects 
SET 
  portfolio_id = (SELECT p.id FROM portfolios p WHERE p.name = 'Employee Experience'),
  programme_id = (SELECT pr.id FROM programmes pr 
                  JOIN portfolios p ON pr.portfolio_id = p.id 
                  WHERE p.name = 'Employee Experience' AND pr.name = 'Work')
WHERE name IN ('STREAM', 'GAIA', 'DDAP 2.0');
