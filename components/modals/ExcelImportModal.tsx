
import React, { useState, useCallback } from 'react';
import Modal from '../ui/Modal';
import Button from '../ui/Button';
import { InventoryProduct, ProductSource } from '../../types';

interface ExcelImportModalProps {
    isOpen: boolean;
    onClose: () => void;
    onImport: (products: Omit<InventoryProduct, 'id' | 'branchId'>[], source: ProductSource, branchId: string) => void;
    branchId: string;
    themeColor: string;
}

const ExcelImportModal: React.FC<ExcelImportModalProps> = ({ isOpen, onClose, onImport, branchId, themeColor }) => {
    const [file, setFile] = useState<File | null>(null);
    const [source, setSource] = useState<ProductSource>('local');
    const [parsedData, setParsedData] = useState<any[]>([]);
    const [errors, setErrors] = useState<string[]>([]);
    const [isLoading, setIsLoading] = useState(false);

    const requiredColumns = ['sku', 'name', 'type', 'price', 'cost', 'stock', 'supplier'];
    const allKnownColumns = [...requiredColumns, 'imageUrl'];

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const selectedFile = e.target.files?.[0];
        if (selectedFile) {
            setFile(selectedFile);
            setErrors([]);
            setParsedData([]);
        }
    };

    const processFile = useCallback(() => {
        if (!file) return;

        setIsLoading(true);
        const reader = new FileReader();
        reader.onload = (e) => {
            const text = e.target?.result as string;
            const lines = text.split(/\r\n|\n/).filter(line => line.trim() !== '');
            if (lines.length < 2) {
                setErrors(['El archivo está vacío o no tiene datos.']);
                setIsLoading(false);
                return;
            }

            const header = lines[0].split(';').map(h => h.trim().toLowerCase().replace(/"/g, ''));
            const missingCols = requiredColumns.filter(col => !header.includes(col));
            if (missingCols.length > 0) {
                setErrors([`Faltan columnas obligatorias en el archivo: ${missingCols.join(', ')}.`]);
                setIsLoading(false);
                return;
            }

            const data = lines.slice(1).map(line => {
                const values = line.split(';');
                const obj: { [key: string]: any } = {};
                header.forEach((col, index) => {
                    obj[col] = values[index]?.trim().replace(/"/g, '') || '';
                });
                return obj;
            });

            setParsedData(data);
            setErrors([]);
            setIsLoading(false);
        };
        reader.onerror = () => {
             setErrors(['Error al leer el archivo.']);
             setIsLoading(false);
        };
        reader.readAsText(file);
    }, [file]);

    const handleImport = () => {
        const productsToImport: Omit<InventoryProduct, 'id' | 'branchId'>[] = parsedData.map(row => {
            const product: any = {
                sku: row.sku,
                name: row.name,
                type: row.type,
                price: parseFloat(row.price) || 0,
                cost: parseFloat(row.cost) || 0,
                stock: parseInt(row.stock, 10) || 0,
                supplier: row.supplier,
                imageUrl: row.imageUrl || '',
                additionalFields: {}
            };

            Object.keys(row).forEach(key => {
                if (!allKnownColumns.includes(key.toLowerCase())) {
                    const value = row[key];
                    // Try to parse as number, if it fails, keep as string
                    const numValue = parseFloat(value);
                    product.additionalFields[key] = isNaN(numValue) || value.trim() === '' ? value : numValue;
                }
            });

            return product;
        });

        onImport(productsToImport, source, branchId);
        onClose();
    };
    
    const downloadTemplate = () => {
        const templateHeader = "sku;name;type;price;cost;stock;supplier;imageUrl;material;genero\n";
        const templateBody = "FR-AC-001;Armazón Acetato Negro;Armazones;85000;40000;10;FrameCorp;https://example.com/img.png;Acetato;Unisex\n";
        // Prepend BOM for Excel compatibility with special characters
        const csvContent = "data:text/csv;charset=utf-8," + encodeURIComponent("\uFEFF" + templateHeader + templateBody);
        const link = document.createElement("a");
        link.setAttribute("href", csvContent);
        link.setAttribute("download", "plantilla_importacion_productos.csv");
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    // Reset state on close
    React.useEffect(() => {
        if (!isOpen) {
            setFile(null);
            setParsedData([]);
            setErrors([]);
            setIsLoading(false);
        }
    }, [isOpen]);

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            title="Importar Productos desde Excel/CSV"
            footer={
                <div className="flex justify-between w-full">
                    <Button variant="secondary" onClick={onClose}>Cancelar</Button>
                    <Button onClick={handleImport} themeColor={themeColor} disabled={parsedData.length === 0}>
                        <i className="fa-solid fa-upload mr-2"></i>Importar {parsedData.length} Productos
                    </Button>
                </div>
            }
        >
            <div className="space-y-4">
                <p className="text-sm text-gray-600">
                    Sube un archivo CSV para añadir o actualizar productos masivamente. Asegúrate de que tu archivo tenga las columnas requeridas. Puedes añadir columnas adicionales para guardar más información.
                </p>

                <Button variant="ghost" onClick={downloadTemplate} themeColor={themeColor}>
                    <i className="fa-solid fa-download mr-2"></i>Descargar Plantilla CSV
                </Button>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
                    <div>
                        <label htmlFor="csv-upload" className="block text-base font-medium text-gray-600 mb-1">Paso 1: Subir Archivo</label>
                        <input
                            id="csv-upload"
                            type="file"
                            accept=".csv,text/csv"
                            onChange={handleFileChange}
                            className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                        />
                    </div>
                    <div>
                         <label className="block text-base font-medium text-gray-600 mb-1">Paso 2: Tipo de Inventario</label>
                        <select
                            value={source}
                            onChange={(e) => setSource(e.target.value as ProductSource)}
                            className="block w-full rounded-md border-gray-300 shadow-sm sm:text-base transition !bg-white hover:bg-gray-50 text-gray-900 px-4 py-2.5"
                        >
                            <option value="local">Stock Local (En Tienda)</option>
                            <option value="supplier">Catálogo Proveedor (A Pedido)</option>
                        </select>
                    </div>
                </div>

                <Button onClick={processFile} disabled={!file || isLoading} className="w-full">
                    {isLoading ? 'Procesando...' : 'Paso 3: Validar y Previsualizar Archivo'}
                </Button>

                {errors.length > 0 && (
                    <div className="p-3 bg-red-100 text-red-800 rounded-lg">
                        <p className="font-bold">Errores encontrados:</p>
                        <ul className="list-disc list-inside text-sm">
                            {errors.map((err, i) => <li key={i}>{err}</li>)}
                        </ul>
                    </div>
                )}
                
                {parsedData.length > 0 && (
                    <div className="animate-fade-in">
                        <p className="font-semibold text-green-700 mb-2">
                           <i className="fa-solid fa-check-circle mr-2"></i>¡Archivo validado! Se encontraron {parsedData.length} filas.
                        </p>
                        <div className="max-h-48 overflow-auto border rounded-lg">
                             <table className="w-full text-xs">
                                <thead className="bg-gray-100 sticky top-0">
                                    <tr>
                                        {Object.keys(parsedData[0]).map(key => <th key={key} className="p-2 text-left font-semibold">{key}</th>)}
                                    </tr>
                                </thead>
                                <tbody className="bg-white">
                                    {parsedData.slice(0, 5).map((row, i) => (
                                        <tr key={i} className="border-t">
                                            {Object.values(row).map((val: any, j) => <td key={j} className="p-2 truncate" title={val}>{val}</td>)}
                                        </tr>
                                    ))}
                                </tbody>
                             </table>
                        </div>
                        {parsedData.length > 5 && <p className="text-xs text-gray-500 text-center mt-1">Mostrando 5 de {parsedData.length} filas.</p>}
                    </div>
                )}
            </div>
        </Modal>
    );
};

export default ExcelImportModal;
