
// @ts-nocheck
import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Bot, BarChart3, Lightbulb, MessageCircle } from 'lucide-react';
import AIChat from '@/components/AI/AIChat';
import InsightsGenerator from '@/components/AI/InsightsGenerator';

const AIAnalytics = () => {
  return (
    <div className="container max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-neutral-900 mb-2">AI Analytics</h1>
        <p className="text-neutral-600">
          Get AI-powered insights and analysis from your UX testing data
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-lg flex items-center gap-2">
              <MessageCircle className="h-5 w-5 text-blue-600" />
              Interactive Chat
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-gray-600">
              Ask questions about your UX metrics, get explanations, and receive personalized recommendations.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-lg flex items-center gap-2">
              <BarChart3 className="h-5 w-5 text-green-600" />
              Project Analysis
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-gray-600">
              Get comprehensive AI analysis of individual projects, including trends and improvement suggestions.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-lg flex items-center gap-2">
              <Lightbulb className="h-5 w-5 text-yellow-600" />
              Smart Insights
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-gray-600">
              Generate automated insights across your entire portfolio with customizable filters and time ranges.
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div>
          <AIChat context="general" />
        </div>
        
        <div>
          <InsightsGenerator />
        </div>
      </div>

      <div className="mt-8">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Bot className="h-5 w-5" />
              How to Use AI Analytics
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
              <div>
                <h4 className="font-semibold mb-2">1. Ask Questions</h4>
                <p className="text-gray-600">
                  Use the chat interface to ask about specific metrics, trends, or get recommendations for improvement.
                </p>
              </div>
              <div>
                <h4 className="font-semibold mb-2">2. Generate Insights</h4>
                <p className="text-gray-600">
                  Use the insights generator to get automated analysis across different time periods and project types.
                </p>
              </div>
              <div>
                <h4 className="font-semibold mb-2">3. Export & Share</h4>
                <p className="text-gray-600">
                  Copy AI-generated insights and recommendations to include in reports or share with stakeholders.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default AIAnalytics;
