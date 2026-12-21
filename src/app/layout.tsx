

'use client';

import './globals.css';
import { ThemedToaster } from '@/components/shared/ThemedToaster';
import { FullPageLoader } from '@/components/shared/FullPageLoader';
import { AuthProvider, useAuth } from '@/contexts/AuthContext';
import { ConfigProvider } from '@/contexts/ConfigContext';
import { ThemeProvider } from '@/contexts/ThemeContext';

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import Link from '@/components/shared/RouterLink';
import { usePathname, useRouter } from '@/lib/router';
import { getPrincipal } from '@/lib/authz-api';
import { usePlatformAccess } from '@/hooks/usePlatformAccess';
import { useModules } from '@/contexts/ModulesContext';
import { CapabilitiesProvider, hasCapability } from '@/contexts/CapabilitiesContext';
import { findNavItemForPath, isPathWithin, mergeNavigation, type NavGroup, type NavItem } from '@/lib/navigation';
import { AccessDeniedScreen } from '@/components/shared/AccessDeniedScreen';
import type { Principal } from '@/types/authz';
import {
  SidebarProvider,
  Sidebar,
  SidebarHeader,
  SidebarContent,
  SidebarFooter,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarInset,
  SidebarGroupLabel,
  useSidebar,
  SidebarTrigger,
} from '@/components/ui/sidebar';
import { TooltipProvider } from '@/components/ui/tooltip';
import { TourProvider, useTourReveals } from '@/components/tour/TourProvider';
import { TourOverlay } from '@/components/tour/TourOverlay';
import { TOURS } from '@/components/tour/tours';
import { DashboardTerminal } from '@/components/terminal/DashboardTerminal';
import { ThemeToggle } from '@/components/shared/ThemeToggle';
import { useConfig } from '@/contexts/ConfigContext';
import { IdentifierDisplayProvider, useIdentifierDisplay } from '@/contexts/IdentifierDisplayContext';
import { useUIPreferences, type UIFontFamily } from '@/contexts/UIPreferencesContext';
import { FileText, Landmark, HomeIcon, ChevronsLeft, ChevronsRight, Router, KeyRound, ScrollTextIcon, LogIn, LogOut, Loader2, Cpu, Info, BellRing, User, Blocks, Binary, PlaySquare, Layers, ClipboardCheck, ClipboardList, Workflow, BookOpen, Lock, UserCheck, TestTube2, Copy, Check, Type, ZoomIn, Minus, Plus, ShieldCheck, Braces, Compass } from 'lucide-react';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { PrincipalBadge } from '@/components/authz/PrincipalBadge';
import { jwtDecode } from 'jwt-decode';
import Image from '@/components/shared/StaticImage'
import LogoFullWhite from './lamassu_full_white.svg'
import LogoFullBlue from './lamassu_full_blue.svg'
import LogoBlue from './lamassu_logo_blue.svg'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
} from '@/components/ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Separator } from '@/components/ui/separator';
import { SystemInfoDialog } from '@/components/shared/SystemInfoDialog';
import { VERSION_INFO } from '@/lib/version';
import { InitializationWizard } from '@/components/home/InitializationWizard';
import { fetchCaStatsSummary } from '@/lib/ca-data';
import { cn } from "@/lib/utils";
import { UIPreferencesProvider } from '@/contexts/UIPreferencesContext';


type DecodedClaims = Record<string, unknown>;

const decodeTokenClaims = (token?: string): DecodedClaims => {
  if (!token) return {};

  try {
    return jwtDecode<DecodedClaims>(token);
  } catch {
    return {};
  }
};

const navigationConfig: NavGroup[] = [
  { items: [{ href: '/', label: 'Home', icon: HomeIcon }] },
  {
    label: 'KMS',
    items: [
      { href: '/kms', label: 'Keys', icon: KeyRound, devOnly: false, uiAuthzCapabilities: 'pki.kms.kms_key' },
      { href: '/crypto-engines', label: 'Crypto Engines', icon: Cpu },
    ],
  },
  {
    label: 'PKI',
    items: [
      { href: '/certificates', label: 'Certificates', icon: FileText, uiAuthzCapabilities: 'pki.ca.certificate' },
      { href: '/certificate-authorities', label: 'Certification Authorities', icon: Landmark, uiAuthzCapabilities: 'pki.ca.ca_certificate' },
      { href: '/signing-profiles', label: 'Issuance Profiles', icon: ScrollTextIcon, uiAuthzCapabilities: 'pki.ca.issuance_profile' },
      { href: '/registration-authorities', label: 'Registration Authorities', icon: ClipboardCheck, uiAuthzCapabilities: 'pki.dmsmanager.dms' },
      { href: '/verification-authorities', label: 'Verification Authorities', icon: ShieldCheck, uiAuthzCapabilities: 'pki.va.crl_settings' },
    ],
  },
  {
    label: 'IoT',
    items: [
      { href: '/devices', label: 'Devices', icon: Router, uiAuthzCapabilities: 'pki.devicemanager.device' },
      { href: '/device-groups', label: 'Device Groups', icon: Layers, uiAuthzCapabilities: 'pki.devicemanager.device_group' },
      { href: '/integrations', label: 'Platform Integrations', icon: Blocks },
    ],
  },
  {
    label: 'JOB MANAGER',
    items: [
      { href: '/job-manager/jobs', label: 'Jobs', icon: ClipboardList },
      { href: '/job-manager/workflows', label: 'Workflows', icon: Workflow },
    ],
  },
  {
    label: 'AUTHZ & SECURITY',
    items: [
      { href: '/authz/principals', label: 'Principals', icon: UserCheck },
      { href: '/authz/policies', label: 'Policies', icon: Lock },
      { href: '/authz/test', label: 'Authorization Test', icon: TestTube2 },
    ],
  },
  {
    label: 'NOTIFICATIONS',
    items: [{ href: '/alerts', label: 'Alerts', icon: BellRing, uiAuthzCapabilities: 'pki.alerts.subscription' }],
  },
  {
    label: 'TOOLS',
    items: [
      { href: '/tools/certificate-viewer', label: 'Certificate Viewer', icon: Binary },
      { href: '/openapi-spec', label: 'OpenAPI Spec', icon: BookOpen },
      { href: '/tools/asn1', label: 'ASN.1 Decoder', icon: Braces },
    ],
  },
];


