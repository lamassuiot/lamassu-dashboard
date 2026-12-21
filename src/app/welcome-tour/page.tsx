import { ArrowLeft, CheckCircle2, ClipboardCheck, Home, Landmark, ShieldCheck, type LucideIcon } from 'lucide-react';
import { BreadcrumbPage } from '@/components/shared/BreadcrumbPage';
import { OptionCard } from '@/components/shared/OptionCard';
import { Button } from '@/components/ui/button';
import { hasCompletedTour, useTour } from '@/components/tour/TourProvider';
import { CREATE_CA_TOUR_ID, CREATE_EST_BOOTSTRAP_RA_TOUR_ID, HOME_TOUR_ID } from '@/components/tour/tours';
import { useRouter } from '@/lib/router';

interface TourModule {
  id: string;
  label: string;
  description: string;
  tours: { id: string; title: string; description: string; icon: LucideIcon }[];
}

const TOUR_MODULES: TourModule[] = [
  {
    id: 'getting-started',
    label: 'Getting started',
    description: 'A first look at the dashboard and how to move around it.',
    tours: [{ id: HOME_TOUR_ID, title: 'Dashboard overview', description: 'Explore the dashboard and its main navigation.', icon: Home }],
  },
  {
    id: 'ca-certificates',
    label: 'Manage CA Certificates',
    description: 'Create Certification Authorities and issue certificates from them.',
    tours: [{ id: CREATE_CA_TOUR_ID, title: 'Create a CA and issue a certificate', description: 'Create a Certification Authority and issue its first certificate.', icon: Landmark }],
  },
  {
    id: 'registration-authorities',
    label: 'Registration Authorities',
    description: 'Set up how devices enroll and obtain their certificates.',
    tours: [
      { id: 'registration-authorities', title: 'Registration Authorities overview', description: 'Explore enrollment authorities, creation, and filters.', icon: ClipboardCheck },
      { id: CREATE_EST_BOOTSTRAP_RA_TOUR_ID, title: 'Create an EST RA with bootstrap certificates', description: 'Configure an EST Registration Authority that authenticates devices with bootstrap certificates.', icon: ClipboardCheck },
    ],
  },
  {
    id: 'security-authorization',
    label: 'Security and authorization',
    description: 'Control who can access the platform and what they can do.',
    tours: [{ id: 'security-authorization', title: 'Security and authorization overview', description: 'Learn about principals, policies, and authorization tests.', icon: ShieldCheck }],
  },
];

export default function WelcomeTourPage() {
  const { availableTours, start } = useTour();
  const modules = TOUR_MODULES.map(module => ({
    ...module,
    tours: module.tours.filter(tour => availableTours.has(tour.id)),
  })).filter(module => module.tours.length > 0);
  const router = useRouter();

  return (
    <BreadcrumbPage items={[{ label: 'Home', href: '/' }, { label: 'Welcome Tour' }]} className="space-y-5 pb-8">
      <div className="w-[80%] mx-auto mb-8">
        <div className="flex justify-end mb-4">
          <Button type="button" variant="ghost" onClick={() => router.push('/')} className="text-muted-foreground hover:text-foreground">
            <ArrowLeft className="mr-1.5 h-3.5 w-3.5" /> Back to dashboard
          </Button>
        </div>

        <div className="pb-8 border-b">
          <h1 className="text-2xl font-bold">Welcome Tour</h1>
          <p className="text-sm text-muted-foreground mt-1.5 max-w-2xl">
            Choose a tour to explore the dashboard and learn how to manage your PKI. You can return here to start another tour at any time.
          </p>
        </div>

        <div className="space-y-8 pt-8">
          {modules.map(module => (
            <section key={module.id} aria-labelledby={`welcome-tour-${module.id}`} className="space-y-3">
              <div>
                <h2 id={`welcome-tour-${module.id}`} className="font-semibold">{module.label}</h2>
                <p className="text-sm text-muted-foreground mt-1">{module.description}</p>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {module.tours.map(tour => {
                  const completed = hasCompletedTour(tour.id);
                  return (
                    <OptionCard
                      key={tour.id}
                      icon={tour.icon}
                      label={tour.title}
                      description={tour.description}
                      selected={completed}
                      badge={completed ? (
                        <span className="flex items-center gap-1 text-xs font-medium text-primary">
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden /> Completed
                        </span>
                      ) : undefined}
                      onClick={() => start(tour.id)}
                    />
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      </div>
    </BreadcrumbPage>
  );
}
