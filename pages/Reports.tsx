import React, { useMemo } from 'react';
import { Tenant, Sale, User, Branch } from '../types';
import Card from '../components/ui/Card';

interface StatisticsProps {
    tenants: Tenant[];
    sales: Sale[];
    users: User[];
    branches: Branch[];
}

const Reports: React.FC<StatisticsProps> = ({ tenants, sales, users, branches }) => {

    const tenantUsageStats = useMemo(() => {
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

        return tenants.map(tenant => {
            const tenantSales = sales.filter(s => s.tenantId === tenant.id && new Date(s.date) >= thirtyDaysAgo);
            const tenantUsers = users.filter(u => u.tenantId === tenant.id);

            return {
                id: tenant.id,
                name: tenant.name,
                salesCount: tenantSales.length,
                totalRevenue: tenantSales.reduce((sum, s) => sum + s.total, 0),
                activeUsers: tenantUsers.filter(u => u.status === 'Activo').length,
                totalUsers: tenantUsers.length,
            };
        });
    }, [tenants, sales, users]);

    const branchUsageStats = useMemo(() => {
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

      return branches.map(branch => {
          const tenant = tenants.find(t => t.id === branch.tenantId);
          const branchSales = sales.filter(s => s.branchId === branch.id && new Date(s.date) >= thirtyDaysAgo);
          const branchUsers = users.filter(u => u.accessibleBranchIds.includes(branch.id) && u.status === 'Activo');

          return {
              branchId: branch.id,
              branchName: branch.name,
              tenantName: tenant ? tenant.name : 'N/A',
              salesCount: branchSales.length,
              totalRevenue: branchSales.reduce((sum, s) => sum + s.total, 0),
              activeUsers: branchUsers.length,
          };
      }).sort((a, b) => {
          if (a.tenantName < b.tenantName) return -1;
          if (a.tenantName > b.tenantName) return 1;
          if (a.branchName < b.branchName) return -1;
          if (a.branchName > b.branchName) return 1;
          return 0;
      });
  }, [branches, tenants, sales, users]);

    return (
        <div className="space-y-6 animate-fade-in">
            <h1 className="text-3xl font-bold text-gray-800">Estadísticas de Uso de la Plataforma</h1>
            <Card title="Uso por Inquilino (Últimos 30 días)">
                <div className="overflow-x-auto">
                    <table className="w-full text-base text-left text-gray-600">
                        <thead className="text-base text-gray-700 uppercase bg-gray-50">
                            <tr>
                                <th className="px-6 py-3">Inquilino</th>
                                <th className="px-6 py-3 text-center">Nº Ventas</th>
                                <th className="px-6 py-3 text-right">Ingresos</th>
                                <th className="px-6 py-3 text-center">Usuarios Activos</th>
                            </tr>
                        </thead>
                        <tbody>
                            {tenantUsageStats.map(stat => (
                                <tr key={stat.id} className="bg-white border-b hover:bg-gray-50">
                                    <td className="px-6 py-4 font-bold">{stat.name}</td>
                                    <td className="px-6 py-4 text-center font-mono">{stat.salesCount}</td>
                                    <td className="px-6 py-4 text-right font-mono">{stat.totalRevenue.toLocaleString('es-CL', {style:'currency', currency: 'CLP', minimumFractionDigits: 0})}</td>
                                    <td className="px-6 py-4 text-center font-mono">{stat.activeUsers} / {stat.totalUsers}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </Card>
            <Card title="Uso por Sucursal (Últimos 30 días)">
                <div className="overflow-x-auto">
                    <table className="w-full text-base text-left text-gray-600">
                        <thead className="text-base text-gray-700 uppercase bg-gray-50">
                            <tr>
                                <th className="px-6 py-3">Inquilino</th>
                                <th className="px-6 py-3">Sucursal</th>
                                <th className="px-6 py-3 text-center">Nº Ventas</th>
                                <th className="px-6 py-3 text-right">Ingresos</th>
                                <th className="px-6 py-3 text-center">Usuarios Activos</th>
                            </tr>
                        </thead>
                        <tbody>
                            {branchUsageStats.map(stat => (
                                <tr key={stat.branchId} className="bg-white border-b hover:bg-gray-50">
                                    <td className="px-6 py-4 font-medium text-gray-500">{stat.tenantName}</td>
                                    <td className="px-6 py-4 font-bold">{stat.branchName}</td>
                                    <td className="px-6 py-4 text-center font-mono">{stat.salesCount}</td>
                                    <td className="px-6 py-4 text-right font-mono">{stat.totalRevenue.toLocaleString('es-CL', {style:'currency', currency: 'CLP', minimumFractionDigits: 0})}</td>
                                    <td className="px-6 py-4 text-center font-mono">{stat.activeUsers}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </Card>
        </div>
    );
};

export default Reports;