const LoadingState = ({ title = 'Loading Application', message = 'Preparing the dashboard…' }: { title?: string; message?: string }) => (
  <FullPageLoader title={title} message={message} />
);

const CustomFooter = () => {
  const { config } = useConfig();
  const [footerContent, setFooterContent] = useState('');
  const [showFooter, setShowFooter] = useState(false);

  useEffect(() => {
    if (config) {
      const footerEnabled = config.LAMASSU_FOOTER_ENABLED === true;
      setShowFooter(footerEnabled);

      if (footerEnabled) {
        fetch('/footer.html')
          .then(response => response.text())
          .then(html => setFooterContent(html))
          .catch(error => {
            console.error("Footer load error:", error);
            setFooterContent('<p style="color: red; text-align: center;">Error: footer.html not found or failed to load.</p>');
          });
      }
    }
  }, [config]);

  if (!showFooter) {
    return null;
  }

  return (
    <footer
      className="mt-auto"
      dangerouslySetInnerHTML={{ __html: footerContent }}
    />
  );
};

const UnauthenticatedLayoutContent = () => {
  const { login } = useAuth();

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground w-full">
      <header className="flex h-header items-center justify-between border-b border-header-foreground/30 bg-header px-4 py-2 text-header-foreground sticky top-0 z-30 md:px-6">
        <div className="flex items-center gap-4 h-full">
          <div className="secondary-logo-container">
            <div
              className="secondary-logo h-full w-auto aspect-[200/60]"
              data-ai-hint="logo"
              role="img"
              aria-label="Secondary Logo"
            />
            <Separator orientation="vertical" className="h-full bg-header-foreground/30" />
          </div>
          <Image
            src={LogoFullWhite}
            height={60}
            width={280}
            alt="LamassuIoT Logo"
            className="hidden md:block h-full w-auto"
          />
          <Image
            src={LogoBlue}
            height={60}
            width={60}
            alt="LamassuIoT Logo"
            className="block md:hidden h-full w-auto invert brightness-0"
          />
        </div>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <Button variant="ghost" onClick={login} className="text-header-foreground hover:bg-header/80 hover:text-header-foreground">
            <LogIn className="mr-0 sm:mr-2 h-4 w-4" /> <span className="hidden sm:inline">Login</span>
          </Button>
        </div>
      </header>

      <div className="flex flex-1 flex-col items-center justify-center p-6 text-center">
        <Image
          src={LogoBlue}
          height={75}
          width={75}
          alt="LamassuIoT Logo"
          className="lamassu-logo-theme-filter"
        />
        <h1 className="text-3xl font-bold mt-3 mb-3">Welcome to LamassuIoT</h1>
        <p className="text-lg text-muted-foreground mb-8 max-w-md">
          Securely manage your X.509 certificates and IoT device identities. Please log in to access the system.
        </p>
        <Button onClick={login} className="px-8 py-6 text-lg">
          <LogIn className="mr-2 h-5 w-5" /> Login with Lamassu Identity
        </Button>
      </div>
    </div>
  );
};

const MatchedPrincipalsList = ({ principals }: Readonly<{ principals: Principal[] | null }>) => {
  if (principals === null) {
    return (
      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Loader2 className="h-3 w-3 animate-spin" />
        <span>Loading…</span>
      </div>
    );
  }
  if (principals.length === 0) {
    return <span className="text-xs text-muted-foreground italic">No principals matched</span>;
  }
  return (
    <div className="flex flex-wrap gap-1.5">
      {principals.map(p => (
        <PrincipalBadge key={p.id} id={p.id} name={p.name} />
      ))}
    </div>
  );
};

