import { useEffect, useRef, useState } from 'react';
import { CheckCircle, Leaf, TrendingUp, Shield } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import aboutImage from '@/assets/about-farming.jpg';

const AboutSection = () => {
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

  const features = [
    {
      icon: <TrendingUp className="h-6 w-6 text-primary" />,
      title: t('about.features.marketData.title'),
      description: t('about.features.marketData.description')
    },
    {
      icon: <Leaf className="h-6 w-6 text-primary" />,
      title: t('about.features.soilHealth.title'),
      description: t('about.features.soilHealth.description')
    },
    {
      icon: <Shield className="h-6 w-6 text-primary" />,
      title: t('about.features.pestControl.title'),
      description: t('about.features.pestControl.description')
    }
  ];

  return (
    <section ref={sectionRef} id="about" className="section-container bg-gradient-to-b from-background to-secondary/20">
      <div className="section-content">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
          {/* Text Content */}
          <div className={`space-y-8 ${isVisible ? 'fade-in-up animate' : 'fade-in-up'}`}>
            <div>
              <h2 className="text-4xl md:text-5xl font-bold text-foreground mb-6">
                {t('about.title')} <span className="text-primary">{t('about.titleAccent')}</span>
              </h2>
              <p className="text-lg text-muted-foreground leading-relaxed mb-8">
                {t('about.paragraph1')}
              </p>
              <p className="text-lg text-muted-foreground leading-relaxed">
                {t('about.paragraph2')}
              </p>
            </div>

            {/* Features */}
            <div className="space-y-4">
              {features.map((feature, index) => (
                <div 
                  key={index}
                  className={`flex items-start space-x-4 ${isVisible ? `fade-in-up animate stagger-${index + 1}` : 'fade-in-up'}`}
                >
                  <div className="flex-shrink-0 w-12 h-12 bg-primary/10 rounded-lg flex items-center justify-center">
                    {feature.icon}
                  </div>
                  <div>
                    <h3 className="font-semibold text-foreground mb-1">{feature.title}</h3>
                    <p className="text-muted-foreground">{feature.description}</p>
                  </div>
                </div>
              ))}
            </div>

            {/* Stats */}
            <div className={`grid grid-cols-2 gap-6 pt-8 ${isVisible ? 'fade-in-up animate stagger-4' : 'fade-in-up'}`}>
              <div className="text-center p-4 bg-primary/5 rounded-lg">
                <div className="text-2xl font-bold text-primary">{t('about.stats.support.value')}</div>
                <div className="text-sm text-muted-foreground">{t('about.stats.support.label')}</div>
              </div>
              <div className="text-center p-4 bg-accent/5 rounded-lg">
                <div className="text-2xl font-bold text-accent">{t('about.stats.analytics.value')}</div>
                <div className="text-sm text-muted-foreground">{t('about.stats.analytics.label')}</div>
              </div>
            </div>
          </div>

          {/* Image */}
          <div className={`${isVisible ? 'fade-in-up animate stagger-2' : 'fade-in-up'}`}>
            <div className="relative">
              <img 
                src={aboutImage} 
                alt="Modern Farming Technology" 
                className="w-full h-auto rounded-2xl shadow-2xl"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-primary/20 to-transparent rounded-2xl" />
              
              {/* Floating Card */}
              <div className="absolute bottom-6 left-6 bg-white/95 backdrop-blur-sm p-4 rounded-lg shadow-lg max-w-xs">
                <div className="flex items-center space-x-3">
                  <CheckCircle className="h-8 w-8 text-accent" />
                  <div>
                    <div className="font-semibold text-foreground">{t('about.smartMonitoring.title', 'Smart Monitoring')}</div>
                    <div className="text-sm text-muted-foreground">{t('about.smartMonitoring.description', 'Real-time crop health tracking')}</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default AboutSection;