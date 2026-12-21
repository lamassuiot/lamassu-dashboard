import { useState } from 'react';
import { CheckCircle2, ClipboardCheck, Compass, FilePlus2, Home, Landmark, RotateCcw, Signature, type LucideIcon } from 'lucide-react';
import { BreadcrumbPage } from '@/components/shared/BreadcrumbPage';
import { ListPageHero } from '@/components/shared/ListPageHero';
import { OptionCard } from '@/components/shared/OptionCard';
import { Button } from '@/components/ui/button';
import { hasCompletedTour, resetTourProgress, useTour } from '@/components/tour/TourProvider';
import { CREATE_CA_TOUR_ID, CREATE_EST_BOOTSTRAP_RA_TOUR_ID, CROSS_SIGN_CA_TOUR_ID, HOME_TOUR_ID, ISSUE_CERTIFICATE_TOUR_ID } from '@/components/tour/tours';
import { sileo } from '@/lib/toast';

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
    tours: [
      { id: CREATE_CA_TOUR_ID, title: 'Create a CA', description: 'Create a Certification Authority whose private key is kept by the KMS.', icon: Landmark },
      { id: ISSUE_CERTIFICATE_TOUR_ID, title: 'Issue a certificate', description: 'Issue a certificate from one of your CAs with a key generated in your browser.', icon: FilePlus2 },
      { id: CROSS_SIGN_CA_TOUR_ID, title: 'Cross-sign a CA', description: 'Have one CA sign another, for example to move to a new root without reissuing certificates.', icon: Signature },
    ],
  },
  {
    id: 'registration-authorities',
    label: 'Registration Authorities',
    description: 'Set up how devices enroll and obtain their certificates.',
    tours: [
      { id: CREATE_EST_BOOTSTRAP_RA_TOUR_ID, title: 'Create an EST RA with bootstrap certificates', description: 'Configure an EST Registration Authority that authenticates devices with bootstrap certificates.', icon: ClipboardCheck },
    ],
  },
];

export default function WalkthroughsPage() {
  const { availableTours, start } = useTour();
  const modules = TOUR_MODULES.map(module => ({
    ...module,
    tours: module.tours.filter(tour => availableTours.has(tour.id)),
  })).filter(module => module.tours.length > 0);
  const [completedTours, setCompletedTours] = useState(
    () => new Set(TOUR_MODULES.flatMap(module => module.tours.map(tour => tour.id)).filter(hasCompletedTour)),
  );
  const tourIds = modules.flatMap(module => module.tours.map(tour => tour.id));
  const completedCount = tourIds.filter(id => completedTours.has(id)).length;

  const resetProgress = () => {
    resetTourProgress();
    setCompletedTours(new Set());
    sileo.success({ title: 'Progress reset', description: 'Walkthrough progress was cleared. The dashboard walkthrough starts again on your next visit to the home page.' });
  };

  return (
    <BreadcrumbPage items={[{ label: 'Home', href: '/' }, { label: 'Walkthroughs' }]} className="space-y-5 pb-8">
      <div className="space-y-8">
        <ListPageHero
          icon={Compass}
          title="Walkthroughs"
          description="Step-by-step guides that show you around the dashboard and walk you through common PKI tasks."
        >
          {tourIds.length > 0 && (
            <span className="text-sm text-muted-foreground">{completedCount} of {tourIds.length} completed</span>
          )}
          <Button type="button" variant="secondary" onClick={resetProgress}>
            <RotateCcw className="mr-2 h-4 w-4" /> Reset progress
          </Button>
        </ListPageHero>

        <div className="space-y-8 border-t pt-8">
          {modules.map(module => (
            <section key={module.id} aria-labelledby={`walkthroughs-${module.id}`} className="space-y-3">
              <div>
                <h2 id={`walkthroughs-${module.id}`} className="font-semibold">{module.label}</h2>
                <p className="text-sm text-muted-foreground mt-1">{module.description}</p>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {module.tours.map(tour => {
                  const completed = completedTours.has(tour.id);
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
