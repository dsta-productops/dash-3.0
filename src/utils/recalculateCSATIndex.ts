
/**
 * Utility to recalculate CSAT Index values in the database using the new methodology
 */

import { supabase } from '@/integrations/supabase/client';
import { calculateSystemCSATIndex } from './calculations/systemCSAT';
import { calculatePrototypeCSATIndex } from './calculations/prototypeCSAT';

export const recalculateAllCSATIndexValues = async (): Promise<{ success: boolean; message: string; updated: number }> => {
  try {
    console.log('Starting CSAT Index recalculation for all surveys...');
    
    // Get all surveys
    const { data: surveys, error: surveysError } = await supabase
      .from('surveys')
      .select('id, testing_type');
      
    if (surveysError) {
      throw surveysError;
    }
    
    let updatedCount = 0;
    
    for (const survey of surveys || []) {
      try {
        // Get all responses for this survey
        const { data: responses, error: responsesError } = await supabase
          .from('survey_responses')
          .select('*')
          .eq('survey_id', survey.id);
          
        if (responsesError) {
          console.error(`Error fetching responses for survey ${survey.id}:`, responsesError);
          continue;
        }
        
        if (!responses || responses.length === 0) {
          console.log(`No responses found for survey ${survey.id}, skipping...`);
          continue;
        }
        
        // Calculate new CSAT Index based on testing type
        let newCSATIndex = 0;
        
        if (survey.testing_type === 'system') {
          newCSATIndex = calculateSystemCSATIndex(responses);
        } else if (survey.testing_type === 'prototype') {
          newCSATIndex = calculatePrototypeCSATIndex(responses);
        }
        
        console.log(`Survey ${survey.id} (${survey.testing_type}): New CSAT Index = ${newCSATIndex}%`);
        
        // Update the survey_metrics table
        const { error: updateError } = await supabase
          .from('survey_metrics')
          .upsert({
            survey_id: survey.id,
            testing_type: survey.testing_type,
            csat_index: newCSATIndex,
            response_count: responses.length,
            updated_at: new Date().toISOString()
          }, {
            onConflict: 'survey_id'
          });
          
        if (updateError) {
          console.error(`Error updating CSAT Index for survey ${survey.id}:`, updateError);
          continue;
        }
        
        updatedCount++;
        
      } catch (error) {
        console.error(`Error processing survey ${survey.id}:`, error);
        continue;
      }
    }
    
    console.log(`CSAT Index recalculation completed. Updated ${updatedCount} surveys.`);
    
    return {
      success: true,
      message: `Successfully recalculated CSAT Index for ${updatedCount} surveys`,
      updated: updatedCount
    };
    
  } catch (error) {
    console.error('Error during CSAT Index recalculation:', error);
    return {
      success: false,
      message: `Error during recalculation: ${error instanceof Error ? error.message : String(error)}`,
      updated: 0
    };
  }
};
