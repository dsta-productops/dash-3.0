// @ts-nocheck
import React, { useState, useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { trackActionGlobal } from "@/hooks/useActivityTracker";
import { useIsMobile } from "@/hooks/use-mobile";
import { Separator } from "@/components/ui/separator";
import { StarRating } from "@/components/ui/StarRating";
import { submitSurveyResponse } from "@/utils/survey/surveyResponse";

type TestingType = "prototype" | "system" | "non-digital" | "baseline";

interface SurveyPageState {
  projectName: string;
  surveyLink: string;
  testingType: TestingType;
  surveyId?: string;
}

type PrototypeFormFields = "needs" | "easeOfUse" | "lookAndFeel" | "csat";
type SystemFormFields = "q1" | "q2" | "q3" | "q4" | "q5" | "q6" | "q7" | "q8" | "q9" | "q10" | "lookAndFeel" | "performance" | "needs" | "csat";
type FormFields = PrototypeFormFields | SystemFormFields;

type SurveyStep = "intro" | "questions" | "thanks";

const SurveyForm = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [testingType, setTestingType] = useState<TestingType>("non-digital");
  const [projectName, setProjectName] = useState("");
  const [surveyId, setSurveyId] = useState<string | null>(null);
  const [currentStep, setCurrentStep] = useState<SurveyStep>("intro");
  const [additionalQuestions, setAdditionalQuestions] = useState<any[]>([]);
  const isMobile = useIsMobile();
  
  useEffect(() => {
    const state = location.state as SurveyPageState | null;
    
    if (state) {
      if (state.testingType === 'baseline') {
        // For baseline, resolve the effective question set from the survey's project type
        resolveBaselineType(state.surveyId);
      } else {
        setTestingType(state.testingType);
      }
      setProjectName(state.projectName);
      if (state.surveyId) {
        setSurveyId(state.surveyId);
      }
    } else {
      const params = new URLSearchParams(location.search);
      const type = params.get("type") as TestingType;
      const name = params.get("name");
      const id = params.get("id");
      
      if (type === 'baseline' && id) {
        resolveBaselineType(id);
        setSurveyId(id);
      } else if (type) {
        setTestingType(type);
      }
      
      if (name) {
        setProjectName(decodeURIComponent(name));
      }
      
      if (id) {
        setSurveyId(id);
      }
    }
  }, [location]);

  // Resolve baseline testing type by checking the project's type
  const resolveBaselineType = async (sId?: string) => {
    if (!sId) return;
    try {
      const { data: survey } = await supabase
        .from('surveys')
        .select('project_id')
        .eq('id', sId)
        .single();
      
      if (survey?.project_id) {
        const { data: project } = await supabase
          .from('projects')
          .select('project_type')
          .eq('id', survey.project_id)
          .single();
        
        if (project?.project_type === 'non-digital') {
          setTestingType('non-digital');
        } else {
          setTestingType('system');
        }
      } else {
        setTestingType('system');
      }
    } catch {
      setTestingType('system');
    }
  };

  // Fetch additional questions when surveyId changes
  useEffect(() => {
    if (surveyId) {
      const fetchAdditionalQuestions = async () => {
        try {
          const { data: survey, error } = await supabase
            .from('surveys')
            .select('additional_questions')
            .eq('id', surveyId)
            .single();

          if (error) throw error;

          if (survey?.additional_questions) {
            console.log("Additional questions found:", survey.additional_questions);
            
            // Fetch template information for questions that reference templates
            const questionsWithTemplateData = await Promise.all(
              survey.additional_questions.map(async (question: any) => {
                // If the question has a template reference, fetch the template data
                if (question.text && question.metrics) {
                  const { data: template, error: templateError } = await supabase
                    .from('custom_question_templates')
                    .select('low_label, high_label, scale, metric_type')
                    .eq('text', question.text)
                    .eq('metrics', question.metrics)
                    .maybeSingle();

                  if (!templateError && template) {
                    // Merge template data with question data
                    return {
                      ...question,
                      lowLabel: template.low_label || question.lowLabel,
                      highLabel: template.high_label || question.highLabel,
                      scale: template.scale || question.scale,
                      metricType: template.metric_type || question.metricType
                    };
                  }
                }
                
                // Return question as-is if no template found
                return question;
              })
            );
            
            setAdditionalQuestions(questionsWithTemplateData);
          } else {
            console.log("No additional questions found");
          }
        } catch (error) {
          console.error("Error fetching additional questions:", error);
        }
      };

      fetchAdditionalQuestions();
    }
  }, [surveyId]);
  
  const createValidationSchema = () => {
    let baseSchema = {};
    
    if (testingType === "prototype") {
      baseSchema = {
        needs: z.string().min(1, "Please rate this question"),
        easeOfUse: z.string().min(1, "Please rate this question"),
        lookAndFeel: z.string().min(1, "Please rate this question"),
        csat: z.string().min(1, "Please rate this question"),
      };
    } else if (testingType === "system") {
      baseSchema = {
        q1: z.string().min(1, "Please rate this question"),
        q2: z.string().min(1, "Please rate this question"),
        q3: z.string().min(1, "Please rate this question"),
        q4: z.string().min(1, "Please rate this question"),
        q5: z.string().min(1, "Please rate this question"),
        q6: z.string().min(1, "Please rate this question"),
        q7: z.string().min(1, "Please rate this question"),
        q8: z.string().min(1, "Please rate this question"),
        q9: z.string().min(1, "Please rate this question"),
        q10: z.string().min(1, "Please rate this question"),
        lookAndFeel: z.string().min(1, "Please rate this question"),
        performance: z.string().min(1, "Please rate this question"),
        needs: z.string().min(1, "Please rate this question"),
        csat: z.string().min(1, "Please rate this question"),
      };
    } else if (testingType === "non-digital") {
      // For non-digital surveys, include the CSAT question as standard
      baseSchema = {
        csat: z.string().min(1, "Please rate this question"),
      };
    }

    // Add additional questions to validation schema
    additionalQuestions.forEach((question) => {
      baseSchema[question.id] = z.string().min(1, "Please rate this question");
    });

    return z.object(baseSchema);
  };
  
  const createDefaultValues = () => {
    let defaultValues = {};
    
    if (testingType === "prototype") {
      defaultValues = {
        needs: "",
        easeOfUse: "",
        lookAndFeel: "",
        csat: "",
      };
    } else if (testingType === "system") {
      defaultValues = {
        q1: "",
        q2: "",
        q3: "",
        q4: "",
        q5: "",
        q6: "",
        q7: "",
        q8: "",
        q9: "",
        q10: "",
        lookAndFeel: "",
        performance: "",
        needs: "",
        csat: "",
      };
    } else if (testingType === "non-digital") {
      // For non-digital surveys, include the CSAT question
      defaultValues = {
        csat: "",
      };
    }

    // Add default values for additional questions
    additionalQuestions.forEach((question) => {
      defaultValues[question.id] = "";
    });

    return defaultValues;
  };

  const form = useForm({
    resolver: zodResolver(createValidationSchema()),
    defaultValues: createDefaultValues()
  });
  
  useEffect(() => {
    form.reset(createDefaultValues());
    form.clearErrors();
  }, [testingType, additionalQuestions, form]);
  
  const onSubmit = async (data: any) => {
    console.log("Form submitted with data:", data);
    trackActionGlobal("survey_submitted", { surveyId });
    
    if (!surveyId) {
      toast({
        title: "Error",
        description: "Unable to submit the survey. Survey ID is missing.",
        variant: "destructive",
      });
      return;
    }
    
    try {
      const result = await submitSurveyResponse(surveyId, data);

      if (!result.success) {
        console.error("Database error:", result.error);
        throw result.error;
      }
      
      console.log("Successfully inserted response:", result.data);
      
      setCurrentStep("thanks");
      
      window.scrollTo({ top: 0, behavior: 'smooth' });
      
    } catch (error) {
      console.error("Error submitting survey:", error);
      toast({
        title: "Error",
        description: "There was a problem submitting your feedback. Please try again.",
        variant: "destructive",
      });
    }
  };
  
  const renderLikertScale = (
    name: FormFields, 
    label: string, 
    scale: number = 5, 
    lowLabel: string = "Strongly Disagree", 
    highLabel: string = "Strongly Agree",
    isLast: boolean = false
  ) => {
    const options = Array.from({ length: scale }, (_, i) => i + 1);
    
    return (
      <>
        <FormField
          control={form.control}
          name={name}
          render={({ field }) => (
            <FormItem className="space-y-3 mb-3">
              <FormLabel className="font-medium">
                {label} <span className="text-red-500">*</span>
              </FormLabel>
              <div className="space-y-1">
                <RadioGroup
                  onValueChange={field.onChange}
                  defaultValue={field.value}
                  className="mt-3"
                >
                  <div className="flex flex-col">
                    <div className="flex justify-between w-full mb-1">
                      <span className="text-sm text-gray-500">{lowLabel}</span>
                      <span className="text-sm text-gray-500">{highLabel}</span>
                    </div>
                    <div className="flex justify-between w-full">
                      {options.map((value) => (
                        <FormItem key={value} className="flex flex-col items-center mx-1 md:mx-4">
                          <FormControl>
                            <RadioGroupItem value={value.toString()} className="h-5 w-5" />
                          </FormControl>
                          <FormLabel className="font-normal text-sm mt-1">{value}</FormLabel>
                        </FormItem>
                      ))}
                    </div>
                  </div>
                </RadioGroup>
              </div>
              <FormMessage />
            </FormItem>
          )}
        />
        {!isLast && <Separator className="my-4 bg-gray-200" />}
      </>
    );
  };

  const renderStarRating = (
    name: FormFields,
    label: string,
    isLast: boolean = false,
    lowLabel: string = "Very Dissatisfied",
    highLabel: string = "Very Satisfied"
  ) => {
    return (
      <>
        <FormField
          control={form.control}
          name={name}
          render={({ field }) => (
            <FormItem className="space-y-3 mb-3">
              <FormLabel className="font-medium">
                {label} <span className="text-red-500">*</span>
              </FormLabel>
              <div className="space-y-1">
                <div className="flex justify-between w-full mb-1">
                  <span className="text-sm text-gray-500">{lowLabel}</span>
                  <span className="text-sm text-gray-500">{highLabel}</span>
                </div>
                <div className="flex justify-center w-full">
                  <StarRating value={field.value} onChange={field.onChange} />
                </div>
              </div>
              <FormMessage />
            </FormItem>
          )}
        />
        {!isLast && <Separator className="my-4 bg-gray-200" />}
      </>
    );
  };

  const renderAdditionalQuestion = (question: any, index: number, isLast: boolean = false) => {
    const fieldName = question.id as FormFields;
    console.log("Rendering additional question:", question);
    
    if (question.type === 'likert10') {
      return renderLikertScale(
        fieldName,
        question.text,
        10,
        question.lowLabel || "Don't recommend",
        question.highLabel || "Highly recommend",
        isLast
      );
    } else if (question.type === 'radio6') {
      return renderStarRating(
        fieldName,
        question.text,
        isLast,
        question.lowLabel || "Very Dissatisfied",
        question.highLabel || "Very Satisfied"
      );
    } else if (question.type === 'star6') {
      return renderStarRating(
        fieldName, 
        question.text, 
        isLast,
        question.lowLabel || "Very Dissatisfied",
        question.highLabel || "Very Satisfied"
      );
    } else if (question.type === 'custom' || question.type.startsWith('custom')) {
      // Handle custom questions with different scales
      const scale = question.scale || 5;
      
      // Use star rating for 6-point scale questions
      if (scale === 6) {
        return renderStarRating(
          fieldName, 
          question.text, 
          isLast,
          question.lowLabel || "Very Dissatisfied",
          question.highLabel || "Very Satisfied"
        );
      }
      
      // Use the custom scale anchors if provided, otherwise use default labels
      const lowLabel = question.lowLabel || "Strongly Disagree";
      const highLabel = question.highLabel || "Strongly Agree";
      
      return renderLikertScale(
        fieldName,
        question.text,
        scale,
        lowLabel,
        highLabel,
        isLast
      );
    }
    
    return null;
  };

  const renderIntroStep = () => {
    return (
      <div className="bg-white p-6 md:p-8 rounded-lg shadow-sm border border-gray-200 text-center">
        <h1 className="text-3xl font-bold mb-6">Welcome to Our Survey!</h1>
        
        <div className="flex justify-center mb-8">
          <img 
            src="/lovable-uploads/83efd4eb-4b5d-42fd-9942-d241ea32a3ee.png" 
            alt="Survey Illustration" 
            className="max-w-full md:max-w-md h-auto"
          />
        </div>
        
        <div className="max-w-2xl mx-auto text-left">
          <p className="text-lg mb-6">Thank you for taking the time to provide your valuable feedback.</p>
          
          <ul className="space-y-4 mb-8 list-disc pl-6">
            <li className="text-lg">
              This survey will only take <strong>1 minute</strong> to complete.
            </li>
            <li className="text-lg">
              Your responses are anonymous and will be kept confidential.
            </li>
          </ul>
          
          <div className="text-center mt-8">
            <Button 
              onClick={() => setCurrentStep("questions")} 
              size="lg"
              className="w-full md:w-auto"
            >
              Start Survey
            </Button>
          </div>
        </div>
      </div>
    );
  };

  const renderThankYouStep = () => {
    return (
      <div className="bg-white p-6 md:p-8 rounded-lg shadow-sm border border-gray-200 text-center">
        <div className="max-w-md mx-auto">
          <div className="text-green-500 mb-4">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-20 w-20 mx-auto" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          
          <h1 className="text-3xl font-bold mb-4">Thank You!</h1>
          
          <p className="text-lg mb-8">
            Your feedback has been successfully submitted. We appreciate your time and input.
          </p>
        </div>
      </div>
    );
  };

  const renderQuestionsStep = () => {
    return (
      <div className="bg-white p-4 sm:p-6 md:p-8 rounded-lg shadow-sm border border-gray-200">
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            {testingType === "prototype" && (
              <div className="space-y-4">
                {renderStarRating("needs" as FormFields, "The product meets my needs.", false, "Strongly disagree", "Strongly agree")}
                {renderStarRating("easeOfUse" as FormFields, "The product is easy to use.", false, "Strongly disagree", "Strongly agree")}
                {renderStarRating(
                  "lookAndFeel" as FormFields, 
                  "How satisfied are you with the product's look and feel?",
                  false,
                  "Very dissatisfied",
                  "Very satisfied"
                )}
                {renderStarRating(
                  "csat" as FormFields,
                  "Rate your experience with the product/features.",
                  additionalQuestions.length === 0,
                  "Very dissatisfied",
                  "Very satisfied"
                )}
              </div>
            )}
            
            {testingType === "system" && (
              <div className="space-y-4">
                {renderLikertScale("q1" as FormFields, "I think that I would like to use this system frequently.")}
                {renderLikertScale("q2" as FormFields, "I found the system unnecessarily complex.")}
                {renderLikertScale("q3" as FormFields, "I thought the system was easy to use.")}
                {renderLikertScale("q4" as FormFields, "I think that I would need the support of a technical person to be able to use this system.")}
                {renderLikertScale("q5" as FormFields, "I found the various functions in this system were well integrated.")}
                {renderLikertScale("q6" as FormFields, "I thought there was too much inconsistency in this system.")}
                {renderLikertScale("q7" as FormFields, "I would imagine that most people would learn to use this system very quickly.")}
                {renderLikertScale("q8" as FormFields, "I found the system very cumbersome to use.")}
                {renderLikertScale("q9" as FormFields, "I felt very confident using the system.")}
                {renderLikertScale("q10" as FormFields, "I needed to learn a lot of things before I could get going with this system.")}
                
                {renderStarRating(
                  "lookAndFeel" as FormFields, 
                  "How satisfied are you with the product's look and feel?"
                )}
                
                {renderStarRating(
                  "performance" as FormFields, 
                  "How satisfied are you with the system performance?"
                )}
                
                {renderStarRating(
                  "needs" as FormFields, 
                  "The product meets my needs.",
                  false,
                  "Strongly disagree",
                  "Strongly agree"
                )}
                
                {renderStarRating(
                  "csat" as FormFields,
                  "Rate your experience with the product/features.",
                  additionalQuestions.length === 0,
                  "Very dissatisfied",
                  "Very satisfied"
                )}
              </div>
            )}

            {/* For non-digital surveys, show CSAT question + additional questions */}
            {testingType === "non-digital" && (
              <div className="space-y-4">
                {renderStarRating(
                  "csat" as FormFields,
                  "Rate your experience with the product/features.",
                  additionalQuestions.length === 0,
                  "Very dissatisfied",
                  "Very satisfied"
                )}
              </div>
            )}

            {/* Render additional questions */}
            {additionalQuestions.length > 0 && (
              <div className="space-y-4">
                {additionalQuestions.map((question, index) => 
                  renderAdditionalQuestion(
                    question, 
                    index, 
                    index === additionalQuestions.length - 1
                  )
                )}
              </div>
            )}
            
            <div className="mt-8 mb-4">
              {/* Container above submit button */}
            </div>
            
            <Button
              type="submit" 
              className="w-full bg-[#1b65f8] hover:bg-blue-700"
              disabled={form.formState.isSubmitting}
            >
              {form.formState.isSubmitting ? "Submitting..." : "Submit Survey"}
            </Button>
          </form>
        </Form>
      </div>
    );
  };
  
  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="container max-w-3xl mx-auto px-4">
        {currentStep === "intro" && renderIntroStep()}
        {currentStep === "questions" && renderQuestionsStep()}
        {currentStep === "thanks" && renderThankYouStep()}
      </div>
    </div>
  );
};

export default SurveyForm;
