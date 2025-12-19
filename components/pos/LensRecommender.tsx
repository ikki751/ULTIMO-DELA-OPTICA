


import React, { useMemo } from 'react';
import { InventoryProduct, PriceMatrix, CombinedPriceTier, PriceTier } from '../../types';
import { checkLensCompatibility } from '../../utils/opticalCalculations';
import { formatCurrency } from '../../utils/formatter';
import Card from '../ui/Card';
import Button from '../ui/Button';

interface LensRecommenderProps {
  prescriptionData: any;
  inventory: InventoryProduct[];
  onAddToCart: (product: InventoryProduct) => void;
  themeColor: string;
  onImageClick: (url: string) => void;
}

const displayPrice = (price: number | PriceMatrix) => {
    if (typeof price === 'number') return formatCurrency(price);
    
    let minPrice = Infinity;
    const matrix = price as PriceMatrix;
    const allTiers: PriceTier[] = [
        ...(matrix.sphPositive || []), 
        ...(matrix.sphNegative || []), 
        ...(matrix.cylPurePositive || []),
        ...(matrix.cylPureNegative || []),
    ];

    for (const tier of allTiers) {
        if (tier.price < minPrice) minPrice = tier.price;
    }

    const combinedTiers: CombinedPriceTier[] = [
        ...(Object.values(matrix.sphWithPositiveCyl || {}).flat()),
        ...(Object.values(matrix.sphWithNegativeCyl || {}).flat()),
    ];

    for (const tier of combinedTiers) {
        if (tier.price < minPrice) minPrice = tier.price;
    }
    
    if (minPrice === Infinity) return 'Precio variable';
    
    return `desde ${formatCurrency(minPrice)}`;
};

const getNumericPrice = (price: number | PriceMatrix): number => {
    if (typeof price === 'number') return price;
    
    let minPrice = Infinity;
    const matrix = price as PriceMatrix;
    const allTiers: PriceTier[] = [
        ...(matrix.sphPositive || []), 
        ...(matrix.sphNegative || []), 
        ...(matrix.cylPurePositive || []),
        ...(matrix.cylPureNegative || [])
    ];
    
    for (const tier of allTiers) {
        if (tier.price < minPrice) minPrice = tier.price;
    }

    const combinedTiers: CombinedPriceTier[] = [
        ...(Object.values(matrix.sphWithPositiveCyl || {}).flat()),
        ...(Object.values(matrix.sphWithNegativeCyl || {}).flat()),
    ];

    for (const tier of combinedTiers) {
        if (tier.price < minPrice) minPrice = tier.price;
    }
    
    return minPrice === Infinity ? 0 : minPrice;
};


const LensItem: React.FC<{ lens: InventoryProduct; onAddToCart: (product: InventoryProduct) => void; themeColor: string; onImageClick: (url: string) => void; }> = ({ lens, onAddToCart, themeColor, onImageClick }) => (
    <div className="bg-white p-2 rounded-lg shadow-sm flex items-center justify-between transition-all hover:shadow-md hover:scale-[1.02]">
        <div className="flex items-center gap-2 flex-grow min-w-0">
            {lens.imageUrl ? (
                <img 
                  src={lens.imageUrl} 
                  alt={lens.name} 
                  className="h-10 w-10 object-cover rounded-md flex-shrink-0 cursor-pointer hover:scale-110 transition-transform"
                  onClick={() => onImageClick(lens.imageUrl!)}
                />
            ) : (
                <div className="h-10 w-10 bg-gray-200 rounded-md flex-shrink-0 flex items-center justify-center text-gray-400">
                    <i className="fa-solid fa-image"></i>
                </div>
            )}
            <div className="flex-grow min-w-0">
              <p className="text-sm font-semibold text-gray-800 truncate" title={lens.name}>{lens.name}</p>
              <p className="text-xs text-gray-500">{displayPrice(lens.price)}</p>
            </div>
        </div>
        <Button size="sm" variant="ghost" themeColor={themeColor} onClick={() => onAddToCart(lens)} title={`Añadir ${lens.name} al carro`}>
          <i className="fa-solid fa-plus"></i>
        </Button>
    </div>
);


