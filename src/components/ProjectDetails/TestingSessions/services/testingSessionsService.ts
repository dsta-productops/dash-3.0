
// @ts-nocheck
import { supabase } from "@/integrations/supabase/client";
import { TestingSession } from "../types/testingSessions";
import { calculateSUS, calculateSystemCSAT, calculatePrototypeCSAT, calculateAverageForQuestion, calculateNPS } from "../utils/metricCalculations";
import { format } from "date-fns";

export async function fetchProjectTestingSessions(
  projectId: string,
  yearStartDate?: string,
  yearEndDate?: string
): Promise<{
  pastSessions: TestingSession[];
  ongoingSessions: TestingSession[];
}> {
  if (!projectId) {
    console.error("No project ID provided to fetchProjectTestingSessions");
    return {
      pastSessions: [],
      ongoingSessions: []
    };
  }
  
  try {
    console.log(`testingSessionsService - Fetching sessions for project: ${projectId}`);
    if (yearStartDate && yearEndDate) {
      console.log(`testingSessionsService - Date range filter: ${yearStartDate} to ${yearEndDate}`);
    }
    
    // Build base query with project ID filter including additional_questions
    let surveysQuery = supabase
      .from('surveys')
      .select('*')
      .eq('project_id', projectId);
    
    // Apply date filter if provided
    // Use overlap logic so active sessions still appear in the Test Sessions tab
    // when they start within or span across the selected range, even with 0 responses.
    if (yearStartDate && yearEndDate) {
      surveysQuery = surveysQuery
        .lte('start_date', yearEndDate)
        .gte('end_date', yearStartDate);
    }
    
    // Execute the query
    const { data: surveysData, error: surveysError } = await surveysQuery.order('end_date', { ascending: false });
        
    if (surveysError) {
      console.error("Error fetching surveys:", surveysError);
      throw surveysError;
    }
    
    console.log(`testingSessionsService - Retrieved ${surveysData?.length || 0} surveys`);
    
    const pastSessions: TestingSession[] = [];
    const ongoingSessions: TestingSession[] = [];
    
    if (surveysData && surveysData.length > 0) {
      const now = new Date();
      
      for (const survey of surveysData) {
        console.log(`testingSessionsService - Processing survey ${survey.id}: type=${survey.testing_type}, start=${survey.start_date}, end=${survey.end_date}`);
        
        const { data: responsesData, error: responsesError } = await supabase
          .from('survey_responses')
          .select('*')
          .eq('survey_id', survey.id);
            
        if (responsesError) {
          console.error(`Error fetching responses for survey ${survey.id}:`, responsesError);
          continue; // Skip this survey but continue processing others
        }
        
        const responses = responsesData || [];
        console.log(`testingSessionsService - Retrieved ${responses.length} responses for survey ${survey.id}`);
        
        const testingType = survey.testing_type as "prototype" | "system" | "baseline";
        
        // Format dates in DD MMM YYYY format
        const formattedStartDate = format(new Date(survey.start_date), 'dd MMM yyyy');
        const formattedEndDate = survey.end_date ? format(new Date(survey.end_date), 'dd MMM yyyy') : undefined;
        
        // Get latest response date and determine if this is a platform-created survey
        let lastResponseDate: string | undefined;
        let isPlatformCreated = false;
        
        if (responses.length > 0) {
          const latestResponse = responses.reduce((latest, current) => {
            return new Date(current.created_at) > new Date(latest.created_at) ? current : latest;
          });
          lastResponseDate = latestResponse.created_at;
          
          // Check if this is platform-created by comparing response timing with survey start
          // For platform-created surveys, responses are typically created close to survey start time
          // For manually uploaded surveys, there's usually a significant gap between start_date and upload
          const surveyStartTime = new Date(survey.start_date).getTime();
          const latestResponseTime = new Date(latestResponse.created_at).getTime();
          const timeDifferenceHours = (latestResponseTime - surveyStartTime) / (1000 * 60 * 60);
          
          // If latest response is within 24 hours of survey start, consider it platform-created
          isPlatformCreated = Math.abs(timeDifferenceHours) <= 24;
          
          console.log(`testingSessionsService - Survey ${survey.id}: timeDiff=${timeDifferenceHours.toFixed(2)}h, isPlatformCreated=${isPlatformCreated}`);
        }
        
        // Determine if session is active or past
        const endDate = survey.end_date ? new Date(survey.end_date) : null;
        const isActive = endDate ? endDate > now : true;
        
        const sessionObj: TestingSession = {
          id: survey.id,
          name: `${survey.testing_type.charAt(0).toUpperCase() + survey.testing_type.slice(1)} Test`,
          date: formattedStartDate,
          endDate: formattedEndDate,
          startDate: survey.start_date,
          type: survey.testing_type,
          testing_type: survey.testing_type as "prototype" | "system",
          testUsers: responses.length,
          participantCount: responses.length,
          status: isActive ? 'active' : 'completed',
          metrics: {
            sus: 0,
            csat: 0,
            csatIndex: 0,
            csatPercent: undefined,
            easeOfUse: 0,
            userNeeds: 0,
            lookAndFeel: 0,
            performance: 0,
            nps: undefined
          },
          isActive: isActive,
          additionalInfo: survey.remarks,
          remarks: survey.remarks,
          lastResponseDate: isPlatformCreated ? lastResponseDate : undefined,
          additionalQuestions: survey.additional_questions || []
        };
        
        if (responses.length > 0) {
          try {
            // Check if this is a non-digital project by looking at testing_type
            const isNonDigitalSurvey = testingType === 'non-digital';
            
            // For baseline, detect which question set was used from the responses
            let effectiveType = testingType;
            if (testingType === 'baseline') {
              const hasSystemQuestions = responses.some(r => {
                const resp = typeof r.responses === 'string' ? JSON.parse(r.responses) : r.responses;
                return resp && resp.q1 !== undefined;
              });
              const hasPrototypeQuestions = responses.some(r => {
                const resp = typeof r.responses === 'string' ? JSON.parse(r.responses) : r.responses;
                return resp && resp.easeOfUse !== undefined && resp.needs !== undefined && !resp.q1;
              });
              effectiveType = hasSystemQuestions ? 'system' : hasPrototypeQuestions ? 'prototype' : 'non-digital';
            }
            
            if (isNonDigitalSurvey || (testingType === 'baseline' && effectiveType === 'non-digital')) {
              // For non-digital: CSAT = percentage of users scoring 5+ out of 6 on the 'csat' field
              let validCsatResponses = 0;
              let satisfiedUsers = 0;
              
              responses.forEach(response => {
                const resp = typeof response.responses === 'string' 
                  ? JSON.parse(response.responses) 
                  : response.responses;
                
                if (resp && resp.csat !== undefined) {
                  validCsatResponses++;
                  if (parseFloat(resp.csat) >= 5) {
                    satisfiedUsers++;
                  }
                }
              });
              
              const csatPercentage = validCsatResponses > 0 
                ? +((satisfiedUsers / validCsatResponses) * 100).toFixed(1) 
                : 0;
              
              sessionObj.metrics.csatIndex = csatPercentage;
              sessionObj.metrics.csat = csatPercentage / 100;
              sessionObj.metrics.csatPercent = csatPercentage;
              
              console.log(`testingSessionsService - Non-digital CSAT: ${csatPercentage}% (${satisfiedUsers}/${validCsatResponses} users scored 5+)`);
            } else {
              // Calculate SUS score based on effective type (system or prototype)
              const calcType = testingType === 'baseline' ? effectiveType : testingType;
              const susScore = calculateSUS(responses, calcType);
              sessionObj.metrics.sus = susScore;
              
              // Calculate CSAT index based on effective type
              let csatIndex;
              if (calcType === 'system') {
                csatIndex = calculateSystemCSAT(responses);
              } else {
                csatIndex = calculatePrototypeCSAT(responses);
              }
              
              sessionObj.metrics.csatIndex = csatIndex;
              sessionObj.metrics.csat = csatIndex / 100;
              
              // Calculate CSAT percentage (users scoring 5-6 out of 6 on csat question)
              let validCsatCount = 0;
              let highCsatCount = 0;
              responses.forEach(response => {
                const resp = typeof response.responses === 'string' 
                  ? JSON.parse(response.responses) 
                  : response.responses;
                if (resp && resp.csat !== undefined) {
                  const csatVal = parseFloat(String(resp.csat));
                  if (!isNaN(csatVal)) {
                    validCsatCount++;
                    if (csatVal >= 5) highCsatCount++;
                  }
                }
              });
              if (validCsatCount > 0) {
                sessionObj.metrics.csatPercent = +((highCsatCount / validCsatCount) * 100).toFixed(1);
              }
            }
            
            // Calculate other metrics
            sessionObj.metrics.lookAndFeel = calculateAverageForQuestion(responses, 'lookAndFeel', 0);
            sessionObj.metrics.easeOfUse = calculateAverageForQuestion(responses, 'easeOfUse', 0);
            sessionObj.metrics.userNeeds = calculateAverageForQuestion(responses, 'needs', 0);
            sessionObj.metrics.performance = calculateAverageForQuestion(responses, 'performance', 0);
            
            // Calculate NPS if there's an NPS question
            if (survey.additional_questions && Array.isArray(survey.additional_questions)) {
              const npsQuestion = survey.additional_questions.find((q: any) => q.id === 'NPS');
              if (npsQuestion) {
                sessionObj.metrics.nps = calculateNPS(responses, 'NPS');
              }
            }
            
            // Process additional questions averages
            if (survey.additional_questions && Array.isArray(survey.additional_questions)) {
              console.log(`Survey ${survey.id} additional questions:`, survey.additional_questions);
              
              sessionObj.additionalQuestions = survey.additional_questions.map((question: any) => {
                // Try multiple keys: question ID, metrics (if available), then text
                const possibleKeys = [
                  question.id,
                  question.metrics,
                  question.text,
                  question.question_id
                ].filter(Boolean); // Remove undefined/null values
                
                let average = 0;
                
                // Try each possible key until we find a match
                for (const questionKey of possibleKeys) {
                  const tempAverage = calculateAverageForQuestion(responses, questionKey, -1);
                  if (tempAverage !== -1) { // Found valid responses
                    average = tempAverage;
                    console.log(`Found average ${average} for question using key "${questionKey}"`);
                    break;
                  }
                }
                
                console.log(`Processing question with text "${question.text}": average = ${average}, question data:`, question);
                
                return {
                  ...question,
                  average: average
                };
              });
              
              console.log(`Survey ${survey.id} processed additional questions:`, sessionObj.additionalQuestions);
            }
          } catch (error) {
            console.error(`Error calculating metrics for survey ${survey.id}:`, error);
          }
        }
        
        if (isActive) {
          sessionObj.responses = responses.length;
          ongoingSessions.push(sessionObj);
          console.log(`testingSessionsService - Added survey ${survey.id} to ongoing sessions`);
        } else {
          pastSessions.push(sessionObj);
          console.log(`testingSessionsService - Added survey ${survey.id} to past sessions`);
        }
      }
    }
    
    console.log(`testingSessionsService - Returning ${pastSessions.length} past sessions and ${ongoingSessions.length} ongoing sessions`);
    
    return {
      pastSessions,
      ongoingSessions
    };
  } catch (error) {
    console.error("Error fetching testing sessions:", error);
    throw error;
  }
}
