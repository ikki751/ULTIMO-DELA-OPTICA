
import React, { useState } from 'react';
import Card from '../ui/Card';
import Input from '../ui/Input';
import Button from '../ui/Button';
import { formatCurrency } from '../../utils/formatter';
import { User } from '../../types';

interface OpticalMarketProps {
    themeColor: string;
    currentUserRole: string;
    users: User[];
}

interface MarketItem {
    id: string;
    name: string;
    sku: string;
    companies: {
        name: string;
        price: number;
        stock: number;
    }[];
}

const MOCK_MARKET_ITEMS: MarketItem[] = [
    {
        id: 'mkt-1',
        name: 'Lente Orgánico 1.56 AR',
        sku: 'LN-ORG-156-AR',
        companies: [
            { name: 'Mercavisión', price: 2500, stock: 150 },
            { name: 'Santiago Optical', price: 2800, stock: 500 },
            { name: 'Importadora Coreana', price: 2200, stock: 80 },
        ]
    },
    {
        id: 'mkt-2',
        name: 'Lente Policarbonato 1.59 AR',
        sku: 'LN-POLY-159-AR',
        companies: [
            { name: 'Mercavisión', price: 4500, stock: 100 },
            { name: 'Santiago Optical', price: 4200, stock: 300 },
            { name: 'Importadora Coreana', price: 4000, stock: 20 },
        ]
    },
    {
        id: 'mkt-3',
        name: 'Bifocal Flat Top 28 Orgánico',
        sku: 'LN-BF-FT28-ORG',
        companies: [
            { name: 'Mercavisión', price: 6500, stock: 40 },
            { name: 'Santiago Optical', price: 6800, stock: 100 },
            { name: 'Importadora Coreana', price: 6000, stock: 10 },
        ]
    }
];

const OpticalMarket: React.FC<OpticalMarketProps> = ({ themeColor, currentUserRole, users }) => {
    const [isLoggedIn, setIsLoggedIn] = useState(false);
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [marketCart, setMarketCart] = useState<{ itemName: string, company: string, price: number }[]>([]);

    const handleLogin = (e: React.FormEvent) => {
        e.preventDefault();
        
        // Check if current role has permission to access this feature at all
        if (currentUserRole !== 'Super Administrador' && currentUserRole !== 'Master') {
            setError('Acceso restringido. Solo Super Administradores pueden ingresar.');
            return;
        }
        
        // Validate credentials against real user list
        const validUser = users.find(u => u.username === username && u.password === password && u.status === 'Activo');

        if (validUser) {
            setIsLoggedIn(true);
            setError('');
        } else {
            setError('Credenciales inválidas. Ingrese un usuario y contraseña correctos.');
        }
    };

    const addToCart = (itemName: string, company: string, price: number) => {
        setMarketCart([...marketCart, { itemName, company, price }]);
        alert(`Agregado: ${itemName} de ${company}`);
    };

    if (!isLoggedIn) {
        return (
            <Card title="Mercado Óptico (B2B)">
                <div className="flex flex-col items-center justify-center py-6 space-y-4">
                    <div className="bg-blue-100 p-4 rounded-full text-blue-600 mb-2">
                        <i className="fa-solid fa-globe text-3xl"></i>
                    </div>
                    <h3 className="text-lg font-semibold text-gray-700 text-center">
                        Conecte con proveedores mayoristas
                    </h3>
                    <p className="text-sm text-gray-500 text-center px-4">
                        Acceda a precios exclusivos de Mercavisión, Santiago Optical e Importadora Coreana.
                    </p>
                    
                    <form onSubmit={handleLogin} className="w-full max-w-xs space-y-3 mt-4">
                        <Input 
                            placeholder="Usuario Mayorista" 
                            value={username} 
                            onChange={e => setUsername(e.target.value)} 
                        />
                        <Input 
                            type="password" 
                            placeholder="Contraseña" 
                            value={password} 
                            onChange={e => setPassword(e.target.value)} 
                        />
                        {error && <p className="text-xs text-red-500 text-center">{error}</p>}
                        <Button type="submit" themeColor={themeColor} className="w-full">
                            Ingresar al Mercado
                        </Button>
                    </form>
                </div>
            </Card>
        );
    }

    return (
        <Card title="Mercado Óptico - Comparador de Precios" actions={
            <div className="relative">
                <i className="fa-solid fa-cart-shopping text-gray-600 text-xl"></i>
                {marketCart.length > 0 && (
                    <span className="absolute -top-2 -right-2 bg-red-500 text-white text-xs font-bold px-1.5 py-0.5 rounded-full">
                        {marketCart.length}
                    </span>
                )}
            </div>
        }>
            <div className="space-y-6 max-h-96 overflow-y-auto pr-2">
                <div className="flex justify-between items-center bg-gray-50 p-3 rounded-lg border">
                    <p className="text-sm text-gray-600">Bienvenido al portal B2B. Seleccione la mejor oferta.</p>
                    <Button variant="ghost" size="sm" onClick={() => setIsLoggedIn(false)} className="text-red-500">
                        <i className="fa-solid fa-right-from-bracket mr-1"></i> Salir
                    </Button>
                </div>

                {MOCK_MARKET_ITEMS.map(item => (
                    <div key={item.id} className="border rounded-lg overflow-hidden">
                        <div className="bg-gray-100 p-3 border-b flex justify-between items-center">
                            <h4 className="font-bold text-gray-800">{item.name}</h4>
                            <span className="text-xs font-mono text-gray-500">{item.sku}</span>
                        </div>
                        <div className="divide-y">
                            {item.companies.map((comp, idx) => {
                                const isBestPrice = item.companies.every(c => c.price >= comp.price);
                                return (
                                    <div key={idx} className="p-3 flex justify-between items-center hover:bg-blue-50 transition-colors">
                                        <div>
                                            <p className="font-semibold text-gray-700">{comp.name}</p>
                                            <p className="text-xs text-gray-500">Stock: {comp.stock} un.</p>
                                        </div>
                                        <div className="flex items-center gap-3">
                                            <div className="text-right">
                                                <p className={`font-bold ${isBestPrice ? 'text-green-600' : 'text-gray-800'}`}>
                                                    {formatCurrency(comp.price)}
                                                </p>
                                                {isBestPrice && <span className="text-[10px] bg-green-100 text-green-800 px-1 rounded">Mejor Precio</span>}
                                            </div>
                                            <Button 
                                                size="sm" 
                                                themeColor={themeColor} 
                                                onClick={() => addToCart(item.name, comp.name, comp.price)}
                                                title="Agregar al carro B2B"
                                            >
                                                <i className="fa-solid fa-plus"></i>
                                            </Button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                ))}
            </div>
        </Card>
    );
};

export default OpticalMarket;
