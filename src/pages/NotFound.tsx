import { useLocation, Link } from "react-router-dom";
import { useEffect } from "react";
import { Home, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTranslation } from "react-i18next";

const NotFound = () => {
  const location = useLocation();
  const { t } = useTranslation();

  useEffect(() => {
    console.error("404 Error: User attempted to access non-existent route:", location.pathname);
  }, [location.pathname]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-b from-background to-secondary/20">
      <div className="text-center max-w-md mx-auto px-4">
        <div className="mb-8">
          <div className="text-8xl font-bold text-primary/20 mb-4">404</div>
          <h1 className="text-3xl font-bold text-foreground mb-4">{t('notFound.title', 'Page Not Found')}</h1>
          <p className="text-lg text-muted-foreground mb-8">
            {t('notFound.message', "Sorry, the page you're looking for doesn't exist or has been moved.")}
          </p>
        </div>
        
        <div className="flex flex-col sm:flex-row gap-4 justify-center">
          <Link to="/">
            <Button className="btn-hero group w-full sm:w-auto">
              <Home className="mr-2 h-4 w-4" />
              {t('notFound.backToHome', 'Back to Home')}
              <ArrowLeft className="ml-2 h-4 w-4 transition-transform group-hover:-translate-x-1" />
            </Button>
          </Link>
        </div>
        
        <div className="mt-8 text-sm text-muted-foreground">
          <p>{t('notFound.contactSupport', 'If you believe this is an error, please contact our support team.')}</p>
        </div>
      </div>
    </div>
  );
};

export default NotFound;
