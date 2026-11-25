
import { supabase } from '@/integrations/supabase/client';

export const submitSurveyResponse = async (surveyId: string, responses: any) => {
  try {
    console.log('📝 Submitting survey response:', { surveyId, responses });
    
    // Get survey details first
    const { data: surveyData, error: surveyError } = await supabase
      .from('surveys')
      .select('chapter_name, project_name')
      .eq('id', surveyId)
      .single();

    if (surveyError) {
      console.error('❌ Error fetching survey details:', surveyError);
      throw surveyError;
    }

    // Get survey testing type to calculate metrics
    const { data: fullSurveyData, error: fullSurveyError } = await supabase
      .from('surveys')
      .select('testing_type, chapter_name, project_name')
      .eq('id', surveyId)
      .single();

    if (fullSurveyError) {
      console.error('❌ Error fetching full survey details:', fullSurveyError);
      throw fullSurveyError;
    }

    // Calculate metrics for the response
    let susScore = null;
    let projectedSus = null;
    let csatIndex = null;
    
    if (fullSurveyData.testing_type === 'system') {
      // Calculate SUS for system testing
      const q1 = Number(responses.q1), q2 = Number(responses.q2), q3 = Number(responses.q3),
            q4 = Number(responses.q4), q5 = Number(responses.q5), q6 = Number(responses.q6),
            q7 = Number(responses.q7), q8 = Number(responses.q8), q9 = Number(responses.q9),
            q10 = Number(responses.q10);
      if (q1 && q2 && q3 && q4 && q5 && q6 && q7 && q8 && q9 && q10) {
        const oddSum = (q1 + q3 + q5 + q7 + q9) - 5;
        const evenSum = 25 - (q2 + q4 + q6 + q8 + q10);
        susScore = (oddSum + evenSum) * 2.5;
        projectedSus = susScore;
        
        const susOn6Point = 1 + (susScore * 5 / 100);
        const lookAndFeel = Number(responses.lookAndFeel) || 0;
        const performance = Number(responses.performance) || 0;
        
        if (lookAndFeel && performance) {
          const average = (susOn6Point + lookAndFeel + performance) / 3;
          csatIndex = average >= 5 ? 100 : 0;
        }
      }
    } else {
      // Calculate metrics for prototype testing
      const easeOfUse = Number(responses.easeOfUse);
      const needs = Number(responses.needs);
      const lookAndFeel = Number(responses.lookAndFeel);
      if (easeOfUse && needs) {
        susScore = (((easeOfUse + needs) / 2) - 1) * 20;
        projectedSus = susScore;
        
        if (lookAndFeel && easeOfUse && needs) {
          const average = (needs + easeOfUse + lookAndFeel) / 3;
          csatIndex = average >= 5 ? 100 : 0;
        }
      }
    }

    // Insert the response - feedback stays in responses.feedback, remarks MUST be null
    const { data, error } = await supabase
      .from('survey_responses')
      .insert({
        survey_id: surveyId,
        responses: responses, // Contains feedback as responses.feedback
        chapter_name: fullSurveyData.chapter_name,
        project_name: fullSurveyData.project_name,
        remarks: null, // ALWAYS null - never auto-populated
        sus_score: susScore ? Number(susScore.toFixed(1)) : null,
        projected_sus: projectedSus ? Number(projectedSus.toFixed(1)) : null,
        csat_index: csatIndex !== null ? Number(csatIndex.toFixed(1)) : null
      });

    if (error) {
      console.error('❌ Error submitting survey response:', error);
      throw error;
    }

    console.log('✅ Survey response submitted successfully:', data);
    return { success: true, data: data || { survey_id: surveyId } };
  } catch (error) {
    console.error('❌ Error in submitSurveyResponse:', error);
    return { success: false, error };
  }
};
