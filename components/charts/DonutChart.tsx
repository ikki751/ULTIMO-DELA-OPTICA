import React, { useMemo } from 'react';

interface ChartData {
  label: string;
  value: number;
}

interface DonutChartProps {
  data: ChartData[];
  themeColor: string;
}

const COLORS = ['#3b82f6', '#10b981', '#f97316', '#8b5cf6', '#ec4899', '#f59e0b', '#14b8a6', '#64748b'];

const polarToCartesian = (centerX: number, centerY: number, radius: number, angleInDegrees: number) => {
    const angleInRadians = (angleInDegrees - 90) * Math.PI / 180.0;
    return {
        x: centerX + (radius * Math.cos(angleInRadians)),
        y: centerY + (radius * Math.sin(angleInRadians))
    };
};

const DonutChart: React.FC<DonutChartProps> = ({ data, themeColor }) => {
    const totalValue = useMemo(() => data.reduce((sum, item) => sum + item.value, 0), [data]);

    const chartSegments = useMemo(() => {
        if (totalValue === 0) return [];

        let cumulativeAngle = 0;
        return data.map((item, index) => {
            const angle = (item.value / totalValue) * 360;
            const startAngle = cumulativeAngle;
            cumulativeAngle += angle;
            const endAngle = cumulativeAngle;
            
            const start = polarToCartesian(50, 50, 40, endAngle);
            const end = polarToCartesian(50, 50, 40, startAngle);

            const largeArcFlag = endAngle - startAngle <= 180 ? "0" : "1";
            
            const d = [
                "M", start.x, start.y,
                "A", 40, 40, 0, largeArcFlag, 0, end.x, end.y
            ].join(" ");
            
            return {
                d,
                color: COLORS[index % COLORS.length]
            };
        });
    }, [data, totalValue]);
    
    if (data.length === 0) {
        return <div className="flex items-center justify-center h-48 text-gray-500">No hay datos para mostrar.</div>;
    }

    return (
        <div className="flex flex-col md:flex-row items-center justify-center gap-6">
            <div className="relative w-40 h-40 flex-shrink-0">
                <svg viewBox="0 0 100 100">
                    {chartSegments.map((segment, index) => (
                        <path
                            key={index}
                            d={segment.d}
                            fill="none"
                            stroke={segment.color}
                            strokeWidth="20"
                        />
                    ))}
                </svg>
                 <div className="absolute inset-0 flex items-center justify-center">
                    <div className="text-center">
                        <p className="text-xs text-gray-500">Pendientes</p>
                        <p className="font-bold text-2xl" style={{color: themeColor}}>{totalValue}</p>
                    </div>
                </div>
            </div>
             <div className="w-full space-y-2 text-sm">
                {data.map((item, index) => (
                    <div key={item.label} className="flex items-center justify-between">
                        <div className="flex items-center">
                            <span className="w-3 h-3 rounded-full mr-2" style={{ backgroundColor: COLORS[index % COLORS.length] }}></span>
                            <span className="text-gray-700 truncate" title={item.label}>{item.label}</span>
                        </div>
                        <span className="font-semibold text-gray-800">{item.value}</span>
                    </div>
                ))}
            </div>
        </div>
    );
};

export default DonutChart;