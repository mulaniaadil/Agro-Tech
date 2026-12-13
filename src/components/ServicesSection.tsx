import { useEffect, useRef, useState } from 'react';
import { Link } from "react-router-dom";
import { TrendingUp, Leaf, MessageSquare, Bug, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useTranslation } from 'react-i18next';

const ServicesSection = () => {
  const [isVisible, setIsVisible] = useState(false);
  const sectionRef = useRef<HTMLElement>(null);
  const { t } = useTranslation();

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
        }
      },
      { threshold: 0.1 }
    );

    if (sectionRef.current) {
      observer.observe(sectionRef.current);
    }

    return () => observer.disconnect();
  }, []);

  const services = [
    {
      icon: <TrendingUp className="h-12 w-12 text-primary" />,
      title: t('services.items.marketPrice.title'),
      description: t('services.items.marketPrice.description'),
      link: "/market-price",
      gradient: "from-primary/10 to-primary/5"
    },
    {
      icon: <Leaf className="h-12 w-12 text-accent" />,
      title: t('services.items.fertilizer.title'),
      description: t('services.items.fertilizer.description'),
      link: "/fertilizer",
      gradient: "from-accent/10 to-accent/5"
    },
    {
      icon: <MessageSquare className="h-12 w-12 text-primary" />,
      title: t('services.items.cropAdvisory.title'),
      description: t('services.items.cropAdvisory.description'),
      link: "/crop-advisory",
      gradient: "from-primary/10 to-primary/5"
    },
    {
      icon: <Bug className="h-12 w-12 text-destructive" />,
      title: t('services.items.pestControl.title'),
      description: t('services.items.pestControl.description'),
      link: "/plant-disease",
      gradient: "from-destructive/10 to-destructive/5"
    }
  ];

  return (
    <section ref={sectionRef} className="section-container">
      <div className="section-content">
        {/* Header */}
        <div className={`text-center mb-16 ${isVisible ? 'fade-in-up animate' : 'fade-in-up'}`}>
          <h2 className="text-4xl md:text-5xl font-bold text-foreground mb-6">
            {t('services.title')} <span className="text-primary">{t('services.titleAccent')}</span>
          </h2>
          <p className="text-xl text-muted-foreground max-w-3xl mx-auto">
            {t('services.description')}
          </p>
        </div>

        {/* Services Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {services.map((service, index) => (
            <div 
              key={index}
              className={`service-card bg-gradient-to-br ${service.gradient} ${
                isVisible ? `fade-in-up animate stagger-${index + 1}` : 'fade-in-up'
              }`}
            >
              <div className="mb-6">
                {service.icon}
              </div>
              
              <h3 className="text-2xl font-bold text-foreground mb-4">
                {service.title}
              </h3>
              
              <p className="text-muted-foreground mb-6 leading-relaxed">
                {service.description}
              </p>
              
              <Link to={service.link}>
                <Button className="btn-section group w-full sm:w-auto">
                  {t('services.viewMore')}
                  <ArrowRight className="ml-2 h-4 w-4 transition-transform group-hover:translate-x-1" />
                </Button>
              </Link>
            </div>
          ))}
        </div>

        {/* Bottom CTA */}
        <div className={`text-center mt-16 ${isVisible ? 'fade-in-up animate stagger-4' : 'fade-in-up'}`}>
          <div className="bg-gradient-to-r from-primary to-accent p-8 rounded-2xl text-white">
            <h3 className="text-3xl font-bold mb-4">{t('services.cta.title', 'Ready to Transform Your Farm?')}</h3>
            <p className="text-xl mb-6 text-white/90">
              {t('services.cta.description', 'Join thousands of farmers who are already using our platform to optimize their operations.')}
            </p>
            <Button className="bg-white text-primary hover:bg-white/90 px-8 py-3 font-semibold">
              {t('services.cta.button', 'Get Started Today')}
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
};

export default ServicesSection;