const LensRecommender: React.FC<LensRecommenderProps> = ({ prescriptionData, inventory, onAddToCart, themeColor, onImageClick }) => {
  const recommendations = useMemo(() => {
    const compatibleLenses = inventory.filter(p => 
      p.type === 'Lentes' && checkLensCompatibility(p, prescriptionData).isCompatible
    );

    const isPremium = (p: InventoryProduct) => {
        const material = p.stockLensDetails?.material;
        return material === 'Alto Índice 1.74' || material === 'Alto Índice 1.67' || material === 'High-Lite 1.7';
    };

    const isStandard = (p: InventoryProduct) => {
        const material = p.stockLensDetails?.material;
        return material === 'Alto Índice 1.60' || material === 'Alto Índice 1.56' || material === 'Policarbonato';
    };

    const isSpecialty = (p: InventoryProduct) => {
        const foco = p.stockLensDetails?.foco;
        const treatments = p.stockLensDetails?.tratamientos || [];
        const name = p.name.toLowerCase(); 
        
        return foco === 'Multifocal' || foco === 'Bifocal' || foco === 'Bifocal invisible' ||
               treatments.includes('Fotocromático') ||
               name.includes('colormatic') || name.includes('polarized') || name.includes('sport') || name.includes('ergo');
    };

    const premium: InventoryProduct[] = [];
    const standard: InventoryProduct[] = [];
    const economic: InventoryProduct[] = [];
    const specialty: InventoryProduct[] = [];

    const sortedLenses = [...compatibleLenses].sort((a, b) => {
        const priceA = getNumericPrice(a.price);
        const priceB = getNumericPrice(b.price);
        return priceA - priceB;
    });

    for (const lens of sortedLenses) {
        if (isSpecialty(lens)) {
            specialty.push(lens);
        } else if (isPremium(lens)) {
            premium.push(lens);
        } else if (isStandard(lens)) {
            standard.push(lens);
        } else {
            economic.push(lens);
        }
    }
    
    const takeBest = (lenses: InventoryProduct[], count: number) => {
        return lenses.sort((a,b) => {
            const priceA = getNumericPrice(a.price);
            const priceB = getNumericPrice(b.price);
            return priceB - priceA;
        }).slice(0, count);
    }

    const categorized = {
      premium: takeBest(premium, 3),
      standard: takeBest(standard, 3),
      economic: takeBest(economic, 3),
      specialty: takeBest(specialty, 4),
    };
    
    Object.keys(categorized).forEach(key => {
        const typedKey = key as keyof typeof categorized;
        if (categorized[typedKey].length === 0) {
            delete (categorized as any)[typedKey];
        }
    });

    return categorized;
  }, [prescriptionData, inventory]);

  if (Object.keys(recommendations).length === 0) {
    return null;
  }

  return (
    <Card 
        title="Asistente de Lentes Inteligente" 
        actions={<i className="fa-solid fa-wand-magic-sparkles text-2xl" style={{ color: themeColor }}></i>}
    >
      <div className="p-2 -mt-4 mb-4 bg-gray-50 rounded-lg">
        <p className="text-gray-600 text-center text-sm">Basado en la receta, estas son las mejores opciones de nuestro catálogo de proveedores.</p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {recommendations.premium && (
          <div className="p-3 border rounded-lg bg-gray-50/50">
            <h4 className="font-bold text-gray-800 flex items-center gap-2 mb-2 pb-2 border-b"><i className="fa-solid fa-gem text-blue-500"></i>Premium (Alto Índice)</h4>
            <div className="space-y-2">
              {recommendations.premium.map(lens => (
                <LensItem key={lens.id} lens={lens} onAddToCart={onAddToCart} themeColor={themeColor} onImageClick={onImageClick} />
              ))}
            </div>
          </div>
        )}
        {recommendations.standard && (
          <div className="p-3 border rounded-lg bg-gray-50/50">
            <h4 className="font-bold text-gray-800 flex items-center gap-2 mb-2 pb-2 border-b"><i className="fa-solid fa-star text-green-500"></i>Estándar</h4>
            <div className="space-y-2">
              {recommendations.standard.map(lens => (
                <LensItem key={lens.id} lens={lens} onAddToCart={onAddToCart} themeColor={themeColor} onImageClick={onImageClick} />
              ))}
            </div>
          </div>
        )}
        {recommendations.economic && (
          <div className="p-3 border rounded-lg bg-gray-50/50">
            <h4 className="font-bold text-gray-800 flex items-center gap-2 mb-2 pb-2 border-b"><i className="fa-solid fa-tag text-gray-500"></i>Económico</h4>
            <div className="space-y-2">
              {recommendations.economic.map(lens => (
                <LensItem key={lens.id} lens={lens} onAddToCart={onAddToCart} themeColor={themeColor} onImageClick={onImageClick} />
              ))}
            </div>
          </div>
        )}
        {recommendations.specialty && (
          <div className="p-3 border rounded-lg bg-gray-50/50">
            <h4 className="font-bold text-gray-800 flex items-center gap-2 mb-2 pb-2 border-b"><i className="fa-solid fa-bolt text-orange-500"></i>Especiales</h4>
            <div className="space-y-2">
              {recommendations.specialty.map(lens => (
                <LensItem key={lens.id} lens={lens} onAddToCart={onAddToCart} themeColor={themeColor} onImageClick={onImageClick} />
              ))}
            </div>
          </div>
        )}
      </div>
    </Card>
  );
};

export default LensRecommender;
