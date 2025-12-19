import React, { useState, useMemo } from 'react';
import { formatCurrency } from '../../utils/formatter';

interface ChartData {
  label: string;
  value: number;
}

interface InteractiveBarChartProps {
  data: ChartData[];
  themeColor: string;
}

const PADDING = { top: 20, right: 20, bottom: 30, left: 60 };
const SVG_WIDTH = 600;
const SVG_HEIGHT = 300;
const Y_AXIS_TICKS = 5;

const InteractiveBarChart: React.FC<InteractiveBarChartProps> = ({ data, themeColor }) => {
    const [hoveredBar, setHoveredBar] = useState<ChartData | null>(null);
    const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });

    const { xScale, yScale, yAxisLabels } = useMemo(() => {
        const chartWidth = SVG_WIDTH - PADDING.left - PADDING.right;
        const chartHeight = SVG_HEIGHT - PADDING.top - PADDING.bottom;
        
        const maxValue = Math.max(...data.map(d => d.value), 0);
        // Round up to the nearest nice number for the top of the axis
        const topValue = maxValue > 0 ? Math.ceil(maxValue / (Y_AXIS_TICKS * 1000)) * (Y_AXIS_TICKS * 1000) : Y_AXIS_TICKS * 1000;


        const xScale = (index: number) => PADDING.left + index * (chartWidth / data.length);
        const yScale = (value: number) => PADDING.top + chartHeight - (value / topValue) * chartHeight;

        const yAxisLabels = Array.from({ length: Y_AXIS_TICKS + 1 }, (_, i) => {
            const value = topValue * (i / Y_AXIS_TICKS);
            return {
                value,
                y: yScale(value),
            };
        });

        return { xScale, yScale, yAxisLabels };
    }, [data]);
    
    const barWidth = useMemo(() => {
        const chartWidth = SVG_WIDTH - PADDING.left - PADDING.right;
        return (chartWidth / data.length) * 0.7; // 70% of available space for each bar
    }, [data]);
    
    if (data.length === 0) {
        return <div className="flex items-center justify-center h-full text-gray-500">No hay datos de actividad para mostrar.</div>;
    }

    const handleMouseMove = (barData: ChartData, index: number) => {
        setHoveredBar(barData);
        const x = xScale(index) + (barWidth / 2) + ((barWidth * 1.3 - barWidth) / 2); // Center of the hit area
        const y = yScale(barData.value) - 10;
        setTooltipPos({ x, y });
    };

    return (
        <div className="relative h-full w-full">
            <svg viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`} style={{ width: '100%', height: '100%' }}>
                <g className="y-axis">
                    {yAxisLabels.map(({ value, y }) => (
                        <g key={value} transform={`translate(0, ${y})`}>
                            <line
                                x1={PADDING.left - 5}
                                x2={SVG_WIDTH - PADDING.right}
                                stroke="#e5e7eb"
                                strokeWidth="1"
                                strokeDasharray="2,2"
                            />
                            <text
                                x={PADDING.left - 10}
                                dy="0.32em"
                                textAnchor="end"
                                fontSize="10"
                                fill="#6b7280"
                            >
                                {value >= 1000 ? `${value / 1000}k` : value}
                            </text>
                        </g>
                    ))}
                </g>

                <g className="bars">
                    {data.map((d, i) => (
                        <g key={i}>
                            <rect
                                x={xScale(i) + ((barWidth * 1.3 - barWidth) / 2)}
                                y={yScale(d.value)}
                                width={barWidth}
                                height={yScale(0) - yScale(d.value)}
                                fill={themeColor}
                                rx="2"
                                ry="2"
                                opacity={hoveredBar?.label === d.label ? 1 : 0.7}
                                style={{ transition: 'opacity 0.2s ease-in-out' }}
                            >
                               <animate attributeName="height" from="0" to={yScale(0) - yScale(d.value)} dur="0.5s" fill="freeze" />
                               <animate attributeName="y" from={yScale(0)} to={yScale(d.value)} dur="0.5s" fill="freeze" />
                            </rect>
                            <rect
                                x={xScale(i)}
                                y={PADDING.top}
                                width={barWidth * 1.3}
                                height={SVG_HEIGHT - PADDING.top - PADDING.bottom}
                                fill="transparent"
                                onMouseMove={() => handleMouseMove(d, i)}
                                onMouseLeave={() => setHoveredBar(null)}
                            />
                        </g>
                    ))}
                </g>

                 <g className="x-axis">
                    {data.map((d, i) => {
                         if (data.length <= 15 || i % Math.floor(data.length / 10) === 0) {
                             return (
                                 <text
                                     key={i}
                                     x={xScale(i) + (barWidth * 1.3) / 2}
                                     y={SVG_HEIGHT - PADDING.bottom + 15}
                                     textAnchor="middle"
                                     fontSize="10"
                                     fill="#6b7280"
                                 >
                                     {d.label}
                                 </text>
                             );
                         }
                         return null;
                    })}
                </g>
                
                {/* Tooltip */}
                {hoveredBar && (
                    <g
                        transform={`translate(${tooltipPos.x}, ${tooltipPos.y})`}
                        style={{ pointerEvents: 'none', transition: 'transform 0.1s ease-out' }}
                    >
                        <filter id="tooltip-shadow" x="-0.5" y="-0.5" width="2" height="2">
                          <feDropShadow dx="0" dy="1" stdDeviation="1.5" floodColor="#000" floodOpacity="0.2"/>
                        </filter>
                        <rect
                            x="-50"
                            y="-35"
                            width="100"
                            height="30"
                            rx="5"
                            ry="5"
                            fill="white"
                            stroke="#cbd5e1"
                            filter="url(#tooltip-shadow)"
                        />
                        <text
                            textAnchor="middle"
                            y="-23"
                            fontSize="10"
                            fill="#475569"
                            fontWeight="bold"
                        >
                            {hoveredBar.label}
                        </text>
                         <text
                            textAnchor="middle"
                            y="-10"
                            fontSize="10"
                            fill="#1e293b"
                        >
                            {formatCurrency(hoveredBar.value)}
                        </text>
                    </g>
                )}
            </svg>
        </div>
    );
};

export default InteractiveBarChart;
