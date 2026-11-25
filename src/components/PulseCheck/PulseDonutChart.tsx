// @ts-nocheck
import React, { useState, useCallback, useMemo } from 'react';
import { PieChart, Pie, Cell, Sector, ResponsiveContainer, Tooltip } from 'recharts';
import { Link } from 'react-router-dom';

interface ProjectSummary {
  projectId: string;
  projectName: string;
  testType: 'prototype' | 'system';
  susScore?: number | null;
  csatScore?: number | null;
  
  status: string;
  nextDueDate?: string | null;
}

interface DonutCategory {
  name: string;
  value: number;
  color: string;
  projects: ProjectSummary[];
  subCategories?: {name: string;count: number;}[];
}

interface PulseDonutChartProps {
  healthy: ProjectSummary[];
  actionRequired: ProjectSummary[];
  dueSoon: ProjectSummary[];
  actionSubCategories: {name: string;count: number;}[];
  onCategorySelect?: (category: string | null) => void;
  compact?: boolean;
}

const CATEGORY_COLORS = {
  healthy: '#bbf7d0', // green-200
  actionRequired: '#fecaca', // red-200
  dueSoon: '#fde68a' // yellow-200
};

const CATEGORY_BORDER_COLORS = {
  healthy: '#4ade80',
  actionRequired: '#f87171',
  dueSoon: '#fbbf24'
};

const renderActiveShape = (props: any) => {
  const {
    cx, cy, innerRadius, outerRadius, startAngle, endAngle,
    fill, payload
  } = props;

  return (
    <g>
      <Sector
        cx={cx}
        cy={cy}
        innerRadius={innerRadius - 4}
        outerRadius={outerRadius + 6}
        startAngle={startAngle}
        endAngle={endAngle}
        fill={fill}
        stroke={payload.borderColor}
        strokeWidth={2} />
      
    </g>);

};

const CustomTooltip = ({ active, payload }: any) => {
  if (!active || !payload?.length) return null;
  const data = payload[0].payload;

  return (
    <div className="bg-white border border-gray-200 rounded-lg shadow-lg p-3 min-w-[180px]">
      <div className="flex items-center gap-2 mb-1">
        <div className="w-3 h-3 rounded-full" style={{ backgroundColor: data.borderColor }} />
        <span className="font-semibold text-sm text-gray-900">{data.name}</span>
      </div>
      <p className="text-sm text-gray-600 ml-5">{data.value} indicator{data.value !== 1 ? 's' : ''}</p>
      {data.subCategories && data.subCategories.length > 0 &&
      <div className="mt-2 ml-5 space-y-0.5">
          {data.subCategories.map((sub: any, i: number) =>
        <p key={i} className="text-xs text-gray-500">• {sub.name}: {sub.count}</p>
        )}
        </div>
      }
    </div>);

};