interface MainLayoutContentProps {
  children: React.ReactNode;
  isWizardMode?: boolean;
  /** Map of "schema.entity_type" → allowed global actions. `null` disables capability-based filtering. */
  globalCapabilities: Record<string, string[]> | null;
  matchedPrincipalIds: string[];
}

/** The layout renders the tour provider itself, so it learns through this child whether a step reveals some UI. */
function TourRevealListener({ name, onChange }: Readonly<{ name: string; onChange: (revealed: boolean) => void }>) {
  const revealed = useTourReveals(name);
  useEffect(() => onChange(revealed), [revealed, onChange]);
  return null;
}

const MainLayoutContent = ({ children, isWizardMode, globalCapabilities, matchedPrincipalIds }: MainLayoutContentProps) => {
  const { user, logout } = useAuth();
  const { mode: identifierMode, toggleMode: toggleIdentifierMode, displayTime, toggleDisplayTime } = useIdentifierDisplay();
  const {
    fontFamily,
    setFontFamily,
    displayScale,
    increaseDisplayScale,
    decreaseDisplayScale,
    minDisplayScale,
    maxDisplayScale,
  } = useUIPreferences();
  const pathname = usePathname();
  const router = useRouter();
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  // A tour step can hold the menu open to point at it; the menu is then shown, not used.
  const [tourRevealsProfileMenu, setTourRevealsProfileMenu] = useState(false);
  // With a mouse the profile menu opens on hover and closes shortly after the pointer leaves both the button
  // and the menu; the delay lets the pointer cross the gap between them.
  const profileMenuCloseTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const profileMenuTriggerRef = useRef<HTMLButtonElement>(null);
  const cancelProfileMenuClose = () => clearTimeout(profileMenuCloseTimer.current);
  const onProfileMenuPointerEnter = (event: React.PointerEvent) => {
    if (event.pointerType !== 'mouse') return;
    cancelProfileMenuClose();
    setIsProfileMenuOpen(true);
  };
  const onProfileMenuPointerLeave = (event: React.PointerEvent) => {
    if (event.pointerType !== 'mouse') return;
    cancelProfileMenuClose();
    profileMenuCloseTimer.current = setTimeout(() => setIsProfileMenuOpen(false), 250);
  };
  // The menu is already open from hovering, so a mouse click on the button keeps it open instead of toggling
  // it closed. Radix skips its own toggle when the event is prevented; touch and keyboard keep the default.
  const onProfileMenuPointerDown = (event: React.PointerEvent) => {
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    event.preventDefault();
    cancelProfileMenuClose();
    setIsProfileMenuOpen(true);
  };
  // The open menu treats a press on its own button as an outside click; the button handles it instead.
  const onProfileMenuPointerDownOutside = (event: Event) => {
    if (event.target instanceof Node && profileMenuTriggerRef.current?.contains(event.target)) event.preventDefault();
  };
  useEffect(() => () => clearTimeout(profileMenuCloseTimer.current), []);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [isSystemInfoOpen, setIsSystemInfoOpen] = useState(false);
  const [avatarError, setAvatarError] = useState(false);
  const [tokenCopied, setTokenCopied] = useState(false);
  const [bashExportCopied, setBashExportCopied] = useState(false);
  const [matchedPrincipals, setMatchedPrincipals] = useState<Principal[] | null>(null);

  // Fetch principal details when the profile modal opens
  useEffect(() => {
    if (!isProfileModalOpen || matchedPrincipalIds.length === 0) {
      setMatchedPrincipals(matchedPrincipalIds.length === 0 ? [] : null);
      return;
    }
    setMatchedPrincipals(null);
    Promise.all(matchedPrincipalIds.map(id => getPrincipal(id).catch(() => null)))
      .then(results => setMatchedPrincipals(results.filter((p): p is Principal => p !== null)));
  }, [isProfileModalOpen, matchedPrincipalIds]);

  const { modules } = useModules();
  const navGroups = useMemo(() => mergeNavigation(navigationConfig, modules), [modules]);

  const isNavItemVisible = useCallback((item: NavItem): boolean => {
    if (!item.uiAuthzCapabilities) return true;
    return hasCapability(globalCapabilities, item.uiAuthzCapabilities);
  }, [globalCapabilities]);

  // A tour must not send the user to a page that immediately redirects them home.
  const availableTours = useMemo(() => {
    const items = navGroups.flatMap(group => group.items);
    return TOURS.filter(tour => tour.steps.every(step => {
      const item = step.route && findNavItemForPath(items, step.route);
      return !item || isNavItemVisible(item);
    }));
  }, [navGroups, isNavItemVisible]);

  // Redirect to home if the current route requires a capability the user lacks
  useEffect(() => {
    if (globalCapabilities === null) return;
    const currentItem = findNavItemForPath(navGroups.flatMap(g => g.items), pathname);
    if (currentItem && !isNavItemVisible(currentItem)) {
      router.replace('/');
    }
  }, [globalCapabilities, isNavItemVisible, navGroups, pathname, router]);

  const profileClaims = (user?.profile ?? {}) as Record<string, unknown>;
  const idTokenClaims = decodeTokenClaims(user?.id_token);
  const accessTokenClaims = decodeTokenClaims(user?.access_token);
  const allClaims = { ...accessTokenClaims, ...idTokenClaims, ...profileClaims };
  const nowSecs = Math.floor(Date.now() / 1000);
  const tokenExp = typeof profileClaims.exp === 'number' ? profileClaims.exp : undefined;
  const tokenIat = typeof profileClaims.iat === 'number' ? profileClaims.iat : undefined;
  const sessionValid = tokenExp !== undefined ? nowSecs < tokenExp : true;
  const expiresInSecs = tokenExp !== undefined ? Math.max(0, tokenExp - nowSecs) : null;
  const expiresInMins = expiresInSecs !== null ? Math.floor(expiresInSecs / 60) : null;
  const formatTs = (ts: number) =>
    new Date(ts * 1000).toLocaleString(undefined, {
      month: 'short', day: 'numeric', year: 'numeric',
      hour: '2-digit', minute: '2-digit', second: '2-digit',
    });
  const claimLabels: Record<string, string> = {
    sub: 'Subject', iss: 'Issuer', aud: 'Audience', iat: 'Issued At',
    exp: 'Expires', auth_time: 'Auth Time', name: 'Name', email: 'Email',
    preferred_username: 'Username', given_name: 'Given Name',
    family_name: 'Family Name', email_verified: 'Email Verified',
  };
  const tsClaimFields = new Set(['iat', 'exp', 'auth_time']);
  const primaryClaimKeys = ['name', 'email', 'preferred_username', 'given_name', 'family_name', 'sub', 'iss', 'aud', 'iat', 'exp', 'auth_time'];
  const extraClaimKeys = Object.keys(allClaims).filter(k => !primaryClaimKeys.includes(k));
  const renderClaimValue = (key: string, val: unknown): string => {
    if (tsClaimFields.has(key) && typeof val === 'number') return formatTs(val);
    if (val === null || val === undefined) return '';
    if (Array.isArray(val)) {
      return val.every(item => ['string', 'number', 'boolean'].includes(typeof item))
        ? val.join(', ')
        : JSON.stringify(val);
    }
    if (typeof val === 'object') return JSON.stringify(val);
    return String(val);
  };
  const handleCopyToken = async (format: 'token' | 'bash' = 'token') => {
    if (!user?.access_token) return;

    const setCopied = format === 'bash' ? setBashExportCopied : setTokenCopied;
    const value = format === 'bash'
      ? `export ACCESS_TOKEN='${user.access_token.replace(/'/g, "'\\''")}'`
      : user.access_token;

    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  };

  const handleRunWizard = () => {
    if (typeof document !== 'undefined') {
      // Clear completion cookie
      document.cookie = 'lamassu_wizard_completed=; path=/; max-age=0';
      // Set a short-lived cookie to force the wizard to open
      document.cookie = 'force_wizard_open=true; path=/; max-age=5'; // Expires in 5 seconds
      window.location.reload();
    }
  };

  return (
    <TourProvider tours={availableTours}>
    <TourRevealListener name="profile-menu" onChange={setTourRevealsProfileMenu} />
    <TooltipProvider>
    <SidebarProvider defaultOpen>
      <DashboardTerminal>{terminalTrigger => (
      <div className="flex flex-col h-screen bg-background text-foreground w-full">
        <header className="flex h-header items-center justify-between border-b border-header-foreground/30 bg-header text-header-foreground px-4 md:px-6 sticky top-0 z-30">
          <div className="flex items-center gap-4 h-full py-2">
            <SidebarTrigger className="md:hidden text-header-foreground hover:bg-header/80 hover:text-header-foreground" />
            <div className="secondary-logo-container">
              <div
                className="secondary-logo h-full w-auto aspect-[200/60]"
                data-ai-hint="logo"
                role="img"
                aria-label="Secondary Logo"
              />
              <Separator orientation="vertical" className="h-full bg-header-foreground/30" />
            </div>
            <Image
              src={LogoFullWhite}
              height={60}
              width={280}
              alt="LamassuIoT Logo"
              className="hidden md:block h-full w-auto"
            />
            <Image
              src={LogoBlue}
              height={60}
              width={60}
              alt="LamassuIoT Logo"
              className="block md:hidden h-full w-auto invert brightness-0"
            />
          </div>
          <div className="flex items-center gap-4">
            {!isWizardMode && terminalTrigger}
            <ThemeToggle />
            {/* Not modal: a modal menu disables pointer events on the page, which would end the hover. */}
            <DropdownMenu open={isProfileMenuOpen || tourRevealsProfileMenu} onOpenChange={setIsProfileMenuOpen} modal={false}>
              <DropdownMenuTrigger asChild>
                <Button ref={profileMenuTriggerRef} variant="ghost" onPointerEnter={onProfileMenuPointerEnter} onPointerLeave={onProfileMenuPointerLeave} onPointerDown={onProfileMenuPointerDown} className="flex h-auto items-center gap-2 rounded-lg p-1 pl-2 text-header-foreground hover:bg-header-foreground/10 hover:text-header-foreground aria-expanded:bg-header-foreground/15 aria-expanded:text-header-foreground dark:hover:bg-header-foreground/10">
                  <span className='hidden sm:inline'>{user?.profile.name || user?.profile.email}</span>
                  {user?.profile.picture && !avatarError ? (
                    <Image
                      src={user.profile.picture}
                      alt={user.profile.name || user.profile.email || 'User'}
                      width={32}
                      height={32}
                      unoptimized
                      referrerPolicy="no-referrer"
                      className="h-8 w-8 rounded-full object-cover"
                      onError={() => setAvatarError(true)}
                    />
                  ) : (
                    <div className='flex items-center justify-center bg-header-foreground/20 rounded-full h-8 w-8'>
                      <User className="h-5 w-5 text-header-foreground" />
                    </div>
                  )}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                data-tour="profile-menu"
                className="w-56"
                align="end"
                onPointerEnter={onProfileMenuPointerEnter}
                onPointerLeave={onProfileMenuPointerLeave}
                onPointerDownOutside={onProfileMenuPointerDownOutside}
                // Opened by a tour step, the menu is only shown: it takes neither clicks nor the focus of the step card.
                inert={tourRevealsProfileMenu}
              >
                <DropdownMenuLabel className="font-normal">
                  <div className="flex flex-col space-y-1">
                    <p className="text-sm font-medium leading-none">My Account</p>
                    <p className="text-xs leading-none text-muted-foreground">
                      {user?.profile.email}
                    </p>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <div className="px-2 py-2">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="identifier-display-mode" className="text-sm cursor-pointer">
                      ID Separators
                    </Label>
                    <Switch
                      id="identifier-display-mode"
                      checked={identifierMode === 'with-separators'}
                      onCheckedChange={toggleIdentifierMode}
                    />
                  </div>
                </div>
                <div className="px-2 py-2">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="display-time-mode" className="text-sm cursor-pointer">
                      Display Time
                    </Label>
                    <Switch
                      id="display-time-mode"
                      checked={displayTime}
                      onCheckedChange={toggleDisplayTime}
                    />
                  </div>
                </div>
                <DropdownMenuSub>
                  <DropdownMenuSubTrigger>
                    <Type className="mr-2 h-4 w-4" />
                    <span>Font</span>
                  </DropdownMenuSubTrigger>
                  <DropdownMenuSubContent>
                    <DropdownMenuRadioGroup value={fontFamily} onValueChange={(value) => setFontFamily(value as UIFontFamily)}>
                      <DropdownMenuRadioItem value="inter">Inter (Default)</DropdownMenuRadioItem>
                      <DropdownMenuRadioItem value="roboto">Roboto</DropdownMenuRadioItem>
                      <DropdownMenuRadioItem value="ibm-plex-sans">IBM Plex Sans</DropdownMenuRadioItem>
                      <DropdownMenuRadioItem value="manrope">Manrope</DropdownMenuRadioItem>
                      <DropdownMenuRadioItem value="jetbrains-mono">JetBrains Mono</DropdownMenuRadioItem>
                    </DropdownMenuRadioGroup>
                  </DropdownMenuSubContent>
                </DropdownMenuSub>
                <DropdownMenuSub>
                  <DropdownMenuSubTrigger>
                    <ZoomIn className="mr-2 h-4 w-4" />
                    <span>Display Scale</span>
                  </DropdownMenuSubTrigger>
                  <DropdownMenuSubContent>
                    <div className="flex items-center justify-between gap-2 px-2 py-1.5">
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        className="h-7 w-7"
                        onClick={decreaseDisplayScale}
                        disabled={displayScale <= minDisplayScale}
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </Button>
                      <span className="text-sm font-medium tabular-nums w-12 text-center">{displayScale}%</span>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        className="h-7 w-7"
                        onClick={increaseDisplayScale}
                        disabled={displayScale >= maxDisplayScale}
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </DropdownMenuSubContent>
                </DropdownMenuSub>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  data-tour="walkthroughs-menu-item"
                  className={cn(tourRevealsProfileMenu && 'bg-accent text-accent-foreground')}
                  onSelect={() => router.push('/help')}
                >
                  <Compass className="mr-2 h-4 w-4" />
                  <span>Walkthroughs</span>
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => setIsProfileModalOpen(true)}>
                  <User className="mr-2 h-4 w-4" />
                  <span>Profile / Token Claims</span>
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => setIsSystemInfoOpen(true)}>
                  <Info className="mr-2 h-4 w-4" />
                  <span>System Information</span>
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={handleRunWizard}>
                  <PlaySquare className="mr-2 h-4 w-4" />
                  <span>Run Setup Wizard</span>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={logout}>
                  <LogOut className="mr-2 h-4 w-4" />
                  <span>Logout</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        {isWizardMode ? (
          <div className="flex-1 overflow-y-auto">
            {children}
          </div>
        ) : (
          <div className="flex flex-1 overflow-hidden">
            <Sidebar collapsible="icon" className="border-r bg-sidebar text-sidebar-foreground">
              <SidebarHeader className="p-4">
                <div className="flex items-center gap-2 group-data-[collapsible=icon]:justify-center">
                  <div className="secondary-logo-container group-data-[collapsible=icon]:hidden">
                    <div className="secondary-logo h-[30px] w-auto aspect-[200/60]" />
                  </div>
                  <Image
                    src={LogoFullBlue}
                    height={30}
                    width={140}
                    alt="LamassuIoT Logo"
                    className="group-data-[collapsible=icon]:hidden dark:hidden"
                  />
                  <Image
                    src={LogoFullWhite}
                    height={30}
                    width={140}
                    alt="LamassuIoT Logo"
                    className="group-data-[collapsible=icon]:hidden hidden dark:block"
                  />
                  <Image
                    src={LogoBlue}
                    height={30}
                    width={30}
                    alt="LamassuIoT Logo"
                    className="hidden group-data-[collapsible=icon]:block"
                  />
                </div>
              </SidebarHeader>
              <SidebarContent className="p-2">
                <SidebarMenu>
                  {navGroups.map((group, groupIndex) => {
                    if (group.devOnly && !(import.meta.env.DEV || import.meta.env.VITE_FORCE_DEV_OPTIONS)) {
                      return null;
                    }

                    const filteredItems = group.items.filter(item =>
                      !(item.devOnly && !(import.meta.env.DEV || import.meta.env.VITE_FORCE_DEV_OPTIONS)) &&
                      isNavItemVisible(item)
                    );

                    if (filteredItems.length === 0) {
                      return null;
                    }

                    return (
                      <React.Fragment key={group.label || `group-${groupIndex}`}>
                        {group.label && (
                          <SidebarGroupLabel className="px-2 pt-2 group-data-[collapsible=icon]:pt-0 group-data-[collapsible=icon]:hidden">
                            {group.label}
                          </SidebarGroupLabel>
                        )}
                        {filteredItems.map(item => (
                          <SidebarMenuItem key={item.href}>
                            <SidebarMenuButton
                              asChild
                              isActive={isPathWithin(pathname, item.href)}
                              tooltip={{ children: item.label, side: 'right', align: 'center' }}
                            >
                              <Link href={item.href} className="flex items-center w-full justify-start">
                                <item.icon className="mr-2 h-5 w-5 flex-shrink-0" />
                                <span className="group-data-[collapsible=icon]:hidden whitespace-nowrap">{item.label}</span>
                              </Link>
                            </SidebarMenuButton>
                          </SidebarMenuItem>
                        ))}
                      </React.Fragment>
                    );
                  })}
                </SidebarMenu>
              </SidebarContent>
              <SidebarFooter className="p-2 pb-4 mt-auto border-t border-sidebar-border">
                <CustomSidebarToggle />
                <div className="w-full group-data-[collapsible=icon]:flex group-data-[collapsible=icon]:justify-center">

                </div>
              </SidebarFooter>
            </Sidebar>

            <div data-app-terminal-column className="flex min-w-0 flex-1 flex-col overflow-hidden">
              <div data-app-content-column className="flex min-h-0 flex-1 flex-col overflow-hidden">
                <SidebarInset data-app-scroll-root className="min-h-0 flex-1 overflow-y-auto flex flex-col">
                  {/* flex-col so a page-level loader with flex-1 fills the content area and centres. */}
                  <div className="flex flex-1 flex-col p-4 md:p-6 pb-8 md:pb-12">
                    {children}
                  </div>
                  <CustomFooter />
                </SidebarInset>
                {/* Bottom-docked panels (BottomDockPanel) portal here, below the scroll area. */}
                <div data-app-bottom-dock className="shrink-0 empty:hidden" />
              </div>
              <div data-app-terminal-dock className="shrink-0 empty:hidden" />
            </div>
          </div>
        )}
      </div>
      )}</DashboardTerminal>

      <Dialog open={isProfileModalOpen} onOpenChange={setIsProfileModalOpen}>
        <DialogContent showCloseButton={false} className="max-h-[calc(100vh-2rem)] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <DialogTitle>User Profile & Token Claims</DialogTitle>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => handleCopyToken()}
                  disabled={!user?.access_token}
                >
                  {tokenCopied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                  {tokenCopied ? 'Copied' : 'Copy token'}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => handleCopyToken('bash')}
                  disabled={!user?.access_token}
                  title="Copy export ACCESS_TOKEN for Bash"
                >
                  {bashExportCopied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                  {bashExportCopied ? 'Copied' : 'Copy Bash export'}
                </Button>
              </div>
            </div>
          </DialogHeader>

          <div className="space-y-4 py-1">
            {/* Identity */}
            <div className="flex items-center gap-3">
              {user?.profile.picture && !avatarError ? (
                <Image
                  src={user.profile.picture}
                  alt={user.profile.name || ''}
                  width={48}
                  height={48}
                  unoptimized
                  referrerPolicy="no-referrer"
                  className="h-12 w-12 rounded-full object-cover ring-2 ring-border shrink-0"
                  onError={() => setAvatarError(true)}
                />
              ) : (
                <div className="h-12 w-12 rounded-full bg-muted flex items-center justify-center ring-2 ring-border shrink-0">
                  <User className="h-6 w-6 text-muted-foreground" />
                </div>
              )}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-sm truncate">
                    {user?.profile.name || profileClaims['preferred_username'] as string || user?.profile.email}
                  </span>
                  <Badge
                    variant={sessionValid ? 'default' : 'destructive'}
                    dot
                  >
                    {sessionValid ? 'Active' : 'Expired'}
                  </Badge>
                </div>
                {user?.profile.email && (
                  <p className="text-xs text-muted-foreground truncate">{user.profile.email}</p>
                )}
                <p className="text-[10px] text-muted-foreground/50 font-mono truncate mt-0.5">{user?.profile.sub}</p>
              </div>
            </div>

            <Separator />

            {/* Session */}
            {(tokenIat || tokenExp) && (
              <div>
                <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide mb-2">Session</p>
                <div className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 text-xs">
                  {tokenIat && (
                    <>
                      <span className="text-muted-foreground">Issued</span>
                      <span className="font-mono">{formatTs(tokenIat)}</span>
                    </>
                  )}
                  {tokenExp && (
                    <>
                      <span className="text-muted-foreground">Expires</span>
                      <span className={cn(
                        'font-mono',
                        !sessionValid
                          ? 'text-destructive'
                          : expiresInMins !== null && expiresInMins < 10
                            ? 'text-yellow-500 dark:text-yellow-400'
                            : '',
                      )}>
                        {sessionValid && expiresInSecs !== null && expiresInSecs > 0
                          ? `in ${expiresInMins}m ${expiresInSecs % 60}s  (${formatTs(tokenExp)})`
                          : formatTs(tokenExp)}
                      </span>
                    </>
                  )}
                </div>
              </div>
            )}

            <Separator />

            {/* Matched Principals */}
            <div>
              <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide mb-2">Matched Principals</p>
              <MatchedPrincipalsList principals={matchedPrincipals} />
            </div>

            <Separator />

            {/* Claims table */}
            <div>
              <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide mb-2">Primary Claims</p>
              <div className="rounded-md border divide-y">
                {primaryClaimKeys
                  .filter(k => k in allClaims)
                  .map(key => (
                    <div key={key} className="flex items-baseline px-3 py-1.5 gap-3 text-xs">
                      <span className="text-muted-foreground w-28 shrink-0">{claimLabels[key] || key}</span>
                      <span className="font-mono break-all">{renderClaimValue(key, allClaims[key])}</span>
                    </div>
                  ))}
              </div>
            </div>

            {extraClaimKeys.length > 0 && (
              <>
                <Separator />

                {/* Additional claims */}
                <div>
                  <details className="group">
                    <summary className="flex items-center gap-1.5 text-xs text-muted-foreground cursor-pointer select-none hover:text-foreground list-none py-1">
                      <span className="inline-block transition-transform group-open:rotate-90">▶</span>
                      Additional Claims ({extraClaimKeys.length})
                    </summary>
                    <div className="rounded-md border divide-y mt-1.5">
                      {extraClaimKeys.map(key => (
                        <div key={key} className="flex items-baseline px-3 py-1.5 gap-3 text-xs">
                          <span className="text-muted-foreground/70 w-28 shrink-0 font-mono">{key}</span>
                          <span className="font-mono break-all">{renderClaimValue(key, allClaims[key])}</span>
                        </div>
                      ))}
                    </div>
                  </details>
                </div>
              </>
            )}
          </div>

        </DialogContent>
      </Dialog>
      <SystemInfoDialog isOpen={isSystemInfoOpen} onOpenChange={setIsSystemInfoOpen} versionInfo={VERSION_INFO} />
    </SidebarProvider>
    </TooltipProvider>
    {!isWizardMode && <TourOverlay />}
    </TourProvider>
  );
};


