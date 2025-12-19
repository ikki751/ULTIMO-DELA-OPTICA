
import React, { useMemo, useState } from 'react';
import Card from '../components/ui/Card';
import { LabOrder, Tenant, Sale, User, Branch, LabOrderStatus } from '../types';
import { formatCurrency } from '../utils/formatter';
import InteractiveBarChart from '../components/charts/InteractiveBarChart';
import DonutChart from '../components/charts/DonutChart';

interface MasterDashboardProps {
  labOrders: LabOrder[];
  tenants: Tenant[];
  sales: Sale[];
  users: User[];
  branches: Branch[];
  themeColor: string;
}

// --- SUB-COMPONENTS ---
const StatCard: React.FC<{ title: string; value: string | number; icon: React.ReactNode; valueColor?: string }> = ({ title, value, icon, valueColor = 'text-gray-800' }) => (
    <Card>
        <div className="flex items-center">
            <div className="p-3 bg-blue-100 text-blue-600 rounded-full mr-4">
                {icon}
            </div>
            <div>
                <p className="text-base font-medium text-gray-500">{title}</p>
                <p className={`text-3xl font-bold ${valueColor}`}>{value}</p>
            </div>
        </div>
    </Card>
);

type TenantPerformanceData = {
    id: string;
    name: string;
    status: 'Activo' | 'Inactivo';
    branchCount: number;
    userCount: number;
    salesLast30Days: number;
    revenueLast30Days: number;
    avgSaleLast30Days: number;
    pendingOrders: number;
};

