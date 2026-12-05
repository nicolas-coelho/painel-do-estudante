import React, { useState, useEffect } from 'react';
import {
  loginWithGoogle,
  loginWithEmail,
  registerWithEmail,
  resetPassword,
  logoutFirebase,
  getFriendlyAuthErrorMessage,
  isEmailAllowed,
} from '../firebase';
import { User } from 'firebase/auth';

interface LoginScreenProps {
  currentUser: User | null;
  darkMode: boolean;
  setDarkMode: (val: boolean) => void;
  initialError?: string | null;
}

type AuthMode = 'login' | 'register' | 'forgot';

export const LoginScreen: React.FC<LoginScreenProps> = ({
  currentUser,
  darkMode,
  setDarkMode,
  initialError,
}) => {
  const [mode, setMode] = useState<AuthMode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(initialError || null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (initialError) {
      setErrorMsg(initialError);
    }
  }, [initialError]);

  const isUnauthorized = currentUser && !isEmailAllowed(currentUser.email);

  const handleGoogleLogin = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setIsLoading(true);
    try {
      await loginWithGoogle();
    } catch (err: any) {
      console.error(err);
      setErrorMsg(getFriendlyAuthErrorMessage(err.code || err.message));
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!email.trim()) {
      setErrorMsg('Por favor, informe seu endereço de e-mail.');
      return;
    }

    if (mode === 'forgot') {
      setIsLoading(true);
      try {
        await resetPassword(email);
        setSuccessMsg(
          'Enviamos um link de redefinição de senha para o seu e-mail. Verifique sua caixa de entrada e o spam.'
        );
      } catch (err: any) {
        setErrorMsg(getFriendlyAuthErrorMessage(err.code || err.message));
      } finally {
        setIsLoading(false);
      }
      return;
    }

    if (!password) {
      setErrorMsg('Por favor, digite sua senha.');
      return;
    }

    if (mode === 'register') {
      if (password.length < 6) {
        setErrorMsg('A senha precisa ter pelo menos 6 caracteres.');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg('As senhas digitadas não coincidem.');
        return;
      }

      setIsLoading(true);
      try {
        await registerWithEmail(email, password, name);
      } catch (err: any) {
        setErrorMsg(getFriendlyAuthErrorMessage(err.code || err.message));
      } finally {
        setIsLoading(false);
      }
      return;
    }

    setIsLoading(true);
    try {
      await loginWithEmail(email, password);
    } catch (err: any) {
      setErrorMsg(getFriendlyAuthErrorMessage(err.code || err.message));
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogout = async () => {
    setIsLoading(true);
    try {
      await logoutFirebase();
      setErrorMsg(null);
      setSuccessMsg(null);
    } finally {
      setIsLoading(false);
    }
  };

  if (isUnauthorized) {
    return (
      <div className="min-h-screen w-full flex flex-col items-center justify-center px-page-margin py-gutter-xl bg-surface text-on-surface font-body antialiased relative">
        <button
          onClick={() => setDarkMode(!darkMode)}
          className="absolute top-6 right-6 w-10 h-10 rounded-full bg-surface-container-low border border-outline-variant text-on-surface hover:bg-surface-container-high flex items-center justify-center transition-colors duration-state-change"
          title={darkMode ? 'Modo Claro' : 'Modo Escuro'}
        >
          <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
            {darkMode ? 'light_mode' : 'dark_mode'}
          </span>
        </button>

        <div className="w-full max-w-md bg-surface-container-lowest rounded-lg p-gutter-xl border border-outline-variant flex flex-col items-center text-center gap-gutter-md">
          <div className="w-14 h-14 rounded-lg bg-error-container flex items-center justify-center">
            <span className="material-symbols-outlined text-error text-headline-lg" aria-hidden="true">
              gpp_bad
            </span>
          </div>
          <h1 className="font-headline text-headline-md text-on-surface">Acesso Restrito</h1>
          <p className="font-body text-body-md text-on-surface-variant">
            A conta <strong className="text-on-surface">{currentUser?.email}</strong> não está na lista de e-mails autorizados para este painel.
          </p>
          <button
            onClick={handleLogout}
            disabled={isLoading}
            className="w-full inline-flex items-center justify-center gap-gutter-sm h-11 px-5 rounded-full bg-primary text-on-primary hover:bg-primary-container font-label text-label-lg transition-colors duration-state-change disabled:opacity-50"
          >
            <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
              logout
            </span>
            <span>Sair e tentar outra conta</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-page-margin py-gutter-xl bg-surface text-on-surface font-body antialiased relative">
      <button
        onClick={() => setDarkMode(!darkMode)}
        className="absolute top-6 right-6 w-10 h-10 rounded-full bg-surface-container-low border border-outline-variant text-on-surface hover:bg-surface-container-high flex items-center justify-center transition-colors duration-state-change"
        title={darkMode ? 'Mudar para Modo Claro' : 'Mudar para Modo Escuro'}
      >
        <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
          {darkMode ? 'light_mode' : 'dark_mode'}
        </span>
      </button>

      <main className="w-full max-w-md flex flex-col items-center gap-gutter-lg">
        {/* Brand Header */}
        <div className="flex flex-col items-center gap-gutter-sm text-center">
          <div className="w-14 h-14 rounded-lg bg-primary-soft flex items-center justify-center">
            <span className="material-symbols-outlined text-primary text-headline-lg" aria-hidden="true">
              auto_stories
            </span>
          </div>
          <h1 className="font-headline text-headline-lg text-on-surface">Painel do Estudante</h1>
          <p className="font-body text-body-md text-on-surface-variant">
            {mode === 'login' && 'Faça login para acessar seu painel de estudos'}
            {mode === 'register' && 'Crie sua conta para sincronizar seus estudos na nuvem'}
            {mode === 'forgot' && 'Informe seu e-mail para redefinir sua senha'}
          </p>
        </div>

        {/* Auth Card */}
        <section
          aria-label="Autenticação"
          className="w-full bg-surface-container-lowest rounded-lg p-gutter-xl flex flex-col gap-gutter-lg border border-outline-variant"
        >
          {errorMsg && (
            <div className="p-3 rounded-md bg-error-container text-on-error-container text-body-md flex items-start gap-gutter-sm">
              <span className="material-symbols-outlined text-error text-title-lg shrink-0 mt-0.5" aria-hidden="true">
                error
              </span>
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3 rounded-md bg-success-container text-on-success-container text-body-md flex items-start gap-gutter-sm">
              <span className="material-symbols-outlined text-success text-title-lg shrink-0 mt-0.5" aria-hidden="true">
                check_circle
              </span>
              <span>{successMsg}</span>
            </div>
          )}

          {mode !== 'forgot' && (
            <>
              <button
                type="button"
                onClick={handleGoogleLogin}
                disabled={isLoading}
                className="w-full inline-flex items-center justify-center gap-gutter-sm h-11 px-5 rounded-full bg-surface-container-low text-on-surface hover:bg-surface-container-high focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors duration-state-change disabled:opacity-50"
              >
                <span className="material-symbols-outlined text-secondary text-title-lg" aria-hidden="true">
                  account_circle
                </span>
                <span className="font-label text-label-lg">
                  {isLoading ? 'Conectando...' : 'Entrar com o Google'}
                </span>
              </button>

              <div className="flex items-center gap-gutter-md">
                <div className="flex-1 h-px bg-outline-variant"></div>
                <span className="font-label text-label-sm text-on-surface-variant">
                  OU CONTINUE COM E-MAIL
                </span>
                <div className="flex-1 h-px bg-outline-variant"></div>
              </div>
            </>
          )}

          <form className="flex flex-col gap-gutter-md" onSubmit={handleSubmit}>
            {mode === 'register' && (
              <div className="flex flex-col gap-gutter-xs">
                <label htmlFor="name" className="font-label text-label-lg text-on-surface">
                  Seu nome
                </label>
                <div className="relative flex items-center">
                  <span
                    className="material-symbols-outlined text-on-surface-variant text-title-lg absolute left-4 pointer-events-none"
                    aria-hidden="true"
                  >
                    person
                  </span>
                  <input
                    id="name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Estudante"
                    className="w-full pl-11 pr-4 py-2.5 rounded-md bg-surface-container-low border border-outline-variant text-on-surface placeholder-on-surface-variant font-body text-body-md focus:border-primary focus:outline-none"
                  />
                </div>
              </div>
            )}

            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="email" className="font-label text-label-lg text-on-surface">
                Endereço de e-mail
              </label>
              <div className="relative flex items-center">
                <span
                  className="material-symbols-outlined text-on-surface-variant text-title-lg absolute left-4 pointer-events-none"
                  aria-hidden="true"
                >
                  mail
                </span>
                <input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="seu.email@unicamp.br"
                  className="w-full pl-11 pr-4 py-2.5 rounded-md bg-surface-container-low border border-outline-variant text-on-surface placeholder-on-surface-variant font-body text-body-md focus:border-primary focus:outline-none"
                  required
                />
              </div>
            </div>

            {mode !== 'forgot' && (
              <div className="flex flex-col gap-gutter-xs">
                <div className="flex items-center justify-between">
                  <label htmlFor="password" className="font-label text-label-lg text-on-surface">
                    Senha
                  </label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => {
                        setMode('forgot');
                        setErrorMsg(null);
                        setSuccessMsg(null);
                      }}
                      className="font-label text-label-sm text-secondary hover:underline"
                    >
                      Esqueceu a senha?
                    </button>
                  )}
                </div>
                <div className="relative flex items-center">
                  <span
                    className="material-symbols-outlined text-on-surface-variant text-title-lg absolute left-4 pointer-events-none"
                    aria-hidden="true"
                  >
                    lock
                  </span>
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-11 pr-11 py-2.5 rounded-md bg-surface-container-low border border-outline-variant text-on-surface font-body text-body-md focus:border-primary focus:outline-none"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                    className="absolute right-3 text-on-surface-variant hover:text-on-surface"
                  >
                    <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                      {showPassword ? 'visibility_off' : 'visibility'}
                    </span>
                  </button>
                </div>
              </div>
            )}

            {mode === 'register' && (
              <div className="flex flex-col gap-gutter-xs">
                <label htmlFor="confirmPassword" className="font-label text-label-lg text-on-surface">
                  Confirmar senha
                </label>
                <div className="relative flex items-center">
                  <span
                    className="material-symbols-outlined text-on-surface-variant text-title-lg absolute left-4 pointer-events-none"
                    aria-hidden="true"
                  >
                    lock
                  </span>
                  <input
                    id="confirmPassword"
                    type={showPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-11 pr-4 py-2.5 rounded-md bg-surface-container-low border border-outline-variant text-on-surface font-body text-body-md focus:border-primary focus:outline-none"
                    required
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="w-full inline-flex items-center justify-center gap-gutter-sm h-11 px-5 rounded-full bg-primary text-on-primary hover:bg-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors duration-state-change mt-gutter-xs disabled:opacity-50"
            >
              <span className="font-label text-label-lg">
                {isLoading
                  ? 'Processando...'
                  : mode === 'login'
                    ? 'Entrar no painel'
                    : mode === 'register'
                      ? 'Criar minha conta'
                      : 'Enviar link de recuperação'}
              </span>
              <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                arrow_forward
              </span>
            </button>
          </form>

          <p className="text-center font-body text-body-md text-on-surface-variant pt-gutter-sm border-t border-outline-variant">
            {mode === 'login' ? (
              <>
                Não possui conta ainda?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setErrorMsg(null);
                    setSuccessMsg(null);
                  }}
                  className="font-label text-label-lg text-secondary hover:underline"
                >
                  Cadastre-se
                </button>
              </>
            ) : (
              <>
                Já possui conta?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setErrorMsg(null);
                    setSuccessMsg(null);
                  }}
                  className="font-label text-label-lg text-secondary hover:underline"
                >
                  Voltar ao login
                </button>
              </>
            )}
          </p>
        </section>

        <div className="flex items-center gap-gutter-xs text-on-surface-variant">
          <span className="material-symbols-outlined text-success text-title-md" aria-hidden="true">
            verified_user
          </span>
          <span className="font-label text-label-sm">
            Acesso protegido por autenticação segura Google Firebase
          </span>
        </div>
      </main>
    </div>
  );
};
