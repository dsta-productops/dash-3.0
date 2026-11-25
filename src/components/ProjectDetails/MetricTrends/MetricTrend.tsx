// @ts-nocheck
import React, { useMemo } from 'react';
import * as Recharts from 'recharts';
import { METRIC_COLORS } from "@/components/ui/chart/ChartConstants";
interface MetricTrendProps {
  title: string;
  data: any[];
  metrics: string[];
  formatAs: 'number' | 'rating' | 'percentage';
  type: 'line' | 'bar';
  maxBarValue?: number;
  maxYValue?: number;
}
const MetricTrend: React.FC<MetricTrendProps> = ({
  title,
  data,
  metrics,
  formatAs,
  type,
  maxBarValue = 6,
  maxYValue
}) => {
  // Process data to combine by date
  const chartData = useMemo(() => {
    if (!data || data.length === 0) return [];

    // Group data by date
    const dataByDate = new Map();
    data.forEach(item => {
      const {
        date,
        value,
        displayName,
        dataKey,
        isManualEntry,
        testUsers
      } = item;
      if (!date || !dataKey) return;
      if (!dataByDate.has(date)) {
        dataByDate.set(date, {
          date,
          name: date,
          displayName: displayName || date,
          testUsers: testUsers || 0
        });
      }
      const dateEntry = dataByDate.get(date);

      // Update testUsers if provided and greater than existing value
      if (testUsers && (!dateEntry.testUsers || testUsers > dateEntry.testUsers)) {
        dateEntry.testUsers = testUsers;
      }

      // Ensure CSAT values never exceed 100%
      if ((dataKey === 'CSAT Index' || dataKey === 'CSAT') && value > 100) {
        dateEntry[dataKey] = 100;
      } else {
        dateEntry[dataKey] = value;
      }

      // Mark manual entries
      if (isManualEntry) {
        dateEntry[`${dataKey}IsManual`] = true;
      }
    });

    // Convert map to array and sort by date
    const result = Array.from(dataByDate.values()).sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    console.log(`MetricTrend chart data:`, result);
    console.log(`MetricTrend metrics:`, metrics);
    return result;
  }, [data]);

  // Custom tooltip component
  const CustomTooltip = ({
    active,
    payload,
    label
  }: any) => {
    if (!active || !payload || payload.length === 0) {
      return null;
    }

    // Get test users from payload
    const testUsers = payload[0]?.payload?.testUsers;
    return <div className="bg-white p-4 border border-gray-200 shadow-md rounded-md">
        <p className="font-medium text-gray-800 mb-2">{label}</p>
        
        {/* Show test users once at the top if available */}
        {testUsers && <p className="text-sm text-gray-500 mb-2">Test Users: {testUsers}</p>}
        
        <div className="space-y-1">
          {payload.map((entry: any, index: number) => {
          let displayValue = entry.value;
          let displayName = entry.name;

          // Format value based on type
          if (formatAs === 'percentage' && !entry.name.toLowerCase().includes('sus')) {
            displayValue = `${entry.value.toFixed(1)}%`;
          } else if (formatAs === 'rating') {
            displayValue = entry.value.toFixed(1);
          } else {
            displayValue = entry.value.toFixed(1);
          }

          // Check if this is a manual entry
          const isManualEntry = entry.payload && entry.payload[`${entry.name}IsManual`];
          return <div key={`item-${index}`} className="flex items-center">
                <div className="w-3 h-3 rounded-full mr-2" style={{
              backgroundColor: entry.color
            }} />
                <span className="text-gray-700">
                  {displayName}: <span className="font-medium">{displayValue}</span>
                  {isManualEntry && <span className="text-xs ml-1 text-blue-600">(manual)</span>}
                </span>
              </div>;
        })}
        </div>
      </div>;
  };
  if (!chartData || chartData.length === 0) {
    return <div className="bg-white border border-gray-200 rounded-lg p-6">
        <h3 className="text-lg font-medium text-neutral-900 mb-4">{title}</h3>
        <div className="h-64 flex items-center justify-center bg-gray-50">
          <p className="text-gray-500">No data available</p>
        </div>
      </div>;
  }

  // Determine Y axis domain based on format type and props
  const getYAxisDomain = () => {
    if (maxYValue !== undefined) {
      return [0, maxYValue];
    }
    if (formatAs === 'percentage') {
      return [0, 100];
    }
    if (formatAs === 'rating') {
      return [0, maxBarValue];
    }
    return [0, 'auto'];
  };
  return <div className="bg-white border border-gray-300 rounded-lg p-6">
      <h3 className="text-lg font-medium text-neutral-900 mb-4">{title}</h3>
      <div className="h-80">
        <Recharts.ResponsiveContainer width="100%" height="100%">
          {type === 'line' ? <Recharts.LineChart data={chartData} margin={{
          top: 10,
          right: 30,
          left: 0,
          bottom: 60
        }} // Increased bottom margin from 30 to 60
        >
              <Recharts.CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <Recharts.XAxis dataKey="displayName" stroke="#737373" fontSize={12} tickMargin={10} angle={-30} textAnchor="end" height={50} // Increased from default height
          />
              <Recharts.YAxis stroke="#737373" fontSize={12} domain={getYAxisDomain()} tickFormatter={formatAs === 'percentage' ? value => `${value}%` : undefined} />
              <Recharts.Tooltip content={<CustomTooltip />} />
              <Recharts.Legend verticalAlign="bottom" height={36} wrapperStyle={{
            paddingTop: '20px'
          }} /> {/* Added wrapper style with padding */}
              {metrics.map((metric, index) => {
            const color = METRIC_COLORS[metric] || '#94a3b8';
            return <Recharts.Line key={metric} type="monotone" dataKey={metric} stroke={color} activeDot={{
              r: 8
            }} strokeWidth={2} dot={{
              r: 4,
              stroke: color,
              strokeWidth: 1,
              fill: "#fff"
            }} />;
          })}
            </Recharts.LineChart> : <Recharts.BarChart data={chartData} margin={{
          top: 10,
          right: 30,
          left: 0,
          bottom: 60
        }} // Increased bottom margin from 30 to 60
        >
              <Recharts.CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <Recharts.XAxis dataKey="displayName" stroke="#737373" fontSize={12} tickMargin={10} angle={-30} textAnchor="end" height={50} // Increased from default height
          />
              <Recharts.YAxis stroke="#737373" fontSize={12} domain={getYAxisDomain()} />
              <Recharts.Tooltip content={<CustomTooltip />} />
              <Recharts.Legend verticalAlign="bottom" height={36} wrapperStyle={{
            paddingTop: '20px'
          }} /> {/* Added wrapper style with padding */}
              {metrics.map(metric => <Recharts.Bar key={metric} dataKey={metric} fill={METRIC_COLORS[metric] || '#94a3b8'} radius={[4, 4, 0, 0]} barSize={30} />)}
            </Recharts.BarChart>}
        </Recharts.ResponsiveContainer>
      </div>
    </div>;
};
export default MetricTrend;