// --- MAIN COMPONENT ---
const MasterDashboard: React.FC<MasterDashboardProps> = ({ labOrders, tenants, sales, users, branches, themeColor }) => {
    
    const thirtyDaysAgo = useMemo(() => {
        const date = new Date();
        date.setDate(date.getDate() - 30);
        return date;
    }, []);

    const globalStats = useMemo(() => {
        const recentSales = sales.filter(s => new Date(s.date) >= thirtyDaysAgo);
        const sevenDaysAgo = new Date();
        sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
        
        const overdueOrders = labOrders.filter(o => {
            const isPending = o.status !== 'Terminado' && o.status !== 'Despachado';
            const orderDate = new Date(o.orderDate);
            return isPending && orderDate < sevenDaysAgo;
        });

        return {
            totalRevenue: recentSales.reduce((sum, s) => sum + s.total, 0),
            totalSalesCount: recentSales.length,
            platformScale: {
                tenants: tenants.length,
                branches: branches.length,
                users: users.filter(u => u.status === 'Activo').length,
            },
            overdueOrders: overdueOrders.length,
        };
    }, [sales, tenants, labOrders, users, branches, thirtyDaysAgo]);

     const labOrderStats = useMemo(() => {
        const pendingOrders = labOrders.filter(o => o.status !== 'Terminado' && o.status !== 'Despachado');
        const completedOrders = labOrders.filter(o => o.status === 'Terminado' || o.status === 'Despachado');

        let totalProcessingTime = 0;
        let completedCount = 0;

        completedOrders.forEach(order => {
            const startDate = order.statusHistory.find(h => h.status === 'Trabajo aceptado')?.date;
            const endDate = order.statusHistory.find(h => h.status === 'Terminado' || h.status === 'Despachado')?.date;
            if (startDate && endDate) {
                const diff = new Date(endDate).getTime() - new Date(startDate).getTime();
                totalProcessingTime += diff / (1000 * 60 * 60 * 24); // to days
                completedCount++;
            }
        });

        const statusDistribution = pendingOrders.reduce((acc, order) => {
            acc[order.status] = (acc[order.status] || 0) + 1;
            return acc;
        }, {} as Record<LabOrderStatus, number>);
        
        const chartData = Object.entries(statusDistribution).map(([label, value]) => ({ label, value }));

        return {
            pendingCount: pendingOrders.length,
            averageDays: completedCount > 0 ? (totalProcessingTime / completedCount).toFixed(1) : 'N/A',
            distribution: chartData,
        };
    }, [labOrders]);

     const geographicPerformance = useMemo(() => {
        const maxBranchRevenue = Math.max(...branches.map(branch => {
            return sales
                .filter(s => s.branchId === branch.id && new Date(s.date) >= thirtyDaysAgo)
                .reduce((sum, s) => sum + s.total, 0);
        }), 1); // Avoid division by zero

        return tenants.map(tenant => ({
            ...tenant,
            branches: branches
                .filter(b => b.tenantId === tenant.id)
                .map(branch => {
                    const revenue = sales
                        .filter(s => s.branchId === branch.id && new Date(s.date) >= thirtyDaysAgo)
                        .reduce((sum, s) => sum + s.total, 0);
                    return {
                        ...branch,
                        revenue,
                        performancePercent: (revenue / maxBranchRevenue) * 100,
                    };
                })
                .sort((a,b) => b.revenue - a.revenue)
        })).sort((a,b) => a.name.localeCompare(b.name));
    }, [tenants, branches, sales, thirtyDaysAgo]);

    const criticalActivityLog = useMemo(() => {
        const saleActivities = sales
            .filter(s => s.total > 500000)
            .map(s => ({
                id: `sale-${s.id}`,
                timestamp: new Date(`${s.date}T${s.time}`).toISOString(),
                type: 'Venta Grande',
                icon: <i className="fa-solid fa-star text-yellow-500"></i>,
                description: `Venta de ${formatCurrency(s.total)} por ${s.userName} en ${branches.find(b => b.id === s.branchId)?.name || 'N/A'}.`
            }));
        
        const userActivities = users
            .filter(u => u.role !== 'Master')
            .map(u => ({
                id: `user-${u.id}`,
                timestamp: new Date().toISOString(), // Placeholder, real data would have a createdAt
                type: 'Nuevo Usuario',
                icon: <i className="fa-solid fa-user-plus text-blue-500"></i>,
                description: `Usuario ${u.name} (${u.role}) creado para ${tenants.find(t => t.id === u.tenantId)?.name || 'N/A'}.`
            }));
            
        return [...saleActivities, ...userActivities]
            .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
            .slice(0, 5);
            
    }, [sales, users, tenants, branches]);

    const platformActivityData = useMemo(() => {
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 29);

        const dateLabels = Array.from({ length: 30 }).map((_, i) => {
            const d = new Date();
            d.setDate(d.getDate() - i);
            return d.toISOString().split('T')[0];
        }).reverse();

        const dailyRevenue: Record<string, number> = dateLabels.reduce((acc, date) => ({ ...acc, [date]: 0 }), {});

        sales.forEach(sale => {
            const saleDate = new Date(sale.date);
            if (saleDate >= thirtyDaysAgo) {
                if (dailyRevenue.hasOwnProperty(sale.date)) {
                    dailyRevenue[sale.date] += sale.total;
                }
            }
        });
        
        return Object.entries(dailyRevenue).map(([date, value]) => ({
            label: new Date(date).toLocaleDateString('es-CL', { day: 'numeric', month: 'short', timeZone: 'UTC' }),
            value,
        }));
    }, [sales]);

    return (
        <div className="space-y-8">
            <h1 className="text-3xl font-bold text-gray-800">Panel Maestro de la Plataforma</h1>
            
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                 <StatCard title="Ingresos Globales (30d)" value={formatCurrency(globalStats.totalRevenue)} icon={<i className="fa-solid fa-sack-dollar text-2xl"></i>} />
                 <StatCard title="Escala de la Plataforma" value={`${globalStats.platformScale.tenants} / ${globalStats.platformScale.branches} / ${globalStats.platformScale.users}`} icon={<i className="fa-solid fa-network-wired text-2xl"></i>} />
                 <StatCard title="Ventas Totales (30d)" value={globalStats.totalSalesCount.toLocaleString('es-CL')} icon={<i className="fa-solid fa-file-invoice-dollar text-2xl"></i>} />
                 <StatCard title="Pedidos Atrasados (>7d)" value={globalStats.overdueOrders} valueColor={globalStats.overdueOrders > 0 ? 'text-red-600' : 'text-gray-800'} icon={<i className="fa-solid fa-triangle-exclamation text-2xl"></i>} />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                <Card title="Monitor de Órdenes de Taller Global" className="lg:col-span-1">
                    <div className="flex flex-col h-full">
                        <DonutChart data={labOrderStats.distribution} themeColor={themeColor} />
                        <div className="mt-6 space-y-3 pt-4 border-t">
                            <div className="flex justify-between items-baseline">
                                <span className="font-semibold text-gray-600">Total Pedidos Pendientes:</span>
                                <span className="font-bold text-2xl text-gray-800">{labOrderStats.pendingCount}</span>
                            </div>
                             <div className="flex justify-between items-baseline">
                                <span className="font-semibold text-gray-600">Tiempo Prom. de Finalización:</span>
                                <span className="font-bold text-2xl text-gray-800">{labOrderStats.averageDays} días</span>
                            </div>
                        </div>
                    </div>
                </Card>
                 <div className="lg:col-span-2">
                    <Card title="Actividad de la Plataforma (Ingresos Diarios)" className="h-full">
                         <InteractiveBarChart data={platformActivityData} themeColor={themeColor} />
                    </Card>
                </div>
            </div>
            
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                 <Card title="Rendimiento Geográfico y Comparativo (30d)">
                    <div className="space-y-4 max-h-96 overflow-y-auto pr-2">
                        {geographicPerformance.map(tenant => (
                            <details key={tenant.id} className="bg-gray-50 rounded-lg p-3" open={tenants.length < 3}>
                                <summary className="font-bold text-lg text-gray-800 cursor-pointer">{tenant.name}</summary>
                                <div className="space-y-3 mt-3 pl-4">
                                    {tenant.branches.map(branch => (
                                        <div key={branch.id}>
                                            <div className="flex justify-between text-sm mb-1">
                                                <span className="font-semibold text-gray-700">{branch.name}</span>
                                                <span className="font-medium text-gray-600">{formatCurrency(branch.revenue)}</span>
                                            </div>
                                            <div className="w-full bg-gray-200 rounded-full h-4">
                                                <div className="h-4 rounded-full transition-all duration-500" style={{ width: `${branch.performancePercent}%`, backgroundColor: themeColor }}></div>
                                            </div>
                                        </div>
                                    ))}
                                    {tenant.branches.length === 0 && <p className="text-sm text-gray-500">Este inquilino no tiene sucursales.</p>}
                                </div>
                            </details>
                        ))}
                    </div>
                 </Card>
                 <Card title="Registro de Actividad Crítica">
                    <div className="space-y-4">
                        {criticalActivityLog.map(log => (
                             <div key={log.id} className="flex items-start">
                                <div className="w-8 text-center mt-1 text-xl">{log.icon}</div>
                                <div className="flex-1 ml-3">
                                    <p className="text-base font-medium text-gray-700">{log.description}</p>
                                    <p className="text-sm text-gray-400">{new Date(log.timestamp).toLocaleString('es-CL')}</p>
                                </div>
                            </div>
                        ))}
                        {criticalActivityLog.length === 0 && <p className="text-center text-gray-500 py-8">No hay actividad crítica reciente.</p>}
                    </div>
                 </Card>
            </div>
        </div>
    );
};

export default MasterDashboard;