const InnerLayout = ({ children }: { children: React.ReactNode }) => {
  const { isLoading: authIsLoading, isLoggedIn, user, logout } = useAuth();
  const [clientMounted, setClientMounted] = React.useState(false);
  const pathname = usePathname();
  const authenticatedAppKey = isLoggedIn
    ? `${user?.profile.iss ?? 'unknown'}:${user?.profile.sub ?? 'unknown'}`
    : 'anonymous';
  const access = usePlatformAccess(user?.access_token, authenticatedAppKey, !authIsLoading && isLoggedIn);
  const isAuthorized = access.status === 'authorized';

  // State to determine if the wizard should be shown
  const [isWizardMode, setIsWizardMode] = useState(false);
  const [isCheckingSystem, setIsCheckingSystem] = useState(true);

  const checkSystemStatus = useCallback(async () => {
    if (!isLoggedIn) {
      setIsCheckingSystem(false);
      return;
    }

    // Check for the force-open cookie first
    const forceOpen = document.cookie.includes('force_wizard_open=true');
    if (forceOpen) {
      document.cookie = 'force_wizard_open=; path=/; max-age=0'; // Delete the cookie after reading
      setIsWizardMode(true);
      setIsCheckingSystem(false);
      return;
    }

    // Only check CA stats on the homepage
    if (pathname !== '/') {
      setIsWizardMode(false);
      setIsCheckingSystem(false);
      return;
    }

    // Check if the completion cookie is set
    const wizardCompleted = document.cookie.includes('lamassu_wizard_completed=true');
    if (wizardCompleted) {
      setIsWizardMode(false);
      setIsCheckingSystem(false);
      return;
    }

    try {
      const stats = await fetchCaStatsSummary();
      if (stats.cas.total === 0) {
        setIsWizardMode(true);
      } else {
        // If CAs exist, set the completion cookie and don't show the wizard.
        document.cookie = "lamassu_wizard_completed=true; path=/; max-age=315360000"; // 10 years
        setIsWizardMode(false);
      }
    } catch (error) {
      console.error("Failed to fetch system stats for wizard check:", error);
      setIsWizardMode(false); // Default to showing dashboard on error
    } finally {
      setIsCheckingSystem(false);
    }
  }, [isLoggedIn, pathname]);

  useEffect(() => {
    setClientMounted(true);
    if (!authIsLoading && isLoggedIn) {
      // The system check (wizard) only runs once the user is allowed into the platform.
      if (isAuthorized) {
        checkSystemStatus();
      }
    } else if (!authIsLoading && !isLoggedIn) {
      // If not authenticated, not in wizard mode and not checking
      setIsWizardMode(false);
      setIsCheckingSystem(false);
    }
  }, [authenticatedAppKey, authIsLoading, checkSystemStatus, isLoggedIn, isAuthorized]);


  const isCallbackPage =
    pathname === '/signin-callback' ||
    pathname === '/silent-renew-callback' ||
    pathname === '/signout-callback';

  if (isCallbackPage) {
    return <>{children}</>;
  }

  if (!clientMounted) {
    return <LoadingState />;
  }

  if (authIsLoading) {
    return <LoadingState title="Checking Session" message="Verifying your sign-in status…" />;
  }

  if (!isLoggedIn) {
    return <UnauthenticatedLayoutContent />;
  }

  if (access.status === 'loading') {
    return <LoadingState title="Loading Permissions" message="Checking what you have access to…" />;
  }

  if (access.status === 'unauthorized' || access.status === 'error') {
    return (
      <AccessDeniedScreen
        reason={access.status}
        userLabel={user?.profile.email || user?.profile.name}
        onLogout={logout}
        onRetry={access.status === 'error' ? access.retry : undefined}
      />
    );
  }

  if (isCheckingSystem) {
    return <LoadingState title="Checking System Status" message="Contacting Lamassu services…" />;
  }

  const capabilityProps = {
    globalCapabilities: access.globalCapabilities,
    matchedPrincipalIds: access.matchedPrincipalIds,
  };

  if (isWizardMode) {
    return (
      <CapabilitiesProvider value={access.globalCapabilities}>
        <MainLayoutContent key={`${authenticatedAppKey}:wizard`} isWizardMode={true} {...capabilityProps}><InitializationWizard /></MainLayoutContent>
      </CapabilitiesProvider>
    );
  }

  return (
    <CapabilitiesProvider value={access.globalCapabilities}>
      <MainLayoutContent key={authenticatedAppKey} {...capabilityProps}>{children}</MainLayoutContent>
    </CapabilitiesProvider>
  );
};


export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <ConfigProvider>
      <AuthProvider>
        <ThemeProvider>
          <UIPreferencesProvider>
            <IdentifierDisplayProvider>
              <React.Suspense fallback={<LoadingState />}>
                <InnerLayout>{children}</InnerLayout>
              </React.Suspense>
              <ThemedToaster offset={{ top: 40 }} />
            </IdentifierDisplayProvider>
          </UIPreferencesProvider>
        </ThemeProvider>
      </AuthProvider>
    </ConfigProvider>
  );
}

function CustomSidebarToggle() {
  const { open, toggleSidebar, isMobile } = useSidebar();

  if (isMobile) {
    return null;
  }

  return (
    <SidebarMenuButton
      onClick={toggleSidebar}
      className="w-full flex items-center group-data-[collapsible=icon]:justify-center mb-2"
      tooltip={{ children: open ? "Collapse sidebar" : "Expand sidebar", side: 'right', align: 'center' }}
    >
      {open ? <ChevronsLeft /> : <ChevronsRight />}
      <span className="ml-2 group-data-[collapsible=icon]:hidden whitespace-nowrap">{open ? "Collapse" : ""}</span>
    </SidebarMenuButton>
  );
}
