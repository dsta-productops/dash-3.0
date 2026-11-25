
// @ts-nocheck

import React from "react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { METRIC_COLORS } from "../ui/chart/ChartConstants";

interface ResultsOverviewChartProps {
  chartData: any[];
}

const ResultsOverviewChart: React.FC<ResultsOverviewChartProps> = ({ chartData }) => {
  return (
    <div className="h-[400px] w-full" style={{ minHeight: '400px' }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={chartData}
          margin={{
            top: 20,
            right: 30,
            left: 20,
            bottom: 80,
          }}
          barCategoryGap="20%"
          barSize={36}
        >
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis 
            dataKey="question" 
            angle={-45} 
            textAnchor="end"
            height={100}
            interval={0}
            tick={{ fontSize: 12 }}
          />
          <YAxis 
            domain={[0, 6]} 
            ticks={[0, 1, 2, 3, 4, 5, 6]}
            tickFormatter={(value) => value.toFixed(0)}
          />
          <Tooltip 
            formatter={(value: number) => [value.toFixed(1), 'Average Rating']}
            cursor={{ fill: 'rgba(0, 0, 0, 0.05)' }}
          />
          <Legend />
          <Bar 
            dataKey="average" 
            fill={METRIC_COLORS.SUS} 
            name="Average Rating"
            isAnimationActive={false}
            radius={[4, 4, 0, 0]}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};

export default ResultsOverviewChart;
