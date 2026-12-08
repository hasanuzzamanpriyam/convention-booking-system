import { Menu, Globe, LogOut, Building2 } from 'lucide-react';
import { useAuth } from '@hooks/useAuth';
import { useLanguage } from '@contexts/LanguageContext';

interface HeaderProps {
  onOpenSidebar: () => void;
}

export function Header({ onOpenSidebar }: HeaderProps) {
  const { user, organization, logout } = useAuth();
  const { language, toggleLanguage, t } = useLanguage();

  return (
    <header className="sticky top-0 z-30 bg-white border-b border-slate-200 print:hidden">
      <div className="flex items-center justify-between h-16 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <button
            onClick={onOpenSidebar}
            className="lg:hidden p-2 text-slate-600 hover:text-[#122B4C] rounded-lg hover:bg-slate-100 transition-colors"
            aria-label="Toggle navigation"
          >
            <Menu className="w-6 h-6" />
          </button>

          <div className="flex items-center gap-2.5">
            <div className="hidden sm:flex w-9 h-9 rounded-lg bg-[#122B4C]/5 text-[#122B4C] items-center justify-center border border-[#122B4C]/10">
              <Building2 className="w-5 h-5 text-[#009D85]" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-bold text-[#122B4C] leading-tight truncate">
                {organization?.name || t('appName')}
              </h1>
              {organization?.phone && (
                <p className="text-xs text-slate-500 hidden sm:block truncate">{organization.phone}</p>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {/* Bengali / English Toggle (Prompt 7) */}
          <button
            onClick={toggleLanguage}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#009D85]/30 bg-[#009D85]/5 hover:bg-[#009D85]/10 text-xs sm:text-sm font-semibold text-[#122B4C] transition-colors"
            title="Switch Language (English / বাংলা)"
            aria-label={`Current language: ${language === 'en' ? 'English' : 'Bengali'}. Click to switch.`}
          >
            <Globe className="w-4 h-4 text-[#009D85]" aria-hidden="true" />
            <span className="hidden sm:inline">{language === 'en' ? 'বাংলা' : 'English'}</span>
            <span className="sm:hidden">{language === 'en' ? 'বাংলা' : 'EN'}</span>
          </button>

          <div className="flex items-center gap-2 pl-3 border-l border-slate-200">
            <div className="w-8 h-8 rounded-full bg-[#122B4C] text-white flex items-center justify-center font-semibold text-sm">
              {user?.name?.charAt(0).toUpperCase() || 'U'}
            </div>
            <div className="hidden md:block text-left">
              <p className="text-sm font-semibold text-[#122B4C] leading-none truncate max-w-[140px]">{user?.name}</p>
              <p className="text-[11px] font-medium text-[#009D85] mt-0.5">{user?.role}</p>
            </div>
            <button
              onClick={logout}
              className="p-2 text-slate-500 hover:text-red-600 rounded-lg hover:bg-red-50 transition-colors"
              title={t('logout')}
              aria-label={t('logout')}
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}