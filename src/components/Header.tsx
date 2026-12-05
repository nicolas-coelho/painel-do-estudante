import React, { useState, useRef, useEffect } from 'react';
import { User } from 'firebase/auth';

export type AppTabId =
  | 'home'
  | 'courses'
  | 'tasks'
  | 'personal'
  | 'calendar'
  | 'active_recall'
  | 'timer'
  | 'notes';

interface HeaderProps {
  darkMode: boolean;
  setDarkMode: (val: boolean) => void;
  activeTab: AppTabId;
  onSelectTab: (tab: AppTabId) => void;
  stats: {
    activeCourses: number;
    pendingTasks: number;
    dueReviews: number;
    studiedMinutesToday: number;
    notesCount: number;
    personalCount: number;
  };
  onExportData: () => void;
  onImportData: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onOpenFirebaseModal: () => void;
  firebaseUser: User | null;
  onLogout?: () => void;
}

interface NavGroup {
  id: 'academic' | 'study' | 'agenda';
  label: string;
  icon: string;
  items: Array<{
    id: AppTabId;
    label: string;
    icon: string;
    count?: number;
  }>;
}

export const Header: React.FC<HeaderProps> = ({
  darkMode,
  setDarkMode,
  activeTab,
  onSelectTab,
  stats,
  onExportData,
  onImportData,
  onOpenFirebaseModal,
  firebaseUser,
  onLogout,
}) => {
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const navRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenGroup(null);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenGroup(null);
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const navGroups: NavGroup[] = [
    {
      id: 'academic',
      label: 'Acadêmico',
      icon: 'school',
      items: [
        { id: 'courses', label: 'Disciplinas', icon: 'menu_book', count: stats.activeCourses },
        { id: 'tasks', label: 'Tarefas', icon: 'view_kanban', count: stats.pendingTasks },
      ],
    },
    {
      id: 'study',
      label: 'Estudo & Foco',
      icon: 'psychology',
      items: [
        {
          id: 'active_recall',
          label: 'Recuperação Ativa',
          icon: 'neurology',
          count: stats.dueReviews > 0 ? stats.dueReviews : undefined,
        },
        { id: 'timer', label: 'Foco & Pomodoro', icon: 'timer' },
        { id: 'notes', label: 'Anotações & Dicas', icon: 'edit_note', count: stats.notesCount },
      ],
    },
    {
      id: 'agenda',
      label: 'Agenda & Pessoal',
      icon: 'calendar_month',
      items: [
        { id: 'calendar', label: 'Google Calendar', icon: 'event' },
        {
          id: 'personal',
          label: 'Vida Pessoal',
          icon: 'account_balance_wallet',
          count: stats.personalCount > 0 ? stats.personalCount : undefined,
        },
      ],
    },
  ];

  const handleTabClick = (tab: AppTabId) => {
    onSelectTab(tab);
    setOpenGroup(null);
    setMobileMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-30 bg-surface-container-lowest border-b border-outline-variant">
      <div
        ref={navRef}
        className="max-w-[1240px] mx-auto px-4 md:px-page-margin py-gutter-md flex flex-col gap-gutter-md"
      >
        {/* Top Row: Brand & Global Actions */}
        <div className="flex items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-md min-w-0">
            <button
              type="button"
              onClick={() => handleTabClick('home')}
              className="w-10 h-10 rounded-md bg-primary-soft flex items-center justify-center shrink-0 hover:opacity-90 transition-opacity"
              title="Ir para Início"
            >
              <span className="material-symbols-outlined text-primary text-headline-md" aria-hidden="true">
                auto_stories
              </span>
            </button>
            <div className="flex flex-col min-w-0">
              <div className="flex items-center gap-gutter-sm flex-wrap">
                <h1 className="font-headline text-title-lg text-on-surface truncate">
                  Painel do Estudante
                </h1>
                <button
                  type="button"
                  onClick={onOpenFirebaseModal}
                  className="inline-flex items-center gap-gutter-xs px-2.5 py-0.5 rounded-full bg-success-container text-on-success-container hover:opacity-90 transition-opacity"
                  title="Sincronização com Google Firebase em Tempo Real"
                >
                  <span className="inline-block w-1.5 h-1.5 rounded-full bg-success animate-pulse" />
                  <span className="font-label text-label-sm">Nuvem ativa</span>
                </button>
              </div>
              <p className="font-body text-body-md text-on-surface-variant hidden sm:block truncate">
                Organização acadêmica, tarefas e foco diário
              </p>
            </div>
          </div>

          <div className="flex items-center gap-gutter-sm shrink-0">
            {firebaseUser && (
              <div className="hidden md:inline-flex items-center gap-gutter-sm px-3 py-1.5 rounded-full bg-surface-container-low">
                {firebaseUser.photoURL ? (
                  <img
                    src={firebaseUser.photoURL}
                    alt={firebaseUser.displayName || 'Avatar'}
                    className="w-5 h-5 rounded-full object-cover"
                  />
                ) : (
                  <span className="material-symbols-outlined text-on-surface-variant text-title-lg" aria-hidden="true">
                    person
                  </span>
                )}
                <span className="font-label text-label-lg text-on-surface max-w-[140px] truncate">
                  {firebaseUser.displayName || firebaseUser.email?.split('@')[0]}
                </span>
              </div>
            )}

            <button
              type="button"
              onClick={() => setDarkMode(!darkMode)}
              aria-label={darkMode ? 'Mudar para Modo Claro' : 'Mudar para Modo Escuro'}
              title={darkMode ? 'Mudar para Modo Claro' : 'Mudar para Modo Escuro'}
              className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-surface-container-low text-on-surface hover:bg-surface-container-high transition-colors duration-state-change"
            >
              <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                {darkMode ? 'light_mode' : 'dark_mode'}
              </span>
            </button>

            <label
              title="Restaurar Backup JSON"
              className="hidden sm:inline-flex cursor-pointer items-center justify-center w-10 h-10 rounded-full bg-surface-container-low text-on-surface hover:bg-surface-container-high transition-colors duration-state-change"
            >
              <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                upload_file
              </span>
              <input type="file" accept=".json" onChange={onImportData} className="hidden" />
            </label>

            <button
              type="button"
              onClick={onExportData}
              aria-label="Fazer backup dos dados"
              title="Exportar Backup JSON"
              className="hidden sm:inline-flex items-center justify-center w-10 h-10 rounded-full bg-surface-container-low text-on-surface hover:bg-surface-container-high transition-colors duration-state-change"
            >
              <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                cloud_download
              </span>
            </button>

            {onLogout && firebaseUser && (
              <button
                type="button"
                onClick={onLogout}
                title="Sair da Conta"
                className="inline-flex items-center justify-center gap-gutter-xs h-10 px-3 sm:px-4 rounded-full bg-surface-container-low text-on-surface hover:bg-surface-container-high transition-colors duration-state-change"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  logout
                </span>
                <span className="font-label text-label-lg hidden sm:inline">Sair</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label="Menu de navegação"
              className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-full bg-surface-container-low text-on-surface hover:bg-surface-container-high transition-colors duration-state-change"
            >
              <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                {mobileMenuOpen ? 'close' : 'menu'}
              </span>
            </button>
          </div>
        </div>

        {/* Desktop Grouped Navigation */}
        <nav aria-label="Navegação principal" className="hidden md:flex items-center justify-between gap-gutter-md pt-gutter-xs">
          <div className="flex items-center gap-gutter-sm flex-wrap">
            <button
              type="button"
              onClick={() => handleTabClick('home')}
              className={`inline-flex items-center gap-gutter-sm px-4 py-2 rounded-full font-label text-label-lg transition-colors duration-state-change ${
                activeTab === 'home'
                  ? 'bg-primary-soft text-on-primary-soft'
                  : 'text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface'
              }`}
            >
              <span
                className="material-symbols-outlined text-title-lg"
                style={activeTab === 'home' ? { fontVariationSettings: "'FILL' 1" } : undefined}
                aria-hidden="true"
              >
                home
              </span>
              <span>Início</span>
            </button>

            {navGroups.map((group) => {
              const activeItem = group.items.find((i) => i.id === activeTab);
              const isGroupActive = Boolean(activeItem);
              const isOpen = openGroup === group.id;
              const groupBadgeCount = group.items.reduce((acc, item) => acc + (item.count || 0), 0);

              return (
                <div key={group.id} className="relative">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenGroup(isOpen ? null : group.id)}
                    className={`inline-flex items-center gap-gutter-sm px-4 py-2 rounded-full font-label text-label-lg transition-colors duration-state-change ${
                      isGroupActive
                        ? 'bg-primary-soft text-on-primary-soft'
                        : 'text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface'
                    }`}
                  >
                    <span
                      className="material-symbols-outlined text-title-lg"
                      style={isGroupActive ? { fontVariationSettings: "'FILL' 1" } : undefined}
                      aria-hidden="true"
                    >
                      {group.icon}
                    </span>
                    <span>
                      {activeItem ? `${group.label} · ${activeItem.label}` : group.label}
                    </span>
                    {groupBadgeCount > 0 && (
                      <span
                        className={`inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full tabular-nums font-label text-label-sm ${
                          isGroupActive
                            ? 'bg-primary text-on-primary'
                            : group.id === 'study' && stats.dueReviews > 0
                              ? 'bg-secondary-container text-on-secondary-container'
                              : 'bg-surface-container text-on-surface'
                        }`}
                      >
                        {groupBadgeCount}
                      </span>
                    )}
                    <span
                      className={`material-symbols-outlined text-title-md transition-transform duration-state-change ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    >
                      expand_more
                    </span>
                  </button>

                  {isOpen && (
                    <div className="absolute left-0 mt-2 w-60 rounded-lg bg-surface-container-lowest border border-outline-variant p-2 shadow-xl z-40 animate-fadeIn">
                      {group.items.map((item) => {
                        const isItemActive = activeTab === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => handleTabClick(item.id)}
                            className={`w-full flex items-center justify-between gap-gutter-sm px-3 py-2.5 rounded-md font-label text-label-lg transition-colors duration-state-change ${
                              isItemActive
                                ? 'bg-primary-soft text-on-primary-soft'
                                : 'text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface'
                            }`}
                          >
                            <span className="flex items-center gap-gutter-sm">
                              <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                                {item.icon}
                              </span>
                              <span>{item.label}</span>
                            </span>
                            {item.count !== undefined && (
                              <span
                                className={`inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full font-label text-label-sm tabular-nums ${
                                  isItemActive
                                    ? 'bg-primary text-on-primary'
                                    : 'bg-surface-container text-on-surface'
                                }`}
                              >
                                {item.count}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="flex items-center gap-gutter-sm text-on-surface-variant font-mono text-mono-md tabular-nums">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-surface-container-low text-tertiary">
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                schedule
              </span>
              <span>{stats.studiedMinutesToday} min hoje</span>
            </span>
          </div>
        </nav>

        {/* Mobile Quick Pills + Drawer */}
        {mobileMenuOpen && (
          <nav
            aria-label="Menu mobile"
            className="md:hidden flex flex-col gap-2 pt-2 border-t border-outline-variant animate-fadeIn"
          >
            <button
              type="button"
              onClick={() => handleTabClick('home')}
              className={`flex items-center gap-gutter-sm px-4 py-2.5 rounded-md font-label text-label-lg ${
                activeTab === 'home'
                  ? 'bg-primary-soft text-on-primary-soft'
                  : 'text-on-surface hover:bg-surface-container-low'
              }`}
            >
              <span className="material-symbols-outlined text-title-lg" aria-hidden="true">home</span>
              <span>Início</span>
            </button>

            {navGroups.map((group) => (
              <div key={group.id} className="flex flex-col gap-1">
                <div className="px-4 pt-2 pb-1 font-label text-label-sm text-on-surface-variant uppercase tracking-wider">
                  {group.label}
                </div>
                {group.items.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleTabClick(item.id)}
                    className={`flex items-center justify-between px-4 py-2.5 rounded-md font-label text-label-lg ${
                      activeTab === item.id
                        ? 'bg-primary-soft text-on-primary-soft'
                        : 'text-on-surface hover:bg-surface-container-low'
                    }`}
                  >
                    <span className="flex items-center gap-gutter-sm">
                      <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                        {item.icon}
                      </span>
                      <span>{item.label}</span>
                    </span>
                    {item.count !== undefined && (
                      <span className="px-2 py-0.5 rounded-full bg-surface-container text-on-surface font-label text-label-sm tabular-nums">
                        {item.count}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            ))}
          </nav>
        )}
      </div>
    </header>
  );
};
