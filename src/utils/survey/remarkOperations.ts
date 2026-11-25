
import { supabase } from '@/integrations/supabase/client';

/**
 * Updates a remark for a specific survey response
 */
export const updateSurveyResponseRemark = async (
  responseId: string,
  remarks: string
): Promise<{ success: boolean; data?: any; error?: any }> => {
  try {
    console.log(`=== REMARK UPDATE START ===`);
    console.log(`Response ID: ${responseId}`);
    console.log(`New Remark: "${remarks}"`);
    console.log(`Remark Length: ${remarks.length}`);
    
    // First, verify the response exists
    const { data: existingResponse, error: fetchError } = await supabase
      .from('survey_responses')
      .select('id, team_remarks, survey_id')
      .eq('id', responseId)
      .single();

    if (fetchError) {
      console.error('❌ Error fetching existing response:', fetchError);
      return { success: false, error: fetchError };
    }

    if (!existingResponse) {
      console.error('❌ Response not found:', responseId);
      return { success: false, error: 'Response not found' };
    }

    console.log('✅ Found existing response:', existingResponse);

    // Prepare the remark value (empty string becomes null)
    const remarkValue = remarks.trim() === '' ? null : remarks.trim();
    console.log(`Prepared remark value: ${remarkValue === null ? 'NULL' : `"${remarkValue}"`}`);

    // Perform the update
    const { data: updateData, error: updateError } = await supabase
      .from('survey_responses')
      .update({ 
        team_remarks: remarkValue
      })
      .eq('id', responseId)
      .select('id, team_remarks, survey_id');

    if (updateError) {
      console.error('❌ Error updating remark:', updateError);
      return { success: false, error: updateError };
    }

    console.log('✅ Update successful. Returned data:', updateData);

    // Verify the update was applied
    const { data: verifyData, error: verifyError } = await supabase
      .from('survey_responses')
      .select('id, team_remarks, survey_id, created_at')
      .eq('id', responseId)
      .single();

    if (verifyError) {
      console.error('❌ Error verifying update:', verifyError);
    } else {
      console.log('✅ VERIFICATION - Current database value:', {
        id: verifyData.id,
        team_remarks: verifyData.team_remarks,
        remarksType: typeof verifyData.team_remarks,
        remarksValue: verifyData.team_remarks === null ? 'NULL' : `"${verifyData.team_remarks}"`
      });
    }

    console.log(`=== REMARK UPDATE END ===`);

    return { success: true, data: updateData };
  } catch (error) {
    console.error('❌ Unexpected error updating remark:', error);
    return { success: false, error };
  }
};
