import { useState, useEffect } from 'react';
import { Link } from "react-router-dom";
import { Menu, X, Sprout } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useTranslation } from 'react-i18next';
import LanguageSelector from './LanguageSelector';

const Navigation = ({ isHomePage = false }) => {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const { t } = useTranslation();

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 50);
    };

    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const navItems = [
    { name: t('navbar.home'), href: '/' },
    { name: t('navbar.marketPrice'), href: '/market-price' },
    { name: t('navbar.fertilizer'), href: '/fertilizer' },
    { name: t('navbar.cropAdvisory'), href: '/crop-advisory' },
    { name: t('navbar.pestControl'), href: '/plant-disease' },
  ];

  return (
    <nav className={`${isScrolled ? 'nav-sticky' : 'absolute top-0 left-0 right-0 z-50'} transition-all duration-300`}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <Link to="/" className="flex items-center space-x-2">
            <Sprout className={`h-8 w-8 ${isScrolled ? 'text-primary' : (isHomePage ? 'text-white' : 'text-primary')}`} />
            <span className={`text-xl font-bold ${isScrolled ? (isHomePage ? 'text-foreground' : 'text-primary') : (isHomePage ? 'text-white' : 'text-primary')}`}>
              AgroTech
            </span>
          </Link>

          {/* Desktop Navigation */}
          <div className="hidden md:block">
            <div className="ml-10 flex items-baseline space-x-4">
              {/* Language Selector */}
              <LanguageSelector />
              {navItems.map((item) => (
                <Link
                  key={item.name}
                  to={item.href}
                  className={`px-3 py-2 rounded-md text-sm font-medium transition-colors duration-200 ${
                    isScrolled
                      ? (isHomePage ? 'text-foreground hover:text-primary hover:bg-secondary/50' : 'text-primary hover:text-primary/80 hover:bg-secondary/50')
                      : (isHomePage ? 'text-white hover:text-accent hover:bg-white/10' : 'text-primary hover:text-primary/80 hover:bg-secondary/50')
                  }`}
                >
                  {item.name}
                </Link>
              ))}
            </div>
          </div>

          {/* Mobile menu button */}
          <div className="md:hidden">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className={isScrolled ? (isHomePage ? 'text-foreground' : 'text-primary') : (isHomePage ? 'text-white' : 'text-primary')}
            >
              {isMobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </Button>
          </div>
        </div>
      </div>

      {/* Mobile Navigation */}
      {isMobileMenuOpen && (
        <div className="md:hidden bg-background/95 backdrop-blur-md border-t border-border">
          <div className="px-2 pt-2 pb-3 space-y-1">
            {/* Language Selector */}
            <div className="px-3 py-2 mb-2">
              <LanguageSelector />
            </div>
            {navItems.map((item) => (
              <Link
                key={item.name}
                to={item.href}
                className="block px-3 py-2 rounded-md text-base font-medium text-foreground hover:text-primary hover:bg-secondary/50 transition-colors duration-200"
                onClick={() => setIsMobileMenuOpen(false)}
              >
                {item.name}
              </Link>
            ))}
          </div>
        </div>
      )}
    </nav>
  );
};

export default Navigation;