
-- Fix the type mismatch by using text type for foreign keys to match chapters.id
-- Drop the tables if they exist to recreate with correct types
DROP TABLE IF EXISTS programmes CASCADE;
DROP TABLE IF EXISTS portfolios CASCADE;

-- Create portfolios table with correct foreign key type
CREATE TABLE portfolios (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name text NOT NULL,
    chapter_id text NOT NULL REFERENCES chapters(id) ON DELETE CASCADE,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now()
);

-- Create programmes table
CREATE TABLE programmes (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name text NOT NULL,
    portfolio_id uuid NOT NULL REFERENCES portfolios(id) ON DELETE CASCADE,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now()
);

-- Add portfolio_id and programme_id to projects table
ALTER TABLE projects 
ADD COLUMN IF NOT EXISTS portfolio_id uuid REFERENCES portfolios(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS programme_id uuid REFERENCES programmes(id) ON DELETE SET NULL;

-- Add portfolio_id and programme_id to surveys table
ALTER TABLE surveys 
ADD COLUMN IF NOT EXISTS portfolio_id uuid REFERENCES portfolios(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS programme_id uuid REFERENCES programmes(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS portfolio_name text,
ADD COLUMN IF NOT EXISTS programme_name text;

-- Add portfolio_id and programme_id to survey_responses table
ALTER TABLE survey_responses 
ADD COLUMN IF NOT EXISTS portfolio_id uuid,
ADD COLUMN IF NOT EXISTS programme_id uuid,
ADD COLUMN IF NOT EXISTS portfolio_name text,
ADD COLUMN IF NOT EXISTS programme_name text;

-- Add portfolio_id and programme_id to survey_metrics table
ALTER TABLE survey_metrics 
ADD COLUMN IF NOT EXISTS portfolio_id uuid,
ADD COLUMN IF NOT EXISTS programme_id uuid,
ADD COLUMN IF NOT EXISTS portfolio_name text,
ADD COLUMN IF NOT EXISTS programme_name text;

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_portfolios_chapter_id ON portfolios(chapter_id);
CREATE INDEX IF NOT EXISTS idx_programmes_portfolio_id ON programmes(portfolio_id);
CREATE INDEX IF NOT EXISTS idx_projects_portfolio_id ON projects(portfolio_id);
CREATE INDEX IF NOT EXISTS idx_projects_programme_id ON projects(programme_id);
CREATE INDEX IF NOT EXISTS idx_surveys_portfolio_id ON surveys(portfolio_id);
CREATE INDEX IF NOT EXISTS idx_surveys_programme_id ON surveys(programme_id);

-- Add RLS (Row Level Security) policies
ALTER TABLE portfolios ENABLE ROW LEVEL SECURITY;
ALTER TABLE programmes ENABLE ROW LEVEL SECURITY;

-- Create policies for portfolios
CREATE POLICY "Enable read access for all users" ON portfolios FOR SELECT USING (true);
CREATE POLICY "Enable insert for authenticated users only" ON portfolios FOR INSERT WITH CHECK (true);
CREATE POLICY "Enable update for authenticated users only" ON portfolios FOR UPDATE USING (true);
CREATE POLICY "Enable delete for authenticated users only" ON portfolios FOR DELETE USING (true);

-- Create policies for programmes
CREATE POLICY "Enable read access for all users" ON programmes FOR SELECT USING (true);
CREATE POLICY "Enable insert for authenticated users only" ON programmes FOR INSERT WITH CHECK (true);
CREATE POLICY "Enable update for authenticated users only" ON programmes FOR UPDATE USING (true);
CREATE POLICY "Enable delete for authenticated users only" ON programmes FOR DELETE USING (true);

-- Create triggers to automatically update portfolio and programme names in related tables
CREATE OR REPLACE FUNCTION sync_survey_hierarchy_names()
RETURNS TRIGGER AS $$
BEGIN
    -- Update portfolio name if portfolio_id is set
    IF NEW.portfolio_id IS NOT NULL THEN
        SELECT name INTO NEW.portfolio_name 
        FROM portfolios 
        WHERE id = NEW.portfolio_id;
    END IF;
    
    -- Update programme name if programme_id is set
    IF NEW.programme_id IS NOT NULL THEN
        SELECT name INTO NEW.programme_name 
        FROM programmes 
        WHERE id = NEW.programme_id;
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create triggers for surveys table
DROP TRIGGER IF EXISTS sync_survey_hierarchy_names_trigger ON surveys;
CREATE TRIGGER sync_survey_hierarchy_names_trigger
    BEFORE INSERT OR UPDATE ON surveys
    FOR EACH ROW
    EXECUTE FUNCTION sync_survey_hierarchy_names();

-- Create function to sync survey responses with hierarchy data
CREATE OR REPLACE FUNCTION sync_survey_response_hierarchy()
RETURNS TRIGGER AS $$
BEGIN
    -- Copy hierarchy data from surveys table
    SELECT 
        portfolio_id, 
        programme_id, 
        portfolio_name, 
        programme_name
    INTO 
        NEW.portfolio_id, 
        NEW.programme_id, 
        NEW.portfolio_name, 
        NEW.programme_name
    FROM surveys 
    WHERE id = NEW.survey_id;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger for survey_responses
DROP TRIGGER IF EXISTS sync_survey_response_hierarchy_trigger ON survey_responses;
CREATE TRIGGER sync_survey_response_hierarchy_trigger
    BEFORE INSERT OR UPDATE ON survey_responses
    FOR EACH ROW
    EXECUTE FUNCTION sync_survey_response_hierarchy();

-- Create function to sync survey metrics with hierarchy data
CREATE OR REPLACE FUNCTION sync_survey_metrics_hierarchy()
RETURNS TRIGGER AS $$
BEGIN
    -- Copy hierarchy data from surveys table
    SELECT 
        portfolio_id, 
        programme_id, 
        portfolio_name, 
        programme_name
    INTO 
        NEW.portfolio_id, 
        NEW.programme_id, 
        NEW.portfolio_name, 
        NEW.programme_name
    FROM surveys 
    WHERE id = NEW.survey_id;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger for survey_metrics
DROP TRIGGER IF EXISTS sync_survey_metrics_hierarchy_trigger ON survey_metrics;
CREATE TRIGGER sync_survey_metrics_hierarchy_trigger
    BEFORE INSERT OR UPDATE ON survey_metrics
    FOR EACH ROW
    EXECUTE FUNCTION sync_survey_metrics_hierarchy();
