
import React, { useState } from 'react';
import Card from '../components/ui/Card';
import Input from '../components/ui/Input';
import Button from '../components/ui/Button';

interface LoginPageProps {
  onLogin: (username: string, password: string) => boolean;
  logoUrl: string | null;
  themeColor: string;
}

const LoginPage: React.FC<LoginPageProps> = ({ onLogin, logoUrl, themeColor }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    // Simulate network delay
    setTimeout(() => {
      const success = onLogin(username, password);
      if (!success) {
        setError('Nombre de usuario o contraseña incorrectos, o usuario inactivo.');
      }
      setIsLoading(false);
    }, 500);
  };

  return (
    <div className="flex items-center justify-center min-h-screen bg-gray-100">
      <div className="w-full max-w-md px-4">
        <div className="text-center mb-8">
            {logoUrl ? (
            <img src={logoUrl} alt="Logo Bono Ópticas" className="h-20 w-auto object-contain mx-auto" />
            ) : (
             <h1 className="text-4xl font-bold" style={{ color: themeColor }}>Bono Ópticas</h1>
            )}
            <p className="text-xl text-gray-500 mt-2">Sistema de Gestión</p>
        </div>
        
        <Card>
            <form onSubmit={handleSubmit} className="p-4 space-y-6">
                <h2 className="text-2xl font-bold text-center text-gray-800">Iniciar Sesión</h2>
                <Input
                    id="username"
                    label="Nombre de Usuario"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    icon={<i className="fa-solid fa-user"></i>}
                    required
                />
                <Input
                    id="password"
                    label="Contraseña"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    icon={<i className="fa-solid fa-lock"></i>}
                    required
                />
                {error && <p className="text-sm text-red-600 text-center">{error}</p>}
                <Button 
                    type="submit" 
                    className="w-full" 
                    size="lg"
                    themeColor={themeColor}
                    isLoading={isLoading}
                >
                    {isLoading ? 'Ingresando...' : 'Ingresar'}
                </Button>
            </form>
        </Card>
        <p className="text-center text-sm text-gray-400 mt-6">
            © {new Date().getFullYear()} Bono Ópticas. Todos los derechos reservados.
        </p>
      </div>
    </div>
  );
};

export default LoginPage;
