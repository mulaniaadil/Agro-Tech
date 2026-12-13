import { Sprout, Mail, Phone, MapPin, Facebook, Twitter, Instagram, Linkedin } from 'lucide-react';
import { useTranslation } from 'react-i18next';

const Footer = () => {
  const currentYear = new Date().getFullYear();
  const { t } = useTranslation();

  const footerLinks = {
    services: [
      { name: t('footer.sections.services.links.marketPrice', 'Market Price'), href: '/market-price' },
      { name: t('footer.sections.services.links.fertilizer', 'Fertilizer & Soil Health'), href: '/fertilizer' },
      { name: t('footer.sections.services.links.cropAdvisory', 'Crop Advisory'), href: '/crop-advisory' },
      { name: t('footer.sections.services.links.pestControl', 'Plant Disease Control'), href: '/plant-disease' },
    ],
    company: [
      { name: t('footer.sections.company.links.about', 'About Us'), href: '/#about' },
      { name: t('footer.sections.company.links.contact', 'Contact'), href: '/contact' },
      { name: t('footer.sections.company.links.careers', 'Careers'), href: '/careers' },
      { name: t('footer.sections.company.links.privacy', 'Privacy Policy'), href: '/privacy' },
    ],
    support: [
      { name: t('footer.sections.support.links.helpCenter', 'Help Center'), href: '/help' },
      { name: t('footer.sections.support.links.documentation', 'Documentation'), href: '/docs' },
      { name: t('footer.sections.support.links.apiReference', 'API Reference'), href: '/api' },
      { name: t('footer.sections.support.links.community', 'Community'), href: '/community' },
    ]
  };

  const socialLinks = [
    { icon: <Facebook className="h-5 w-5" />, href: '#', name: 'Facebook' },
    { icon: <Twitter className="h-5 w-5" />, href: '#', name: 'Twitter' },
    { icon: <Instagram className="h-5 w-5" />, href: '#', name: 'Instagram' },
    { icon: <Linkedin className="h-5 w-5" />, href: '#', name: 'LinkedIn' },
  ];

  return (
    <footer className="bg-primary text-primary-foreground">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Main Footer Content */}
        <div className="py-16">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
            {/* Company Info */}
            <div className="lg:col-span-1">
              <div className="flex items-center space-x-2 mb-4">
                <Sprout className="h-8 w-8 text-accent" />
                <span className="text-2xl font-bold">{t('footer.companyName', 'AgroTech')}</span>
              </div>
              <p className="text-primary-foreground/80 mb-6 leading-relaxed">
                {t('footer.companyDescription', 'Empowering farmers with cutting-edge technology and data-driven insights for sustainable and profitable agriculture.')}
              </p>
              
              {/* Contact Info */}
              <div className="space-y-3">
                <div className="flex items-center space-x-3">
                  <Mail className="h-4 w-4 text-accent" />
                  <span className="text-sm text-primary-foreground/80">{t('footer.contact.email', 'mobo@kgpian.iitkgp.ac.in')}</span>
                </div>
                <div className="flex items-center space-x-3">
                  <Phone className="h-4 w-4 text-accent" />
                  <span className="text-sm text-primary-foreground/80">{t('footer.contact.phone', '+91 7481848499')}</span>
                </div>
                <div className="flex items-center space-x-3">
                  <MapPin className="h-4 w-4 text-accent" />
                  <span className="text-sm text-primary-foreground/80">{t('footer.contact.address', 'IIT Kharagpur')}</span>
                </div>
              </div>
            </div>

            {/* Services */}
            <div>
              <h3 className="text-lg font-semibold mb-4">{t('footer.sections.services.title', 'Services')}</h3>
              <ul className="space-y-2">
                {footerLinks.services.map((link) => (
                  <li key={link.name}>
                    <a 
                      href={link.href}
                      className="text-primary-foreground/80 hover:text-accent transition-colors duration-200"
                    >
                      {link.name}
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            {/* Company */}
            <div>
              <h3 className="text-lg font-semibold mb-4">{t('footer.sections.company.title', 'Company')}</h3>
              <ul className="space-y-2">
                {footerLinks.company.map((link) => (
                  <li key={link.name}>
                    <a 
                      href={link.href}
                      className="text-primary-foreground/80 hover:text-accent transition-colors duration-200"
                    >
                      {link.name}
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            {/* Support */}
            <div>
              <h3 className="text-lg font-semibold mb-4">{t('footer.sections.support.title', 'Support')}</h3>
              <ul className="space-y-2 mb-6">
                {footerLinks.support.map((link) => (
                  <li key={link.name}>
                    <a 
                      href={link.href}
                      className="text-primary-foreground/80 hover:text-accent transition-colors duration-200"
                    >
                      {link.name}
                    </a>
                  </li>
                ))}
              </ul>

              {/* Social Links */}
              <div>
                <h4 className="font-semibold mb-3">{t('footer.followUs', 'Follow Us')}</h4>
                <div className="flex space-x-3">
                  {socialLinks.map((social) => (
                    <a
                      key={social.name}
                      href={social.href}
                      className="w-8 h-8 bg-primary-foreground/10 rounded-full flex items-center justify-center hover:bg-accent hover:text-primary transition-colors duration-200"
                      aria-label={social.name}
                    >
                      {social.icon}
                    </a>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="border-t border-primary-foreground/20 py-6">
          <div className="flex flex-col md:flex-row justify-between items-center">
            <p className="text-primary-foreground/60 text-sm">
              © {currentYear} {t('footer.copyright', 'AgroTech. All rights reserved.')}
            </p>
            <div className="flex space-x-6 mt-4 md:mt-0">
              <a href="/privacy" className="text-primary-foreground/60 hover:text-accent text-sm transition-colors">
                {t('footer.sections.company.links.privacy', 'Privacy Policy')}
              </a>
              <a href="/terms" className="text-primary-foreground/60 hover:text-accent text-sm transition-colors">
                {t('footer.sections.company.links.termsOfService', 'Terms of Service')}
              </a>
              <a href="/cookies" className="text-primary-foreground/60 hover:text-accent text-sm transition-colors">
                {t('footer.sections.company.links.cookiePolicy', 'Cookie Policy')}
              </a>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;