const PulseDonutChart: React.FC<PulseDonutChartProps> = ({
  healthy,
  actionRequired,
  dueSoon,
  actionSubCategories,
  onCategorySelect,
  compact = false
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  const handleCategorySelect = useCallback((category: string | null) => {
    setSelectedCategory(category);
    onCategorySelect?.(category);
  }, [onCategorySelect]);
  const [activeIndex, setActiveIndex] = useState<number | undefined>(undefined);
  const [actionFilter, setActionFilter] = useState<string | null>(null);

  // Count indicators (each project-testType combination counts separately)
  const { totalIndicators, healthyCount, actionCount, dueCount, totalProjects } = useMemo(() => {
    const hc = healthy.length;
    const ac = actionRequired.length;
    const dc = dueSoon.length;
    // Deduplicate by projectId for center label
    const uniqueProjects = new Set([
      ...healthy.map(p => p.projectId),
      ...actionRequired.map(p => p.projectId),
      ...dueSoon.map(p => p.projectId),
    ]);
    return { totalIndicators: hc + ac + dc, healthyCount: hc, actionCount: ac, dueCount: dc, totalProjects: uniqueProjects.size };
  }, [healthy, actionRequired, dueSoon]);

  const categories: DonutCategory[] = [
  {
    name: 'Healthy',
    value: healthyCount,
    color: CATEGORY_COLORS.healthy,
    projects: healthy
  },
  {
    name: 'Attention Required',
    value: actionCount,
    color: CATEGORY_COLORS.actionRequired,
    projects: actionRequired,
    subCategories: actionSubCategories
  },
  {
    name: 'Due Soon',
    value: dueCount,
    color: CATEGORY_COLORS.dueSoon,
    projects: dueSoon
  }];


  const chartData = categories.
  filter((c) => c.value > 0).
  map((c) => ({
    ...c,
    borderColor: c.name === 'Healthy' ?
    CATEGORY_BORDER_COLORS.healthy :
    c.name === 'Attention Required' ?
    CATEGORY_BORDER_COLORS.actionRequired :
    CATEGORY_BORDER_COLORS.dueSoon
  }));

  const onPieClick = useCallback((_: any, index: number) => {
    const clicked = chartData[index];
    handleCategorySelect(selectedCategory === clicked.name ? null : clicked.name);
  }, [chartData, selectedCategory, handleCategorySelect]);

  const onPieEnter = useCallback((_: any, index: number) => {
    setActiveIndex(index);
  }, []);

  const onPieLeave = useCallback(() => {
    setActiveIndex(undefined);
  }, []);

  const selectedData = selectedCategory ?
  categories.find((c) => c.name === selectedCategory) :
  null;

  const filteredProjects = selectedData ?
  selectedData.name === 'Attention Required' && actionFilter ?
  selectedData.projects.filter((p) => p.status === actionFilter) :
  selectedData.projects :
  [];

  const getPercentage = (count: number) =>
  totalIndicators > 0 ? Math.round(count / totalIndicators * 100) : 0;

  const getCategoryBgColor = (name: string) => {
    switch (name) {
      case 'Healthy':return 'bg-green-50';
      case 'Attention Required':return 'bg-red-50';
      case 'Due Soon':return 'bg-amber-50';
      default:return 'bg-gray-50';
    }
  };

  return (
    <div className={`bg-white border border-gray-200 rounded-lg p-6 mb-6 overflow-hidden ${compact ? 'h-[500px] lg:h-[280px]' : 'h-[700px] lg:h-[360px]'}`}>
      <div className="flex flex-col lg:flex-row gap-6 h-full">
        {/* Donut Chart */}
        <div className="flex flex-col items-center gap-3 sm:flex-row sm:justify-center sm:gap-6 lg:justify-start lg:w-[420px] shrink-0">
          <div className="relative w-[200px] h-[200px]">
            {/* Center text - rendered first so it's behind the chart */}
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none z-0">
              <span className="text-2xl font-bold text-gray-800">{totalProjects}</span>
              <span className="text-xs text-gray-500">Projects</span>
            </div>
            <div className="relative z-10">
              <ResponsiveContainer width="100%" height={200}>
                <PieChart>
                  <Pie
                    data={chartData}
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={85}
                    dataKey="value"
                    activeIndex={activeIndex}
                    activeShape={renderActiveShape}
                    onMouseEnter={onPieEnter}
                    onMouseLeave={onPieLeave}
                    onClick={onPieClick}
                    cursor="pointer"
                    strokeWidth={1}
                    stroke="#fff">
                    
                    {chartData.map((entry, index) =>
                    <Cell key={index} fill={entry.color} />
                    )}
                  </Pie>
                  <Tooltip content={<CustomTooltip />} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Legend */}
          <div className="flex flex-row sm:flex-col gap-1 sm:gap-1.5">
            <div className="font-semibold px-2 pb-0.5 hidden sm:block text-lg text-left text-black">
              {healthy.length + actionRequired.length + dueSoon.length} Indicators
            </div>
            {categories.map((cat) =>
            <button
              key={cat.name}
              onClick={() => handleCategorySelect(selectedCategory === cat.name ? null : cat.name)}
              className={`flex items-center gap-2 text-sm text-left px-2 py-0.5 sm:py-1 rounded transition-colors ${
              selectedCategory === cat.name ? 'bg-gray-100 font-semibold' : 'hover:bg-gray-50'}`
              }>
              
                <div
                className="w-3 h-3 rounded-full shrink-0"
                style={{
                  backgroundColor: cat.name === 'Healthy' ?
                  CATEGORY_BORDER_COLORS.healthy :
                  cat.name === 'Attention Required' ?
                  CATEGORY_BORDER_COLORS.actionRequired :
                  CATEGORY_BORDER_COLORS.dueSoon
                }} />
              
                <span className="text-xs text-gray-700">{cat.value} ({getPercentage(cat.value)}%) {cat.name}</span>
              </button>
            )}
          </div>
        </div>

        {/* Right side: Selected category project list */}
        <div className="flex-1 min-w-0 w-full overflow-y-auto lg:h-full">
          {selectedData ?
          <div className="h-full flex flex-col">
              <div className="mb-3">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-lg font-semibold text-gray-900">{selectedData.name} Indicators</h3>
                  {selectedData.name === 'Attention Required' && actionSubCategories.length > 0 &&
                <div className="flex items-center gap-1.5 ml-auto">
                      {actionSubCategories.map((sub) =>
                  <button
                    key={sub.name}
                    onClick={() => setActionFilter((prev) => prev === sub.name ? null : sub.name)}
                    className={`px-2.5 py-0.5 rounded-full text-xs font-medium transition-colors border ${
                    actionFilter === sub.name ?
                    'bg-red-100 border-red-300 text-red-700' :
                    'bg-gray-100 border-gray-200 text-gray-600 hover:bg-gray-200'}`
                    }>
                    
                          {sub.name} ({sub.count})
                        </button>
                  )}
                    </div>
                }
                </div>
                {selectedData.name === 'Healthy' &&
              <p className="text-xs text-muted-foreground mt-0.5">Indicators that meet the following metric benchmarks: SUS ≥ 68 and CSAT ≥ 75%</p>
              }
                {selectedData.name === 'Due Soon' &&
              <p className="text-xs text-muted-foreground mt-0.5">Indicators where testing is due soon within 30 days</p>
              }
                {selectedData.name === 'Attention Required' &&
              <p className="text-xs text-muted-foreground mt-0.5">Indicators where no testing has been conducted, testing is overdue, or testing was conducted on time but failed one or more metric benchmarks: SUS ≥ 68 and CSAT ≥ 75%</p>
              }
              </div>
              {filteredProjects.length === 0 ?
            <p className="text-sm text-muted-foreground">No indicators in this category</p> :

            <div className="space-y-2 flex-1 overflow-y-auto overflow-x-auto pr-1">
                  {filteredProjects.map((proj, idx) =>
              <div
                key={`${proj.projectId}-${proj.testType}-${idx}`}
                className={`w-full flex flex-col items-start gap-2 px-4 py-2.5 rounded-lg sm:flex-row sm:items-center sm:gap-4 ${getCategoryBgColor(selectedData.name)}`}>
                
                      <div className="flex items-center gap-2 w-full sm:w-auto sm:contents">
                        <Link
                    to={`/project/${proj.projectId}`}
                    className="text-primary hover:underline font-medium text-sm min-w-0 sm:min-w-[140px] break-words">
                    
                          {proj.projectName}
                        </Link>
                        <span className="text-sm text-gray-600 capitalize sm:min-w-[70px]">{proj.testType}</span>
                      </div>
                      <div className="w-full flex flex-wrap items-center gap-x-3 gap-y-1 text-sm sm:w-auto">
                        <span className={`whitespace-nowrap ${proj.susScore !== null && proj.susScore !== undefined && proj.susScore < 68 ? 'text-destructive font-semibold' : ''}`}>
                          <span className="font-semibold">SUS</span>{' '}
                          {proj.susScore !== null && proj.susScore !== undefined ? proj.susScore.toFixed(1) : '-'}
                        </span>
                        <span className={`whitespace-nowrap ${proj.csatScore !== null && proj.csatScore !== undefined && proj.csatScore < 75 ? 'text-destructive font-semibold' : ''}`}>
                          <span className="font-semibold">CSAT</span>{' '}
                          {proj.csatScore !== null && proj.csatScore !== undefined ? `${proj.csatScore.toFixed(1)}%` : '-'}
                        </span>
                        {selectedData?.name === 'Due Soon' &&
                  <span className="min-w-[110px] text-left text-gray-600">
                            <span className="font-semibold">Due</span>{' '}
                            {proj.nextDueDate || '-'}
                          </span>
                  }
                      </div>
                    </div>
              )}
                </div>
            }
            </div> :

          <div className="flex items-center justify-center h-full text-sm text-muted-foreground">
              Click on a chart segment or legend item to view indicators
            </div>
          }
        </div>
      </div>
    </div>);

};

export default PulseDonutChart;