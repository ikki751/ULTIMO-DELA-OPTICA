
import React, { useState, useRef, useMemo } from 'react';
import Card from '../components/ui/Card';
import Input from '../components/ui/Input';
import Button from '../components/ui/Button';
import Modal, { ConfirmModal } from '../components/ui/Modal';
import { User, Branch, Tenant } from '../types';

interface NavItem {
    name: string;
    icon: React.ReactNode;
    subItems?: NavItem[];
}

// --- SHARED USER TABLE COMPONENT ---
const UserTable: React.FC<{
    users: User[];
    handleOpenModal: (user: User | null, tenantId?: string) => void;
    handleDeleteUser: (id: number) => void;
    themeColor: string;
}> = ({ users, handleOpenModal, handleDeleteUser, themeColor }) => {
    if (users.length === 0) {
        return <p className="text-sm text-gray-500 px-6 pb-4">No hay usuarios en esta vista.</p>;
    }
    return (
        <div className="overflow-x-auto">
            <table className="w-full text-sm text-left text-gray-600">
                <thead className="text-xs text-gray-700 uppercase bg-gray-50">
                    <tr>
                        <th scope="col" className="px-6 py-3">Nombre</th>
                        <th scope="col" className="px-6 py-3">Usuario</th>
                        <th scope="col" className="px-6 py-3">Rol</th>
                        <th scope="col" className="px-6 py-3">Estado</th>
                        <th scope="col" className="px-6 py-3">Acciones</th>
                    </tr>
                </thead>
                <tbody>
                    {users.map((user) => (
                        <tr key={user.id} className="bg-white border-b last:border-b-0 hover:bg-gray-50">
                            <td className="px-6 py-3 font-medium text-gray-900">{user.name}</td>
                            <td className="px-6 py-3 font-mono">{user.username}</td>
                            <td className="px-6 py-3">{user.role}</td>
                            <td className="px-6 py-3">
                                <span className={`px-2 py-1 rounded-full text-xs font-semibold ${user.status === 'Activo' ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'}`}>
                                    {user.status}
                                </span>
                            </td>
                            <td className="px-6 py-3">
                                <div className="flex space-x-1">
                                    <Button variant="ghost" size="sm" onClick={() => handleOpenModal(user, user.tenantId)} themeColor={themeColor} title="Editar"><i className="fa-solid fa-pencil"></i></Button>
                                    <Button variant="danger-ghost" size="sm" onClick={() => handleDeleteUser(user.id)} title="Eliminar"><i className="fa-solid fa-trash"></i></Button>
                                </div>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
};

// --- TENANT ADMIN USER MANAGEMENT ---
interface UserManagementProps {
    themeColor: string;
    users: User[];
    setUsers: React.Dispatch<React.SetStateAction<User[]>>;
    branches: Branch[];
    currentUser: User;
}

const UserManagement: React.FC<UserManagementProps> = ({ themeColor, users, setUsers, branches, currentUser }) => {
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingUser, setEditingUser] = useState<Partial<User> | null>(null);
    const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);
    const [userToDelete, setUserToDelete] = useState<number | null>(null);
    const [showPassword, setShowPassword] = useState(false);

    const { usersByBranch, unassignedUsers } = useMemo(() => {
        const usersByBranch: Record<string, User[]> = {};
        branches.forEach(branch => {
            usersByBranch[branch.id] = [];
        });

        const unassignedUsers: User[] = [];

        users.forEach(user => {
            let assigned = false;
            if (user.accessibleBranchIds && user.accessibleBranchIds.length > 0) {
                user.accessibleBranchIds.forEach(branchId => {
                    if (usersByBranch[branchId]) {
                        usersByBranch[branchId].push(user);
                        assigned = true;
                    }
                });
            }
            if (!assigned) {
                unassignedUsers.push(user);
            }
        });

        // Sort users within each group
        Object.keys(usersByBranch).forEach(branchId => {
            usersByBranch[branchId].sort((a, b) => a.name.localeCompare(b.name));
        });
        unassignedUsers.sort((a, b) => a.name.localeCompare(b.name));
        
        return { usersByBranch, unassignedUsers };

    }, [users, branches]);

    const handleOpenModal = (user: User | null) => {
        const newUserShell: Partial<User> = { 
            id: Date.now(), 
            name: '', 
            role: 'Asistente de Ventas', 
            status: 'Activo', 
            username: '', 
            password: '', 
            accessibleBranchIds: [],
            tenantId: currentUser.tenantId, // Ensure new users are tied to the tenant
        };
        setEditingUser(user ? {...user} : newUserShell);
        setShowPassword(false);
        setIsModalOpen(true);
    };

    const handleSaveUser = () => {
        if (!editingUser) return;
        setUsers(prev => {
            const exists = prev.some(u => u.id === editingUser.id);
            if (exists) {
                return prev.map(u => u.id === editingUser.id ? editingUser as User : u);
            }
            return [...prev, editingUser as User];
        });
        setIsModalOpen(false);
    };

    const handleDeleteUser = (id: number) => {
        setUserToDelete(id);
        setIsConfirmModalOpen(true);
    };
    
    const confirmDeleteUser = () => {
        if(userToDelete !== null) {
            setUsers(prev => prev.filter(u => u.id !== userToDelete));
            setIsConfirmModalOpen(false);
            setUserToDelete(null);
        }
    };

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        const { name, value } = e.target;
        setEditingUser(prev => {
            if (!prev) return null;
            const updated = { ...prev };
            if (name === 'name' || name === 'username' || name === 'password') {
                updated[name] = value;
            } else if (name === 'role') {
                updated.role = value as User['role'];
            } else if (name === 'status') {
                updated.status = value as User['status'];
            }
            return updated;
        });
    };

    const handleBranchAccessChange = (branchId: string) => {
        setEditingUser(prev => {
            if (!prev) return null;
            const currentIds = prev.accessibleBranchIds || [];
            const newIds = currentIds.includes(branchId)
                ? currentIds.filter(id => id !== branchId)
                : [...currentIds, branchId];
            return { ...prev, accessibleBranchIds: newIds };
        });
    };

    const modalTitle = editingUser && users.some(u => u.id === editingUser.id) ? 'Editar Usuario' : 'Añadir Usuario';

    return (
      <>
        <div className="flex justify-end mb-4">
            <Button onClick={() => handleOpenModal(null)} themeColor={themeColor}><i className="fa-solid fa-user-plus mr-2"></i>Añadir Usuario</Button>
        </div>
        
        <div className="space-y-6">
            {branches.map(branch => (
                <Card key={branch.id} className="!p-0">
                    <div className="p-4 sm:p-5">
                        <h3 className="text-xl font-semibold text-gray-800 flex items-center gap-3">
                            <i className="fa-solid fa-store text-gray-500"></i>
                            <span>Sucursal: {branch.name}</span>
                        </h3>
                    </div>
                    <UserTable 
                        users={usersByBranch[branch.id] || []} 
                        handleOpenModal={handleOpenModal}
                        handleDeleteUser={handleDeleteUser}
                        themeColor={themeColor}
                    />
                </Card>
            ))}

            {unassignedUsers.length > 0 && (
                <Card className="!p-0 border-yellow-400 border-2">
                    <div className="p-4 sm:p-5 bg-yellow-50">
                         <h3 className="text-xl font-semibold text-yellow-800 flex items-center gap-3">
                            <i className="fa-solid fa-triangle-exclamation"></i>
                            <span>Usuarios Sin Sucursal Asignada</span>
                        </h3>
                    </div>
                    <UserTable 
                        users={unassignedUsers}
                        handleOpenModal={handleOpenModal}
                        handleDeleteUser={handleDeleteUser}
                        themeColor={themeColor}
                    />
                </Card>
            )}
        </div>
        
        {editingUser && (
            <Modal 
                isOpen={isModalOpen} 
                onClose={() => setIsModalOpen(false)}
                title={modalTitle}
                footer={
                    <div className="flex justify-end">
                        <Button variant="secondary" onClick={() => setIsModalOpen(false)}>Cancelar</Button>
                        <Button onClick={handleSaveUser} className="ml-3" themeColor={themeColor}>Guardar</Button>
                    </div>
                }
            >
                <div className="space-y-4">
                    <Input name="name" label="Nombre Completo" value={editingUser.name || ''} onChange={handleInputChange} />
                    <Input name="username" label="Nombre de Usuario (para login)" value={editingUser.username || ''} onChange={handleInputChange} />
                    <Input 
                        name="password" 
                        label="Contraseña" 
                        type={showPassword ? "text" : "password"} 
                        value={editingUser.password || ''} 
                        onChange={handleInputChange} 
                        placeholder="Dejar en blanco para no cambiar"
                        endIcon={<i className={`fa-solid ${showPassword ? 'fa-eye-slash' : 'fa-eye'}`}></i>}
                        onEndIconClick={() => setShowPassword(!showPassword)}
                    />
                    <div>
                        <label className="block text-sm font-medium text-gray-600 mb-1">Rol</label>
                        <select 
                            name="role" 
                            value={editingUser.role} 
                            onChange={handleInputChange} 
                            className="block w-full rounded-md border-gray-300 shadow-sm sm:text-base transition !bg-white hover:bg-gray-50 text-gray-900 px-4 pr-10 py-3 appearance-none focus:outline-none focus:ring-2 focus:ring-offset-1"
                            style={{
                                backgroundImage: `url("data:image/svg+xml,%3csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 20 20'%3e%3cpath stroke='%236B7280' stroke-linecap='round' stroke-linejoin='round' stroke-width='1.5' d='M6 8l4 4 4-4'/%3e%3c/svg%3e")`,
                                backgroundPosition: 'right 0.75rem center',
                                backgroundSize: '1.25em 1.25em',
                                backgroundRepeat: 'no-repeat',
                                '--tw-ring-color': themeColor,
                            } as any}
                        >
                            <option>Super Administrador</option>
                            <option>Administrador</option>
                            <option>Óptico</option>
                            <option>Especialista</option>
                            <option>Asistente de Ventas</option>
                        </select>
                    </div>
                     <div>
                        <label className="block text-sm font-medium text-gray-600 mb-1">Estado</label>
                        <select 
                            name="status" 
                            value={editingUser.status} 
                            onChange={handleInputChange} 
                            className="block w-full rounded-md border-gray-300 shadow-sm sm:text-base transition !bg-white hover:bg-gray-50 text-gray-900 px-4 pr-10 py-3 appearance-none focus:outline-none focus:ring-2 focus:ring-offset-1"
                             style={{
                                backgroundImage: `url("data:image/svg+xml,%3csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 20 20'%3e%3cpath stroke='%236B7280' stroke-linecap='round' stroke-linejoin='round' stroke-width='1.5' d='M6 8l4 4 4-4'/%3e%3c/svg%3e")`,
                                backgroundPosition: 'right 0.75rem center',
                                backgroundSize: '1.25em 1.25em',
                                backgroundRepeat: 'no-repeat',
                                '--tw-ring-color': themeColor,
                            } as any}
                        >
                            <option>Activo</option>
                            <option>Inactivo</option>
                        </select>
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-600 mb-1">Permisos de Sucursal</label>
                        <div className="p-3 bg-gray-50 rounded-md space-y-2 border">
                            {branches.map(branch => (
                                <label key={branch.id} className="flex items-center space-x-3">
                                    <input
                                        type="checkbox"
                                        checked={editingUser.accessibleBranchIds?.includes(branch.id) || false}
                                        onChange={() => handleBranchAccessChange(branch.id)}
                                        className="h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                                        style={{ accentColor: themeColor }}
                                    />
                                    <span>{branch.name}</span>
                                </label>
                            ))}
                        </div>
                    </div>
                </div>
            </Modal>
        )}
        <ConfirmModal
            isOpen={isConfirmModalOpen}
            onClose={() => setIsConfirmModalOpen(false)}
            onConfirm={confirmDeleteUser}
            title="Eliminar Usuario"
            message="¿Está seguro de que desea eliminar a este usuario? Perderá acceso al sistema. Esta acción no se puede deshacer."
        />
      </>
    );
};

// --- MASTER ADMIN USER MANAGEMENT ---
interface MasterUserManagementProps {
    themeColor: string;
    users: User[];
    setUsers: React.Dispatch<React.SetStateAction<User[]>>;
    branches: Branch[];
    tenants: Tenant[];
}

const MasterUserManagement: React.FC<MasterUserManagementProps> = ({ themeColor, users, setUsers, branches, tenants }) => {
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingUser, setEditingUser] = useState<Partial<User> | null>(null);
    const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);
    const [userToDelete, setUserToDelete] = useState<number | null>(null);
    const [showPassword, setShowPassword] = useState(false);

    const handleOpenModal = (user: Partial<User> | null, tenantId: string) => {
        const newUserShell: Partial<User> = {
            id: Date.now(),
            name: '',
            role: 'Asistente de Ventas',
            status: 'Activo',
            username: '',
            password: '',
            accessibleBranchIds: [],
            tenantId
        };
        setEditingUser(user ? { ...user } : newUserShell);
        setShowPassword(false);
        setIsModalOpen(true);
    };

    const handleSaveUser = () => {
        if (!editingUser) return;
        setUsers(prev => {
            const exists = prev.some(u => u.id === editingUser.id);
            if (exists) {
                return prev.map(u => u.id === editingUser.id ? editingUser as User : u);
            }
            return [...prev, editingUser as User];
        });
        setIsModalOpen(false);
    };
    
    const handleDeleteUser = (id: number) => {
        setUserToDelete(id);
        setIsConfirmModalOpen(true);
    };
    
    const confirmDeleteUser = () => {
        if (userToDelete !== null) {
            setUsers(prev => prev.filter(u => u.id !== userToDelete));
            setIsConfirmModalOpen(false);
            setUserToDelete(null);
        }
    };

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        const { name, value } = e.target;
        setEditingUser(prev => {
            if (!prev) return null;
            const updated = { ...prev };
            if (name === 'name' || name === 'username' || name === 'password') {
                updated[name] = value;
            } else if (name === 'role') {
                updated.role = value as User['role'];
            } else if (name === 'status') {
                updated.status = value as User['status'];
            }
            return updated;
        });
    };

    const handleBranchAccessChange = (branchId: string) => {
        setEditingUser(prev => {
            if (!prev) return null;
            const currentIds = prev.accessibleBranchIds || [];
            const newIds = currentIds.includes(branchId)
                ? currentIds.filter(id => id !== branchId)
                : [...currentIds, branchId];
            return { ...prev, accessibleBranchIds: newIds };
        });
    };
    
    const modalTitle = editingUser && users.some(u => u.id === editingUser.id) ? 'Editar Usuario' : 'Añadir Usuario';
    const branchesForModal = editingUser?.tenantId ? branches.filter(b => b.tenantId === editingUser.tenantId) : [];
    return (
        <>
            <div className="space-y-8">
                {tenants.map(tenant => {
                    const tenantBranches = branches.filter(b => b.tenantId === tenant.id);
                    const tenantUsers = users.filter(u => u.tenantId === tenant.id);

                    const usersByBranch: Record<string, User[]> = tenantBranches.reduce((acc, branch) => {
                        acc[branch.id] = [];
                        return acc;
                    }, {} as Record<string, User[]>);

                    const unassignedUsers: User[] = [];

                    tenantUsers.forEach(user => {
                        let assigned = false;
                        if (user.accessibleBranchIds && user.accessibleBranchIds.length > 0) {
                            user.accessibleBranchIds.forEach(branchId => {
                                if (usersByBranch[branchId]) {
                                    usersByBranch[branchId].push(user);
                                    assigned = true;
                                }
                            });
                        }
                        if (!assigned) {
                            unassignedUsers.push(user);
                        }
                    });

                    return (
                        <Card key={tenant.id} className="!p-0">
                            <div className="p-4 sm:p-5 border-b border-gray-200 flex flex-wrap justify-between items-center gap-2">
                                <h3 className="text-xl font-semibold text-gray-800 flex items-center gap-3">
                                    <i className="fa-solid fa-building-user text-gray-500"></i>
                                    <span>{tenant.name}</span>
                                    <span className={`px-2 py-1 rounded-full text-xs font-semibold ${tenant.status === 'Activo' ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'}`}>
                                        {tenant.status}
                                    </span>
                                </h3>
                                <Button onClick={() => handleOpenModal(null, tenant.id)} themeColor={themeColor}>
                                    <i className="fa-solid fa-user-plus mr-2" />Añadir Usuario
                                </Button>
                            </div>
                            <div className="space-y-6">
                                {tenantBranches.map(branch => (
                                    <div key={branch.id} className="pt-4">
                                        <h4 className="font-semibold text-lg text-gray-700 mb-2 flex items-center gap-2 px-4 sm:px-5">
                                            <i className="fa-solid fa-store text-gray-400"></i>
                                            Sucursal: {branch.name}
                                        </h4>
                                        <UserTable users={usersByBranch[branch.id] || []} handleOpenModal={(user) => handleOpenModal(user, tenant.id)} handleDeleteUser={handleDeleteUser} themeColor={themeColor} />
                                    </div>
                                ))}
                                {unassignedUsers.length > 0 && (
                                    <div className="pt-4">
                                        <h4 className="font-semibold text-lg text-yellow-800 bg-yellow-50 p-2 rounded-md mx-4 sm:mx-5 mb-2 flex items-center gap-2">
                                            <i className="fa-solid fa-triangle-exclamation"></i>
                                            Usuarios Sin Sucursal Asignada
                                        </h4>
                                        <UserTable users={unassignedUsers} handleOpenModal={(user) => handleOpenModal(user, tenant.id)} handleDeleteUser={handleDeleteUser} themeColor={themeColor} />
                                    </div>
                                )}
                                {tenantBranches.length === 0 && unassignedUsers.length === 0 && (
                                    <p className="text-center text-gray-500 py-6">Este inquilino no tiene sucursales ni usuarios.</p>
                                )}
                            </div>
                        </Card>
                    );
                })}
            </div>

            {editingUser && (
                <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title={modalTitle} footer={
                    <div className="flex justify-end gap-2">
                        <Button variant="secondary" onClick={() => setIsModalOpen(false)}>Cancelar</Button>
                        <Button onClick={handleSaveUser} themeColor={themeColor}>Guardar</Button>
                    </div>
                }>
                    <div className="space-y-4">
                       <Input name="name" label="Nombre Completo" value={editingUser.name || ''} onChange={handleInputChange} />
                       <Input name="username" label="Nombre de Usuario (para login)" value={editingUser.username || ''} onChange={handleInputChange} />
                       <Input 
                            name="password" 
                            label="Contraseña" 
                            type={showPassword ? "text" : "password"} 
                            value={editingUser.password || ''} 
                            onChange={handleInputChange} 
                            placeholder="Dejar en blanco para no cambiar"
                            endIcon={<i className={`fa-solid ${showPassword ? 'fa-eye-slash' : 'fa-eye'}`}></i>}
                            onEndIconClick={() => setShowPassword(!showPassword)}
                        />
                        <div>
                           <label className="block text-sm font-medium text-gray-600 mb-1">Rol</label>
                            <select name="role" value={editingUser.role} onChange={handleInputChange} className="block w-full rounded-md border-gray-300 shadow-sm sm:text-base transition !bg-white hover:bg-gray-50 text-gray-900 px-4 py-3">
                                <option>Super Administrador</option>
                                <option>Administrador</option>
                                <option>Óptico</option>
                                <option>Especialista</option>
                                <option>Asistente de Ventas</option>
                            </select>
                        </div>
                        <div>
                           <label className="block text-sm font-medium text-gray-600 mb-1">Estado</label>
                            <select name="status" value={editingUser.status} onChange={handleInputChange} className="block w-full rounded-md border-gray-300 shadow-sm sm:text-base transition !bg-white hover:bg-gray-50 text-gray-900 px-4 py-3">
                                <option>Activo</option>
                                <option>Inactivo</option>
                            </select>
                        </div>
                        {branchesForModal.length > 0 && (
                            <div>
                                <label className="block text-sm font-medium text-gray-600 mb-1">Permisos de Sucursal</label>
                                <div className="p-3 bg-gray-50 rounded-md space-y-2 border max-h-40 overflow-y-auto">
                                    {branchesForModal.map(branch => (
                                        <label key={branch.id} className="flex items-center space-x-3">
                                            <input
                                                type="checkbox"
                                                checked={editingUser.accessibleBranchIds?.includes(branch.id) || false}
                                                onChange={() => handleBranchAccessChange(branch.id)}
                                                className="h-4 w-4 rounded border-gray-300"
                                                style={{ accentColor: themeColor }}
                                            />
                                            <span>{branch.name}</span>
                                        </label>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                </Modal>
            )}

            <ConfirmModal
                isOpen={isConfirmModalOpen}
                onClose={() => setIsConfirmModalOpen(false)}
                onConfirm={confirmDeleteUser}
                title="Eliminar Usuario"
                message="¿Está seguro de que desea eliminar a este usuario? Perderá acceso al sistema. Esta acción no se puede deshacer."
            />
        </>
    );
};

// --- CUSTOMIZATION SETTINGS ---
interface CustomizationSettingsProps {
    logoUrl: string | null;
    themeColor: string;
    onLogoChange: (url: string) => void;
    onThemeColorChange: (color: string) => void;
}

const CustomizationSettings: React.FC<CustomizationSettingsProps> = ({ logoUrl, themeColor, onLogoChange, onThemeColorChange }) => {
    const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            const reader = new FileReader();
            reader.onloadend = () => {
                onLogoChange(reader.result as string);
            };
            reader.readAsDataURL(file);
        }
    };

    return (
        <div className="space-y-6">
            <div className="p-4 border rounded-lg">
                <h4 className="font-semibold text-gray-700 mb-3">Logotipo</h4>
                <Input label="Subir Logotipo (PNG, JPG)" type="file" accept="image/png, image/jpeg" onChange={handleLogoUpload} containerClassName="max-w-sm"/>
                {logoUrl && (
                    <div className="mt-4">
                        <p className="text-sm font-medium text-gray-600 mb-2">Vista Previa:</p>
                        <div className="p-4 bg-gray-100 rounded-md inline-block">
                           <img src={logoUrl} alt="Logo Preview" className="h-16 w-auto object-contain" />
                        </div>
                    </div>
                )}
            </div>
             <div className="p-4 border rounded-lg">
                <h4 className="font-semibold text-gray-700 mb-3">Color de la Marca</h4>
                <label htmlFor="theme-color-picker" className="block text-sm font-medium text-gray-600 mb-1">Color Principal de la Aplicación</label>
                <div className="flex items-center gap-3">
                    <input id="theme-color-picker" type="color" value={themeColor} onChange={(e) => onThemeColorChange(e.target.value)} className="w-12 h-10 p-1 border border-gray-300 rounded-md cursor-pointer"/>
                    <span className="font-mono text-gray-700 bg-gray-100 px-2 py-1 rounded">{themeColor}</span>
                </div>
            </div>
        </div>
    );
};

// --- NAVIGATION SETTINGS ---
interface NavigationSettingsProps {
    navItems: NavItem[];
    setNavItems: React.Dispatch<React.SetStateAction<NavItem[]>>;
}

const NavigationSettings: React.FC<NavigationSettingsProps> = ({ navItems, setNavItems }) => {
    const [draggedItem, setDraggedItem] = useState<NavItem | null>(null);
    const dragNode = useRef<HTMLDivElement | null>(null);

    const handleDragStart = (e: React.DragEvent<HTMLDivElement>, item: NavItem) => {
        setDraggedItem(item);
        dragNode.current = e.currentTarget;
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/html', e.currentTarget.outerHTML);
    };

    const handleDragEnter = (e: React.DragEvent<HTMLDivElement>, targetItem: NavItem) => {
        if (!draggedItem || !dragNode.current || dragNode.current.isSameNode(e.currentTarget)) return;
        
        setNavItems(oldList => {
            const newList = [...oldList];
            const draggedItemIndex = newList.findIndex((i: NavItem) => i.name === draggedItem.name);
            const targetItemIndex = newList.findIndex((i: NavItem) => i.name === targetItem.name);
            
            if (draggedItemIndex === -1 || targetItemIndex === -1) return oldList;

            const [removed] = newList.splice(draggedItemIndex, 1);
            newList.splice(targetItemIndex, 0, removed);
            
            return newList;
        });
    };

    const handleDragEnd = () => {
        setDraggedItem(null);
        dragNode.current = null;
    };
    
    return (
        <div className="space-y-4">
            <p className="text-gray-600">Arrastra y suelta los elementos para reordenar el menú lateral. Los cambios se guardan automáticamente.</p>
            <div className="p-4 border rounded-lg bg-gray-50 space-y-2">
                {navItems.map(item => (
                    <div
                        key={item.name}
                        draggable
                        onDragStart={(e) => handleDragStart(e, item)}
                        onDragEnter={(e) => handleDragEnter(e, item)}
                        onDragOver={(e) => e.preventDefault()}
                        onDragEnd={handleDragEnd}
                        className={`flex items-center p-3 rounded-lg cursor-grab transition-all duration-200 bg-white shadow-sm border ${draggedItem?.name === item.name ? 'opacity-50 scale-105 shadow-lg' : 'hover:bg-gray-100 active:cursor-grabbing'}`}
                    >
                        <i className="fa-solid fa-grip-vertical text-gray-400 mr-4"></i>
                        <span className="w-6 text-center text-gray-600">{item.icon}</span>
                        <span className="ml-4 font-medium text-gray-800">{item.name}</span>
                    </div>
                ))}
            </div>
        </div>
    );
};

// --- MAIN SETTINGS COMPONENT ---
interface SettingsProps {
    logoUrl: string | null;
    themeColor: string;
    onLogoChange: (url: string) => void;
    onThemeColorChange: (color: string) => void;
    users: User[];
    setUsers: React.Dispatch<React.SetStateAction<User[]>>;
    branches: Branch[];
    navItems: NavItem[];
    setNavItems: React.Dispatch<React.SetStateAction<NavItem[]>>;
    currentUser: User;
    tenants: Tenant[];
}

const Settings: React.FC<SettingsProps> = (props) => {
  const [activeTab, setActiveTab] = useState('Users');
  
  const getTabClass = (tabName: string) => {
    return `whitespace-nowrap py-3 px-1 border-b-2 font-medium text-sm transition-colors ${
        activeTab === tabName
            ? 'border-blue-500 text-blue-600'
            : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
        }`;
  }
  
  return (
    <Card title="Configuración de la Aplicación">
        <div className="border-b border-gray-200 mb-5">
            <nav className="-mb-px flex space-x-6" aria-label="Tabs">
                 <button onClick={() => setActiveTab('Users')} className={getTabClass('Users')}>
                    Gestión de Usuarios
                </button>
                <button onClick={() => setActiveTab('Customization')} className={getTabClass('Customization')}>
                    Personalización
                </button>
                <button onClick={() => setActiveTab('Navigation')} className={getTabClass('Navigation')}>
                    Navegación
                </button>
            </nav>
        </div>
        
        <div>
            {activeTab === 'Users' && (
                props.currentUser.role === 'Master' ? (
                    <MasterUserManagement
                        themeColor={props.themeColor}
                        users={props.users}
                        setUsers={props.setUsers}
                        branches={props.branches}
                        tenants={props.tenants}
                    />
                ) : (
                    <UserManagement 
                        themeColor={props.themeColor}
                        users={props.users.filter(u => u.tenantId === props.currentUser.tenantId)}
                        setUsers={props.setUsers} 
                        branches={props.branches.filter(b => b.tenantId === props.currentUser.tenantId)} 
                        currentUser={props.currentUser}
                    />
                )
            )}
            {activeTab === 'Customization' && <CustomizationSettings {...props} />}
            {activeTab === 'Navigation' && <NavigationSettings navItems={props.navItems} setNavItems={props.setNavItems} />}
        </div>
    </Card>
  );
};

export default Settings;
